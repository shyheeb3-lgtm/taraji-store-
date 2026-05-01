# app/api/endpoints/comments.py
from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from datetime import datetime
from bson import ObjectId

from app.models.comment import CommentCreate, CommentUpdate, CommentResponse, CommentListResponse, CommentStatus
from app.core.db import db
from app.core.permissions import require_admin, require_operator

router = APIRouter()

# ── Helper ────────────────────────────────────────────────────────────────────

def serialize(c: dict) -> dict:
    """Convertit un document MongoDB en dict compatible avec CommentResponse."""
    return {
        "id":              c["_id"],
        "text":            c.get("text", ""),
        "author":          c.get("author"),
        "author_id":       c.get("author_id"),
        "author_email":    c.get("author_email"),
        "source":          c.get("source", ""),
        "source_url":      c.get("source_url"),
        "language":        c.get("language"),
        "status":          c.get("status", CommentStatus.PENDING.value),
        "is_analyzed":     c.get("is_analyzed", False),
        "created_at":      c.get("created_at"),
        "updated_at":      c.get("updated_at"),
        "analyzed_at":     c.get("analyzed_at"),
        "imported_by":     c.get("imported_by"),
        "social_metadata": c.get("social_metadata"),
        # Champs d'analyse IA
        "sentiment":       c.get("sentiment"),
        "sentiment_score": c.get("sentiment_score"),
        "classification":  c.get("classification"),
        "confidence":      c.get("confidence"),
        "suggested_reply": c.get("suggested_reply", ""),
        "analysis_error":  c.get("analysis_error"),
        "product_url":     c.get("product_url"),   # URL produit Taraji Store extrait du post
    }

async def get_or_404(comment_id: str) -> dict:
    """Récupère un commentaire par ID ou lève une erreur 404."""
    doc = await db.db.comments.find_one({"_id": comment_id})
    if not doc:
        raise HTTPException(404, detail="Commentaire introuvable")
    return doc

async def _linked_product(doc: dict) -> dict | None:
    """
    Cherche le produit lié à un commentaire.
    Priorité : product_url (extrait du post) > source_url (URL du post).
    """
    url = doc.get("product_url") or doc.get("source_url")
    if not url:
        return None
    # Matching exact
    product = await db.db.products.find_one({"product_url": url, "is_active": True})
    if not product:
        from urllib.parse import urlparse
        path = urlparse(url).path.rstrip("/")
        if path:
            product = await db.db.products.find_one({
                "product_url": {"$regex": path.replace("/", "\\/"), "$options": "i"},
                "is_active": True,
            })
    if not product:
        return None
    from app.api.endpoints.products import _serialize
    return _serialize(product)

# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/comments", response_model=CommentResponse, status_code=201)
async def create_comment(comment: CommentCreate, _=Depends(require_operator)):
    """Crée un nouveau commentaire manuellement."""
    doc = {
        "_id":        str(ObjectId()),
        **comment.dict(),
        "source":     comment.source.value,
        "status":     CommentStatus.PENDING.value,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    await db.db.comments.insert_one(doc)
    return serialize(doc)

@router.get("/comments", response_model=CommentListResponse)
async def get_comments(
    source:    Optional[str]           = Query(None),
    status:    Optional[CommentStatus] = Query(None),
    page:      int                     = Query(1,  ge=1),
    page_size: int                     = Query(10, ge=1, le=100),
    _=Depends(require_operator)
):
    """Retourne la liste paginée des commentaires avec filtres optionnels."""
    query = {}
    if status:
        query["status"] = status.value
    if source and source.lower() != "all":
        query["source"] = source.lower()

    total    = await db.db.comments.count_documents(query)
    comments = await db.db.comments.find(query).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)

    return {
        "total":       total,
        "page":        page,
        "page_size":   page_size,
        "total_pages": max(1, -(-total // page_size)),
        "comments":    [serialize(c) for c in comments],
    }

@router.get("/comments/{comment_id}")
async def get_comment(comment_id: str, _=Depends(require_operator)):
    """Retourne un commentaire par son identifiant, avec le produit lié si disponible."""
    doc     = await get_or_404(comment_id)
    result  = serialize(doc)
    product = await _linked_product(doc)
    result["linked_product"] = product
    return result

@router.put("/comments/{comment_id}", response_model=CommentResponse)
async def update_comment(comment_id: str, data: CommentUpdate, current_user: dict = Depends(require_operator)):
    """Met à jour les champs d'un commentaire existant."""
    await get_or_404(comment_id)
    update = {**data.dict(exclude_unset=True), "updated_at": datetime.utcnow()}
    # Enregistre qui a effectué la révision pour le suivi des performances
    if data.status:
        update["reviewed_by"] = current_user["username"]
    await db.db.comments.update_one({"_id": comment_id}, {"$set": update})
    return serialize(await get_or_404(comment_id))

@router.delete("/comments/{comment_id}")
async def delete_comment(comment_id: str, _=Depends(require_admin)):
    """Supprime définitivement un commentaire — réservé aux admins."""
    await get_or_404(comment_id)
    await db.db.comments.delete_one({"_id": comment_id})
    return {"message": "Commentaire supprimé"}
