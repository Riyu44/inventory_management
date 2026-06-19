"""End-to-end API tests covering CRUD and business rules.

Runs against an in-memory SQLite database so no Postgres is required.
Run with:  cd backend && pytest -q
"""
import os

os.environ["DATABASE_URL"] = "sqlite://"  # in-memory; no file I/O needed

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

# Dedicated in-memory engine shared across the test session.
engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)


def test_product_crud_and_unique_sku():
    r = client.post("/products", json={"name": "Pen", "sku": "p-1", "price": 1.5, "quantity_in_stock": 100})
    assert r.status_code == 201
    assert r.json()["sku"] == "P-1"  # normalised to upper-case
    pid = r.json()["id"]

    # Duplicate SKU rejected.
    dup = client.post("/products", json={"name": "Pen2", "sku": "p-1", "price": 2, "quantity_in_stock": 5})
    assert dup.status_code == 409

    # Negative stock rejected by validation.
    neg = client.post("/products", json={"name": "Bad", "sku": "B-1", "price": 2, "quantity_in_stock": -1})
    assert neg.status_code == 422

    # Update + fetch.
    upd = client.put(f"/products/{pid}", json={"price": 2.0})
    assert upd.status_code == 200 and float(upd.json()["price"]) == 2.0
    assert client.get(f"/products/{pid}").status_code == 200

    # Delete.
    assert client.delete(f"/products/{pid}").status_code == 204
    assert client.get(f"/products/{pid}").status_code == 404


def test_customer_unique_email():
    r = client.post("/customers", json={"full_name": "A", "email": "a@x.com", "phone": "12345"})
    assert r.status_code == 201
    dup = client.post("/customers", json={"full_name": "B", "email": "a@x.com", "phone": "67890"})
    assert dup.status_code == 409
    bad = client.post("/customers", json={"full_name": "C", "email": "not-an-email", "phone": "12345"})
    assert bad.status_code == 422


def test_order_reduces_stock_and_computes_total():
    p = client.post("/products", json={"name": "Widget", "sku": "W-1", "price": 10, "quantity_in_stock": 5}).json()
    c = client.post("/customers", json={"full_name": "Cust", "email": "c@x.com", "phone": "12345"}).json()

    order = client.post("/orders", json={"customer_id": c["id"], "items": [{"product_id": p["id"], "quantity": 2}]})
    assert order.status_code == 201
    body = order.json()
    assert float(body["total_amount"]) == 20.0  # backend-computed

    # Stock reduced from 5 to 3.
    assert client.get(f"/products/{p['id']}").json()["quantity_in_stock"] == 3

    # Insufficient stock rejected.
    too_many = client.post("/orders", json={"customer_id": c["id"], "items": [{"product_id": p["id"], "quantity": 99}]})
    assert too_many.status_code == 409

    # Cancelling restocks.
    assert client.delete(f"/orders/{body['id']}").status_code == 204
    assert client.get(f"/products/{p['id']}").json()["quantity_in_stock"] == 5


def test_dashboard_stats():
    client.post("/products", json={"name": "Low", "sku": "L-1", "price": 5, "quantity_in_stock": 2})
    stats = client.get("/dashboard").json()
    assert stats["total_products"] == 1
    assert stats["low_stock_count"] == 1
