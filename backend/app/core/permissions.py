# app/core/permissions.py
from fastapi import Depends, HTTPException, status
from typing import List

# Rôles disponibles dans l'application
class Role:
    ADMIN    = "admin"
    OPERATOR = "operator"

def role_required(required_roles: List[str]):
    """Dépendance FastAPI qui vérifie le rôle de l'utilisateur connecté."""
    from app.api.endpoints.auth import get_current_active_user
    async def checker(current_user: dict = Depends(get_current_active_user)):
        if not current_user or current_user.get("role") not in required_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Accès refusé. Rôles requis : {required_roles}"
            )
        return current_user
    return checker

# Raccourcis prêts à l'emploi pour les dépendances de route
require_admin    = role_required([Role.ADMIN])
require_operator = role_required([Role.ADMIN, Role.OPERATOR])

# Fonctions utilitaires de vérification de rôle
def is_admin(user: dict)    -> bool: return user.get("role") == Role.ADMIN
def is_operator(user: dict) -> bool: return user.get("role") == Role.OPERATOR
