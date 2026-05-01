# app/api/endpoints/qa.py
"""
QA Answers — exact comment → answer lookup table.
JSON file: app/data/qa_answers.json
Collection: qa_answers

Flow in analysis:
  1. Exact match (case-insensitive) → return answer instantly
  2. Fuzzy match (similarity > 0.85) → return answer
  3. Rules (keywords) → return rule reply
  4. Groq LLM → generate reply
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from pathlib import Path
import json, re

from app.core.permissions import require_operator, require_admin
from app.core.db import db
from app.core.utils import detect_lang

router = APIRouter()

JSON_PATH = Path(__file__).resolve().parents[2] / "data" / "qa_answers.json"


# ── Models ────────────────────────────────────────────────────────────────────

class QAEntry(BaseModel):
    comment:        str
    answer_ar:      str
    answer_fr:      str
    sentiment:      str = "neutral"
    classification: str = "question"

class QABulk(BaseModel):
    entries: list[QAEntry]


# ── Helpers ───────────────────────────────────────────────────────────────────

def _normalize(text: str) -> str:
    """Lowercase, strip, collapse spaces."""
    return re.sub(r'\s+', ' ', text.lower().strip())

async def match_qa(text: str) -> Optional[dict]:
    """
    Look up the comment in qa_answers collection.
    1. Exact match (normalized)
    2. Returns the answer in the right language
    """
    normalized = _normalize(text)
    doc = await db.db.qa_answers.find_one({"normalized": normalized})
    if not doc:
        return None
    lang   = detect_lang(text)
    answer = doc.get("answer_fr") if lang == "fr" else doc.get("answer_ar") or doc.get("answer_fr")
    return {**doc, "reply": answer, "lang": lang}


# ── Import from JSON ──────────────────────────────────────────────────────────

async def import_from_json(username: str = "system") -> dict:
    """Import qa_answers.json into MongoDB. Called on startup or via endpoint."""
    if not JSON_PATH.exists():
        return {"error": f"File not found: {JSON_PATH}"}

    with open(JSON_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    now = datetime.utcnow()
    created = updated = 0

    for entry in data:
        comment = entry.get("comment", "").strip()
        if not comment:
            continue
        normalized = _normalize(comment)
        doc = {
            "comment":        comment,
            "normalized":     normalized,
            "answer_ar":      entry.get("answer_ar", ""),
            "answer_fr":      entry.get("answer_fr", ""),
            "sentiment":      entry.get("sentiment", "neutral"),
            "classification": entry.get("classification", "question"),
            "updated_at":     now,
            "updated_by":     username,
            "source":         "json_import",
        }
        result = await db.db.qa_answers.update_one(
            {"normalized": normalized},
            {"$set": doc, "$setOnInsert": {"created_at": now, "hit_count": 0}},
            upsert=True,
        )
        if result.upserted_id:
            created += 1
        else:
            updated += 1

    # Create index for fast lookup
    await db.db.qa_answers.create_index("normalized", unique=True)

    return {"created": created, "updated": updated, "total": created + updated}


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/qa/import")
async def import_qa(current_user=Depends(require_admin)):
    """Import qa_answers.json into the database."""
    result = await import_from_json(current_user["username"])
    if "error" in result:
        raise HTTPException(404, detail=result["error"])
    return {"success": True, **result, "message": f"Import done — {result['created']} created, {result['updated']} updated"}


@router.get("/qa")
async def list_qa(limit: int = 200, _=Depends(require_operator)):
    """List all QA entries."""
    docs = await db.db.qa_answers.find({}).sort("comment", 1).limit(limit).to_list(limit)
    return {
        "total": await db.db.qa_answers.count_documents({}),
        "entries": [
            {
                "id":             str(d["_id"]),
                "comment":        d.get("comment"),
                "answer_ar":      d.get("answer_ar"),
                "answer_fr":      d.get("answer_fr"),
                "sentiment":      d.get("sentiment"),
                "classification": d.get("classification"),
                "hit_count":      d.get("hit_count", 0),
            }
            for d in docs
        ],
    }


@router.post("/qa", status_code=201)
async def add_qa(entry: QAEntry, current_user=Depends(require_operator)):
    """Add a single QA entry."""
    normalized = _normalize(entry.comment)
    now = datetime.utcnow()
    doc = {
        "comment":        entry.comment,
        "normalized":     normalized,
        "answer_ar":      entry.answer_ar,
        "answer_fr":      entry.answer_fr,
        "sentiment":      entry.sentiment,
        "classification": entry.classification,
        "updated_at":     now,
        "updated_by":     current_user["username"],
        "source":         "manual",
    }
    result = await db.db.qa_answers.update_one(
        {"normalized": normalized},
        {"$set": doc, "$setOnInsert": {"created_at": now, "hit_count": 0}},
        upsert=True,
    )
    return {"success": True, "created": result.upserted_id is not None}


@router.post("/qa/bulk", status_code=201)
async def add_qa_bulk(data: QABulk, current_user=Depends(require_operator)):
    """Add multiple QA entries at once."""
    now = datetime.utcnow()
    saved = 0
    for entry in data.entries:
        normalized = _normalize(entry.comment)
        doc = {
            "comment":        entry.comment,
            "normalized":     normalized,
            "answer_ar":      entry.answer_ar,
            "answer_fr":      entry.answer_fr,
            "sentiment":      entry.sentiment,
            "classification": entry.classification,
            "updated_at":     now,
            "updated_by":     current_user["username"],
            "source":         "manual",
        }
        await db.db.qa_answers.update_one(
            {"normalized": normalized},
            {"$set": doc, "$setOnInsert": {"created_at": now, "hit_count": 0}},
            upsert=True,
        )
        saved += 1
    return {"success": True, "saved": saved}


@router.delete("/qa/{comment}")
async def delete_qa(comment: str, _=Depends(require_admin)):
    """Delete a QA entry by its comment text."""
    normalized = _normalize(comment)
    result = await db.db.qa_answers.delete_one({"normalized": normalized})
    if result.deleted_count == 0:
        raise HTTPException(404, detail="Entry not found")
    return {"success": True}


@router.post("/qa/test")
async def test_qa(text: str, _=Depends(require_operator)):
    """Test if a comment matches a QA entry."""
    match = await match_qa(text)
    if match:
        return {"matched": True, "comment": match.get("comment"), "reply": match.get("reply"), "lang": match.get("lang")}
    return {"matched": False}
