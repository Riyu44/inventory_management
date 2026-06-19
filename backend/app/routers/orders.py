"""Order endpoints with inventory and pricing business logic."""
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/orders", tags=["orders"])


def _serialize_order(order: models.Order) -> dict:
    """Flatten ORM relationships into the response shape."""
    return {
        "id": order.id,
        "customer_id": order.customer_id,
        "total_amount": float(order.total_amount),
        "created_at": order.created_at,
        "customer_name": order.customer.full_name if order.customer else None,
        "items": [
            {
                "id": it.id,
                "product_id": it.product_id,
                "quantity": it.quantity,
                "unit_price": float(it.unit_price),
                "product_name": it.product.name if it.product else None,
            }
            for it in order.items
        ],
    }


@router.post("", response_model=schemas.OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(payload: schemas.OrderCreate, db: Session = Depends(get_db)):
    # 1. Validate customer exists.
    customer = db.get(models.Customer, payload.customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found.")

    # 2. Merge duplicate product lines and validate each product.
    merged: dict[int, int] = {}
    for item in payload.items:
        merged[item.product_id] = merged.get(item.product_id, 0) + item.quantity

    total = Decimal("0")
    order_items: list[models.OrderItem] = []

    for product_id, qty in merged.items():
        product = db.get(models.Product, product_id)
        if not product:
            raise HTTPException(
                status_code=404, detail=f"Product {product_id} not found."
            )
        # 3. Reject if inventory is insufficient.
        if product.quantity_in_stock < qty:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Insufficient stock for '{product.name}': "
                    f"requested {qty}, available {product.quantity_in_stock}."
                ),
            )
        line_total = Decimal(str(product.price)) * qty
        total += line_total
        order_items.append(
            models.OrderItem(
                product_id=product.id, quantity=qty, unit_price=product.price
            )
        )
        # 4. Reduce available stock.
        product.quantity_in_stock -= qty

    # 5. Backend computes the total automatically.
    order = models.Order(customer_id=customer.id, total_amount=total, items=order_items)
    db.add(order)
    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.get("", response_model=list[schemas.OrderOut])
def list_orders(db: Session = Depends(get_db)):
    orders = db.query(models.Order).order_by(models.Order.id.desc()).all()
    return [_serialize_order(o) for o in orders]


@router.get("/{order_id}", response_model=schemas.OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = db.get(models.Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    return _serialize_order(order)


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_order(order_id: int, db: Session = Depends(get_db)):
    order = db.get(models.Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    # Cancelling an order restocks the products.
    for item in order.items:
        product = db.get(models.Product, item.product_id)
        if product:
            product.quantity_in_stock += item.quantity
    db.delete(order)
    db.commit()
    return None
