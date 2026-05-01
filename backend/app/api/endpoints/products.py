# app/api/endpoints/products.py
from fastapi import APIRouter, HTTPException, Depends, Query
from datetime import datetime, timezone
from typing import Optional
from bson import ObjectId

from app.models.product import ProductCreate, ProductResponse, ProductCategory
from app.core.permissions import require_admin
from app.core.db import db

router = APIRouter()

# ── Helpers ───────────────────────────────────────────────────────────────────

def _total_stock(variants: list) -> int:
    """Calcule le stock total toutes couleurs et tailles confondues."""
    return sum(
        s.get("quantity", 0)
        for v in variants
        for s in v.get("sizes", [])
    )

def _serialize(doc: dict) -> dict:
    doc = {**doc, "id": str(doc["_id"])}
    doc["total_stock"] = _total_stock(doc.get("variants", []))
    return doc

# ── Lecture (publique) ────────────────────────────────────────────────────────

@router.get("/products/by-url")
async def get_product_by_url(url: str):
    """
    Trouve un produit dont le product_url correspond à l'URL de post fournie.
    Utilisé pour lier les commentaires scrapés à leurs produits.
    Matching exact d'abord, puis matching partiel sur le domaine/path.
    """
    if not url:
        raise HTTPException(400, detail="url requis")

    # 1. Matching exact
    doc = await db.db.products.find_one({"product_url": url, "is_active": True})

    # 2. Matching partiel — extrait le path sans query string
    if not doc:
        from urllib.parse import urlparse
        path = urlparse(url).path.rstrip("/")
        if path:
            doc = await db.db.products.find_one({
                "product_url": {"$regex": path.replace("/", "\\/"), "$options": "i"},
                "is_active": True,
            })

    if not doc:
        raise HTTPException(404, detail="Aucun produit correspondant à cette URL")

    return _serialize(doc)


@router.get("/products")
async def list_products(
    category: Optional[ProductCategory] = None,
    in_stock: Optional[bool]            = None,
    search:   Optional[str]             = Query(None, min_length=1),
    skip:     int                       = Query(0, ge=0),
    limit:    int                       = Query(20, ge=1, le=100),
):
    """Liste les produits avec filtres optionnels (catégorie, stock, recherche)."""
    query: dict = {"is_active": True}

    if category:
        query["category"] = category

    if search:
        query["$or"] = [
            {"name":        {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"tags":        {"$regex": search, "$options": "i"}},
        ]

    docs  = await db.db.products.find(query).skip(skip).limit(limit).to_list(limit)
    total = await db.db.products.count_documents(query)
    items = [_serialize(d) for d in docs]

    # Filtre in_stock côté Python (calcul dynamique)
    if in_stock is not None:
        items = [p for p in items if (p["total_stock"] > 0) == in_stock]

    return {"total": total, "products": items}


@router.get("/products/{product_id}")
async def get_product(product_id: str):
    """Retourne un produit par son ID avec toutes ses variantes."""
    doc = await db.db.products.find_one({"_id": product_id})
    if not doc:
        raise HTTPException(404, detail="Produit introuvable")
    return _serialize(doc)


@router.get("/products/{product_id}/stock")
async def get_product_stock(product_id: str):
    """Retourne uniquement le stock d'un produit (toutes variantes)."""
    doc = await db.db.products.find_one({"_id": product_id}, {"variants": 1})
    if not doc:
        raise HTTPException(404, detail="Produit introuvable")

    breakdown = []
    for v in doc.get("variants", []):
        for s in v.get("sizes", []):
            breakdown.append({
                "color":    v["color"],
                "size":     s["size"],
                "quantity": s.get("quantity", 0),
            })

    return {
        "product_id":  product_id,
        "total_stock": _total_stock(doc.get("variants", [])),
        "breakdown":   breakdown,
    }


# ── Écriture (admin uniquement) ───────────────────────────────────────────────

@router.post("/products", status_code=201)
async def create_product(data: ProductCreate, _=Depends(require_admin)):
    """Crée un nouveau produit."""
    now     = datetime.now(timezone.utc)
    prod_id = str(ObjectId())
    doc     = {
        "_id":        prod_id,
        **data.dict(),
        "created_at": now,
        "updated_at": now,
    }
    await db.db.products.insert_one(doc)
    return _serialize(doc)


@router.put("/products/{product_id}")
async def update_product(product_id: str, data: ProductCreate, _=Depends(require_admin)):
    """Met à jour un produit existant."""
    existing = await db.db.products.find_one({"_id": product_id})
    if not existing:
        raise HTTPException(404, detail="Produit introuvable")

    update = {**data.dict(), "updated_at": datetime.now(timezone.utc)}
    await db.db.products.update_one({"_id": product_id}, {"$set": update})
    updated = await db.db.products.find_one({"_id": product_id})
    return _serialize(updated)


@router.patch("/products/{product_id}/stock")
async def update_stock(product_id: str, color: str, size: str, quantity: int, _=Depends(require_admin)):
    """Met à jour le stock pour une couleur et taille spécifiques."""
    result = await db.db.products.update_one(
        {"_id": product_id, "variants.color": color, "variants.sizes.size": size},
        {"$set": {
            "variants.$[v].sizes.$[s].quantity": quantity,
            "updated_at": datetime.now(timezone.utc),
        }},
        array_filters=[{"v.color": color}, {"s.size": size}],
    )
    if result.matched_count == 0:
        raise HTTPException(404, detail="Produit, couleur ou taille introuvable")
    return {"message": "Stock mis à jour", "color": color, "size": size, "quantity": quantity}


@router.delete("/products/{product_id}")
async def delete_product(product_id: str, _=Depends(require_admin)):
    """Supprime (désactive) un produit."""
    result = await db.db.products.update_one(
        {"_id": product_id},
        {"$set": {"is_active": False, "updated_at": datetime.now(timezone.utc)}}
    )
    if result.matched_count == 0:
        raise HTTPException(404, detail="Produit introuvable")
    return {"message": "Produit désactivé"}
