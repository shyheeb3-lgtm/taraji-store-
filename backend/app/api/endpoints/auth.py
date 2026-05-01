# app/api/endpoints/auth.py
from fastapi import APIRouter, HTTPException, Depends, Request, Response
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from datetime import datetime, timezone, timedelta
from typing import Dict, Any
from bson import ObjectId

from app.models.user import UserCreate, UserResponse, UserLogin, TokenResponse, UserUpdate

# Schéma minimal pour le changement de mot de passe
from pydantic import BaseModel
class PasswordChange(BaseModel):
    password: str

from app.core.security import get_password_hash, verify_password, create_access_token, decode_token
from app.core.config import settings
from app.core.db import db
from app.core.utils import token_from_request

router        = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token", auto_error=False)

# ── Rate limiter in-memory (pas de Redis requis) ──────────────────────────────

from collections import defaultdict
from time import time as _time

_in_memory_hits: dict = defaultdict(list)   # ip -> [timestamps]

async def _rate_limit_login(request: Request):
    """10 tentatives / 60 s par IP — compteur en mémoire."""
    ip  = request.client.host if request.client else "unknown"
    now = _time()
    window = [t for t in _in_memory_hits[ip] if now - t < 60]
    if len(window) >= 10:
        raise HTTPException(status_code=429, detail="Trop de tentatives, réessayez dans 60 secondes")
    window.append(now)
    _in_memory_hits[ip] = window

# ── Helpers internes (importés par permissions.py et admin.py) ────────────────

async def get_user_doc(username: str):
    """Récupère un document utilisateur depuis MongoDB par nom d'utilisateur."""
    return await db.db.users.find_one({"username": username})

async def get_current_user(request: Request) -> Dict[str, Any]:
    """Décode le token JWT (cookie ou Bearer) et retourne l'utilisateur correspondant."""
    token = token_from_request(request)
    if not token:
        return None
    payload = decode_token(token)
    if not payload:
        return None
    return await get_user_doc(payload.get("sub"))

async def get_current_active_user(user: Dict = Depends(get_current_user)) -> Dict[str, Any]:
    """Vérifie que l'utilisateur est actif — lève 401 sinon."""
    if not user or not user.get("is_active"):
        raise HTTPException(status_code=401, detail="Utilisateur inactif ou non authentifié")
    return user

# ── Helper : pose du cookie httpOnly ─────────────────────────────────────────

def _set_auth_cookie(response: Response, token: str) -> None:
    """Pose le token JWT dans un cookie httpOnly (inaccessible au JS)."""
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=token,
        httponly=True,                             # inaccessible au JavaScript
        secure=settings.COOKIE_SECURE,            # True en prod HTTPS
        samesite="lax",                            # protection CSRF basique
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

# ── Authentification (publique) ───────────────────────────────────────────────

@router.post("/register", response_model=UserResponse, status_code=201)
async def register(user: UserCreate, current_user: Dict = Depends(get_current_active_user)):
    """Crée un compte utilisateur — réservé aux admins."""
    if current_user.get("role") != "admin":
        raise HTTPException(403, detail="Création de compte réservée aux admins")
    if await db.db.users.find_one({"$or": [{"username": user.username}, {"email": user.email}]}):
        raise HTTPException(400, detail="Nom d'utilisateur ou email déjà utilisé")

    now     = datetime.now(timezone.utc)
    user_id = str(ObjectId())
    doc     = {
        "_id":             user_id,
        **user.dict(exclude={"password"}),
        "full_name":       user.full_name,
        "hashed_password": get_password_hash(user.password),
        "is_active":       True,
        "created_at":      now,
        "updated_at":      now,
        "last_login":      None,
    }
    await db.db.users.insert_one(doc)
    return {**doc, "id": user_id}

@router.post("/login", response_model=TokenResponse,
             dependencies=[Depends(_rate_limit_login)])
async def login(user_login: UserLogin, response: Response):
    """
    Authentifie un utilisateur, pose un cookie httpOnly et retourne un token JWT.
    Rate limit : 10 tentatives / minute par IP.
    """
    user = await get_user_doc(user_login.username)
    if not user or not verify_password(user_login.password, user["hashed_password"]):
        raise HTTPException(401, detail="Identifiants invalides")

    await db.db.users.update_one(
        {"username": user_login.username},
        {"$set": {"last_login": datetime.now(timezone.utc)}}
    )

    token = create_access_token({"sub": user["username"], "role": user["role"]})
    _set_auth_cookie(response, token)
    return TokenResponse(access_token=token, role=user["role"], username=user["username"])

@router.post("/token", response_model=TokenResponse,
             dependencies=[Depends(_rate_limit_login)])
async def login_form(response: Response, form_data: OAuth2PasswordRequestForm = Depends()):
    """Point d'entrée OAuth2 compatible avec Swagger UI (rate limité)."""
    return await login(UserLogin(username=form_data.username, password=form_data.password), response)

@router.get("/user-role")
async def get_user_role(username: str):
    """Retourne le rôle d'un utilisateur par nom d'utilisateur (public)."""
    user = await get_user_doc(username)
    if not user:
        raise HTTPException(404, detail="Utilisateur introuvable")
    return {"role": user.get("role", "operator")}

