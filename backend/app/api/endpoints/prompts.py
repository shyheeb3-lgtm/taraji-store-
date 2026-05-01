# app/api/endpoints/prompts.py
"""
Gestion des prompts Groq — modifiables depuis l'interface sans toucher au code.
Les prompts sont stockés dans MongoDB et chargés à chaque analyse.
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from app.core.permissions import require_operator, require_admin
from app.core.db import db

router = APIRouter()

# ── IDs des prompts système ───────────────────────────────────────────────────
PROMPT_SYSTEM    = "system"       # rôle et personnalité de l'IA
PROMPT_DARIJA    = "lang_ar"      # instructions pour répondre en Darija
PROMPT_FRENCH    = "lang_fr"      # instructions pour répondre en Français
PROMPT_COMPLAINT = "cls_complaint"
PROMPT_ENCOURAGE = "cls_encouragement"
PROMPT_QUESTION  = "cls_question"
PROMPT_OTHER     = "cls_other"

# ── Prompts par défaut ────────────────────────────────────────────────────────
DEFAULTS = {
    PROMPT_SYSTEM: {
        "name":        "Prompt Système",
        "description": "Rôle et personnalité de l'IA Taraji Store",
        "content": """Tu es l'IA de relation client de Taraji Store, la boutique officielle de l'Espérance Sportive de Tunis (EST).
RÈGLE ABSOLUE : Tu réponds TOUJOURS dans la même langue que le client.
- Si le client écrit en arabe ou Darija → tu réponds en DARIJA TUNISIENNE uniquement
- Si le client écrit en français → tu réponds en FRANÇAIS uniquement
- Tu ne mélanges JAMAIS les langues dans une même réponse
- Tu ne réponds JAMAIS en anglais
Retourne UNIQUEMENT un JSON valide, sans markdown, sans explication.""",
    },
    PROMPT_DARIJA: {
        "name":        "Instructions Darija",
        "description": "Comment répondre en dialecte tunisien",
        "content": """LANGUE OBLIGATOIRE : Dialecte tunisien (Darija) UNIQUEMENT.
- Écris UNIQUEMENT en Darija, jamais en arabe classique, jamais en français, jamais en anglais
- Expressions naturelles : "yaatik esaha", "allah ybarek fik", "ya ghali", "ya sa7bi", "barcha", "behi", "mte3", "fi khedmtek", "a9reb wa9t"
- Ton chaleureux et familier comme un ami tunisien fan de l'EST
- INTERDIT : anglais, arabe classique, français""",
    },
    PROMPT_FRENCH: {
        "name":        "Instructions Français",
        "description": "Comment répondre en français",
        "content": """LANGUE OBLIGATOIRE : Français uniquement.
- Écris UNIQUEMENT en français, aucun mot en anglais ou en arabe
- Utilise "vous", ton professionnel et chaleureux
- Mentionne "Taraji Store" naturellement
- INTERDIT : anglais, arabe""",
    },
    PROMPT_COMPLAINT: {
        "name":        "Réponse Plainte",
        "description": "Instructions pour répondre aux plaintes",
        "content": "Excuse sincèrement en Darija/FR, reconnais le problème, propose de résoudre en message privé, reste professionnel et empathique",
    },
    PROMPT_ENCOURAGE: {
        "name":        "Réponse Encouragement",
        "description": "Instructions pour répondre aux encouragements",
        "content": "Exprime une gratitude sincère en Darija/FR, renforce la fierté du club EST, utilise des emojis 💛🔥, reste chaleureux",
    },
    PROMPT_QUESTION: {
        "name":        "Réponse Question",
        "description": "Instructions pour répondre aux questions",
        "content": "Réponds directement en Darija/FR avec l'information demandée. Si le prix est disponible dans le contexte produit, cite-le EXACTEMENT en TND. Si le produit est épuisé, dis-le clairement. N'invite JAMAIS à visiter le site si l'information est déjà disponible.",
    },
    PROMPT_OTHER: {
        "name":        "Réponse Autre",
        "description": "Instructions pour les commentaires généraux",
        "content": "Remercie chaleureusement en Darija/FR, reste positif et accueillant, mentionne Taraji Store",
    },
}

# ── Modèles ───────────────────────────────────────────────────────────────────

class PromptUpdate(BaseModel):
    content:     str
    description: Optional[str] = None

# ── Helpers ───────────────────────────────────────────────────────────────────

async def get_prompt(prompt_id: str) -> str:
    """Récupère le contenu d'un prompt — depuis MongoDB ou valeur par défaut."""
    doc = await db.db.prompts.find_one({"_id": prompt_id})
    if doc:
        return doc["content"]
    return DEFAULTS.get(prompt_id, {}).get("content", "")

