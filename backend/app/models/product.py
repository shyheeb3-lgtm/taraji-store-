# app/models/product.py
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum


class ProductCategory(str, Enum):
    JERSEY      = "jersey"
    TRAINING    = "training"
    ACCESSORIES = "accessories"
    FOOTWEAR    = "footwear"
    LIFESTYLE   = "lifestyle"


class SizeStock(BaseModel):
    """Stock disponible pour une taille donnée."""
    size:     str   # ex: "S", "M", "L", "XL", "XXL", "38", "40"...
    quantity: int   = 0


class ColorVariant(BaseModel):
    """Variante de couleur avec ses propres images et stock par taille."""
    color:      str            # ex: "Rouge/Jaune", "Blanc", "Noir"
    hex:        Optional[str]  = None   # ex: "#C8102E"
    images:     list[str]      = []     # URLs des images pour cette couleur
    sizes:      list[SizeStock] = []


class ProductBase(BaseModel):
    name:        str
    description: Optional[str]  = None
    category:    ProductCategory
    price:       float           # prix en TND
    brand:       Optional[str]   = None
    season:      Optional[str]   = None   # ex: "2024/25"
    is_active:   bool            = True
    tags:        list[str]       = []
    product_url: Optional[str]   = None   # lien vers la page produit officielle


class ProductCreate(ProductBase):
    variants: list[ColorVariant] = []


class ProductResponse(ProductBase):
    id:         str
    variants:   list[ColorVariant] = []
    created_at: datetime
    updated_at: datetime

    # Calculé à la volée
    total_stock: Optional[int] = None
