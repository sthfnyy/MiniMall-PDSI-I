from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import require_consumer
from ..config.database import get_db
from ..models import Categoria, Loja, Produto, Profile, StatusLoja, VariacaoProduto
from ..schemas import (
    ConsumerCatalogoLojaOut,
    ConsumerCatalogoOut,
    ConsumerCatalogoProdutoOut,
    VariacaoProdutoOut,
)

router = APIRouter(
    prefix="/consumidor/catalogo",
    tags=["consumidor - catálogo"],
)


@router.get("", response_model=ConsumerCatalogoOut)
async def consultar_catalogo(
    db: AsyncSession = Depends(get_db),
    _consumer: Profile = Depends(require_consumer),
):
    lojas_result = await db.execute(
        select(Loja)
        .where(Loja.status == StatusLoja.aprovada)
        .order_by(Loja.nome_loja)
    )

    produtos_result = await db.execute(
        select(Produto)
        .join(Loja, Loja.id == Produto.loja_id)
        .where(
            Loja.status == StatusLoja.aprovada,
            Produto.ativo.is_(True),
        )
        .order_by(Produto.titulo)
    )

    produtos = produtos_result.scalars().all()

    categorias_result = await db.execute(
        select(Categoria)
        .join(Produto, Produto.categoria_id == Categoria.id)
        .join(Loja, Loja.id == Produto.loja_id)
        .where(
            Loja.status == StatusLoja.aprovada,
            Produto.ativo.is_(True),
        )
        .distinct()
        .order_by(Categoria.nome)
    )

    variacoes_por_produto: dict = {}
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

    produtos_out = [
        ConsumerCatalogoProdutoOut(
            id=produto.id,
            loja_id=produto.loja_id,
            categoria_id=produto.categoria_id,
            titulo=produto.titulo,
            descricao=produto.descricao,
            preco_base=produto.preco_base,
            foto_principal_url=produto.foto_principal_url,
            ativo=produto.ativo,
            variacoes=variacoes_por_produto.get(produto.id, []),
        )
        for produto in produtos
    ]

    lojas = lojas_result.scalars().all()
    categorias_lojas_ids = {
        getattr(loja, "categoria_id", None)
        for loja in lojas
        if getattr(loja, "categoria_id", None) is not None
    }
    nomes_categorias_lojas: dict = {}
    if categorias_lojas_ids:
        categorias_lojas_result = await db.execute(
            select(Categoria).where(Categoria.id.in_(categorias_lojas_ids))
        )
        nomes_categorias_lojas = {
            categoria.id: categoria.nome
            for categoria in categorias_lojas_result.scalars().all()
        }

    lojas_out = []
    for loja in lojas:
        loja_out = ConsumerCatalogoLojaOut.model_validate(loja)
        loja_out.categoria_nome = nomes_categorias_lojas.get(loja_out.categoria_id)
        lojas_out.append(loja_out)

    return ConsumerCatalogoOut(
        lojas=lojas_out,
        produtos=produtos_out,
        categorias=categorias_result.scalars().all(),
    )
