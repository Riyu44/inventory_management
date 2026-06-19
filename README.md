# Inventory & Order Management System

A production-ready, fully containerized full-stack application for managing **products, customers, orders, and inventory**. Built with FastAPI, React, and PostgreSQL, orchestrated with Docker Compose, and deployable to free hosting platforms.

---

## Tech Stack

| Layer            | Technology                          |
|------------------|-------------------------------------|
| Frontend         | React 18 (JavaScript) + Vite        |
| Backend API      | Python 3.12 + FastAPI               |
| Database         | PostgreSQL 16                        |
| ORM / Validation | SQLAlchemy 2 + Pydantic v2          |
| Web server (FE)  | Nginx (multi-stage build)           |
| Containerization | Docker + Docker Compose             |

---

## Architecture

```
┌──────────────┐      HTTP/JSON      ┌──────────────┐      SQL      ┌──────────────┐
│   Frontend   │  ───────────────▶   │   Backend    │  ─────────▶   │  PostgreSQL  │
│ React + Nginx│                     │   FastAPI    │               │   (volume)   │
│  :5173 → :80 │  ◀───────────────   │    :8000     │  ◀─────────   │    :5432     │
└──────────────┘                     └──────────────┘               └──────────────┘
```

---

## Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, global error handler
│   │   ├── config.py          # Env-based settings (no hardcoded secrets)
│   │   ├── database.py        # Engine + session + get_db dependency
│   │   ├── models.py          # SQLAlchemy ORM models
│   │   ├── schemas.py         # Pydantic request/response + validation
│   │   ├── seed.py            # Optional demo data seeder
│   │   └── routers/           # products, customers, orders, dashboard
│   ├── tests/test_api.py      # Pytest suite (CRUD + business rules)
│   ├── Dockerfile             # Slim, non-root production image
│   ├── .dockerignore
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api.js             # Central API client w/ error handling
│   │   ├── App.jsx            # Layout + routing
│   │   ├── components/        # Modal, Toast (state mgmt via context)
│   │   └── pages/             # Dashboard, Products, Customers, Orders
│   ├── Dockerfile             # Build (node) + serve (nginx) stages
│   ├── nginx.conf             # SPA fallback routing
│   ├── vercel.json            # Vercel deploy config
│   ├── netlify.toml           # Netlify deploy config (alternative)
│   ├── .dockerignore
│   └── .env.example
├── docker-compose.yml         # 3 services + named pgdata volume
├── render.yaml                # Render Blueprint (backend + managed PG)
├── .env.example               # Root env consumed by docker-compose
└── .gitignore
```

---

## Quick Start (Docker Compose — recommended)

Requires Docker Desktop.

```bash
# 1. Clone and enter the repo
git clone <your-repo-url> && cd <repo>

# 2. Create your env file from the template (set a real DB password)
cp .env.example .env

# 3. Build and start all three services
docker compose up --build
```

Then open:

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:8000
- **Interactive API docs (Swagger):** http://localhost:8000/docs

To stop: `docker compose down` (add `-v` to also wipe the database volume).

### Seed demo data (optional)

```bash
docker compose exec backend python -m app.seed
```

---

## Local Development (without Docker)

**Backend**
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# Uses a local SQLite file by default if DATABASE_URL is unset:
uvicorn app.main:app --reload
```

**Frontend**
```bash
cd frontend
npm install
cp .env.example .env        # ensure VITE_API_BASE_URL=http://localhost:8000
npm run dev
```

---

## Environment Variables

| Variable              | Used by        | Description                                        |
|-----------------------|----------------|----------------------------------------------------|
| `POSTGRES_USER`       | compose / db   | Database username                                  |
| `POSTGRES_PASSWORD`   | compose / db   | Database password (**never commit**)               |
| `POSTGRES_DB`         | compose / db   | Database name                                      |
| `DATABASE_URL`        | backend        | Full DB URL (compose builds it from the above)     |
| `CORS_ORIGINS`        | backend        | Comma-separated allowed origins (frontend URL)     |
| `LOW_STOCK_THRESHOLD` | backend        | Stock level at/below which a product is "low"      |
| `VITE_API_BASE_URL`   | frontend (build) | Backend URL the browser calls                    |

Credentials are **never hardcoded** — all are injected via environment.

---

## API Reference

Base URL: `http://localhost:8000`

