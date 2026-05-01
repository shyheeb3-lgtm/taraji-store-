# app/api/endpoints/rules.py
"""
Moteur de règles manuelles — chaque règle a une réponse en Darija ET en Français.
La bonne réponse est choisie automatiquement selon la langue du commentaire.
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

from app.core.permissions import require_operator, require_admin
from app.core.db import db

router = APIRouter()

# ── Modèles ───────────────────────────────────────────────────────────────────

class Rule(BaseModel):
    """Règle bilingue : réponse en Darija ET en Français selon la langue du commentaire."""
    keywords:       List[str]
    reply_ar:       str            # réponse en Darija tunisienne
    reply_fr:       str            # réponse en Français
    sentiment:      str = "neutral"
    classification: str = "question"
    description:    Optional[str] = None
    active:         bool = True

class RuleUpdate(BaseModel):
    keywords:       Optional[List[str]] = None
    reply_ar:       Optional[str]       = None
    reply_fr:       Optional[str]       = None
    sentiment:      Optional[str]       = None
    classification: Optional[str]       = None
    description:    Optional[str]       = None
    active:         Optional[bool]      = None

# ── Helpers ───────────────────────────────────────────────────────────────────

async def get_all_active_rules() -> List[dict]:
    """Récupère toutes les règles actives triées par priorité."""
    return await db.db.reply_rules.find({"active": True}).sort("priority", -1).to_list(500)

def match_rule(text: str, rules: List[dict], lang: str = "ar") -> Optional[dict]:
    """
    Cherche la première règle dont un mot-clé est présent dans le texte.
    Retourne un dict avec la réponse dans la bonne langue.
    """
    text_lower = text.lower()
    for rule in rules:
        for kw in rule.get("keywords", []):
            if kw.lower() in text_lower:
                # Choisit reply_ar ou reply_fr selon la langue détectée
                reply = rule.get("reply_fr") if lang == "fr" else rule.get("reply_ar", "")
                # Fallback si l'une des deux est vide
                if not reply:
                    reply = rule.get("reply_ar") or rule.get("reply_fr") or ""
                return {**rule, "reply": reply}
    return None

# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/rules", status_code=201)
async def create_rule(rule: Rule, current_user=Depends(require_operator)):
    """
    Crée une règle bilingue.

    Exemple :
    {
      "keywords": ["prix", "chhal", "combien"],
      "reply_ar": "Marhba! Ba3tholek el prix fi message privé 💛",
      "reply_fr": "Bonjour ! Nous vous enverrons le prix en message privé 💛",
      "classification": "question",
      "description": "Questions sur le prix"
    }
    """
    count = await db.db.reply_rules.count_documents({})
    doc = {
        **rule.dict(),
        "priority":   count + 1,
        "created_by": current_user["username"],
        "created_at": datetime.utcnow(),
        "hit_count":  0,
    }
    result = await db.db.reply_rules.insert_one(doc)
    return {"success": True, "id": str(result.inserted_id), "message": f"Règle créée — {len(rule.keywords)} mot(s)-clé(s)"}

@router.get("/rules")
async def list_rules(current_user=Depends(require_operator)):
    """Liste toutes les règles avec leurs deux réponses (ar + fr)."""
    rules = await db.db.reply_rules.find({}).sort("priority", -1).to_list(500)
    return {
        "total":  len(rules),
        "active": sum(1 for r in rules if r.get("active")),
        "rules": [
            {
                "id":             str(r["_id"]),
                "keywords":       r.get("keywords", []),
                "reply_ar":       r.get("reply_ar", ""),
                "reply_fr":       r.get("reply_fr", ""),
                "classification": r.get("classification"),
                "description":    r.get("description", ""),
                "active":         r.get("active", True),
                "hit_count":      r.get("hit_count", 0),
                "priority":       r.get("priority", 0),
                "created_by":     r.get("created_by", ""),
            }
            for r in rules
        ],
    }

@router.put("/rules/{rule_id}")
async def update_rule(rule_id: str, data: RuleUpdate, current_user=Depends(require_operator)):
    """Modifie une règle — tu peux changer reply_ar, reply_fr ou les deux."""
    from bson import ObjectId
    update = {k: v for k, v in data.dict(exclude_unset=True).items() if v is not None}
    update["updated_at"] = datetime.utcnow()
    result = await db.db.reply_rules.update_one({"_id": ObjectId(rule_id)}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(404, detail="Règle introuvable")
    return {"success": True, "message": "Règle mise à jour"}

@router.delete("/rules/{rule_id}")
async def delete_rule(rule_id: str, current_user=Depends(require_admin)):
    """Supprime une règle définitivement."""
    from bson import ObjectId
    result = await db.db.reply_rules.delete_one({"_id": ObjectId(rule_id)})
    if result.deleted_count == 0:
        raise HTTPException(404, detail="Règle introuvable")
    return {"success": True, "message": "Règle supprimée"}

@router.post("/rules/test")
async def test_rules(text: str, lang: str = "ar", current_user=Depends(require_operator)):
    """Teste si un texte déclenche une règle et affiche la réponse dans la bonne langue."""
    rules   = await get_all_active_rules()
    matched = match_rule(text, rules, lang)
    if matched:
        return {
            "matched":     True,
            "rule_id":     str(matched["_id"]),
            "keywords":    matched.get("keywords"),
            "reply":       matched.get("reply"),
            "reply_ar":    matched.get("reply_ar"),
            "reply_fr":    matched.get("reply_fr"),
            "description": matched.get("description", ""),
            "lang_used":   lang,
        }
    return {"matched": False, "message": "Aucune règle ne correspond à ce texte"}

@router.post("/rules/seed")
async def seed_default_rules(current_user=Depends(require_admin)):
    """Insère les règles de base bilingues (Darija + Français) pour Taraji Store."""
    existing = await db.db.reply_rules.count_documents({})
    if existing > 0:
        raise HTTPException(400, detail=f"Des règles existent déjà ({existing}). Supprimez-les d'abord.")

    default_rules = [
        {
            "keywords":       ["prix", "combien", "thaman", "b9addeh", "bech9addeh"],
            "reply_ar":       "باش تعرف أسوام بودوياتنا ما عليك كان تزور موقعنا الرسمي ###>>>https://taraji-store.com/<<<###",
            "reply_fr":       "pour decouvrir les prix de nos produit visiter nos plateforme ###>>>https://taraji-store.com/<<<###",
            "sentiment":      "neutral",
            "classification": "question",
            "description":    "Questions sur le prix",
        },
        {
            "keywords":       ["livraison", "tawsil", "winou", "meta3", "waslet", "commande"],
            "reply_ar":       "Sma7 3lina! Ba3tholek el details mte3 el livraison fi message privé 🙏 Taraji Store fi khedmtek",
            "reply_fr":       "Désolés pour l'attente ! Nous vous enverrons les détails de livraison en message privé 🙏 Taraji Store est à votre service",
            "sentiment":      "neutral",
            "classification": "question",
            "description":    "Questions sur la livraison",
        },
        {
            "keywords":       ["taille", "pointure", "maqas", "xl", "xxl", "medium", "large"],
            "reply_ar":       "Marhba! 3andna barcha tailles disponibles 💛 Ba3tholek el guide des tailles fi message privé",
            "reply_fr":       "Bonjour ! Nous avons toutes les tailles disponibles 💛 Nous vous enverrons le guide des tailles en message privé",
            "sentiment":      "neutral",
            "classification": "question",
            "description":    "Questions sur les tailles",
        },
        {
            "keywords":       ["mochkla", "problème", "khayeb", "ghalet", "cassé"],
            "reply_ar":       "Sma7 3lina barsha ya sa7bi 🙏 Ba3tholek message privé bech n7elou el mochkla fi a9reb wa9t",
            "reply_fr":       "Nous vous présentons nos sincères excuses 🙏 Nous vous contacterons en message privé pour résoudre ce problème au plus vite",
            "sentiment":      "negative",
            "classification": "complaint",
            "description":    "Plaintes et problèmes",
        },
        {
            "keywords":       ["barka", "mabrouk", "merci", "شكرا", "zwina", "behi", "mrigel"],
            "reply_ar":       "yberek fik ya ghali 💛🔥 Taraji Store ycharef bik dima!",
            "reply_fr":       "Merci infiniment pour votre soutien 💛🔥 Taraji Store est honoré de vous compter parmi nous !",
            "sentiment":      "positive",
            "classification": "encouragement",
            "description":    "Remerciements et encouragements",
        },
        {
            "keywords":       ["disponible", "3andkom", "fi stock", "mawjoud"],
            "reply_ar":       "Marhba! Ba3tholek el disponibilité fi message privé 💛 Taraji Store fi khedmtek",
            "reply_fr":       "Bonjour ! Nous vous confirmerons la disponibilité en message privé 💛 Taraji Store est à votre service",
            "sentiment":      "neutral",
            "classification": "question",
            "description":    "Questions sur la disponibilité",
        },
        {
            "keywords":       ["retour", "rjou3", "échange", "remboursement"],
            "reply_ar":       "Marhba! Ba3tholek el politique mte3 el retour fi message privé 🙏 Taraji Store fi khedmtek",
            "reply_fr":       "Bonjour ! Nous vous enverrons notre politique de retour en message privé 🙏 Taraji Store est à votre service",
            "sentiment":      "neutral",
            "classification": "question",
            "description":    "Questions sur les retours",
        },
        {
            "keywords":       ["😍", "🔥", "💛", "❤️", "👏", "🏆", "ya raby", "allah ybarek", "macha allah"],
            "reply_ar":       "Allah ybarek fik ya ghali 😍💛 Taraji Store ycharef bik dima 🔥",
            "reply_fr":       "Merci pour votre enthousiasme 😍💛 Taraji Store est honoré de votre soutien 🔥",
            "sentiment":      "positive",
            "classification": "encouragement",
            "description":    "Emojis positifs et expressions de joie",
        },
    ]

    now = datetime.utcnow()
    for i, rule in enumerate(default_rules):
        rule.update({
            "priority":   len(default_rules) - i,
            "active":     True,
            "hit_count":  0,
            "created_by": current_user["username"],
            "created_at": now,
        })

    await db.db.reply_rules.insert_many(default_rules)
    return {"success": True, "rules_created": len(default_rules), "message": "Règles bilingues Taraji Store créées"}
