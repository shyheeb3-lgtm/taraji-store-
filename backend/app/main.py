# app/main.py
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.db import connect_to_mongo, close_mongo_connection
from app.api.endpoints import auth, comments, scraping, analysis, admin, settings as settings_router, rules, prompts, superadmin, products, qa


# ── Cycle de vie : MongoDB ────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    # Auto-import QA answers from JSON on startup
    from app.api.endpoints.qa import import_from_json
    await import_from_json("system")
    yield
    await close_mongo_connection()


# ── Application ────────────────────────────────────────────────────────────────

app = FastAPI(title="Taraji Store API", version="1.0.0", lifespan=lifespan)


# ── CORS restreint aux origines définies dans .env ────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,   # liste venant de ALLOWED_ORIGINS dans .env
    allow_credentials=True,                # requis pour envoyer/recevoir des cookies
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


# ── Middleware : sécurité HTTP (headers de base) ──────────────────────────────

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"]  = "nosniff"
    response.headers["X-Frame-Options"]         = "DENY"
    response.headers["Referrer-Policy"]         = "strict-origin-when-cross-origin"
    # En prod (HTTPS), décommentez la ligne suivante :
    # response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# ── Routeurs ──────────────────────────────────────────────────────────────────

app.include_router(auth.router,            prefix="/api/auth",       tags=["Auth"])
app.include_router(superadmin.router,      prefix="/api/superadmin", tags=["Superadmin"])
app.include_router(admin.router,           prefix="/api/admin",      tags=["Admin"])
app.include_router(comments.router,        prefix="/api",       tags=["Comments"])
app.include_router(scraping.router,        prefix="/api",       tags=["Scraping"])
app.include_router(analysis.router,        prefix="/api",       tags=["Analysis"])
app.include_router(settings_router.router, prefix="/api",       tags=["Settings"])
app.include_router(rules.router,           prefix="/api",       tags=["Rules"])
app.include_router(prompts.router,         prefix="/api",       tags=["Prompts"])
app.include_router(products.router,        prefix="/api",       tags=["Products"])
app.include_router(qa.router,              prefix="/api",       tags=["QA"])


# ── Santé ─────────────────────────────────────────────────────────────────────

@app.get("/")
async def root():
    return {"message": "Taraji Store API is running", "version": "1.0.0"}
