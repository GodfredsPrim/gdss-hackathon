import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from database.models import get_db, Product
from ai.duplicate_checker import find_duplicates, format_duplicate_report

router = APIRouter(prefix="/api", tags=["products"])


class ProductUpdate(BaseModel):
    item_name: Optional[str] = None
    barcode: Optional[str] = None
    manufacturer: Optional[str] = None
    brand: Optional[str] = None
    weight: Optional[str] = None
    packaging_type: Optional[str] = None
    country: Optional[str] = None
    variant: Optional[str] = None
    type_: Optional[str] = None
    fragrance_flavor: Optional[str] = None
    promotion: Optional[str] = None
    addons: Optional[str] = None
    tagline: Optional[str] = None
    status: Optional[str] = None
    confidence_score: Optional[float] = None


class ProductCreate(BaseModel):
    item_name: str = ""
    barcode: str = ""
    manufacturer: str = ""
    brand: str = ""
    weight: str = ""
    packaging_type: str = ""
    country: str = ""
    variant: str = ""
    type_: str = ""
    fragrance_flavor: str = ""
    promotion: str = ""
    addons: str = ""
    tagline: str = ""
    confidence_score: float = 0.0
    field_confidence: Optional[dict] = None
    product_key: str = ""
    status: str = "pending"


def _to_dict(p: Product) -> dict:
    return {
        "id": p.id,
        "item_name": p.item_name or "",
        "barcode": p.barcode or "",
        "manufacturer": p.manufacturer or "",
        "brand": p.brand or "",
        "weight": p.weight or "",
        "packaging_type": p.packaging_type or "",
        "country": p.country or "",
        "variant": p.variant or "",
        "type_": p.type_ or "",
        "fragrance_flavor": p.fragrance_flavor or "",
        "promotion": p.promotion or "",
        "addons": p.addons or "",
        "tagline": p.tagline or "",
        "confidence_score": p.confidence_score or 0,
        "field_confidence": json.loads(p.field_confidence) if p.field_confidence else {},
        "product_key": p.product_key or "",
        "status": p.status or "pending",
        "created_at": p.created_at.isoformat() if p.created_at else "",
    }


@router.get("/products")
def list_products(db: Session = Depends(get_db)):
    products = db.query(Product).order_by(Product.created_at.desc()).all()
    return [_to_dict(p) for p in products]


@router.post("/products")
def create_product(body: ProductCreate, db: Session = Depends(get_db)):
    p = Product(
        item_name=body.item_name,
        barcode=body.barcode,
        manufacturer=body.manufacturer,
        brand=body.brand,
        weight=body.weight,
        packaging_type=body.packaging_type,
        country=body.country,
        variant=body.variant,
        type_=body.type_,
        fragrance_flavor=body.fragrance_flavor,
        promotion=body.promotion,
        addons=body.addons,
        tagline=body.tagline,
        confidence_score=body.confidence_score,
        field_confidence=json.dumps(body.field_confidence or {}),
        product_key=body.product_key,
        status=body.status,
        created_at=datetime.utcnow(),
    )
    db.add(p)
    db.commit()
    db.refresh(p)
    return _to_dict(p)


@router.put("/products/{product_id}")
def update_product(product_id: int, body: ProductUpdate, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(404, "Product not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(p, field, value)
    db.commit()
    db.refresh(p)
    return _to_dict(p)


@router.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(404, "Product not found")
    db.delete(p)
    db.commit()
    return {"deleted": product_id}


@router.post("/check-duplicate")
def check_duplicate(body: dict, db: Session = Depends(get_db)):
    existing = db.query(Product).all()
    existing_dicts = [_to_dict(p) for p in existing]
    matches = find_duplicates(body, existing_dicts)
    return format_duplicate_report(matches)
