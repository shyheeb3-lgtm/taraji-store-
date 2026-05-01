# app/core/config.py
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve the .env file relative to the backend root (two levels up from this file)
# This ensures the correct .env is loaded regardless of the working directory.
# File location: backend/app/core/config.py  →  backend/.env
_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

# Paramètres globaux chargés depuis le fichier .env
class Settings(BaseSettings):
    MONGO_URI:                   str  = "mongodb://localhost:27017"
    DATABASE_NAME:               str  = "est-db"
    SECRET_KEY:                  str  = "fallback_secret_key"
    ALGORITHM:                   str  = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int  = 30
    GROQ_API_KEY:                str  = ""

    # Domaines autorisés pour CORS — séparer par des virgules dans .env
    # ex: ALLOWED_ORIGINS=https://taraji.com,https://www.taraji.com
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Nom du cookie httpOnly pour le token JWT
    COOKIE_NAME: str = "access_token"

    # Secure flag sur le cookie (True en prod HTTPS, False en dev HTTP)
    COOKIE_SECURE: bool = False

    model_config = SettingsConfigDict(env_file=str(_ENV_FILE), extra="ignore")

    @property
    def origins_list(self) -> list[str]:
        """Retourne ALLOWED_ORIGINS sous forme de liste."""
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

settings = Settings()
