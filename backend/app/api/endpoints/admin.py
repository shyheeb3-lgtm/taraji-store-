# app/api/endpoints/admin.py
from fastapi import APIRouter, HTTPException, Depends
from datetime import datetime, timezone
from typing import Dict
from bson import ObjectId

from app.models.user import UserCreate, UserUpdate, UserResponse
from app.core.security import get_password_hash
from app.core.permissions import require_admin
from app.core.db import db

router = APIRouter()

# ── Helpers ───────────────────────────────────────────────────────────────────

def serialize_user(u: dict) -> dict:
    """Convertit un document utilisateur MongoDB en dict sérialisable."""
    return {**{k: v for k, v in u.items() if k != "hashed_password"}, "id": str(u["_id"])}

async def get_operator_or_404(username: str) -> dict:
    """Récupère un opérateur par nom d'utilisateur ou lève 404."""
    user = await db.db.users.find_one({"username": username, "role": "operator"})
    if not user:
        raise HTTPException(404, detail="Opérateur introuvable")
    return user

# ── Gestion des opérateurs ────────────────────────────────────────────────────

@router.post("/operators", response_model=UserResponse, status_code=201)
async def create_operator(user: UserCreate, _: Dict = Depends(require_admin)):
    """Crée un nouveau compte opérateur — réservé aux admins."""
    if await db.db.users.find_one({"$or": [{"username": user.username}, {"email": user.email}]}):
        raise HTTPException(400, detail="Nom d'utilisateur ou email déjà utilisé")

    now     = datetime.now(timezone.utc)
    user_id = str(ObjectId())
    doc     = {
        "_id":             user_id,
        **user.dict(exclude={"password"}),
        "role":            "operator",   # forcé à operator peu importe ce qui est envoyé
        "hashed_password": get_password_hash(user.password),
        "is_active":       True,
        "created_at":      now,
        "updated_at":      now,
        "last_login":      None,
    }
    await db.db.users.insert_one(doc)
    return {**doc, "id": user_id}

@router.get("/operators")
async def list_operators(_: Dict = Depends(require_admin)):
    """Liste tous les opérateurs avec leurs statistiques d'activité."""
    operators = await db.db.users.find({"role": "operator"}).to_list(200)
    result    = []

    for op in operators:
        username = op["username"]
        # Statistiques d'activité de l'opérateur
        imported = await db.db.comments.count_documents({"imported_by": username})
        analyzed = await db.db.comments.count_documents({"analyzed_by": username})
        reviewed = await db.db.comments.count_documents({"reviewed_by": username})

        result.append({
            **serialize_user(op),
            "performance": {
                "comments_imported": imported,
                "comments_analyzed": analyzed,
                "comments_reviewed": reviewed,
                "total_actions":     imported + analyzed + reviewed,
            }
        })

    return {"total": len(result), "operators": result}

@router.get("/operators/{username}")
async def get_operator(username: str, _: Dict = Depends(require_admin)):
    """Retourne le profil complet et les performances d'un opérateur."""
    op = await get_operator_or_404(username)

    # Détail des commentaires traités par cet opérateur
    imported_comments = await db.db.comments.find({"imported_by": username}).sort("imported_at", -1).limit(10).to_list(10)
    analyzed_comments = await db.db.comments.find({"analyzed_by": username}).sort("analyzed_at", -1).limit(10).to_list(10)

    return {
        **serialize_user(op),
        "performance": {
            "comments_imported": await db.db.comments.count_documents({"imported_by": username}),
            "comments_analyzed": await db.db.comments.count_documents({"analyzed_by": username}),
            "comments_reviewed": await db.db.comments.count_documents({"reviewed_by": username}),
            "by_source": {
                src: await db.db.comments.count_documents({"imported_by": username, "source": src})
                for src in ("facebook", "instagram", "gmail")
            },
        },
        "recent_imports":  [{"id": str(c["_id"]), "text": c.get("text", "")[:80], "source": c.get("source"), "imported_at": c.get("imported_at")} for c in imported_comments],
        "recent_analyzed": [{"id": str(c["_id"]), "text": c.get("text", "")[:80], "sentiment": c.get("sentiment"), "analyzed_at": c.get("analyzed_at")} for c in analyzed_comments],
    }

@router.patch("/operators/{username}", response_model=UserResponse)
async def update_operator(username: str, data: UserUpdate, _: Dict = Depends(require_admin)):
    """Met à jour les informations d'un opérateur (rôle, statut, nom...)."""
    await get_operator_or_404(username)
    update = {k: v for k, v in data.dict(exclude_unset=True).items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc)
    await db.db.users.update_one({"username": username}, {"$set": update})
    updated = await db.db.users.find_one({"username": username})
    return {**serialize_user(updated), "id": str(updated["_id"])}

@router.patch("/operators/{username}/toggle")
async def toggle_operator(username: str, _: Dict = Depends(require_admin)):
    """Active ou désactive le compte d'un opérateur."""
    op      = await get_operator_or_404(username)
    new_val = not op.get("is_active", True)
    await db.db.users.update_one({"username": username}, {"$set": {"is_active": new_val, "updated_at": datetime.now(timezone.utc)}})
    return {"username": username, "is_active": new_val, "message": f"Compte {'activé' if new_val else 'désactivé'}"}

@router.delete("/operators/{username}")
async def delete_operator(username: str, current_admin: Dict = Depends(require_admin)):
    """Supprime définitivement un opérateur."""
    if username == current_admin["username"]:
        raise HTTPException(400, detail="Impossible de supprimer son propre compte")
    await get_operator_or_404(username)
    await db.db.users.delete_one({"username": username})
    return {"message": f"Opérateur '{username}' supprimé"}

# ── Tableau de bord admin ─────────────────────────────────────────────────────

@router.get("/dashboard")
async def admin_dashboard(_: Dict = Depends(require_admin)):
    """Vue d'ensemble globale pour l'admin : utilisateurs, commentaires, activité."""
    total_operators = await db.db.users.count_documents({"role": "operator"})
    active_ops      = await db.db.users.count_documents({"role": "operator", "is_active": True})
    total_comments  = await db.db.comments.count_documents({})
    analyzed        = await db.db.comments.count_documents({"is_analyzed": True})
    pending         = await db.db.comments.count_documents({"is_analyzed": False})

    # Top 5 opérateurs les plus actifs (par nombre d'imports)
    pipeline = [
        {"$match": {"imported_by": {"$exists": True, "$ne": ""}}},
        {"$group": {"_id": "$imported_by", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 5},
    ]
    top_operators = await db.db.comments.aggregate(pipeline).to_list(5)

    return {
        "users": {
            "total_operators": total_operators,
            "active_operators": active_ops,
            "inactive_operators": total_operators - active_ops,
        },
        "comments": {
            "total":    total_comments,
            "analyzed": analyzed,
            "pending":  pending,
            "by_source": {
                src: await db.db.comments.count_documents({"source": src})
                for src in ("facebook", "instagram", "gmail")
            },
        },
        "top_operators": [{"username": t["_id"], "comments_imported": t["count"]} for t in top_operators],
    }
