from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import get_lojista_loja
from ..config.database import get_db
from ..models import (
    Avaliacao,
    IntencaoCompra,
    Loja,
    Produto,
    StatusIntencaoCompra,
    Visualizacao,
)
from ..schemas import LojistaMetricasOut, LojistaProdutoMaisVisualizadoOut

router = APIRouter(prefix="/lojista/metricas", tags=["lojista - métricas"])


@router.get("", response_model=LojistaMetricasOut)
async def consultar_metricas_loja(
    loja: Loja = Depends(get_lojista_loja),
    db: AsyncSession = Depends(get_db),
):
    """Retorna indicadores consolidados da loja do lojista autenticado."""
    try:
        # 1. Produtos (total e ativos)
        produtos_row = (
            await db.execute(
                select(
                    func.count(Produto.id),
                    func.coalesce(
                        func.sum(case((Produto.ativo.is_(True), 1), else_=0)), 0
                    ),
                ).where(Produto.loja_id == loja.id)
            )
        ).one()
        total_produtos = int(produtos_row[0] or 0)
        produtos_ativos = int(produtos_row[1] or 0)

        # 2. Visualizações da loja e dos produtos
        visualizacoes_loja = int(
            (
                await db.execute(
                    select(func.count(Visualizacao.id)).where(
                        Visualizacao.loja_id == loja.id,
                        Visualizacao.produto_id.is_(None),
                    )
                )
            ).scalar_one()
            or 0
        )

        visualizacoes_produtos = int(
            (
                await db.execute(
                    select(func.count(Visualizacao.id))
                    .join(Produto, Produto.id == Visualizacao.produto_id)
                    .where(Produto.loja_id == loja.id)
                )
            ).scalar_one()
            or 0
        )

        limite_30_dias = datetime.now(UTC) - timedelta(days=30)
        visualizacoes_30_dias = int(
            (
                await db.execute(
                    select(func.count(Visualizacao.id))
                    .outerjoin(Produto, Produto.id == Visualizacao.produto_id)
                    .where(
                        Visualizacao.criado_em >= limite_30_dias,
                        or_(
                            Visualizacao.loja_id == loja.id,
                            Produto.loja_id == loja.id,
                        ),
                    )
                )
            ).scalar_one()
            or 0
        )

        # 3. Intenções de compra por status
        intencoes_rows = (
            await db.execute(
                select(IntencaoCompra.status, func.count(IntencaoCompra.id))
                .where(IntencaoCompra.loja_id == loja.id)
                .group_by(IntencaoCompra.status)
            )
        ).all()
        contagem_status = {row[0]: int(row[1] or 0) for row in intencoes_rows}
        intencoes_pendentes = contagem_status.get(
            StatusIntencaoCompra.contato_realizado, 0
        )
        intencoes_confirmadas = contagem_status.get(
            StatusIntencaoCompra.compra_confirmada, 0
        )
        intencoes_nao_reconhecidas = contagem_status.get(
            StatusIntencaoCompra.compra_nao_reconhecida, 0
        )
        intencoes_total = (
            intencoes_pendentes + intencoes_confirmadas + intencoes_nao_reconhecidas
        )
        taxa_conversao = (
            round((intencoes_confirmadas / intencoes_total) * 100, 1)
            if intencoes_total > 0
            else 0.0
        )

        # 4. Avaliações (total e média)
        avaliacoes_row = (
            await db.execute(
                select(
                    func.count(Avaliacao.id),
                    func.avg(Avaliacao.nota),
                ).where(Avaliacao.loja_id == loja.id)
            )
        ).one()
        avaliacoes_total = int(avaliacoes_row[0] or 0)
        nota_media = (
            round(float(avaliacoes_row[1]), 1)
            if avaliacoes_row[1] is not None
            else 0.0
        )

        # 5. Top 5 produtos mais visualizados
        top_rows = (
            await db.execute(
                select(
                    Produto.id,
                    Produto.titulo,
                    func.count(Visualizacao.id).label("total_views"),
                    Produto.preco_base,
                    Produto.preco_promocional,
                    Produto.foto_principal_url,
                )
                .join(Visualizacao, Visualizacao.produto_id == Produto.id)
                .where(Produto.loja_id == loja.id)
                .group_by(
                    Produto.id,
                    Produto.titulo,
                    Produto.preco_base,
                    Produto.preco_promocional,
                    Produto.foto_principal_url,
                )
                .order_by(func.count(Visualizacao.id).desc(), Produto.titulo.asc())
                .limit(5)
            )
        ).all()

        produtos_mais_visualizados = [
            LojistaProdutoMaisVisualizadoOut(
                produto_id=row[0],
                titulo=row[1],
                visualizacoes=int(row[2] or 0),
                preco_base=row[3],
                preco_promocional=row[4],
                foto_principal_url=row[5],
            )
            for row in top_rows
        ]
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro ao calcular as métricas da loja",
        )

    return LojistaMetricasOut(
        total_produtos=total_produtos,
        produtos_ativos=produtos_ativos,
        visualizacoes_loja=visualizacoes_loja,
        visualizacoes_produtos=visualizacoes_produtos,
        visualizacoes_total=visualizacoes_loja + visualizacoes_produtos,
        visualizacoes_30_dias=visualizacoes_30_dias,
        intencoes_total=intencoes_total,
        intencoes_pendentes=intencoes_pendentes,
        intencoes_confirmadas=intencoes_confirmadas,
        intencoes_nao_reconhecidas=intencoes_nao_reconhecidas,
        taxa_conversao=taxa_conversao,
        avaliacoes_total=avaliacoes_total,
        nota_media=nota_media,
        produtos_mais_visualizados=produtos_mais_visualizados,
    )