@router.post("/logout")
async def logout(response: Response):
    """Supprime le cookie httpOnly côté serveur."""
    response.delete_cookie(key=settings.COOKIE_NAME, path="/")
    return {"message": "Déconnecté"}

# ── Profil et gestion des utilisateurs ───────────────────────────────────────

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: Dict = Depends(get_current_active_user)):
    """Retourne les informations de l'utilisateur actuellement connecté."""
    return {**current_user, "id": str(current_user["_id"])}

@router.get("/users")
async def get_users(current_user: Dict = Depends(get_current_active_user)):
    """Liste tous les utilisateurs — réservé aux admins."""
    if current_user.get("role") != "admin":
        raise HTTPException(403, detail="Accès réservé aux admins")
    users = await db.db.users.find({}, {"hashed_password": 0}).to_list(200)
    return {"users": [{**u, "id": str(u["_id"])} for u in users]}

@router.put("/users/{username}")
async def update_user(username: str, data: UserUpdate, current_user: Dict = Depends(get_current_active_user)):
    """Met à jour un utilisateur — réservé aux admins."""
    if current_user.get("role") != "admin":
        raise HTTPException(403, detail="Accès réservé aux admins")
    update = {k: v for k, v in data.dict(exclude_unset=True).items() if v is not None}
    if "name" in update:
        update["full_name"] = update.pop("name")
    if "password" in update:
        update["hashed_password"] = get_password_hash(update.pop("password"))
    update["updated_at"] = datetime.now(timezone.utc)
    result = await db.db.users.update_one({"username": username}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(404, detail="Utilisateur introuvable")
    updated = await db.db.users.find_one({"username": username}, {"hashed_password": 0})
    return {**updated, "id": str(updated["_id"])}

@router.delete("/users/{username}")
async def delete_user(username: str, current_user: Dict = Depends(get_current_active_user)):
    """Supprime un utilisateur — réservé aux admins."""
    if current_user.get("role") != "admin":
        raise HTTPException(403, detail="Accès réservé aux admins")
    if username == current_user["username"]:
        raise HTTPException(400, detail="Impossible de supprimer son propre compte")
    result = await db.db.users.delete_one({"username": username})
    if result.deleted_count == 0:
        raise HTTPException(404, detail="Utilisateur introuvable")
    return {"message": "Utilisateur supprimé"}

@router.put("/users/{username}/password")
async def change_password(username: str, data: PasswordChange, current_user: Dict = Depends(get_current_active_user)):
    """Permet à un utilisateur de changer son propre mot de passe."""
    if current_user["username"] != username and current_user.get("role") != "admin":
        raise HTTPException(403, detail="Accès refusé")
    if len(data.password) < 6:
        raise HTTPException(400, detail="Le mot de passe doit contenir au moins 6 caractères")
    await db.db.users.update_one(
        {"username": username},
        {"$set": {"hashed_password": get_password_hash(data.password), "updated_at": datetime.now(timezone.utc)}}
    )
    return {"message": "Mot de passe mis à jour"}

@router.get("/users/{username}/stats")
async def get_user_stats(username: str, current_user: Dict = Depends(get_current_active_user)):
    """
    Statistiques d'activité d'un opérateur.
    Accessible par l'opérateur lui-même ou par un admin.
    """
    if current_user["username"] != username and current_user.get("role") != "admin":
        raise HTTPException(403, detail="Accès refusé")

    user = await db.db.users.find_one({"username": username}, {"hashed_password": 0})
    if not user:
        raise HTTPException(404, detail="Utilisateur introuvable")

    imported = await db.db.comments.count_documents({"imported_by": username})
    analyzed = await db.db.comments.count_documents({"analyzed_by": username})
    reviewed = await db.db.comments.count_documents({"reviewed_by": username})

    by_source = {
        src: await db.db.comments.count_documents({"imported_by": username, "source": src})
        for src in ("facebook", "instagram", "tiktok")
    }

    by_sentiment = {
        s: await db.db.comments.count_documents({"analyzed_by": username, "sentiment": s})
        for s in ("positive", "negative", "neutral")
    }

    recent_imports  = await db.db.comments.find({"imported_by": username}).sort("imported_at", -1).limit(5).to_list(5)
    recent_analyzed = await db.db.comments.find({"analyzed_by": username}).sort("analyzed_at", -1).limit(5).to_list(5)

    return {
        "username":   username,
        "role":       user.get("role"),
        "is_active":  user.get("is_active"),
        "last_login": user.get("last_login"),
        "activity": {
            "comments_imported": imported,
            "comments_analyzed": analyzed,
            "comments_reviewed": reviewed,
            "total_actions":     imported + analyzed + reviewed,
        },
        "by_source":    by_source,
        "by_sentiment": by_sentiment,
        "recent_imports": [
            {"id": str(c["_id"]), "text": c.get("text", "")[:80], "source": c.get("source"), "imported_at": c.get("imported_at")}
            for c in recent_imports
        ],
        "recent_analyzed": [
            {"id": str(c["_id"]), "text": c.get("text", "")[:80], "sentiment": c.get("sentiment"), "classification": c.get("classification"), "analyzed_at": c.get("analyzed_at")}
            for c in recent_analyzed
        ],
    }

