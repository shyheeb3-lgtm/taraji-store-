# app/api/endpoints/scraping.py
from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import logging, asyncio, httpx, re
from bson import ObjectId

from app.core.permissions import require_operator
from app.core.db import db
from app.core.utils import detect_lang
from app.models.comment import CommentCreate, CommentSource, CommentStatus, SocialMediaMetadata

router = APIRouter()
logger = logging.getLogger(__name__)

APIFY_BASE        = "https://api.apify.com/v2"
FB_POSTS_ACTOR    = "apify~facebook-posts-scraper"
FB_COMMENTS_ACTOR = "apify~facebook-comments-scraper"
IG_ACTOR          = "apify~instagram-post-scraper"
IG_COMMENTS_ACTOR = "apify~instagram-comment-scraper"
TT_SCRAPER_ACTOR  = "clockworks~tiktok-scraper"
TT_COMMENTS_ACTOR = "clockworks~tiktok-comments-scraper"

TARAJI_STORE_DOMAIN = "tarajistore.com"
SHORT_URL_PATTERN   = re.compile(
    r'https?://(?:tinyurl\.com|bit\.ly|t\.co|rb\.gy|shorturl\.at|cutt\.ly|ow\.ly|tiny\.cc)'
    r'[^\s"\'<>\]\)]*',
    re.IGNORECASE
)

# ── Request models ────────────────────────────────────────────────────────────

class FacebookRequest(BaseModel):
    apify_token:     str
    page_url:        str
    max_posts:       int  = Field(200,   ge=1, le=2000)
    max_comments:    int  = Field(5000,  ge=1, le=100000)
    include_replies: bool = True
    save_to_db:      bool = True

class InstagramRequest(BaseModel):
    apify_token:  str
    page_url:     str
    max_posts:    int  = Field(50,   ge=1, le=500)
    max_comments: int  = Field(1000, ge=1, le=50000)
    save_to_db:   bool = True

class TikTokRequest(BaseModel):
    apify_token:  str
    page_url:     str  = Field(..., description="URL du profil, d'une video ou d'un hashtag TikTok")
    max_videos:   int  = Field(50,   ge=1, le=500)
    max_comments: int  = Field(1000, ge=1, le=50000)
    save_to_db:   bool = True

# ── Helpers ───────────────────────────────────────────────────────────────────

def extract_product_url(item: dict) -> str | None:
    """
    Extrait l'URL produit depuis un item Apify brut.
    Cherche d'abord tarajistore.com direct, puis les URLs raccourcies (tinyurl, bit.ly...).
    """
    for link in item.get("links", []) or []:
        url = link if isinstance(link, str) else (link.get("url") or link.get("href") or "")
        if TARAJI_STORE_DOMAIN in url:
            return url.split("?")[0]
    for att in item.get("attachments", []) or []:
        url = att.get("url") or att.get("link") or att.get("targetUrl") or ""
        if TARAJI_STORE_DOMAIN in url:
            return url.split("?")[0]
    for field in ("sharedUrl", "externalUrl", "targetUrl", "link", "productUrl"):
        url = item.get(field) or ""
        if TARAJI_STORE_DOMAIN in url:
            return url.split("?")[0]
    text = item.get("text") or item.get("message") or item.get("caption") or ""
    # Direct tarajistore.com links
    direct = re.findall(r'https?://[^\s"\'<>]+tarajistore\.com[^\s"\'<>]*', text)
    if direct:
        return direct[0].split("?")[0]
    # Shortened URLs (tinyurl, bit.ly, etc.) — stored as-is, resolved by repair script
    short = SHORT_URL_PATTERN.findall(text)
    if short:
        return short[0]
    return None


def _get_post_url(item: dict) -> str:
    """
    Extrait l'URL canonique du POST parent depuis un item de commentaire Apify.
    Facebook comments actor uses 'facebookUrl' (the reel/post URL) or 'inputUrl'.
    """
    return (
        item.get("facebookUrl")      # Facebook comments actor — most reliable
        or item.get("inputUrl")      # fallback: the URL that was scraped
        or item.get("postUrl")
        or item.get("post_url")
        or item.get("pageUrl")
        or item.get("page_url")
        or item.get("videoUrl")
        or item.get("webVideoUrl")
        or ""
    )