async def get_all_prompts() -> dict:
    """Récupère tous les prompts actifs (DB ou défauts)."""
    result = {}
    for pid in DEFAULTS:
        doc = await db.db.prompts.find_one({"_id": pid})
        result[pid] = doc["content"] if doc else DEFAULTS[pid]["content"]
    return result

# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/prompts")
async def list_prompts(_=Depends(require_operator)):
    """Liste tous les prompts avec leur contenu actuel (DB ou défaut)."""
    prompts = []
    for pid, default in DEFAULTS.items():
        doc = await db.db.prompts.find_one({"_id": pid})
        prompts.append({
            "id":           pid,
            "name":         default["name"],
            "description":  default["description"],
            "content":      doc["content"] if doc else default["content"],
            "is_custom":    doc is not None,
            "updated_at":   str(doc.get("updated_at", "")) if doc else "défaut",
            "updated_by":   doc.get("updated_by", "") if doc else "",
        })
    return {"prompts": prompts}

@router.put("/prompts/{prompt_id}")
async def update_prompt(prompt_id: str, data: PromptUpdate, current_user=Depends(require_admin)):
    """
    Modifie un prompt.

    IDs disponibles :
    - system          → rôle et personnalité de l'IA
    - lang_ar         → instructions Darija
    - lang_fr         → instructions Français
    - cls_complaint   → réponse aux plaintes
    - cls_encouragement → réponse aux encouragements
    - cls_question    → réponse aux questions
    - cls_other       → réponse aux commentaires généraux
    """
    if prompt_id not in DEFAULTS:
        raise HTTPException(400, detail=f"ID invalide. Valeurs acceptées : {list(DEFAULTS.keys())}")

    await db.db.prompts.update_one(
        {"_id": prompt_id},
        {"$set": {
            "content":     data.content,
            "description": data.description or DEFAULTS[prompt_id]["description"],
            "updated_by":  current_user["username"],
            "updated_at":  datetime.utcnow(),
        }},
        upsert=True
    )
    return {"success": True, "message": f"Prompt '{DEFAULTS[prompt_id]['name']}' mis à jour"}

@router.delete("/prompts/{prompt_id}")
async def reset_prompt(prompt_id: str, _=Depends(require_admin)):
    """Remet un prompt à sa valeur par défaut."""
    if prompt_id not in DEFAULTS:
        raise HTTPException(400, detail="ID invalide")
    await db.db.prompts.delete_one({"_id": prompt_id})
    return {
        "success":         True,
        "message":         f"Prompt remis à la valeur par défaut",
        "default_content": DEFAULTS[prompt_id]["content"],
    }

@router.post("/prompts/reset-all")
async def reset_all_prompts(_=Depends(require_admin)):
    """Remet tous les prompts à leurs valeurs par défaut."""
    await db.db.prompts.delete_many({})
    return {"success": True, "message": "Tous les prompts remis aux valeurs par défaut"}

@router.get("/prompts/preview")
async def preview_prompts(_=Depends(require_operator)):
    """Aperçu du prompt système complet tel qu'il sera envoyé à Groq."""
    p = await get_all_prompts()
    return {
        "system_prompt": p[PROMPT_SYSTEM],
        "lang_ar":       p[PROMPT_DARIJA],
        "lang_fr":       p[PROMPT_FRENCH],
        "classifications": {
            "complaint":     p[PROMPT_COMPLAINT],
            "encouragement": p[PROMPT_ENCOURAGE],
            "question":      p[PROMPT_QUESTION],
            "other":         p[PROMPT_OTHER],
        }
    }
