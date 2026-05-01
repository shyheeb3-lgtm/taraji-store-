# app/core/security.py
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import jwt, JWTError, ExpiredSignatureError
import bcrypt
from .config import settings

# Vérifie si le mot de passe en clair correspond au hash stocké
def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())

# Retourne le hash bcrypt d'un mot de passe
def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode()[:72], bcrypt.gensalt()).decode()

# Crée un token JWT signé avec une durée d'expiration
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    payload = {
        **data,
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

# Décode un token JWT avec validation stricte (algo, expiry)
# Retourne None si invalide, expiré, ou algorithme inattendu
def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],   # liste explicite — bloque "alg: none"
            options={"require": ["exp", "sub"]},
        )
    except ExpiredSignatureError:
        return None  # token expiré
    except JWTError:
        return None  # signature invalide, algo invalide, champs manquants, etc.
