from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import require_lojista
from ..config.database import get_db
from ..models import Profile
from ..schemas import ConsumerCatalogoOut
from ..services.catalogo import montar_catalogo_publico

router = APIRouter(prefix="/lojista/catalogo", tags=["lojista - catálogo"])


@router.get("", response_model=ConsumerCatalogoOut)
async def consultar_catalogo_lojista(
    db: AsyncSession = Depends(get_db),
    _lojista: Profile = Depends(require_lojista),
):
    return await montar_catalogo_publico(db)
