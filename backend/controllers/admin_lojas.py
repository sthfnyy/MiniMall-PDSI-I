import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import require_admin
from ..config.database import get_db
from ..models import (
    Categoria,
    Loja,
    Produto,
    ProdutoFoto,
    Profile,
    StatusLoja,
    VariacaoProduto,
)
from ..schemas import (
    AdminLojaDetalheOut,
    AdminLojaProdutoOut,
    AdminLojistaResumoOut,
    LojaOut,
    ProdutoFotoOut,
    RejeitarLojaIn,
    VariacaoProdutoOut,
)

router = APIRouter(prefix="/admin/lojas", tags=["admin - moderação de lojas"])


@router.get("", response_model=list[LojaOut])
async def listar_lojas(
    status_filtro: StatusLoja | None = None,
    db: AsyncSession = Depends(get_db),
    _admin: Profile = Depends(require_admin),
):

    query = select(Loja).order_by(Loja.criado_em.desc())
    if status_filtro is not None:
        query = query.where(Loja.status == status_filtro)
    result = await db.execute(query)
    return result.scalars().all()


async def _buscar_loja_ou_404(loja_id: uuid.UUID, db: AsyncSession) -> Loja:
    result = await db.execute(select(Loja).where(Loja.id == loja_id))
    loja = result.scalar_one_or_none()
    if loja is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loja não encontrada")
    return loja


async def _buscar_loja_pendente_para_decisao(
    loja_id: uuid.UUID, db: AsyncSession
) -> Loja:
    result = await db.execute(
        select(Loja).where(Loja.id == loja_id).with_for_update()
    )
    loja = result.scalar_one_or_none()
    if loja is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loja não encontrada")
    if loja.status != StatusLoja.pendente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esta loja já possui uma decisão administrativa",
        )
    return loja


@router.get("/{loja_id}", response_model=AdminLojaDetalheOut)
async def detalhar_loja(
    loja_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _admin: Profile = Depends(require_admin),
):
    loja = await _buscar_loja_ou_404(loja_id, db)

    lojista_result = await db.execute(
        select(Profile).where(Profile.id == loja.lojista_id)
    )
    lojista = lojista_result.scalar_one_or_none()
    if lojista is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A loja não possui um perfil de lojista válido",
        )

    produtos_result = await db.execute(
        select(Produto).where(Produto.loja_id == loja.id).order_by(Produto.titulo)
    )
    produtos = produtos_result.scalars().all()
    produto_ids = [produto.id for produto in produtos]

    categorias = {}
    fotos_por_produto = {}
    variacoes_por_produto = {}
    if produtos:
        categorias_result = await db.execute(
            select(Categoria).where(
                Categoria.id.in_({produto.categoria_id for produto in produtos})
            )
        )
        categorias = {
            categoria.id: categoria.nome
            for categoria in categorias_result.scalars().all()
        }

        fotos_result = await db.execute(
            select(ProdutoFoto)
            .where(ProdutoFoto.produto_id.in_(produto_ids))
            .order_by(ProdutoFoto.ordem, ProdutoFoto.criado_em)
        )
        for foto in fotos_result.scalars().all():
            fotos_por_produto.setdefault(foto.produto_id, []).append(
                ProdutoFotoOut.model_validate(foto)
            )

        variacoes_result = await db.execute(
            select(VariacaoProduto).where(VariacaoProduto.produto_id.in_(produto_ids))
        )
        for variacao in variacoes_result.scalars().all():
            variacoes_por_produto.setdefault(variacao.produto_id, []).append(
                VariacaoProdutoOut.model_validate(variacao)
            )

    produtos_out = [
        AdminLojaProdutoOut(
            id=produto.id,
            titulo=produto.titulo,
            descricao=produto.descricao,
            preco_base=produto.preco_base,
            preco_promocional=produto.preco_promocional,
            categoria=categorias.get(produto.categoria_id, "Categoria não encontrada"),
            foto_principal_url=produto.foto_principal_url,
            ativo=produto.ativo,
            fotos=fotos_por_produto.get(produto.id, []),
            variacoes=variacoes_por_produto.get(produto.id, []),
        )
        for produto in produtos
    ]

    return AdminLojaDetalheOut(
        id=loja.id,
        nome_loja=loja.nome_loja,
        descricao=loja.descricao,
        endereco_logradouro=loja.endereco_logradouro,
        endereco_numero=loja.endereco_numero,
        endereco_bairro=loja.endereco_bairro,
        endereco_cidade=loja.endereco_cidade,
        endereco_uf=loja.endereco_uf,
        endereco_cep=loja.endereco_cep,
        horario_funcionamento=loja.horario_funcionamento,
        whatsapp=loja.whatsapp,
        instagram=loja.instagram,
        facebook=loja.facebook,
        logo_url=loja.logo_url,
        status=loja.status,
        motivo_rejeicao=loja.motivo_rejeicao,
        aprovado_por=loja.aprovado_por,
        aprovado_em=loja.aprovado_em,
        criado_em=loja.criado_em,
        atualizado_em=loja.atualizado_em,
        lojista=AdminLojistaResumoOut(
            id=lojista.id,
            nome_completo=lojista.nome_completo,
            telefone=lojista.telefone,
        ),
        produtos=produtos_out,
        quantidade_produtos=len(produtos_out),
    )


@router.patch("/{loja_id}/aprovar", response_model=LojaOut)
async def aprovar_loja(
    loja_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    admin: Profile = Depends(require_admin),
):
    loja = await _buscar_loja_pendente_para_decisao(loja_id, db)
    loja.status = StatusLoja.aprovada
    loja.aprovado_por = admin.id
    loja.aprovado_em = datetime.now(UTC)
    loja.motivo_rejeicao = None
    await db.commit()
    await db.refresh(loja)
    return loja


@router.patch("/{loja_id}/rejeitar", response_model=LojaOut)
async def rejeitar_loja(
    loja_id: uuid.UUID,
    payload: RejeitarLojaIn,
    db: AsyncSession = Depends(get_db),
    admin: Profile = Depends(require_admin),
):
    loja = await _buscar_loja_pendente_para_decisao(loja_id, db)
    loja.status = StatusLoja.rejeitada
    loja.aprovado_por = admin.id
    loja.aprovado_em = datetime.now(UTC)
    loja.motivo_rejeicao = payload.motivo_rejeicao
    await db.commit()
    await db.refresh(loja)
    return loja
