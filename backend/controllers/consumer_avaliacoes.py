import logging
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import require_consumer
from ..config.database import get_db
from ..models import (
    Avaliacao, AvaliacaoFoto, ContestacaoCompra, IntencaoCompra, Loja, Produto, Profile,
    StatusContestacaoCompra, StatusIntencaoCompra, StatusLoja,
)
from ..schemas import (
    ConsumerAvaliacaoCreate,
    ConsumerAvaliacaoElegibilidadeOut,
    ConsumerAvaliacaoFotoOut,
    ConsumerAvaliacaoOut,
    ConsumerAvaliacaoUpdate,
    LojistaAvaliacaoFotoOut,
    LojistaAvaliacaoOut,
)
from ..services.review_storage import (
    ReviewStorage,
    ReviewStorageError,
    get_review_storage,
)


logger = logging.getLogger(__name__)
MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_PHOTOS_PER_REVIEW = 3
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ("jpg", {".jpg", ".jpeg"}),
    "image/png": ("png", {".png"}),
    "image/webp": ("webp", {".webp"}),
}

router = APIRouter(
    prefix="/consumidor/avaliacoes",
    tags=["consumidor - avaliações"],
)


def _intencao_elegivel_query(profile_id: uuid.UUID, loja_id: uuid.UUID | None = None, intencao_id: uuid.UUID | None = None):
    query = (
        select(IntencaoCompra)
        .outerjoin(
            ContestacaoCompra,
            ContestacaoCompra.intencao_id == IntencaoCompra.id,
        )
        .where(
            IntencaoCompra.consumidor_id == profile_id,
            or_(
                IntencaoCompra.status == StatusIntencaoCompra.compra_confirmada,
                and_(
                    IntencaoCompra.status == StatusIntencaoCompra.compra_nao_reconhecida,
                    ContestacaoCompra.status == StatusContestacaoCompra.aprovada,
                ),
            ),
        )
        .outerjoin(Avaliacao, Avaliacao.intencao_id == IntencaoCompra.id)
        .where(Avaliacao.id.is_(None))
        .order_by(IntencaoCompra.criado_em.desc())
        .limit(1)
    )
    if loja_id is not None:
        query = query.where(IntencaoCompra.loja_id == loja_id)
    if intencao_id is not None:
        query = query.where(IntencaoCompra.id == intencao_id)
    return query


async def _obter_elegibilidade(db, profile_id, loja_id=None, intencao_id=None):
    intencao = (await db.execute(_intencao_elegivel_query(profile_id, loja_id, intencao_id))).scalar_one_or_none()
    ja_avaliou = False
    if intencao_id:
        ja_avaliou = (await db.execute(select(Avaliacao.id).where(Avaliacao.intencao_id == intencao_id))).scalar_one_or_none() is not None
    return intencao, ja_avaliou


@router.get(
    "/elegibilidade/{loja_id}",
    response_model=ConsumerAvaliacaoElegibilidadeOut,
)
async def consultar_elegibilidade(
    loja_id: uuid.UUID,
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
):
    try:
        intencao, ja_avaliou = await _obter_elegibilidade(db, profile.id, loja_id=loja_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Não foi possível consultar a elegibilidade")
    if intencao is None:
        return {"elegivel": False, "ja_avaliou": ja_avaliou}
    produto, loja = (await db.execute(select(Produto, Loja).join(Loja, Loja.id == Produto.loja_id).where(Produto.id == intencao.produto_id))).one()
    return {"elegivel": True, "ja_avaliou": False, "intencao_id": intencao.id, "produto_id": produto.id, "produto_titulo": produto.titulo, "loja_id": loja.id, "loja_nome": loja.nome_loja}


@router.get("/loja/{loja_id}", response_model=list[LojistaAvaliacaoOut])
async def listar_avaliacoes_da_loja(
    loja_id: uuid.UUID,
    _consumer: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
):
    """Lista as avaliações de uma loja aprovada exibida no catálogo do consumidor."""
    try:
        result = await db.execute(
            select(Avaliacao, Profile.nome_completo)
            .join(Loja, Loja.id == Avaliacao.loja_id)
            .outerjoin(Profile, Avaliacao.usuario_id == Profile.id)
            .where(
                Avaliacao.loja_id == loja_id,
                Loja.status == StatusLoja.aprovada,
            )
            .order_by(Avaliacao.criado_em.desc())
        )
        rows = result.all()
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível consultar as avaliações da loja",
        )

    if not rows:
        return []

    try:
        fotos_result = await db.execute(
            select(AvaliacaoFoto)
            .where(AvaliacaoFoto.avaliacao_id.in_([row[0].id for row in rows]))
            .order_by(AvaliacaoFoto.criado_em.asc())
        )
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível consultar as fotos das avaliações",
        )

    fotos_por_avaliacao: dict[uuid.UUID, list[LojistaAvaliacaoFotoOut]] = {}
    for foto in fotos_result.scalars().all():
        fotos_por_avaliacao.setdefault(foto.avaliacao_id, []).append(
            LojistaAvaliacaoFotoOut.model_validate(foto)
        )

    return [
        LojistaAvaliacaoOut(
            id=avaliacao.id,
            loja_id=avaliacao.loja_id,
            nota=avaliacao.nota,
            comentario=avaliacao.comentario,
            foto_url=avaliacao.foto_url,
            criado_em=avaliacao.criado_em,
            consumidor_nome=nome_completo or "Consumidor",
            fotos=fotos_por_avaliacao.get(avaliacao.id, []),
        )
        for avaliacao, nome_completo in rows
    ]


