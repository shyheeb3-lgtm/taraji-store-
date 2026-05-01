# app/models/post.py
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum


class PostSource(str, Enum):
    FACEBOOK  = "facebook"
    INSTAGRAM = "instagram"
    TIKTOK    = "tiktok"


class PostResponse(BaseModel):
    id:           str
    source:       PostSource
    post_url:     Optional[str]  = None   # URL du post sur le réseau social
    product_url:  Optional[str]  = None   # URL du produit Taraji Store dans le post
    text:         Optional[str]  = None   # Texte / caption du post
    author:       Optional[str]  = None
    author_id:    Optional[str]  = None
    likes_count:  Optional[int]  = 0
    comments_count: Optional[int] = 0
    shares_count: Optional[int]  = 0
    published_at: Optional[datetime] = None
    imported_by:  Optional[str]  = None
    imported_at:  Optional[datetime] = None
    has_product:  bool           = False  # True si product_url extrait
