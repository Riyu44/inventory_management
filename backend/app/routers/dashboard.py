"""Dashboard summary endpoint."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models, schemas
from ..config import get_settings
from ..database import get_db

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=schemas.DashboardStats)
def dashboard(db: Session = Depends(get_db)):
    settings = get_settings()
    threshold = settings.low_stock_threshold

    low_stock = (
        db.query(models.Product)
        .filter(models.Product.quantity_in_stock <= threshold)
        .order_by(models.Product.quantity_in_stock.asc())
        .all()
    )

    return {
        "total_products": db.query(models.Product).count(),
        "total_customers": db.query(models.Customer).count(),
        "total_orders": db.query(models.Order).count(),
        "low_stock_count": len(low_stock),
        "low_stock_threshold": threshold,
        "low_stock_products": low_stock,
    }