@router.get("", response_model=list[ConsumerAvaliacaoOut])
async def listar_avaliacoes(
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
):
    try:
        result = await db.execute(
            select(Avaliacao)
            .where(Avaliacao.usuario_id == profile.id)
            .order_by(Avaliacao.criado_em.desc())
        )
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível consultar as avaliações",
        )

    avaliacoes = result.scalars().all()
    if not avaliacoes:
        return []

    try:
        fotos_result = await db.execute(
            select(AvaliacaoFoto)
            .where(AvaliacaoFoto.avaliacao_id.in_([item.id for item in avaliacoes]))
            .order_by(AvaliacaoFoto.criado_em.asc())
        )
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível consultar as fotos das avaliações",
        )

    fotos_por_avaliacao: dict[uuid.UUID, list[AvaliacaoFoto]] = {}
    for foto in fotos_result.scalars().all():
        fotos_por_avaliacao.setdefault(foto.avaliacao_id, []).append(foto)

    intencao_ids = [item.intencao_id for item in avaliacoes if getattr(item, "intencao_id", None)]
    produtos_por_intencao = {}
    if intencao_ids:
        detalhes = await db.execute(
            select(IntencaoCompra.id, Produto.id, Produto.titulo, Loja.nome_loja)
            .join(Produto, Produto.id == IntencaoCompra.produto_id)
            .join(Loja, Loja.id == IntencaoCompra.loja_id)
            .where(IntencaoCompra.id.in_(intencao_ids))
        )
        produtos_por_intencao = {
            row[0]: (row[1], row[2], row[3]) for row in detalhes.all()
        }

    return [
        ConsumerAvaliacaoOut(
            id=avaliacao.id,
            loja_id=avaliacao.loja_id,
            intencao_id=getattr(avaliacao, "intencao_id", None),
            produto_id=(produtos_por_intencao.get(getattr(avaliacao, "intencao_id", None)) or (None, None, None))[0],
            produto_titulo=(produtos_por_intencao.get(getattr(avaliacao, "intencao_id", None)) or (None, None, None))[1],
            loja_nome=(produtos_por_intencao.get(getattr(avaliacao, "intencao_id", None)) or (None, None, None))[2],
            nota=avaliacao.nota,
            comentario=avaliacao.comentario,
            foto_url=avaliacao.foto_url,
            criado_em=avaliacao.criado_em,
            fotos=fotos_por_avaliacao.get(avaliacao.id, []),
        )
        for avaliacao in avaliacoes
    ]


def _detect_image_type(content: bytes) -> str | None:
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp"
    return None


async def _validate_image(file: UploadFile) -> tuple[bytes, str, str]:
    content = await file.read(MAX_FILE_SIZE + 1)
    if not content:
        raise HTTPException(status_code=422, detail="O arquivo de imagem está vazio")
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="A foto deve ter no máximo 5 MB")

    declared_type = (file.content_type or "").lower()
    if declared_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=415, detail="Formato de imagem não permitido")

    detected_type = _detect_image_type(content)
    if detected_type is None or detected_type != declared_type:
        raise HTTPException(
            status_code=415,
            detail="O conteúdo do arquivo não corresponde ao formato informado",
        )

    extension, accepted_suffixes = ALLOWED_IMAGE_TYPES[detected_type]
    original_suffix = Path(file.filename or "").suffix.lower()
    if original_suffix not in accepted_suffixes:
        raise HTTPException(status_code=415, detail="Extensão de arquivo inválida")
    return content, detected_type, extension


