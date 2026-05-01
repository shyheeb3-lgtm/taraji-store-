# app/api/endpoints/analysis.py
"""
Pipeline d'analyse MLaaS — Groq LLM uniquement.
Flux : Règles manuelles → Groq (sentiment + classification + réponse)
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import logging, httpx, json, asyncio, re

from bson import ObjectId
from bson.errors import InvalidId

from app.core.permissions import require_operator, require_admin
from app.core.config import settings
from app.core.db import db
from app.core.utils import detect_lang
from app.models.comment import CommentStatus
from app.api.endpoints.rules import get_all_active_rules, match_rule
from app.api.endpoints.prompts import get_all_prompts, PROMPT_SYSTEM, PROMPT_DARIJA, PROMPT_FRENCH, PROMPT_COMPLAINT, PROMPT_ENCOURAGE, PROMPT_QUESTION, PROMPT_OTHER
from app.api.endpoints.qa import match_qa
router = APIRouter()
logger = logging.getLogger(__name__)

GROQ_URL   = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL = "llama-3.3-70b-versatile"
GROQ_DELAY = 4   # secondes entre requêtes (rate limit)

MIN_CONFIDENCE_TO_LEARN = 0.75
MAX_EXAMPLES_IN_PROMPT  = 6

# ── Modèles ───────────────────────────────────────────────────────────────────

class AnalysisResult(BaseModel):
    sentiment:       str
    sentiment_score: float
    classification:  str
    confidence:      float
    suggested_reply: str
    language:        str
    model_mode:      str = "groq"

class BulkRequest(BaseModel):
    limit:     int           = Field(20, ge=1, le=100)
    source:    Optional[str] = None
    reanalyze: bool          = False

class FeedbackRequest(BaseModel):
    """Retour opérateur sur une réponse — alimente les exemples few-shot."""
    comment_id:     str
    approved_reply: str
    sentiment:      Optional[str] = None
    classification: Optional[str] = None

class ExampleRequest(BaseModel):
    """Un exemple question → réponse ajouté manuellement (sans commentaire existant)."""
    text:           str            # la question / le commentaire
    reply:          str            # ta réponse parfaite en Darija ou FR
    sentiment:      str = "neutral"
    classification: str = "question"
    language:       str = "ar"     # ar | fr

class ExampleBulkRequest(BaseModel):
    """Plusieurs exemples en une seule requête."""
    examples: list[ExampleRequest]

# ── Helpers ───────────────────────────────────────────────────────────────────

async def find_comment(comment_id: str) -> Optional[dict]:
    """Recherche un commentaire par ObjectId ou _id string."""
    try:
        doc = await db.db.comments.find_one({"_id": ObjectId(comment_id)})
    except (InvalidId, TypeError):
        doc = None
    return doc or await db.db.comments.find_one({"_id": comment_id})

def fallback_reply(classification: str, lang: str) -> str:
    """Réponse de secours — Darija ou Français uniquement."""
    replies = {
        "complaint": {
            "ar": "Sma7 3lina ya sa7bi 🙏 Ba3tholek message privé bech n7elou el mochkla fi a9reb wa9t",
            "fr": "Nous vous présentons nos sincères excuses 🙏 Notre équipe vous contactera en message privé pour résoudre ce problème",
        },
        "question": {
            "ar": "Marhba! Ba3tholek el details fi message privé 💛 Taraji Store fi khedmtek dima",
            "fr": "Bonjour ! Nous vous répondrons en message privé avec tous les détails 💛 Taraji Store est à votre service",
        },
        "encouragement": {
            "ar": "",
            "fr": "Merci infiniment pour votre soutien 💛 Cela nous motive énormément 🔥 Taraji Store est honoré",
        },
        "other": {
            "ar": "",
            "fr": "Merci pour votre message 💛 Taraji Store est toujours à votre service 🔥",
        },
    }
    bucket = replies.get(classification, replies["other"])
    return bucket.get(lang, bucket["ar"])

async def get_few_shot_examples(lang: str) -> list:
    """Récupère les meilleurs exemples approuvés pour le few-shot."""
    return await db.db.analysis_examples.find({
        "lang":       lang,
        "confidence": {"$gte": MIN_CONFIDENCE_TO_LEARN},
    }).sort([("source", -1), ("confidence", -1)]).limit(MAX_EXAMPLES_IN_PROMPT).to_list(MAX_EXAMPLES_IN_PROMPT)


# Price / stock question keywords — Darija + French + Arabic + short forms
PRICE_KEYWORDS = [
    # Darija (latin)
    "9addech", "qaddech", "kadech", "bech9addech", "bkaddech",
    "thaman", "taman", "b9addech", "b kaddech",
    "9ach", "qach", "flouss", "flous", "b9ch", "b9ach",
    # French
    "combien", "quel prix", "le prix", "coute", "coût", "tarif",
    "c'est combien", "ca coute", "ça coûte", "cout",
    # Short / standalone
    "prix",
    # Arabic
    "قداش", "بقداش", "بكداش", "كداش",
    "بكم", "بكاش", "بقاش",
    "ثمن", "ثمنو", "ثمنه", "ثمنها",
    "سعر", "السعر", "سعره", "سعرها", "سعرو",
    "كم سعر", "كم ثمن", "كم يكلف", "يكلف قداش",
    "فلوس", "الفلوس",
]

# Color keywords to detect color-based product questions like "prix bleu"
COLOR_KEYWORDS = {
    "rouge":   ["rouge", "red", "a7mar", "ahmar", "أحمر", "حمرا"],
    "blanc":   ["blanc", "white", "abyad", "byad", "أبيض", "بيضا"],
    "noir":    ["noir", "black", "kahel", "k7el", "أسود", "كحلا"],
    "bleu":    ["bleu", "blue", "azraq", "zarq", "أزرق", "زرقا"],
    "jaune":   ["jaune", "yellow", "asfar", "أصفر", "صفرا"],
    "vert":    ["vert", "green", "akhdar", "أخضر", "خضرا"],
    "gris":    ["gris", "grey", "gray", "rmadi", "رمادي"],
}

PRODUCT_KEYWORDS = {
    "maillot domicile":        ["maillot domicile", "maillot dom", "domicile", "home kit", "maillot rouge", "maillot jaune"],
    "maillot exterieur":       ["maillot exterieur", "maillot ext", "exterieur", "away kit", "maillot blanc"],
    "maillot third":           ["maillot third", "third", "troisieme maillot", "3eme maillot"],
    "maillot enfant":          ["maillot enfant", "enfant", "kids", "petit", "sghar", "wlad", "tfl"],
    "survetement entrainement":["survetement", "survete", "jogging", "tracksuit", "survêtement", "tenue", "survit"],
    "short entrainement":      ["short", "pantalon court", "short entrainement"],
    "echarpe":                 ["echarpe", "écharpe", "scarf", "charpe", "lcherpa"],
    "casquette":               ["casquette", "cap", "chapeau", "kaskit"],
    "bonnet":                  ["bonnet", "beanie", "kofia"],
    "maillot":                 ["maillot", "jersey", "tricot", "9amija", "qamija"],
}

def detect_price_question(text: str) -> bool:
    """Returns True if the comment is asking about price."""
    t = text.lower().strip()
    # Single word "prix" alone = price question
    if t in ("prix", "قداش", "بكم", "سعر"):
        return True
    # "prix/قداش + color" pattern
    for color_variants in COLOR_KEYWORDS.values():
        for c in color_variants:
            if f"prix {c}" in t or f"{c} prix" in t:
                return True
            if f"قداش {c}" in t or f"{c} قداش" in t:
                return True
            if f"سعر {c}" in t or f"{c} سعر" in t:
                return True
    return any(kw in t for kw in PRICE_KEYWORDS)

def extract_product_keywords(text: str) -> list[str]:
    """Extract product name hints from the comment text."""
    t = text.lower()
    found = []
    for product_name, keywords in PRODUCT_KEYWORDS.items():
        if any(kw in t for kw in keywords):
            found.append(product_name)
    return found

def extract_color_filter(text: str) -> str | None:
    """Extract color mentioned in the comment, e.g. 'prix bleu' → 'bleu'"""
    t = text.lower()
    for color_name, variants in COLOR_KEYWORDS.items():
        if any(v in t for v in variants):
            return color_name
    return None

async def search_products_by_text(text: str) -> list[dict]:
    """
    Search products in MongoDB by keywords found in the comment.
    Returns a list of matching products.
    """
    hints = extract_product_keywords(text)
    if not hints:
        # No specific product mentioned — return all active products
        return await db.db.products.find({"is_active": True}).sort("category", 1).to_list(100)

    # Build OR query for all matched product name hints
    regex_list = [{"name": {"$regex": hint, "$options": "i"}} for hint in hints]
    return await db.db.products.find(
        {"$or": regex_list, "is_active": True}
    ).to_list(10)

async def build_price_context(text: str) -> str:
    """
    When a comment asks about price, fetch matching products and
    build a context block listing prices and stock status.
    Handles color-based queries like 'prix bleu'.
    """
    if not detect_price_question(text):
        return ""

    products = await search_products_by_text(text)
    if not products:
        return ""

    color_filter = extract_color_filter(text)

    lines = ["CATALOGUE PRODUITS (prix et stock actuels) :"]
    for p in products:
        name     = p.get("name", "")
        price    = p.get("price", 0)
        variants = p.get("variants", [])
        prod_url = p.get("product_url", "")

        # If a color was mentioned, only show matching variants
        if color_filter:
            variants = [
                v for v in variants
                if color_filter in v.get("color", "").lower()
                or any(c in v.get("color", "").lower() for c in COLOR_KEYWORDS.get(color_filter, []))
            ]

        total_stock = sum(
            s.get("quantity", 0)
            for v in variants
            for s in v.get("sizes", [])
        )

        if price and price > 0 and total_stock > 0:
            status = f"En stock ({total_stock} unites)"
        elif price and price > 0:
            status = "EPUISE"
        else:
            status = "EPUISE / INDISPONIBLE"

        lines.append(f"  • {name} → {price:.2f} TND | {status}")

        # Show color/size breakdown
        for v in (variants or p.get("variants", [])):
            color    = v.get("color", "")
            sizes    = v.get("sizes", [])
            in_stock = [s["size"] for s in sizes if s.get("quantity", 0) > 0]
            out_stk  = [s["size"] for s in sizes if s.get("quantity", 0) == 0]
            line = f"    Couleur {color}"
            if in_stock: line += f" | Dispo : {', '.join(in_stock)}"
            if out_stk:  line += f" | Epuise : {', '.join(out_stk)}"
            lines.append(line)

        if prod_url:
            lines.append(f"    Lien : {prod_url}")

    lines.append("")
    lines.append("REGLE ABSOLUE : Cite le prix EXACT en TND dans ta reponse. Ne dis JAMAIS 'visitez notre site' si le prix est disponible ci-dessus.")
    lines.append("REGLE : Si EPUISE, dis-le clairement et propose de contacter en MP pour restock.")

    return "\n".join(lines)


async def get_product_context(comment: dict) -> str:
    """
    Cherche le produit lié au commentaire (via product_url ou source_url)
    et retourne un bloc texte à injecter dans le prompt Groq.
    Retourne "" si aucun produit trouvé.
    """
    url = comment.get("product_url") or comment.get("source_url") or ""
    if not url:
        return ""

    # 1. Exact match
    product = await db.db.products.find_one({"product_url": url, "is_active": True})

    # 2. Path-based match (for tarajistore.com slugs)
    if not product:
        from urllib.parse import urlparse
        path = urlparse(url).path.rstrip("/")
        if path:
            product = await db.db.products.find_one({
                "product_url": {"$regex": path.replace("/", "\\/"), "$options": "i"},
                "is_active": True,
            })

    # 3. Slug match — extract last segment of tinyurl and try to match product name
    if not product:
        slug = url.rstrip("/").split("/")[-1].lower()
        if slug:
            product = await db.db.products.find_one({
                "$or": [
                    {"name":        {"$regex": slug[:20], "$options": "i"}},
                    {"product_url": {"$regex": slug[:20], "$options": "i"}},
                ],
                "is_active": True,
            })

    if not product:
        # No product found — still provide the link so AI can share it
        if url:
            return f"LIEN PRODUIT : {url}\n(Prix et détails non disponibles — diriger le client vers le lien)"
        return ""

    # Build compact product summary
    name     = product.get("name", "")
    price    = product.get("price", 0)
    brand    = product.get("brand", "")
    season   = product.get("season", "")
    desc     = (product.get("description") or "")[:200]
    variants = product.get("variants", [])
    prod_url = product.get("product_url") or url  # fallback to comment's url

    lines = [f"PRODUIT : {name}"]
    if brand:  lines.append(f"Marque : {brand}")
    if season: lines.append(f"Saison : {season}")

    # Price — 0 means out of stock / unavailable
    if price and price > 0:
        lines.append(f"⭐ Prix : {price:.2f} TND ← CITE CE PRIX DANS TA RÉPONSE")
    else:
        lines.append(f"⚠️ STATUT : ÉPUISÉ / INDISPONIBLE (price=0)")

    if desc:   lines.append(f"Description : {desc}")

    # Colors + sizes + stock
    for v in variants:
        color     = v.get("color", "")
        sizes     = v.get("sizes", [])
        in_stock  = [s["size"] for s in sizes if s.get("quantity", 0) > 0]
        out_stock = [s["size"] for s in sizes if s.get("quantity", 0) == 0]
        total_qty = sum(s.get("quantity", 0) for s in sizes)

        line = f"  • {color} — stock : {total_qty}"
        if in_stock:  line += f" | Dispo : {', '.join(in_stock)}"
        if out_stock: line += f" | Épuisé : {', '.join(out_stock)}"
        lines.append(line)

    lines.append(f"Lien commande : {prod_url}")

    return "\n".join(lines)


async def analyze_with_groq(text: str, product_context: str = "") -> AnalysisResult:
   
    lang     = detect_lang(text)
    examples = await get_few_shot_examples(lang)

    # Bloc few-shot depuis les exemples approuvés
    few_shot = ""
    if examples:
        lines = ["EXEMPLES APPROUVÉS (reproduire ce style) :"]
        for i, ex in enumerate(examples, 1):
            lines.append(f'\nExemple {i}: Client: "{ex["text"]}" → Réponse: "{ex["reply"]}"')
        few_shot = "\n".join(lines) + "\n\n---\n"

    # Chargement des prompts depuis MongoDB (ou valeurs par défaut)
    p = await get_all_prompts()

    lang_instruction = p[PROMPT_DARIJA] if lang == "ar" else p[PROMPT_FRENCH]
    cls_map = {
        "complaint":     p[PROMPT_COMPLAINT],
        "encouragement": p[PROMPT_ENCOURAGE],
        "question":      p[PROMPT_QUESTION],
        "other":         p[PROMPT_OTHER],
    }

    system_prompt = f"""REGLE ABSOLUE : Tu reponds UNIQUEMENT en {"DARIJA TUNISIENNE" if lang == "ar" else "FRANÇAIS"}. Toute reponse dans une autre langue est INTERDITE.
