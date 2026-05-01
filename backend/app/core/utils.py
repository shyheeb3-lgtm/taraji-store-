# app/core/utils.py
import re
from fastapi import Request
from app.core.config import settings
from app.core.security import decode_token


def detect_lang(text: str) -> str:
    """
    Détecte la langue d'un texte : Darija/Arabe, Français ou Anglais.

    Ordre de priorité :
    1. Script arabe Unicode (U+0600–U+06FF) → "ar"
    2. Mots-clés Darija tunisienne translittérée → "ar"
    3. Mots-clés français courants → "fr"
    4. Mots-clés anglais courants → "en"
    5. Défaut → "ar" (la majorité des commentaires Taraji Store sont en Darija)
    """
    # 1. Présence de caractères arabes (script natif)
    if any('\u0600' <= c <= '\u06FF' for c in text):
        return "ar"

    t = text.lower()

    # 2. Darija tunisienne translittérée (chiffres + lettres latines)
    DARIJA_KEYWORDS = re.compile(
        r'\b('
        # salutations / interjections
        r'ya|yaa|yasser|salam|ahla|marhba|marhaba|ahlan|'
        # pronoms / particules
        r'3andi|3andek|3andha|3andna|3la|3lik|3liha|3lina|'
        r'fi|fih|fiha|fina|men|min|bech|besh|'
        # verbes courants
        r'nchoufek|nchoufu|njiw|njik|nkallmek|nkallmu|'
        r'7abbet|7abbou|7abit|7abi|7atta|'
        r'yji|yjiw|yekhou|yekhi|'
        # adjectifs / adverbes
        r'barcha|behi|behia|mrigel|mrigla|'
        r'mabrouk|barka|yikhzi|'
        r'sa7bi|sa7ba|khouya|khti|'
        # questions / prix
        r'b9addech|b9adech|9addech|chhal|chnou|chkoun|kifech|'
        r'win|waqteh|waqtash|'
        # mots courants
        r'mte3|mte3ha|mte3na|mte3hom|'
        r'lazem|lezem|nchallah|inchallah|'
        r'taw|tawa|haka|hekka|'
        r'weld|bnet|kbir|sghir|'
        r'taraji|tounsi|tounsia|'
        r'jersey|maillot|commande|livraison'
        r')\b',
        re.IGNORECASE
    )
    if DARIJA_KEYWORDS.search(t):
        return "ar"

    # 3. Français
    FR_KEYWORDS = re.compile(
        r'\b(je|tu|il|elle|nous|vous|ils|elles|'
        r'merci|bonjour|bonsoir|svp|stp|'
        r'tres|bien|aussi|pas|mais|avec|pour|sur|par|'
        r'prix|commande|livraison|disponible|taille|couleur|'
        r'acheter|commander|payer|recevoir|'
        r'produit|article|qualite|'
        r'combien|quand|comment|pourquoi|'
        r'oui|non|peut|peut-etre)\b',
        re.IGNORECASE
    )
    if FR_KEYWORDS.search(t):
        return "fr"

    # 4. Anglais
    EN_KEYWORDS = re.compile(
        r'\b(the|this|that|is|are|was|were|'
        r'i|you|he|she|we|they|'
        r'how|much|when|where|what|why|'
        r'price|size|color|order|delivery|available|'
        r'good|great|love|nice|best|'
        r'please|thank|thanks|hello|hi)\b',
        re.IGNORECASE
    )
    if EN_KEYWORDS.search(t):
        return "en"

    # 5. Défaut : Darija (majorité des commentaires Taraji Store)
    return "ar"


def token_from_request(request: Request) -> str | None:
    """Lit le token JWT depuis le cookie httpOnly ou le header Authorization."""
    cookie = request.cookies.get(settings.COOKIE_NAME)
    if cookie:
        return cookie
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:]
    return None


async def user_from_request(request: Request, db) -> dict | None:
    """Décode le token et retourne le document utilisateur MongoDB."""
    token = token_from_request(request)
    if not token:
        return None
    payload = decode_token(token)
    if not payload:
        return None
    return await db.db.users.find_one({"username": payload.get("sub")})
