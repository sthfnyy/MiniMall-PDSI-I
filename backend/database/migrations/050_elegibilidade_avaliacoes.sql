-- Migration 050: vincula avaliações a compras elegíveis e impede duplicidade/pontos repetidos.

do $$
begin
  if exists (
    select 1 from public.avaliacoes
    group by usuario_id, loja_id having count(*) > 1
  ) then
    raise exception 'Existem avaliações duplicadas por consumidor e loja; corrija os dados antes da migration 050';
  end if;
end
$$;

alter table public.avaliacoes
  add column if not exists intencao_id uuid null
  references public.intencoes_compra(id) on delete restrict;

create unique index if not exists uq_avaliacoes_usuario_loja
  on public.avaliacoes (usuario_id, loja_id);

create index if not exists idx_avaliacoes_intencao
  on public.avaliacoes (intencao_id);

create or replace function public.avaliacao_tem_compra_elegivel(
  p_usuario_id uuid, p_loja_id uuid, p_intencao_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.intencoes_compra i
    left join public.contestacoes_compra c on c.intencao_id = i.id
    where i.id = p_intencao_id
      and i.consumidor_id = p_usuario_id
      and i.loja_id = p_loja_id
      and (
        i.status = 'compra_confirmada'
        or (i.status = 'compra_nao_reconhecida' and c.status = 'aprovada')
      )
  );
$$;

create or replace function public.proteger_elegibilidade_avaliacao()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.intencao_id is null
     or not public.avaliacao_tem_compra_elegivel(new.usuario_id, new.loja_id, new.intencao_id)
  then
    raise exception 'É necessária uma compra validada para avaliar esta loja'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_proteger_elegibilidade_avaliacao on public.avaliacoes;
create trigger trg_proteger_elegibilidade_avaliacao
  before insert or update of usuario_id, loja_id, intencao_id on public.avaliacoes
  for each row execute function public.proteger_elegibilidade_avaliacao();

drop policy if exists "avaliacoes: inserção pelo próprio usuário autenticado"
  on public.avaliacoes;
create policy "avaliacoes: inserção por consumidor com compra elegível"
  on public.avaliacoes for insert to authenticated
  with check (
    usuario_id = auth.uid()
    and public.avaliacao_tem_compra_elegivel(usuario_id, loja_id, intencao_id)
  );

-- A chave permanece na transação mesmo se a avaliação for excluída (FK SET NULL),
-- tornando o crédito idempotente por consumidor + loja ao longo do tempo.
alter table public.pontos_transacoes
  add column if not exists origem_chave text null;

with creditos as (
  select id,
         'avaliacao:' || usuario_id::text || ':' || loja_id::text as chave,
         row_number() over (partition by usuario_id, loja_id order by criado_em, id) as ordem
  from public.pontos_transacoes
  where descricao = 'Pontos por avaliação publicada'
)
update public.pontos_transacoes p
set origem_chave = c.chave
from creditos c
where p.id = c.id and c.ordem = 1;

create unique index if not exists uq_pontos_transacoes_origem_chave
  on public.pontos_transacoes (origem_chave)
  where origem_chave is not null;

create unique index if not exists uq_pontos_transacoes_avaliacao
  on public.pontos_transacoes (avaliacao_id)
  where avaliacao_id is not null;

create or replace function public.creditar_pontos_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.pontos_transacoes (
    usuario_id, loja_id, tipo, quantidade, avaliacao_id, descricao, origem_chave
  ) values (
    new.usuario_id, new.loja_id, 'credito', 10, new.id,
    'Pontos por avaliação publicada',
    'avaliacao:' || new.usuario_id::text || ':' || new.loja_id::text
  )
  on conflict (origem_chave) where origem_chave is not null do nothing;
  return new;
end;
$$;