REGLE ABSOLUE : suggested_reply doit etre du TEXTE BRUT uniquement. INTERDIT : #, ##, ###, >>>, <<<, **, *, markdown, HTML, balises, formatage quelconque.

{p[PROMPT_SYSTEM]}
{lang_instruction}"""

    # Product context block — injected only when a product is linked
    product_block = ""
    if product_context:
        product_block = f"""
---
INFORMATIONS PRODUIT (utilise ces données pour répondre avec précision) :
{product_context}
---
"""

    user_prompt = f"""{few_shot}{product_block}MESSAGE CLIENT :
\"\"\"{text}\"\"\"

Analyse ce message et retourne ce JSON exact :
{{"sentiment":"positive|negative|neutral","sentiment_score":0.0-1.0,"classification":"complaint|encouragement|question|other","confidence":0.0-1.0,"suggested_reply":"ta réponse ici","language":"{lang}"}}

RÈGLES DE RÉPONSE :
- {"Darija tunisienne chaleureuse, expressions naturelles, 1-3 phrases, emojis 💛🔥" if lang == "ar" else "Français professionnel avec 'vous', 1-3 phrases, emojis 💛🔥"}
- INTERDIT : ne jamais dire "visitez notre site" ou "contactez-nous pour le prix" si le prix est disponible ci-dessus
- INTERDIT : ne jamais utiliser ###, >>>, <<<, ** ou tout autre formatage markdown dans suggested_reply
- Si le client demande le prix ET que le prix est fourni ci-dessus → cite le prix EXACT en TND directement dans la réponse (ex: "89.90 TND")
- Si le produit est ÉPUISÉ (stock=0) → dis clairement "épuisé" / "mafamach" et propose de contacter en MP pour restock
- Si le prix est connu → TOUJOURS l'inclure dans la réponse
- Si le client demande une taille → indique si elle est disponible ou épuisée
- Si le client demande une couleur → confirme si elle existe
- Si le client veut commander → donne le lien du produit
- Plainte → {cls_map["complaint"]}
- Encouragement → {cls_map["encouragement"]}
- Question → {cls_map["question"]}
- Autre → {cls_map["other"]}

