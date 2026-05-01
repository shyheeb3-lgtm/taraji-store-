# app/models/user.py
from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime
from enum import Enum

# Rôles disponibles dans l'application
class UserRole(str, Enum):
    SUPERADMIN = "superadmin"
    ADMIN      = "admin"
    OPERATOR   = "operator"

# Schéma de création d'un utilisateur (réservé aux admins)
class UserCreate(BaseModel):
    username:  str      = Field(..., min_length=3, max_length=50)
    email:     EmailStr
    password:  str      = Field(..., min_length=6, max_length=72)
    full_name: Optional[str] = None
    role:      UserRole = UserRole.OPERATOR

# Schéma de mise à jour partielle d'un utilisateur
class UserUpdate(BaseModel):
    name:       Optional[str]      = None   # alias frontend pour full_name
    full_name:  Optional[str]      = None
    email:      Optional[EmailStr] = None
    is_active:  Optional[bool]     = None
    role:       Optional[UserRole] = None
    password:   Optional[str]      = None   # si fourni, sera hashé côté backend

# Schéma de réponse public (sans mot de passe ni hash)
class UserResponse(BaseModel):
    id:         str
    username:   str
    email:      EmailStr
    full_name:  Optional[str] = None
    role:       UserRole
    is_active:  bool
    created_at: datetime
    last_login: Optional[datetime] = None

# Schéma de connexion
class UserLogin(BaseModel):
    username: str
    password: str

# Schéma du token JWT retourné après connexion
# role et username permettent au frontend de rediriger vers le bon dashboard
class TokenResponse(BaseModel):
    access_token: str
    token_type:   str      = "bearer"
    role:         UserRole
    username:     str
