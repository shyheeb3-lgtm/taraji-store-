# app/api/endpoints/superadmin.py
#
# Gate isolé pour le superadmin — complètement séparé du flux login normal.
# URL : /superadmin/login  (POST)
#
# Le superadmin peut :
#   - Voir tous les utilisateurs (admins + opérateurs)
#   - Créer / supprimer des comptes admin
#   - Activer / désactiver n'importe quel compte
#
from fastapi import APIRouter, HTTPException, Depends, Request, Response
from datetime import datetime, timezone
from typing import Dict, Any
from bson import ObjectId

from app.models.user import UserCreate, UserRole, UserLogin, TokenResponse
from app.core.security import verify_password, get_password_hash, create_access_token, decode_token
from app.core.config import settings
from app.core.db import db
from app.core.utils import token_from_request

router = APIRouter()

# ── Helpers ───────────────────────────────────────────────────────────────────

async def get_superadmin_user(request: Request) -> Dict[str, Any]:
    """Dépendance — vérifie que le token appartient bien à un superadmin."""
    token = token_from_request(request)
    if not token:
        raise HTTPException(401, detail="Non authentifié")
    payload = decode_token(token)
    if not payload:
        raise HTTPException(401, detail="Token invalide ou expiré")
    user = await db.db.users.find_one({"username": payload.get("sub")})
    if not user or user.get("role") != UserRole.SUPERADMIN:
        raise HTTPException(403, detail="Accès réservé au superadmin")
    if not user.get("is_active"):
        raise HTTPException(401, detail="Compte désactivé")
    return user

def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

# ── Authentification superadmin ───────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
async def superadmin_login(credentials: UserLogin, response: Response):
    """
    Gate de connexion isolé pour le superadmin.
    Rejette tout compte qui n'a pas le rôle 'superadmin'.
    """
    user = await db.db.users.find_one({"username": credentials.username})

    # Même message générique pour username inconnu ou mauvais mot de passe
    if not user or not verify_password(credentials.password, user["hashed_password"]):
        raise HTTPException(401, detail="Identifiants invalides")

    if user.get("role") != UserRole.SUPERADMIN:
        raise HTTPException(403, detail="Accès réservé au superadmin")

    if not user.get("is_active"):
        raise HTTPException(401, detail="Compte désactivé")

    await db.db.users.update_one(
        {"username": credentials.username},
        {"$set": {"last_login": datetime.now(timezone.utc)}}
    )

    token = create_access_token({"sub": user["username"], "role": user["role"]})
    _set_cookie(response, token)
    return TokenResponse(access_token=token, role=user["role"], username=user["username"])

@router.post("/logout")
async def superadmin_logout(response: Response):
    response.delete_cookie(key=settings.COOKIE_NAME, path="/")
    return {"message": "Déconnecté"}

# ── Vue globale : tous les utilisateurs ──────────────────────────────────────

@router.get("/users")
async def list_all_users(_: Dict = Depends(get_superadmin_user)):
    """Retourne tous les utilisateurs (superadmin, admin, operator)."""
    users = await db.db.users.find({}, {"hashed_password": 0}).to_list(500)
    return {
        "total": len(users),
        "users": [{**u, "id": str(u["_id"])} for u in users],
    }

# ── Gestion des comptes admin ─────────────────────────────────────────────────

@router.post("/admins", status_code=201)
async def create_admin(user: UserCreate, _: Dict = Depends(get_superadmin_user)):
    """Crée un nouveau compte admin — réservé au superadmin."""
    if await db.db.users.find_one({"$or": [{"username": user.username}, {"email": user.email}]}):
        raise HTTPException(400, detail="Nom d'utilisateur ou email déjà utilisé")

    now     = datetime.now(timezone.utc)
    user_id = str(ObjectId())
    doc     = {
        "_id":             user_id,
        "username":        user.username,
        "email":           user.email,
        "full_name":       user.full_name,
        "role":            UserRole.ADMIN,   # forcé à admin
        "hashed_password": get_password_hash(user.password),
        "is_active":       True,
        "created_at":      now,
        "updated_at":      now,
        "last_login":      None,
    }
    await db.db.users.insert_one(doc)
    return {**{k: v for k, v in doc.items() if k != "hashed_password"}, "id": user_id}

@router.delete("/admins/{username}")
async def delete_admin(username: str, current: Dict = Depends(get_superadmin_user)):
    """Supprime un compte admin — réservé au superadmin."""
    user = await db.db.users.find_one({"username": username})
    if not user:
        raise HTTPException(404, detail="Utilisateur introuvable")
    if user.get("role") == UserRole.SUPERADMIN:
        raise HTTPException(400, detail="Impossible de supprimer le superadmin")
    await db.db.users.delete_one({"username": username})
    return {"message": f"Compte '{username}' supprimé"}

@router.patch("/users/{username}/toggle")
async def toggle_any_user(username: str, _: Dict = Depends(get_superadmin_user)):
    """Active ou désactive n'importe quel compte (sauf le superadmin lui-même)."""
    user = await db.db.users.find_one({"username": username})
    if not user:
        raise HTTPException(404, detail="Utilisateur introuvable")
    if user.get("role") == UserRole.SUPERADMIN:
        raise HTTPException(400, detail="Impossible de désactiver le superadmin")
    new_val = not user.get("is_active", True)
    await db.db.users.update_one(
        {"username": username},
        {"$set": {"is_active": new_val, "updated_at": datetime.now(timezone.utc)}}
    )
    return {"username": username, "is_active": new_val}