⚠️ RAPPEL FINAL : suggested_reply doit être écrit UNIQUEMENT en {"DARIJA TUNISIENNE" if lang == "ar" else "FRANÇAIS"}. Texte brut uniquement, sans formatage.
RÉPONSE ({"DARIJA" if lang == "ar" else "FR"}) :"""

    async with httpx.AsyncClient(timeout=30) as client:
        res = await client.post(
            GROQ_URL,
            json={
                "model":    GROQ_MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user",   "content": user_prompt},
                ],
                "temperature": 0.3,
                "max_tokens":  350,
            },
            headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"}
        )

    if res.status_code != 200:
        error_detail = ""
        try:
            error_detail = res.json().get("error", {}).get("message", "")
        except Exception:
            error_detail = res.text[:200]
        raise HTTPException(502, detail=f"Erreur Groq {res.status_code}: {error_detail}")

    raw = res.json()["choices"][0]["message"]["content"].strip()
    raw = re.sub(r"```json|```", "", raw).strip()
    match = re.search(r'\{[^{}]*\}', raw, re.DOTALL)
    raw = match.group() if match else raw

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        logger.warning(f"JSON invalide de Groq pour: {text[:60]}")
        data = {"sentiment": "neutral", "sentiment_score": 0.5, "classification": "other", "confidence": 0.5}

    cls   = data.get("classification", "other")
    reply = (data.get("suggested_reply") or "").strip()
    # Strip all formatting artifacts: ###, >>>, <<<, **, markdown, quotes, backslashes
    reply = re.sub(r'#{1,}', '', reply)          # remove all # chars
    reply = re.sub(r'>{1,}', '', reply)          # remove all > chars
    reply = re.sub(r'<{1,}', '', reply)          # remove all < chars
    reply = re.sub(r'\*{1,2}([^*]+)\*{1,2}', r'\1', reply)  # **bold** → plain
    reply = re.sub(r'\s+', ' ', reply).strip()   # collapse extra spaces
    reply = reply.replace('"', '').replace("\\", "").strip()
    if not reply or len(reply) < 5:
        reply = fallback_reply(cls, lang)

    return AnalysisResult(
        sentiment=data.get("sentiment", "neutral"),
        sentiment_score=float(data.get("sentiment_score", 0.5)),
        classification=cls,
        confidence=float(data.get("confidence", 0.5)),
        suggested_reply=reply[:300],
        language=lang,
        model_mode="groq",
    )

async def save_result(doc: dict, result: AnalysisResult, analyzed_by: str = ""):
    """Sauvegarde le résultat dans MongoDB."""
    await db.db.comments.update_one(
        {"_id": doc["_id"]},
        {"$set": {
            "sentiment":       result.sentiment,
            "sentiment_score": result.sentiment_score,
            "classification":  result.classification,
            "confidence":      result.confidence,
            "suggested_reply": result.suggested_reply,
            "language":        result.language,
            "model_mode":      result.model_mode,
            "status":          CommentStatus.ANALYZED.value,
            "is_analyzed":     True,
            "analyzed_at":     datetime.utcnow(),
            "analyzed_by":     analyzed_by,
        }}
    )

async def save_learning_example(text: str, result: AnalysisResult, source: str = "auto"):
    """Sauvegarde un exemple haute confiance pour le few-shot futur."""
    if source == "auto" and result.confidence < MIN_CONFIDENCE_TO_LEARN:
        return
    existing = await db.db.analysis_examples.find_one({"text": text[:200]})
    if existing:
        if result.confidence > existing.get("confidence", 0):
            await db.db.analysis_examples.update_one(
                {"_id": existing["_id"]},
                {"$set": {"reply": result.suggested_reply, "confidence": result.confidence, "updated_at": datetime.utcnow()}}
            )
        return
    await db.db.analysis_examples.insert_one({
        "text":           text[:200],
        "reply":          result.suggested_reply,
        "sentiment":      result.sentiment,
        "classification": result.classification,
        "confidence":     result.confidence,
        "lang":           result.language,
        "source":         source,
        "created_at":     datetime.utcnow(),
    })

async def direct_price_reply(text: str, comment: dict | None = None) -> AnalysisResult | None:
    """
    If the comment is purely a price question, reply directly from the DB.
    No Groq call needed — fast, accurate, no hallucination.
    Format: "available X.XX dt" or "not available"
    """
    if not detect_price_question(text):
        return None

    # Try linked product first (from comment URL or parent post URL)
    products = []
    if comment:
        url = comment.get("product_url") or ""
        # Also check the parent post's product_url via post_url or source_url
        if not url:
            for field in ("post_url", "source_url"):
                post_ref = comment.get(field) or ""
                if post_ref:
                    post = await db.db.posts.find_one({
                        "$or": [{"post_url": post_ref}, {"_id": post_ref}]
                    })
                    if post:
                        url = post.get("product_url") or ""
                        if url:
                            break
        if url:
            p = await db.db.products.find_one({"product_url": url})
            if not p:
                from urllib.parse import urlparse
                path = urlparse(url).path.rstrip("/")
                slug = url.rstrip("/").split("/")[-1].lower()
                if path:
                    p = await db.db.products.find_one({
                        "$or": [
                            {"product_url": {"$regex": path.replace("/", "\\/"), "$options": "i"}},
                            {"product_url": {"$regex": slug[:20], "$options": "i"}},
                            {"name":        {"$regex": slug[:20], "$options": "i"}},
                        ]
                    })
            if p:
                products = [p]

    # Fall back to keyword search
    if not products:
        # No linked product — don't dump the full catalogue
        # Just return a generic "DM us" reply
        lang = detect_lang(text)
        if detect_price_question(text):
            reply = "Ba3tholek el prix fi message privé 💛 Taraji Store fi khedmtek" if lang != "fr" else "Nous vous enverrons le prix en message privé 💛 Taraji Store est à votre service"
            return AnalysisResult(
                sentiment="neutral",
                sentiment_score=0.8,
                classification="question",
                confidence=0.9,
                suggested_reply=reply,
                language=lang,
                model_mode="rule_based",
            )
        return None

    lang          = detect_lang(text)
    color_filter  = extract_color_filter(text)
    lines         = []

    for p in products:  # all matching products
        name     = p.get("name", "")
        price    = p.get("price", 0)
        variants = p.get("variants", [])

        # Filter by color if mentioned
        filtered_variants = variants
        if color_filter:
            filtered_variants = [
                v for v in variants
                if any(c in v.get("color", "").lower()
                       for c in COLOR_KEYWORDS.get(color_filter, [color_filter]))
            ]
            if not filtered_variants:
                filtered_variants = variants  # fallback to all if no color match

        total_stock = sum(
            s.get("quantity", 0)
            for v in filtered_variants
            for s in v.get("sizes", [])
        )

        if price and price > 0 and total_stock > 0:
            lines.append(f"{name} : available {price:.2f} dt 💛")
        else:
            lines.append(f"{name} : out of stock ❌")

    if not lines:
        return None

    # Single product — more natural reply
    if len(lines) == 1:
        reply = lines[0]
    else:
        reply = "\n".join(lines)

    return AnalysisResult(
        sentiment="neutral",
        sentiment_score=0.8,
        classification="question",
        confidence=1.0,
        suggested_reply=reply,
        language=detect_lang(text),
        model_mode="rule_based",
    )


async def full_analysis(text: str, comment: dict | None = None) -> AnalysisResult:
  
  
    # Étape 0 : QA exact match — réponse instantanée depuis la base de données
    qa_match = await match_qa(text)
    if qa_match:
        await db.db.qa_answers.update_one(
            {"normalized": qa_match.get("normalized")},
            {"$inc": {"hit_count": 1}}
        )
        return AnalysisResult(
            sentiment=qa_match.get("sentiment", "neutral"),
            sentiment_score=0.99,
            classification=qa_match.get("classification", "question"),
            confidence=1.0,
            suggested_reply=qa_match.get("reply", ""),
            language=detect_lang(text),
            model_mode="rule_based",
        )

    # Étape 1 : règles manuelles
    rules   = await get_all_active_rules()
    lang    = detect_lang(text)
    matched = match_rule(text, rules, lang=lang)

    if matched:
        await db.db.reply_rules.update_one({"_id": matched["_id"]}, {"$inc": {"hit_count": 1}})
        return AnalysisResult(
            sentiment=matched.get("sentiment", "neutral"),
            sentiment_score=0.95,
            classification=matched.get("classification", "other"),
            confidence=1.0,
            suggested_reply=matched["reply"],
            language=lang,
            model_mode="rule_based",
        )

    # Étape 2 : réponse directe prix depuis la DB (pas de Groq)
    price_result = await direct_price_reply(text, comment)
    if price_result:
        return price_result

    # Étape 3 : Groq avec contexte produit
    product_context = await get_product_context(comment) if comment else ""

    # Étape 4 : si pas de contexte produit mais question de prix → chercher dans le catalogue
    if not product_context:
        product_context = await build_price_context(text)

    return await analyze_with_groq(text, product_context)

# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/analysis/comment/{comment_id}")
async def analyze_one(comment_id: str, current_user=Depends(require_operator)):
    """Analyse un seul commentaire avec contexte produit si disponible."""
    comment = await find_comment(comment_id)
    if not comment:
        raise HTTPException(404, detail="Commentaire introuvable")
    result = await full_analysis(comment["text"], comment=comment)
    await save_result(comment, result, analyzed_by=current_user["username"])
    await save_learning_example(comment["text"], result)
    return {"success": True, "comment_id": comment_id, "result": result}

@router.post("/analysis/bulk")
async def analyze_bulk(req: BulkRequest, current_user=Depends(require_operator)):
    """Analyse en lot les commentaires en attente."""
    query = {} if req.reanalyze else {"status": CommentStatus.PENDING.value}
    if req.source and req.source != "all":
        query["source"] = req.source

    comments = await db.db.comments.find(query).limit(req.limit).to_list(req.limit)
    if not comments:
        return {"success": True, "total_analyzed": 0, "message": "Aucun commentaire trouvé"}

    stats = {"positive": 0, "negative": 0, "neutral": 0, "errors": 0, "rule_based": 0}
    for comment in comments:
        try:
            result = await full_analysis(comment["text"], comment=comment)
            await save_result(comment, result, analyzed_by=current_user["username"])
            await save_learning_example(comment["text"], result)
            stats[result.sentiment] = stats.get(result.sentiment, 0) + 1
            if result.model_mode == "rule_based":
                stats["rule_based"] += 1
            else:
                await asyncio.sleep(GROQ_DELAY)
        except Exception as e:
            stats["errors"] += 1
            logger.error(f"Erreur analyse {comment['_id']}: {e}")

    return {"success": True, "total_analyzed": len(comments) - stats["errors"], "details": stats}

@router.post("/analysis/feedback")
async def submit_feedback(req: FeedbackRequest, current_user=Depends(require_operator)):
    """Opérateur approuve/corrige une réponse — sauvegardé pour le few-shot."""
    comment = await find_comment(req.comment_id)
    if not comment:
        raise HTTPException(404, detail="Commentaire introuvable")

    update = {
        "suggested_reply": req.approved_reply,
        "reply_approved":  True,
        "approved_by":     current_user["username"],
        "approved_at":     datetime.utcnow(),
        "status":          CommentStatus.REVIEWED.value,
    }
    if req.sentiment:      update["sentiment"]      = req.sentiment
    if req.classification: update["classification"] = req.classification
    await db.db.comments.update_one({"_id": comment["_id"]}, {"$set": update})

    # Sauvegarde comme exemple prioritaire (confidence=1.0)
    await db.db.analysis_examples.update_one(
        {"text": comment["text"][:200]},
        {"$set": {
            "text":           comment["text"][:200],
            "reply":          req.approved_reply,
            "sentiment":      req.sentiment or comment.get("sentiment", "neutral"),
            "classification": req.classification or comment.get("classification", "other"),
            "confidence":     1.0,
            "lang":           comment.get("language", "ar"),
            "source":         "operator_feedback",
            "approved_by":    current_user["username"],
            "created_at":     datetime.utcnow(),
        }},
        upsert=True
    )
    return {"success": True, "message": "Réponse approuvée et ajoutée aux exemples few-shot"}

@router.get("/analysis/stats")
async def get_stats(_=Depends(require_operator)):
    """Statistiques globales d'analyse."""
    total    = await db.db.comments.count_documents({})
    analyzed = await db.db.comments.count_documents({"status": CommentStatus.ANALYZED.value})
    pending  = await db.db.comments.count_documents({"status": CommentStatus.PENDING.value})
    reviewed = await db.db.comments.count_documents({"status": CommentStatus.REVIEWED.value})
    flagged  = await db.db.comments.count_documents({"status": CommentStatus.FLAGGED.value})
    spam     = await db.db.comments.count_documents({"status": CommentStatus.SPAM.value})
    positive = await db.db.comments.count_documents({"sentiment": "positive"})
    negative = await db.db.comments.count_documents({"sentiment": "negative"})
    neutral  = await db.db.comments.count_documents({"sentiment": "neutral"})
    pos_pct  = round(positive / analyzed * 100, 1) if analyzed else 0
    neg_pct  = round(negative / analyzed * 100, 1) if analyzed else 0
    return {
        "overview": {
            "total_comments": total,
            "total":          total,
            "analyzed":       analyzed,
            "pending":        pending,
            "reviewed":       reviewed,
            "flagged":        flagged,
            "spam":           spam,
            "analysis_rate":  f"{round(analyzed / total * 100, 1) if total else 0}%",
        },
        "sentiment": {
            "positive":         positive,
            "negative":         negative,
            "neutral":          neutral,
            "positive_percent": f"{pos_pct}%",
            "negative_percent": f"{neg_pct}%",
        },
        "classification": {
            c: await db.db.comments.count_documents({"classification": c})
            for c in ("complaint", "encouragement", "question", "other")
        },
        "few_shot_examples": await db.db.analysis_examples.count_documents({}),
    }

