# app/models/comment.py
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum

# Énumérations : sentiment, source et statut d'un commentaire
class SentimentType(str, Enum):
    POSITIVE = "positive"
    NEGATIVE = "negative"
    NEUTRAL  = "neutral"

class CommentSource(str, Enum):
    FACEBOOK  = "facebook"
    INSTAGRAM = "instagram"
    TIKTOK    = "tiktok"

class CommentStatus(str, Enum):
    PENDING  = "pending"
    ANALYZED = "analyzed"
    REVIEWED = "reviewed"
    FLAGGED  = "flagged"
    SPAM     = "spam"

# Métadonnées spécifiques aux réseaux sociaux
class SocialMediaMetadata(BaseModel):
    post_id:           Optional[str] = None
    post_url:          Optional[str] = None
    likes_count:       Optional[int] = 0
    parent_comment_id: Optional[str] = None

# Schéma de création d'un commentaire
class CommentCreate(BaseModel):
    text:            str                            = Field(..., min_length=1)
    author:          Optional[str]                 = None
    author_id:       Optional[str]                 = None
    author_email:    Optional[str]                 = None
    source:          CommentSource
    source_url:      Optional[str]                 = None
    language:        Optional[str]                 = None
    social_metadata: Optional[SocialMediaMetadata] = None
    raw_data:        Optional[Dict[str, Any]]      = None

# Schéma de mise à jour partielle d'un commentaire
class CommentUpdate(BaseModel):
    text:            Optional[str]           = None
    status:          Optional[CommentStatus] = None
    sentiment:       Optional[SentimentType] = None
    classification:  Optional[str]           = None
    suggested_reply: Optional[str]           = None

# Schéma de réponse complet incluant les champs d'analyse IA
class CommentResponse(BaseModel):
    id:              str
    text:            str
    author:          Optional[str]                 = None
    author_id:       Optional[str]                 = None
    author_email:    Optional[str]                 = None
    source:          CommentSource
    source_url:      Optional[str]                 = None
    language:        Optional[str]                 = None
    status:          CommentStatus
    is_analyzed:     bool                          = False
    created_at:      Optional[datetime]            = None
    updated_at:      Optional[datetime]            = None
    analyzed_at:     Optional[datetime]            = None
    imported_by:     Optional[str]                 = None
    social_metadata: Optional[SocialMediaMetadata] = None
    # Champs d'analyse IA (remplis après traitement par Groq)
    sentiment:       Optional[str]   = None
    sentiment_score: Optional[float] = None
    classification:  Optional[str]   = None
    confidence:      Optional[float] = None
    suggested_reply: Optional[str]   = None
    analysis_error:  Optional[str]   = None

# Schéma de liste paginée de commentaires
class CommentListResponse(BaseModel):
    total:       int
    page:        int
    page_size:   int
    total_pages: int
    comments:    List[CommentResponse]
