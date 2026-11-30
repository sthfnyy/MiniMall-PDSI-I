from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import require_admin
from ..config.database import get_db
from ..models import Profile
from ..schemas import ConsumerCatalogoOut
from ..services.catalogo import montar_catalogo_publico

router = APIRouter(prefix="/admin/catalogo", tags=["admin - catálogo"])


@router.get("", response_model=ConsumerCatalogoOut)
async def consultar_catalogo_admin(
    db: AsyncSession = Depends(get_db),
    _admin: Profile = Depends(require_admin),
):
    return await montar_catalogo_publico(db)
