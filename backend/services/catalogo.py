import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Categoria, Loja, Produto, StatusLoja, VariacaoProduto
from ..schemas import ConsumerCatalogoOut, ConsumerCatalogoProdutoOut, VariacaoProdutoOut


async def montar_catalogo_publico(db: AsyncSession) -> ConsumerCatalogoOut:
    lojas_result = await db.execute(
        select(Loja)
        .where(Loja.status == StatusLoja.aprovada)
        .order_by(Loja.nome_loja)
    )
    produtos_result = await db.execute(
        select(Produto)
        .join(Loja, Loja.id == Produto.loja_id)
        .where(Loja.status == StatusLoja.aprovada, Produto.ativo.is_(True))
        .order_by(Produto.titulo)
    )
    produtos = produtos_result.scalars().all()
    categorias_result = await db.execute(
        select(Categoria)
        .join(Produto, Produto.categoria_id == Categoria.id)
        .join(Loja, Loja.id == Produto.loja_id)
        .where(Loja.status == StatusLoja.aprovada, Produto.ativo.is_(True))
        .distinct()
        .order_by(Categoria.nome)
    )

    variacoes_por_produto: dict[uuid.UUID, list[VariacaoProdutoOut]] = {}
    if produtos:
        variacoes_result = await db.execute(
            select(VariacaoProduto)
            .where(
                VariacaoProduto.produto_id.in_([produto.id for produto in produtos]),
                VariacaoProduto.ativo.is_(True),
            )
            .order_by(VariacaoProduto.tamanho, VariacaoProduto.cor)
        )
        for variacao in variacoes_result.scalars().all():
            variacoes_por_produto.setdefault(variacao.produto_id, []).append(
                VariacaoProdutoOut.model_validate(variacao)
            )

    return ConsumerCatalogoOut(
        lojas=lojas_result.scalars().all(),
        produtos=[
            ConsumerCatalogoProdutoOut(
                id=produto.id,
                loja_id=produto.loja_id,
                categoria_id=produto.categoria_id,
                titulo=produto.titulo,
                descricao=produto.descricao,
                preco_base=produto.preco_base,
                preco_promocional=produto.preco_promocional,
                foto_principal_url=produto.foto_principal_url,
                ativo=produto.ativo,
                variacoes=variacoes_por_produto.get(produto.id, []),
            )
            for produto in produtos
        ],
        categorias=categorias_result.scalars().all(),
    )