async def run_actor(actor_id: str, token: str, input_data: dict) -> List[dict]:
    """Lance un acteur Apify et attend les resultats par polling (max 15 min)."""
    headers = {"Authorization": f"Bearer {token}"}
    async with httpx.AsyncClient(timeout=900) as client:
        run = (await client.post(f"{APIFY_BASE}/acts/{actor_id}/runs", headers=headers, json=input_data)).json()
        if "data" not in run:
            raise HTTPException(400, detail=f"Erreur Apify : {run}")
        run_id = run["data"]["id"]
        ds_id  = run["data"]["defaultDatasetId"]

        for attempt in range(180):   # 15 min max
            await asyncio.sleep(5)
            status = (await client.get(f"{APIFY_BASE}/actor-runs/{run_id}", headers=headers)).json()["data"]["status"]
            if attempt % 12 == 0:
                logger.info(f"Apify [{actor_id}] status={status} attempt={attempt+1}/180")
            if status == "SUCCEEDED":
                break
            if status in ("FAILED", "ABORTED", "TIMED-OUT"):
                raise HTTPException(500, detail=f"Acteur Apify {status} — run_id: {run_id}")

        # Paginated fetch — no limit on total items
        all_items, offset, page_size = [], 0, 1000
        while True:
            page = (await client.get(
                f"{APIFY_BASE}/datasets/{ds_id}/items",
                headers=headers,
                params={"format": "json", "clean": True, "offset": offset, "limit": page_size}
            )).json()
            if not page:
                break
            all_items.extend(page)
            if len(page) < page_size:
                break
            offset += page_size

        logger.info(f"Apify [{actor_id}] fetched {len(all_items)} items total")
        return all_items


def _extract_fb_image(p: dict) -> str | None:
    """Extract first image URL from Facebook post media array."""
    for m in (p.get("media") or []):
        photo = m.get("photo") or {}
        for key in ("image", "uri", "src", "url"):
            val = photo.get(key) or m.get(key) or ""
            url = val if isinstance(val, str) else ""
            if url and url.startswith("http") and "facebook" not in url.lower():
                return url
        for img in (m.get("images") or []):
            src = img.get("src") or img.get("uri") or img.get("url") or ""
            src = src if isinstance(src, str) else ""
            if src and src.startswith("http"):
                return src
    for ph in (p.get("photos") or []):
        src = ph.get("src") or ph.get("uri") or ph.get("url") or ""
        src = src if isinstance(src, str) else ""
        if src and src.startswith("http"):
            return src
    return None

def _extract_fb_video(p: dict) -> str | None:
    """Extract video URL from Facebook post."""
    for m in (p.get("media") or []):
        video = m.get("video") or {}
        for key in ("src", "uri", "url", "videoUrl"):
            val = video.get(key) or m.get(key) or ""
            url = val if isinstance(val, str) else ""
            if url and url.startswith("http") and (".mp4" in url or "video" in url.lower()):
                return url
    val = p.get("videoUrl") or ""
    return val if isinstance(val, str) and val.startswith("http") else None

async def save_posts(raw_posts: List[dict], source: str, username: str) -> int:
    """
    Sauvegarde les posts dans la collection 'posts'.
    Upsert sur post_url — pas de doublons si on re-scrape.
    """
    if not raw_posts:
        return 0
    saved = 0
    now   = datetime.utcnow()
    for p in raw_posts:
        post_url = (
            p.get("url") or p.get("postUrl") or p.get("link")
            or p.get("webVideoUrl") or p.get("videoUrl")
        )
        if not post_url:
            continue
        product_url = extract_product_url(p)
        doc = {
            "source":         source,
            "post_url":       post_url,
            "product_url":    product_url,
            "has_product":    product_url is not None,
            "text":           (p.get("text") or p.get("message") or p.get("caption") or p.get("description") or "")[:2000],
            "author":         p.get("authorName") or p.get("ownerUsername") or p.get("uniqueId") or (p.get("authorMeta") or {}).get("name"),
            "author_id":      str(p.get("authorId") or p.get("ownerId") or p.get("userId") or ""),
            "likes_count":    p.get("likesCount") or p.get("likes") or p.get("diggCount") or 0,
            "comments_count": p.get("commentsCount") or p.get("comments") or 0,
            "shares_count":   p.get("sharesCount") or p.get("shares") or 0,
            "published_at":   p.get("time") or p.get("timestamp") or p.get("createTime"),
            "imported_by":    username,
            "imported_at":    now,
            "raw_data":       p,
            # ── Media ──────────────────────────────────────────────────────
            # TikTok: coverUrl from videoMeta, webVideoUrl for embed link
            # Facebook: extract from media array
            # Instagram: displayUrl is the image
            "thumbnail_url":  (p.get("videoMeta") or {}).get("coverUrl")
                              or p.get("displayUrl")
                              or p.get("thumbnailUrl")
                              or p.get("previewUrl")
                              or _extract_fb_image(p)
                              or None,
            "video_url":      p.get("webVideoUrl") or p.get("videoUrl") or _extract_fb_video(p) or None,
            "image_url":      p.get("displayUrl") or p.get("imageUrl") or _extract_fb_image(p) or None,
            "media_type":     "video" if (p.get("webVideoUrl") or p.get("videoUrl") or _extract_fb_video(p)) else
                              "image" if (p.get("displayUrl") or p.get("imageUrl") or _extract_fb_image(p)) else None,
        }
        await db.db.posts.update_one(
            {"post_url": post_url},
            {"$set": doc, "$setOnInsert": {"_id": str(ObjectId())}},
            upsert=True,
        )
        saved += 1
    logger.info(f"Upserted {saved} posts from {source}")
    return saved


