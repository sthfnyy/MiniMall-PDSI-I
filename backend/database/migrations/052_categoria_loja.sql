-- Migration 052: Categoria principal da loja
-- Permite que o lojista informe a categoria principal do estabelecimento.
-- O logo da loja reutiliza o bucket 'fotos-produtos' (pasta <loja_id>/logo/),
-- cujas políticas já foram criadas na migration 045.

alter table public.lojas
  add column if not exists categoria_id uuid
    references public.categorias(id) on delete set null;

create index if not exists idx_lojas_categoria on public.lojas (categoria_id);