@router.post("/analysis/test")
async def test_groq(_=Depends(require_operator)):
    """Teste le pipeline sur 3 exemples (Darija + Français)."""
    tests = [
        "Ya raby 😍😍😍 Taraji Store 3andi",
        "Ma commande est en retard depuis 2 semaines !",
        "chhal el prix mte3 el jersey el jdid?",
    ]
    results = []
    for text in tests:
        r = await full_analysis(text)
        results.append({"text": text, "result": r.dict()})
    return {"success": True, "tests": results}

@router.post("/analysis/examples/add")
async def add_example(data: ExampleRequest, current_user=Depends(require_operator)):
    """
    Ajoute un exemple question → réponse manuellement.
    Cet exemple sera injecté dans les prochains appels Groq (few-shot).

    Exemple :
    {
      "text": "chhal el prix mte3 el jersey?",
      "reply": "Marhba! Ba3tholek el prix fi message privé 💛",
      "sentiment": "neutral",
      "classification": "question",
      "language": "ar"
    }
    """
    await db.db.analysis_examples.update_one(
        {"text": data.text[:200]},
        {"$set": {
            "text":           data.text[:200],
            "reply":          data.reply,
            "sentiment":      data.sentiment,
            "classification": data.classification,
            "confidence":     1.0,
            "lang":           data.language,
            "source":         "manual",
            "added_by":       current_user["username"],
            "created_at":     datetime.utcnow(),
        }},
        upsert=True
    )
    total = await db.db.analysis_examples.count_documents({})
    return {
        "success": True,
        "message": f"Exemple ajouté — {total} exemples au total dans la base few-shot",
        "preview": {"question": data.text[:80], "reply": data.reply[:80]},
    }