### Products
| Method | Path             | Description            |
|--------|------------------|------------------------|
| POST   | `/products`      | Create a product       |
| GET    | `/products`      | List all products      |
| GET    | `/products/{id}` | Get one product        |
| PUT    | `/products/{id}` | Update a product       |
| DELETE | `/products/{id}` | Delete a product       |

### Customers
| Method | Path              | Description           |
|--------|-------------------|-----------------------|
| POST   | `/customers`      | Create a customer     |
| GET    | `/customers`      | List all customers    |
| GET    | `/customers/{id}` | Get one customer      |
| DELETE | `/customers/{id}` | Delete a customer     |

### Orders
| Method | Path           | Description                    |
|--------|----------------|--------------------------------|
| POST   | `/orders`      | Create an order (multi-item)   |
| GET    | `/orders`      | List all orders                |
| GET    | `/orders/{id}` | Get order details              |
| DELETE | `/orders/{id}` | Cancel an order (restocks)     |

### Dashboard
| Method | Path         | Description                                   |
|--------|--------------|-----------------------------------------------|
| GET    | `/dashboard` | Totals + low-stock summary                    |

**Example: create an order**
```bash
curl -X POST http://localhost:8000/orders \
  -H "Content-Type: application/json" \
  -d '{"customer_id": 1, "items": [{"product_id": 1, "quantity": 2}, {"product_id": 3, "quantity": 1}]}'
```

---

## Business Rules (enforced server-side)

- Product SKU is **unique** (normalised to uppercase) → `409` on conflict.
- Customer email is **unique** and format-validated → `409` / `422`.
- Product quantity **cannot be negative** → `422` on invalid input.
- Orders are **rejected if stock is insufficient** → `409`.
- Creating an order **automatically reduces stock**; cancelling an order **restores it**.
- **Total amount is computed by the backend** from current product prices (unit price is snapshotted on each order item).
- Consistent HTTP status codes: `201` create, `204` delete, `404` not found, `409` conflict, `422` validation, `500` handled gracefully.

---

## Testing

```bash
cd backend
pytest -q
```

The suite runs against an in-memory SQLite DB and covers product/customer CRUD, unique constraints, negative-stock rejection, stock reduction & restock, automatic total calculation, insufficient-stock rejection, and the dashboard aggregation.

---

## Docker Hub — publishing the backend image

```bash
# Build (tag with your Docker Hub username)
docker build -t <dockerhub-username>/inventory-backend:latest ./backend

# Log in and push
docker login
docker push <dockerhub-username>/inventory-backend:latest
```

Image link to submit: `https://hub.docker.com/r/<dockerhub-username>/inventory-backend`

---

## Deployment

### Backend → Render (free)

1. Push this repo to GitHub.
2. In Render: **New + → Blueprint**, select the repo. Render reads `render.yaml` and provisions the **Docker web service** plus a **free managed PostgreSQL** database (`DATABASE_URL` is wired automatically).
3. After the frontend is deployed, set the backend env var `CORS_ORIGINS` to your frontend URL (e.g. `https://your-app.vercel.app`) and redeploy.
4. Verify: open `https://<your-api>.onrender.com/health` → `{"status":"healthy"}`.

> Alternative: **Railway** — create a project from the repo, add a PostgreSQL plugin, point the service at `backend/Dockerfile`, and set the same env vars. **Fly.io** — `fly launch` inside `backend/` and attach a Postgres app.

### Frontend → Vercel (free)

1. In Vercel: **Add New → Project**, import the repo, set **Root Directory = `frontend`**.
2. Add environment variable `VITE_API_BASE_URL` = your live backend URL (e.g. `https://inventory-api.onrender.com`).
3. Deploy. Vercel uses `frontend/vercel.json` (Vite preset + SPA rewrites).

> Alternative: **Netlify** — "Import from Git", base directory `frontend`; `netlify.toml` handles build + SPA redirects. Set `VITE_API_BASE_URL` in site env vars.

### Post-deploy checklist
- [ ] Backend `/health` returns healthy.
- [ ] `CORS_ORIGINS` on the backend includes the live frontend URL.
- [ ] `VITE_API_BASE_URL` on the frontend points at the live backend URL.
- [ ] Create a product, customer, and order through the live frontend.

---

## Submission Deliverables

- **GitHub repo:** frontend + backend (this repository).
- **Docker Hub image:** `https://hub.docker.com/r/<dockerhub-username>/inventory-backend`
- **Live frontend URL:** `https://<your-app>.vercel.app`
- **Live backend API URL:** `https://<your-api>.onrender.com` (docs at `/docs`)
