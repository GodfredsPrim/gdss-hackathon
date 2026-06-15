import json
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session
from typing import Annotated

from database.models import get_db, Product
from ai.gemini_extractor import extract_from_image, extract_from_multiple_images, QuotaExceededError
from ai.validator import validate_product
from ai.duplicate_checker import find_duplicates, format_duplicate_report

router = APIRouter(prefix="/api", tags=["extract"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
MAX_SIZE = 20 * 1024 * 1024  # 20 MB


def _check_image(file: UploadFile):
    if file.content_type and file.content_type not in ALLOWED_TYPES:
        raise HTTPException(400, f"Unsupported file type: {file.content_type}")


@router.post("/extract")
async def extract_single(
    file: Annotated[UploadFile, File(description="Product image")],
    db: Session = Depends(get_db),
):
    _check_image(file)
    image_bytes = await file.read()
    if len(image_bytes) > MAX_SIZE:
        raise HTTPException(400, "File too large (max 20 MB)")

    try:
        result = await extract_from_image(image_bytes)
    except QuotaExceededError as e:
        raise HTTPException(429, str(e))
    validation = validate_product(result)

    existing = db.query(Product).all()
    existing_dicts = [_product_to_dict(p) for p in existing]
    dup_matches = find_duplicates(result, existing_dicts)
    dup_report = format_duplicate_report(dup_matches)

    return {
        "extraction": result,
        "validation": validation,
        "duplicate_report": dup_report,
    }


@router.post("/extract-multi")
async def extract_multi(
    files: Annotated[list[UploadFile], File(description="Multiple product images (same product)")],
    db: Session = Depends(get_db),
):
    if not files:
        raise HTTPException(400, "At least one image required")
    if len(files) > 6:
        raise HTTPException(400, "Maximum 6 images per extraction")

    images_data = []
    for f in files:
        _check_image(f)
        data = await f.read()
        if len(data) > MAX_SIZE:
            raise HTTPException(400, f"File {f.filename} too large (max 20 MB)")
        images_data.append((data, f.filename or "image"))

    try:
        result = await extract_from_multiple_images(images_data)
    except QuotaExceededError as e:
        raise HTTPException(429, str(e))
    validation = validate_product(result)

    existing = db.query(Product).all()
    existing_dicts = [_product_to_dict(p) for p in existing]
    dup_matches = find_duplicates(result, existing_dicts)
    dup_report = format_duplicate_report(dup_matches)

    return {
        "extraction": result,
        "validation": validation,
        "duplicate_report": dup_report,
        "image_count": len(images_data),
    }


def _product_to_dict(p: Product) -> dict:
    return {
        "id": p.id,
        "ITEM_NAME": p.item_name or "",
        "BARCODE": p.barcode or "",
        "MANUFACTURER": p.manufacturer or "",
        "BRAND": p.brand or "",
        "WEIGHT": p.weight or "",
        "PACKAGING TYPE": p.packaging_type or "",
        "COUNTRY": p.country or "",
        "VARIANT": p.variant or "",
        "TYPE": p.type_ or "",
        "FRAGRANCE_FLAVOR": p.fragrance_flavor or "",
        "PROMOTION": p.promotion or "",
        "ADDONS": p.addons or "",
        "TAGLINE": p.tagline or "",
        "confidence_score": p.confidence_score or 0,
        "status": p.status,
        "created_at": str(p.created_at),
        # lowercase aliases for duplicate_checker
        "item_name": p.item_name or "",
        "barcode": p.barcode or "",
        "manufacturer": p.manufacturer or "",
        "brand": p.brand or "",
        "weight": p.weight or "",
        "packaging_type": p.packaging_type or "",
        "country": p.country or "",
    }