@router.post("/analysis/examples/bulk")
async def add_examples_bulk(data: ExampleBulkRequest, current_user=Depends(require_operator)):
    """
    Ajoute plusieurs exemples question → réponse en une seule requête.

    Exemple :
    {
      "examples": [
        {"text":  prix?", "reply": "Ba3tholek fi message privé 💛", "language": "ar"},
        {"text": "quel est le prix?", "reply": "Nous vous enverrons le prix en MP 💛", "language": "fr"},
        {"text": "3andkom XL?", "reply": "Marhba! 3andna barcha tailles 💛", "language": "ar", "classification": "question"}
      ]
    }
    """
    saved = 0
    for ex in data.examples:
        await db.db.analysis_examples.update_one(
            {"text": ex.text[:200]},
            {"$set": {
                "text":           ex.text[:200],
                "reply":          ex.reply,
                "sentiment":      ex.sentiment,
                "classification": ex.classification,
                "confidence":     1.0,
                "lang":           ex.language,
                "source":         "manual",
                "added_by":       current_user["username"],
                "created_at":     datetime.utcnow(),
            }},
            upsert=True
        )
        saved += 1

    total = await db.db.analysis_examples.count_documents({})
    return {"success": True, "saved": saved, "total_in_db": total}

@router.get("/analysis/examples")
async def list_examples(limit: int = 50, current_user=Depends(require_operator)):
    """Liste tous les exemples few-shot (manuels + approuvés)."""
    examples = await db.db.analysis_examples.find({}).sort("created_at", -1).limit(limit).to_list(limit)
    return {
        "total":    await db.db.analysis_examples.count_documents({}),
        "manual":   await db.db.analysis_examples.count_documents({"source": "manual"}),
        "approved": await db.db.analysis_examples.count_documents({"source": "operator_feedback"}),
        "auto":     await db.db.analysis_examples.count_documents({"source": "auto"}),
        "examples": [
            {
                "text":           e.get("text", ""),
                "reply":          e.get("reply", ""),
                "language":       e.get("lang", "ar"),
                "classification": e.get("classification"),
                "source":         e.get("source"),
                "added_by":       e.get("added_by", ""),
            }
            for e in examples
        ],
    }

@router.delete("/analysis/examples/delete")
async def delete_example(text: str, current_user=Depends(require_operator)):
    """Supprime un exemple par son texte."""
    result = await db.db.analysis_examples.delete_one({"text": text[:200]})
    if result.deleted_count == 0:
        raise HTTPException(404, detail="Exemple introuvable")
    return {"success": True, "message": "Exemple supprimé"}

@router.delete("/analysis/examples/reset")
async def reset_examples(_=Depends(require_admin)):
    """Supprime tous les exemples few-shot — réservé aux admins."""
    result = await db.db.analysis_examples.delete_many({})
    return {"success": True, "deleted": result.deleted_count}