@router.post(
    "/{avaliacao_id}/fotos",
    response_model=ConsumerAvaliacaoFotoOut,
    status_code=status.HTTP_201_CREATED,
)
async def adicionar_foto(
    avaliacao_id: uuid.UUID,
    arquivo: UploadFile = File(...),
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
    storage: ReviewStorage = Depends(get_review_storage),
):
    try:
        avaliacao_result = await db.execute(
            select(Avaliacao)
            .where(
                Avaliacao.id == avaliacao_id,
                Avaliacao.usuario_id == profile.id,
            )
            .with_for_update()
        )
        avaliacao = avaliacao_result.scalar_one_or_none()
        if avaliacao is None:
            raise HTTPException(status_code=404, detail="Avaliação não encontrada")

        total_result = await db.execute(
            select(func.count())
            .select_from(AvaliacaoFoto)
            .where(AvaliacaoFoto.avaliacao_id == avaliacao_id)
        )
        if total_result.scalar_one() >= MAX_PHOTOS_PER_REVIEW:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A avaliação já possui o limite de 3 fotos",
            )
    except HTTPException:
        raise
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(status_code=500, detail="Não foi possível validar a avaliação")

    try:
        content, content_type, extension = await _validate_image(arquivo)
    except HTTPException:
        await db.rollback()
        raise

    foto_id = uuid.uuid4()
    object_path = f"{profile.id}/{avaliacao_id}/{foto_id}.{extension}"
    try:
        public_url = await storage.upload(object_path, content, content_type)
    except ReviewStorageError as error:
        await db.rollback()
        raise HTTPException(status_code=502, detail=str(error))

    foto = AvaliacaoFoto(
        id=foto_id,
        avaliacao_id=avaliacao_id,
        url=public_url,
        criado_em=datetime.now(UTC),
    )
    db.add(foto)
    try:
        await db.commit()
    except SQLAlchemyError:
        await db.rollback()
        try:
            await storage.remove(object_path)
        except ReviewStorageError:
            logger.exception("Falha ao compensar upload sem registro: %s", object_path)
        raise HTTPException(status_code=500, detail="Não foi possível registrar a foto")
    return foto


@router.delete(
    "/{avaliacao_id}/fotos/{foto_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remover_foto(
    avaliacao_id: uuid.UUID,
    foto_id: uuid.UUID,
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
    storage: ReviewStorage = Depends(get_review_storage),
):
    try:
        result = await db.execute(
            select(AvaliacaoFoto)
            .join(Avaliacao, Avaliacao.id == AvaliacaoFoto.avaliacao_id)
            .where(
                Avaliacao.id == avaliacao_id,
                Avaliacao.usuario_id == profile.id,
                AvaliacaoFoto.id == foto_id,
            )
            .with_for_update()
        )
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Não foi possível consultar a foto")

    foto = result.scalar_one_or_none()
    if foto is None:
        raise HTTPException(status_code=404, detail="Foto não encontrada")

    try:
        object_path = storage.object_path(foto.url)
        backup_content, backup_content_type = await storage.download(object_path)
        await storage.remove(object_path)
    except ReviewStorageError as error:
        await db.rollback()
        raise HTTPException(status_code=502, detail=str(error))

    try:
        await db.delete(foto)
        await db.commit()
    except SQLAlchemyError:
        await db.rollback()
        try:
            await storage.upload(object_path, backup_content, backup_content_type)
        except ReviewStorageError:
            logger.exception("Falha ao restaurar foto após rollback: %s", object_path)
        raise HTTPException(status_code=500, detail="Não foi possível remover o registro da foto")


@router.post(
    "",
    response_model=ConsumerAvaliacaoOut,
    status_code=status.HTTP_201_CREATED,
)
async def criar_avaliacao(
    payload: ConsumerAvaliacaoCreate,
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
):
    try:
        intencao, ja_avaliou = await _obter_elegibilidade(db, profile.id, intencao_id=payload.intencao_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Não foi possível validar a compra")
    if ja_avaliou:
        raise HTTPException(status_code=409, detail="Você já avaliou esta compra")
    if intencao is None:
        raise HTTPException(status_code=403, detail="É necessária uma compra validada para avaliar esta loja")

    avaliacao = Avaliacao(
        id=uuid.uuid4(),
        loja_id=intencao.loja_id,
        usuario_id=profile.id,
        intencao_id=intencao.id,
        nota=payload.nota,
        comentario=payload.comentario,
        foto_url="",
        criado_em=datetime.now(UTC),
    )
    db.add(avaliacao)

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Você já avaliou esta compra")
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível criar a avaliação",
        )

    return avaliacao