async def bulk_save(
    comments:     List[CommentCreate],
    username:     str,
    source:       str,
    post_urls:    List[str | None] | None = None,   # canonical post URL per comment
    product_urls: List[str | None] | None = None,
) -> int:
    """
    Insere en lot les commentaires dans MongoDB.
    - post_urls[i]    : URL canonique du post parent (pour le lien post<->comment)
    - product_urls[i] : URL produit Taraji Store extrait du post parent
    """
    if not comments:
        return 0
    docs = []
    for i, c in enumerate(comments):
        d = c.dict()
        d["source"] = d["source"].value if hasattr(d["source"], "value") else d["source"]
        if d.get("social_metadata") and hasattr(d["social_metadata"], "dict"):
            d["social_metadata"] = d["social_metadata"].dict()
        d.update({
            "_id":           str(ObjectId()),
            "status":        CommentStatus.PENDING.value,
            "is_analyzed":   False,
            "created_at":    datetime.utcnow(),
            "imported_by":   username,
            "imported_at":   datetime.utcnow(),
            "import_method": "apify",
        })
        # Store canonical post URL separately so we can always join back to the post
        if post_urls and i < len(post_urls) and post_urls[i]:
            d["post_url"] = post_urls[i]
        if product_urls and i < len(product_urls) and product_urls[i]:
            d["product_url"] = product_urls[i]
        docs.append(d)
    await db.db.comments.insert_many(docs)
    logger.info(f"Saved {len(docs)} comments from {source}")
    return len(docs)

# ── Scraping endpoints ────────────────────────────────────────────────────────

