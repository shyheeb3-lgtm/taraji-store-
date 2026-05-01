# app/api/endpoints/settings.py
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone

from app.core.permissions import require_admin, require_operator
from app.core.db import db

router = APIRouter()

# Clé MongoDB pour stocker les paramètres globaux de l'application
SETTINGS_ID = "app_settings"

# ── Modèles ───────────────────────────────────────────────────────────────────

class ApiKeysUpdate(BaseModel):
    """Clés API tierces configurables depuis l'interface admin."""
    groq_api_key:   Optional[str] = None
    apify_token:    Optional[str] = None
    gmail_token:    Optional[str] = None

class ApiKeysResponse(BaseModel):
    """Réponse masquant partiellement les clés pour la sécurité."""
    groq_api_key:  Optional[str] = None
    apify_token:   Optional[str] = None
    gmail_token:   Optional[str] = None
    updated_at:    Optional[str] = None

# ── Helpers ───────────────────────────────────────────────────────────────────

def mask(value: Optional[str]) -> Optional[str]:
    """Masque une clé API — affiche seulement les 6 premiers et 4 derniers caractères."""
    if not value or len(value) < 12:
        return value
    return value[:6] + "•" * (len(value) - 10) + value[-4:]

async def get_settings_doc() -> dict:
    """Récupère le document de paramètres depuis MongoDB."""
    doc = await db.db.settings.find_one({"_id": SETTINGS_ID})
    return doc or {}

# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/settings/api-keys", response_model=ApiKeysResponse)
async def get_api_keys(_=Depends(require_operator)):
    """Retourne les clés API configurées (masquées) — accessible à tous les utilisateurs connectés."""
    doc = await get_settings_doc()
    return ApiKeysResponse(
        groq_api_key = mask(doc.get("groq_api_key")),
        apify_token  = mask(doc.get("apify_token")),
        gmail_token  = mask(doc.get("gmail_token")),
        updated_at   = str(doc.get("updated_at", "")),
    )

@router.put("/settings/api-keys")
async def update_api_keys(data: ApiKeysUpdate, _=Depends(require_admin)):
    """Met à jour les clés API — réservé aux admins."""
    update = {k: v for k, v in data.dict().items() if v is not None and v.strip() != ""}
    if not update:
        raise HTTPException(400, detail="Aucune clé fournie")

    update["updated_at"] = datetime.now(timezone.utc).isoformat()

    await db.db.settings.update_one(
        {"_id": SETTINGS_ID},
        {"$set": update},
        upsert=True
    )
    return {"success": True, "message": f"{len(update) - 1} clé(s) mise(s) à jour"}

@router.get("/settings/api-keys/raw")
async def get_api_keys_raw(_=Depends(require_admin)):
    """Retourne les clés API en clair — réservé aux admins (pour pré-remplir les formulaires)."""
    doc = await get_settings_doc()
    return {
        "groq_api_key": doc.get("groq_api_key", ""),
        "apify_token":  doc.get("apify_token",  ""),
        "gmail_token":  doc.get("gmail_token",  ""),
    }
