# app/core/db.py
from motor.motor_asyncio import AsyncIOMotorClient
from .config import settings
import logging

logger = logging.getLogger(__name__)

# Instance globale de la base de données
class Database:
    client: AsyncIOMotorClient = None
    db = None

db = Database()

async def connect_to_mongo():
    """Connexion à MongoDB et création des index nécessaires."""
    db.client = AsyncIOMotorClient(settings.MONGO_URI)
    db.db     = db.client[settings.DATABASE_NAME]

    # Index sur les utilisateurs (unicité)
    await db.db.users.create_index("username", unique=True)
    await db.db.users.create_index("email",    unique=True)

    # Index sur les commentaires (filtrage et tri)
    for field in ("created_at", "source", "status", "sentiment"):
        await db.db.comments.create_index(field)

    # Index sur la base d'apprentissage adaptatif
    await db.db.analysis_examples.create_index([("lang", 1), ("classification", 1), ("confidence", -1)])
    await db.db.analysis_examples.create_index("source")
    await db.db.analysis_examples.create_index("text", unique=True, sparse=True)

    logger.info("✅ MongoDB connecté — index créés")

async def close_mongo_connection():
    """Fermeture propre de la connexion MongoDB."""
    if db.client:
        db.client.close()
        logger.info("🛑 Connexion MongoDB fermée")
