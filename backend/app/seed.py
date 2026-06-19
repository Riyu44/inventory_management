"""Optional seed script: populates demo data. Run with `python -m app.seed`."""
from .database import Base, SessionLocal, engine
from . import models


def run():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(models.Product).count() > 0:
            print("Data already present, skipping seed.")
            return

        products = [
            models.Product(name="Wireless Mouse", sku="WM-001", price=24.99, quantity_in_stock=120),
            models.Product(name="Mechanical Keyboard", sku="KB-002", price=79.50, quantity_in_stock=8),
            models.Product(name="USB-C Hub", sku="HUB-003", price=39.00, quantity_in_stock=45),
            models.Product(name="27\" Monitor", sku="MON-004", price=219.00, quantity_in_stock=5),
            models.Product(name="Laptop Stand", sku="LS-005", price=32.25, quantity_in_stock=60),
        ]
        customers = [
            models.Customer(full_name="Asha Verma", email="asha@example.com", phone="+91 90000 11111"),
            models.Customer(full_name="John Carter", email="john@example.com", phone="+1 415 555 0199"),
        ]
        db.add_all(products + customers)
        db.commit()
        print("Seeded demo products and customers.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
