-- Migration 051: cada intenção elegível pode gerar no máximo uma avaliação.

drop index if exists public.uq_avaliacoes_usuario_loja;

create unique index if not exists uq_avaliacoes_intencao
  on public.avaliacoes (intencao_id)
  where intencao_id is not null;

-- Avaliações legadas continuam com intencao_id NULL e não são alteradas.
-- Créditos novos usam a intenção como chave idempotente; créditos históricos
-- mantêm sua chave anterior para preservar a trilha existente.
create or replace function public.creditar_pontos_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_origem_chave text;
begin
  v_origem_chave := case
    when new.intencao_id is not null then 'avaliacao:intencao:' || new.intencao_id::text
    else 'avaliacao:legada:' || new.id::text
  end;

  insert into public.pontos_transacoes (
    usuario_id, loja_id, tipo, quantidade, avaliacao_id, descricao, origem_chave
  ) values (
    new.usuario_id, new.loja_id, 'credito', 10, new.id,
    'Pontos por avaliação publicada', v_origem_chave
  )
  on conflict (origem_chave) where origem_chave is not null do nothing;
  return new;
end;
$$;
