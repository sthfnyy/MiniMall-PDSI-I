import logging
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import get_current_profile, get_lojista_loja, require_lojista
from ..config.database import get_db
from ..models import Categoria, Loja, Profile, StatusLoja, UserRole
from ..schemas import LojaCreateIn, LojaDetailOut, LojaUpdateIn
from ..services.product_storage import (
    ProductStorage,
    ProductStorageError,
    get_product_storage,
)
from .lojista_produtos import _validate_image

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/lojista/loja", tags=["lojista - perfil da loja"])


async def _validar_categoria(categoria_id: uuid.UUID | None, db: AsyncSession) -> None:
    if categoria_id is None:
        return
    result = await db.execute(select(Categoria).where(Categoria.id == categoria_id))
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Categoria informada não existe",
        )


async def _montar_loja_out(loja: Loja, db: AsyncSession) -> LojaDetailOut:
    """Converte a loja em resposta, incluindo o nome da categoria principal."""
    out = LojaDetailOut.model_validate(loja)
    categoria_id = getattr(loja, "categoria_id", None)
    if categoria_id is not None:
        try:
            result = await db.execute(
                select(Categoria).where(Categoria.id == categoria_id)
            )
            categoria = result.scalar_one_or_none()
            out.categoria_nome = getattr(categoria, "nome", None)
        except SQLAlchemyError:
            out.categoria_nome = None
    return out


@router.get("", response_model=LojaDetailOut)
async def consultar_minha_loja(
    loja: Loja = Depends(get_lojista_loja),
    db: AsyncSession = Depends(get_db),
):
    """Consulta os dados cadastrais da loja do lojista autenticado."""
    return await _montar_loja_out(loja, db)


@router.post("", response_model=LojaDetailOut, status_code=status.HTTP_201_CREATED)
async def cadastrar_loja(
    payload: LojaCreateIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
):
    """Cadastra a loja para o usuário autenticado."""
    try:
        result = await db.execute(
            select(Loja).where(Loja.lojista_id == profile.id)
        )
        loja_existente = result.scalar_one_or_none()
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro ao verificar loja existente",
        )

    if loja_existente is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Usuário já possui uma loja cadastrada",
        )

    await _validar_categoria(payload.categoria_id, db)

    agora = datetime.now(UTC)
    nova_loja = Loja(
        id=uuid.uuid4(),
        lojista_id=profile.id,
        nome_loja=payload.nome_loja,
        descricao=payload.descricao,
        endereco_logradouro=payload.endereco_logradouro,
        endereco_numero=payload.endereco_numero,
        endereco_bairro=payload.endereco_bairro,
        endereco_cidade=payload.endereco_cidade,
        endereco_uf=payload.endereco_uf,
        endereco_cep=payload.endereco_cep,
        latitude=payload.latitude,
        longitude=payload.longitude,
        horario_funcionamento=payload.horario_funcionamento,
        whatsapp=payload.whatsapp,
        instagram=payload.instagram,
        facebook=payload.facebook,
        logo_url=payload.logo_url,
        categoria_id=payload.categoria_id,
        status=StatusLoja.pendente,
        motivo_rejeicao=None,
        aprovado_por=None,
        aprovado_em=None,
        criado_em=agora,
        atualizado_em=agora,
    )

    if profile.role != UserRole.lojista and profile.role != UserRole.admin:
        profile.role = UserRole.lojista
        profile.atualizado_em = agora

    db.add(nova_loja)

    try:
        await db.commit()
        await db.refresh(nova_loja)
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível cadastrar a loja",
        )

    return await _montar_loja_out(nova_loja, db)


@router.patch("", response_model=LojaDetailOut)
async def atualizar_minha_loja(
    payload: LojaUpdateIn,
    loja: Loja = Depends(get_lojista_loja),
    db: AsyncSession = Depends(get_db),
):
    """Atualiza os dados cadastrais da loja logada."""
    campos_atualizados = payload.model_dump(exclude_unset=True)
    if not campos_atualizados:
        return await _montar_loja_out(loja, db)

    if campos_atualizados.get("categoria_id") is not None:
        await _validar_categoria(campos_atualizados["categoria_id"], db)

    for campo, valor in campos_atualizados.items():
        setattr(loja, campo, valor)

    loja.atualizado_em = datetime.now(UTC)

    try:
        await db.commit()
        await db.refresh(loja)
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível atualizar os dados da loja",
        )

    return await _montar_loja_out(loja, db)


@router.post("/logo", response_model=LojaDetailOut)
async def enviar_logo_loja(
    arquivo: UploadFile = File(...),
    loja: Loja = Depends(get_lojista_loja),
    db: AsyncSession = Depends(get_db),
    storage: ProductStorage = Depends(get_product_storage),
):
    """Faz upload do logo da loja para o Storage e atualiza logo_url."""
    content, content_type, extension = await _validate_image(arquivo)
    object_path = f"{loja.id}/logo/{uuid.uuid4()}.{extension}"

    try:
        public_url = await storage.upload(object_path, content, content_type)
    except ProductStorageError as err:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Falha no armazenamento do logo: {err}",
        )

    logo_anterior = loja.logo_url
    loja.logo_url = public_url
    loja.atualizado_em = datetime.now(UTC)

    try:
        await db.commit()
        await db.refresh(loja)
    except SQLAlchemyError:
        await db.rollback()
        try:
            await storage.remove(object_path)
        except Exception as err:  # pragma: no cover - limpeza best-effort
            logger.warning("Aviso ao remover logo órfão: %s", err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível salvar o logo da loja",
        )

    if logo_anterior:
        try:
            await storage.remove(storage.object_path(logo_anterior))
        except Exception as err:
            logger.warning("Aviso ao remover logo anterior: %s", err)

    return await _montar_loja_out(loja, db)


@router.delete("/logo", response_model=LojaDetailOut)
async def remover_logo_loja(
    loja: Loja = Depends(get_lojista_loja),
    db: AsyncSession = Depends(get_db),
    storage: ProductStorage = Depends(get_product_storage),
):
    """Remove o logo da loja."""
    logo_anterior = loja.logo_url
    if not logo_anterior:
        return await _montar_loja_out(loja, db)

    loja.logo_url = None
    loja.atualizado_em = datetime.now(UTC)

    try:
        await db.commit()
        await db.refresh(loja)
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível remover o logo da loja",
        )

    try:
        await storage.remove(storage.object_path(logo_anterior))
    except Exception as err:
        logger.warning("Aviso ao remover logo do storage: %s", err)

    return await _montar_loja_out(loja, db)


@router.post("/solicitar-aprovacao", response_model=LojaDetailOut)
async def solicitar_aprovacao_loja(
    loja: Loja = Depends(get_lojista_loja),
    db: AsyncSession = Depends(get_db),
):
    """Solicita a aprovação da loja pelo administrador (ex: após rejeição)."""
    if loja.status == StatusLoja.aprovada:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A loja já se encontra aprovada",
        )

    if loja.status == StatusLoja.pendente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A solicitação de aprovação já está em análise",
        )

    loja.status = StatusLoja.pendente
    loja.motivo_rejeicao = None
    loja.atualizado_em = datetime.now(UTC)

    try:
        await db.commit()
        await db.refresh(loja)
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível solicitar a aprovação da loja",
        )

    return await _montar_loja_out(loja, db)