@router.post("/scrape/facebook/auto")
async def scrape_facebook(req: FacebookRequest, current_user=Depends(require_operator)):
    """Scrape TOUS les posts et commentaires d'une page Facebook via Apify."""
    posts_raw = await run_actor(FB_POSTS_ACTOR, req.apify_token, {
        "startUrls":          [{"url": req.page_url}],
        "maxPosts":           req.max_posts,
        "maxPostComments":    0,          # we fetch comments separately via comments actor
        "scrapeAbout":        False,
        "scrapeReviews":      False,
        "scrapePosts":        True,
        "scrapeComments":     False,
        "includePromotedPosts": False,
        "proxyConfiguration": {"useApifyProxy": True},
    })

    posts_saved = await save_posts(posts_raw, "facebook", current_user["username"]) if req.save_to_db else 0

    # Build canonical post_url -> product_url map
    post_product_map: dict[str, str | None] = {}
    post_urls_list: list[str] = []
    for p in posts_raw:
        purl = p.get("url") or p.get("postUrl") or p.get("link")
        if purl:
            post_urls_list.append(purl)
            post_product_map[purl] = extract_product_url(p)

    if not post_urls_list:
        raise HTTPException(404, detail="Aucun post trouve — verifiez l'URL de la page")

    raw_comments = await run_actor(FB_COMMENTS_ACTOR, req.apify_token, {
        "startUrls":             [{"url": u} for u in post_urls_list],
        "maxComments":           req.max_comments,
        "maxCommentsPerPost":    req.max_comments,
        "maxRepliesPerComment":  100,
        "includeNestedComments": req.include_replies,
        "viewOption":            "RANKED_UNFILTERED",   # get all comments not just top ones
        "proxyConfiguration":    {"useApifyProxy": True},
    })

    comments, c_post_urls, c_product_urls = [], [], []
    for item in raw_comments:
        text = (item.get("text") or item.get("comment") or item.get("message") or "").strip()
        if not text:
            continue

        # Canonical post URL — prefer postUrl field, fall back to pageUrl
        canonical_post_url = _get_post_url(item)

        comments.append(CommentCreate(
            text=text[:2000],
            author=item.get("authorName") or item.get("profileName") or item.get("userName") or "User",
            author_id=str(item.get("authorId") or item.get("profileId") or ""),
            source=CommentSource.FACEBOOK,
            source_url=canonical_post_url,
            language=detect_lang(text),
            social_metadata=SocialMediaMetadata(
                post_id=str(item.get("postId") or item.get("facebookId") or ""),
                likes_count=item.get("likesCount") or item.get("reactions") or 0,
            ),
            raw_data=item,
        ))
        c_post_urls.append(canonical_post_url or None)
        c_product_urls.append(post_product_map.get(canonical_post_url) or extract_product_url(item))

    saved  = await bulk_save(comments, current_user["username"], "facebook", c_post_urls, c_product_urls) if req.save_to_db else 0
    linked = sum(1 for u in c_product_urls if u)
    return {
        "success":                    True,
        "posts_saved":                posts_saved,
        "comments_imported":          saved,
        "posts_found":                len(post_urls_list),
        "comments_linked_to_product": linked,
        "source":                     "facebook",
    }


@router.post("/scrape/instagram/auto")
async def scrape_instagram(req: InstagramRequest, current_user=Depends(require_operator)):
    """Scrape posts (with images/videos) and all comments from an Instagram account via Apify."""
    page_url   = req.page_url.strip().rstrip("/")
    ig_username = page_url.split("?")[0].rstrip("/").split("/")[-1].lstrip("@")
    if not ig_username:
        raise HTTPException(400, detail="Impossible d'extraire le nom d'utilisateur Instagram")

    # ── Pass 1: scrape posts (images, videos, reels, captions) ───────────────
    raw_posts = await run_actor(IG_ACTOR, req.apify_token, {
        "username":           [ig_username],
        "resultsLimit":       req.max_posts,
        "proxyConfiguration": {"useApifyProxy": True},
    })

    posts_saved = await save_posts(raw_posts, "instagram", current_user["username"]) if req.save_to_db else 0

    # Build list of post URLs for comments scraping
    post_urls_list = []
    for p in raw_posts:
        short_code = p.get("shortCode") or ""
        if short_code:
            post_urls_list.append(f"https://www.instagram.com/p/{short_code}/")

    if not post_urls_list:
        return {
            "success":       True,
            "posts_saved":   posts_saved,
            "comments_imported": 0,
            "username":      ig_username,
            "source":        "instagram",
            "note":          "No post URLs found for comment scraping",
        }

    # ── Pass 2: scrape ALL comments for each post ─────────────────────────────
    raw_comments = await run_actor(IG_COMMENTS_ACTOR, req.apify_token, {
        "directUrls":         post_urls_list,
        "resultsLimit":       req.max_comments,
        "proxyConfiguration": {"useApifyProxy": True},
    })
    comments, c_post_urls, c_product_urls = [], [], []
    for item in raw_comments:
        text = (item.get("text") or item.get("commentText") or item.get("comment") or "").strip()
        if not text:
            continue
        short_code         = item.get("postShortCode") or item.get("shortCode") or ""
        canonical_post_url = (
            f"https://www.instagram.com/p/{short_code}/"
            if short_code else
            item.get("postUrl") or page_url
        )
        comments.append(CommentCreate(
            text=text[:2000],
            author=item.get("ownerUsername") or item.get("username") or item.get("commentatorUsername") or "User",
            author_id=str(item.get("ownerId") or item.get("id") or item.get("commentatorId") or ""),
            source=CommentSource.INSTAGRAM,
            source_url=canonical_post_url,
            language=detect_lang(text),
            social_metadata=SocialMediaMetadata(
                post_id=str(item.get("postId") or short_code),
                likes_count=item.get("likesCount") or item.get("likes") or 0,
            ),
            raw_data=item,
        ))
        c_post_urls.append(canonical_post_url)
        c_product_urls.append(extract_product_url(item))

    saved  = await bulk_save(comments, current_user["username"], "instagram", c_post_urls, c_product_urls) if req.save_to_db else 0
    linked = sum(1 for u in c_product_urls if u)
    return {
        "success":                    True,
        "posts_saved":                posts_saved,
        "comments_imported":          saved,
        "posts_found":                len(post_urls_list),
        "comments_linked_to_product": linked,
        "username":                   ig_username,
        "source":                     "instagram",
    }