@router.post(
    "/com-fotos",
    response_model=ConsumerAvaliacaoOut,
    status_code=status.HTTP_201_CREATED,
)
async def criar_avaliacao_com_fotos(
    intencao_id: uuid.UUID = Form(...),
    nota: int = Form(..., ge=1, le=5),
    comentario: str | None = Form(None),
    arquivos: list[UploadFile] = File(default=[]),
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
    storage: ReviewStorage = Depends(get_review_storage),
):
    if len(arquivos) > MAX_PHOTOS_PER_REVIEW:
        raise HTTPException(status_code=422, detail="Cada avaliação pode ter no máximo 3 fotos")
    intencao, ja_avaliou = await _obter_elegibilidade(db, profile.id, intencao_id=intencao_id)
    if ja_avaliou:
        raise HTTPException(status_code=409, detail="Você já avaliou esta compra")
    if intencao is None:
        raise HTTPException(status_code=403, detail="É necessária uma compra validada para avaliar esta loja")

    validated = [await _validate_image(arquivo) for arquivo in arquivos]
    avaliacao_id = uuid.uuid4()
    uploaded: list[str] = []
    fotos: list[AvaliacaoFoto] = []
    try:
        for content, content_type, extension in validated:
            foto_id = uuid.uuid4()
            object_path = f"{profile.id}/{avaliacao_id}/{foto_id}.{extension}"
            url = await storage.upload(object_path, content, content_type)
            uploaded.append(object_path)
            fotos.append(AvaliacaoFoto(id=foto_id, avaliacao_id=avaliacao_id, url=url, criado_em=datetime.now(UTC)))
        avaliacao = Avaliacao(
            id=avaliacao_id, loja_id=intencao.loja_id, usuario_id=profile.id,
            intencao_id=intencao.id, nota=nota, comentario=comentario,
            foto_url="", criado_em=datetime.now(UTC),
        )
        db.add(avaliacao)
        for foto in fotos:
            db.add(foto)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        for path in uploaded:
            try:
                await storage.remove(path)
            except ReviewStorageError:
                logger.exception("Falha ao compensar upload: %s", path)
        raise HTTPException(status_code=409, detail="Você já avaliou esta compra")
    except (ReviewStorageError, SQLAlchemyError) as error:
        await db.rollback()
        for path in uploaded:
            try:
                await storage.remove(path)
            except ReviewStorageError:
                logger.exception("Falha ao compensar upload: %s", path)
        if isinstance(error, ReviewStorageError):
            raise HTTPException(status_code=502, detail=str(error))
        raise HTTPException(status_code=500, detail="Não foi possível publicar a avaliação")
    return ConsumerAvaliacaoOut(
        id=avaliacao.id, loja_id=avaliacao.loja_id, nota=avaliacao.nota,
        comentario=avaliacao.comentario, foto_url=avaliacao.foto_url,
        criado_em=avaliacao.criado_em, fotos=fotos,
    )


@router.patch("/{avaliacao_id}", response_model=ConsumerAvaliacaoOut)
async def atualizar_avaliacao(
    avaliacao_id: uuid.UUID,
    payload: ConsumerAvaliacaoUpdate,
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Avaliacao).where(
            Avaliacao.id == avaliacao_id,
            Avaliacao.usuario_id == profile.id,
        )
    )
    avaliacao = result.scalar_one_or_none()

    if avaliacao is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Avaliação não encontrada",
        )

    for campo, valor in payload.model_dump(exclude_unset=True).items():
        setattr(avaliacao, campo, valor)

    try:
        await db.commit()
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível atualizar a avaliação",
        )

    return avaliacao


@router.delete("/{avaliacao_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remover_avaliacao(
    avaliacao_id: uuid.UUID,
    profile: Profile = Depends(require_consumer),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Avaliacao).where(
            Avaliacao.id == avaliacao_id,
            Avaliacao.usuario_id == profile.id,
        )
    )
    avaliacao = result.scalar_one_or_none()

    if avaliacao is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Avaliação não encontrada",
        )

    try:
        await db.delete(avaliacao)
        await db.commit()
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Não foi possível remover a avaliação",
        )
