from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import require_consumer
from ..config.database import get_db
from ..models import Profile
from ..schemas import ConsumerCatalogoOut
from ..services.catalogo import montar_catalogo_publico

router = APIRouter(
    prefix="/consumidor/catalogo",
    tags=["consumidor - catálogo"],
)


@router.get("", response_model=ConsumerCatalogoOut)
async def consultar_catalogo(
    db: AsyncSession = Depends(get_db),
    _consumer: Profile = Depends(require_consumer),
):
    return await montar_catalogo_publico(db)