@router.post("/scrape/tiktok/auto")
async def scrape_tiktok(req: TikTokRequest, current_user=Depends(require_operator)):
    """Scrape TOUTES les videos et commentaires TikTok via Apify."""
    url        = req.page_url.strip()
    is_video   = "/video/" in url
    is_hashtag = "/tag/" in url or "/hashtag/" in url.lower()
    raw_videos: list[dict] = []
    video_urls: list[str]  = []

    if is_video:
        video_urls = [url]
    else:
        actor_input = (
            {"hashtags": [url.rstrip("/").split("/")[-1].lstrip("#")], "resultsPerPage": req.max_videos, "maxItems": req.max_videos}
            if is_hashtag else
            {"profiles": [url.rstrip("/").split("/")[-1].lstrip("@")], "resultsPerPage": req.max_videos, "maxItems": req.max_videos}
        )
        raw_videos = await run_actor(TT_SCRAPER_ACTOR, req.apify_token, actor_input)
        video_urls = [
            v.get("webVideoUrl") or v.get("videoUrl") or v.get("url")
            for v in raw_videos
            if v.get("webVideoUrl") or v.get("videoUrl") or v.get("url")
        ]

    if not video_urls:
        raise HTTPException(404, detail="Aucune video trouvee — verifiez l'URL ou le nom du profil TikTok")

    posts_saved = await save_posts(raw_videos, "tiktok", current_user["username"]) if req.save_to_db and raw_videos else 0

    raw_comments = await run_actor(TT_COMMENTS_ACTOR, req.apify_token, {
        "postURLs":   video_urls,
        "maxComments": req.max_comments,
    })

    comments, c_post_urls, c_product_urls = [], [], []
    for item in raw_comments:
        text = (item.get("text") or item.get("commentText") or item.get("comment") or "").strip()
        if not text:
            continue
        video_id           = str(item.get("videoId") or item.get("aweme_id") or "")
        canonical_post_url = item.get("videoUrl") or item.get("webVideoUrl") or url
        comments.append(CommentCreate(
            text=text[:2000],
            author=item.get("uniqueId") or (item.get("authorMeta") or {}).get("name") or item.get("username") or "User",
            author_id=str(item.get("userId") or item.get("uid") or ""),
            source=CommentSource.TIKTOK,
            source_url=canonical_post_url,
            language=detect_lang(text),
            social_metadata=SocialMediaMetadata(
                post_id=video_id,
                likes_count=item.get("diggCount") or item.get("likesCount") or 0,
            ),
            raw_data=item,
        ))
        c_post_urls.append(canonical_post_url)
        c_product_urls.append(extract_product_url(item))

    saved  = await bulk_save(comments, current_user["username"], "tiktok", c_post_urls, c_product_urls) if req.save_to_db else 0
    linked = sum(1 for u in c_product_urls if u)
    return {
        "success":                    True,
        "posts_saved":                posts_saved,
        "comments_imported":          saved,
        "videos_found":               len(video_urls),
        "comments_linked_to_product": linked,
        "source":                     "tiktok",
        "url":                        url,
    }

# ── Posts endpoints ───────────────────────────────────────────────────────────

@router.get("/posts")
async def list_posts(
    source:      Optional[str]  = Query(None),
    has_product: Optional[bool] = Query(None),
    skip:        int            = Query(0,   ge=0),
    limit:       int            = Query(50,  ge=1, le=200),
    _=Depends(require_operator),
):
    query: dict = {}
    if source:
        query["source"] = source
    if has_product is not None:
        query["has_product"] = has_product
    total = await db.db.posts.count_documents(query)
    docs  = await db.db.posts.find(query, {"raw_data": 0}).sort("imported_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"total": total, "posts": [{**d, "id": str(d["_id"])} for d in docs]}

@router.get("/posts/{post_id}")
async def get_post(post_id: str, _=Depends(require_operator)):
    doc = await db.db.posts.find_one({"_id": post_id})
    if not doc:
        raise HTTPException(404, detail="Post introuvable")
    result = {**{k: v for k, v in doc.items() if k != "raw_data"}, "id": str(doc["_id"])}

    product_url = doc.get("product_url")
    if product_url:
        product = await db.db.products.find_one({"product_url": product_url, "is_active": True})
        if not product:
            from urllib.parse import urlparse
            path = urlparse(product_url).path.rstrip("/")
            if path:
                product = await db.db.products.find_one({
                    "product_url": {"$regex": path.replace("/", "\\/"), "$options": "i"},
                    "is_active": True,
                })
        if product:
            from app.api.endpoints.products import _serialize
            result["linked_product"] = _serialize(product)

    post_url = doc.get("post_url", "")
    base_url = post_url.split("/video/")[0] if "/video/" in post_url else None
    or_conditions = [{"post_url": post_url}, {"source_url": post_url}]
    if base_url:
        or_conditions += [{"post_url": base_url}, {"source_url": base_url}]
    # Count comments linked by post_url field (new) OR source_url (legacy)
    result["scraped_comments_count"] = await db.db.comments.count_documents({"$or": or_conditions})
    return result


@router.get("/posts/{post_id}/comments")
async def get_post_comments(
    post_id: str,
    skip:  int = Query(0,   ge=0),
    limit: int = Query(200, ge=1, le=1000),
    _=Depends(require_operator),
):
    """
    Retourne TOUS les commentaires d'un post.
    Cherche par post_url (nouveau champ) ET source_url (legacy) pour couvrir
    les deux formats de sauvegarde.
    """
    doc = await db.db.posts.find_one({"_id": post_id}, {"post_url": 1})
    if not doc:
        raise HTTPException(404, detail="Post introuvable")

    post_url = doc.get("post_url", "")

    # Match comments saved with either field
    # Also handle TikTok case where comments were saved with profile URL
    # but post has full video URL
    base_url = post_url.split("/video/")[0] if "/video/" in post_url else None

    or_conditions = [{"post_url": post_url}, {"source_url": post_url}]
    if base_url:
        or_conditions += [{"post_url": base_url}, {"source_url": base_url}]

    query = {"$or": or_conditions}
    total    = await db.db.comments.count_documents(query)
    comments = await db.db.comments.find(query).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)

    return {
        "post_id":  post_id,
        "post_url": post_url,
        "total":    total,
        "comments": [{**{k: v for k, v in c.items() if k != "raw_data"}, "id": str(c["_id"])} for c in comments],
    }

# ── Utility endpoints ─────────────────────────────────────────────────────────

@router.post("/scrape/test")
async def test_apify(apify_token: str, _=Depends(require_operator)):
    async with httpx.AsyncClient() as client:
        res = await client.get(f"{APIFY_BASE}/users/me", headers={"Authorization": f"Bearer {apify_token}"})
    if res.status_code != 200:
        raise HTTPException(401, detail="Token Apify invalide ou expire")
    data = res.json().get("data", {})
    return {"success": True, "user": data.get("username"), "plan": data.get("plan", {}).get("id")}


@router.get("/scrape/status")
async def scrape_status(_=Depends(require_operator)):
    fb = await db.db.comments.count_documents({"source": "facebook"})
    ig = await db.db.comments.count_documents({"source": "instagram"})
    tt = await db.db.comments.count_documents({"source": "tiktok"})
    return {
        "status":  "active",
        "scraper": "Apify",
        "statistics": {
            "total":               fb + ig + tt,
            "facebook":            fb,
            "instagram":           ig,
            "tiktok":              tt,
            "posts_saved":         await db.db.posts.count_documents({}),
            "posts_with_product":  await db.db.posts.count_documents({"has_product": True}),
            "pending":             await db.db.comments.count_documents({"status": CommentStatus.PENDING.value}),
            "analyzed":            await db.db.comments.count_documents({"status": CommentStatus.ANALYZED.value}),
        }
    }
