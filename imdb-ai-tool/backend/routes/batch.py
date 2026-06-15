import json
import asyncio
from pathlib import Path
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from fastapi.responses import Response
from sqlalchemy.orm import Session

from database.models import get_db, Product
from ai.gemini_extractor import extract_from_multiple_images, QuotaExceededError
from ai.validator import validate_product
from services.product_grouping import group_images_by_product
from exports.excel_exporter import export_to_excel, export_to_csv

router = APIRouter(prefix="/api", tags=["batch"])

import os as _os
_img_env = _os.getenv("IMAGES_FOLDER")
if _img_env:
    DEFAULT_IMAGES_FOLDER = Path(_img_env)
else:
    DEFAULT_IMAGES_FOLDER = Path(__file__).parent.parent / "data" / "product images"
    if not DEFAULT_IMAGES_FOLDER.exists():
        DEFAULT_IMAGES_FOLDER = Path(__file__).parent.parent.parent.parent / "product images"
    if not DEFAULT_IMAGES_FOLDER.exists():
        DEFAULT_IMAGES_FOLDER = Path(__file__).parent.parent.parent / "product images"

_batch_status: dict = {"running": False, "progress": 0, "total": 0, "results": [], "error": None}

# Rate-limit: one dispatch per interval (default 4.2 s ≈ 14.3 RPM, safe under flash-lite 15 RPM)
# BATCH_DELAY_SECONDS accepted as legacy alias for the interval.
BATCH_INTERVAL_SECONDS = float(
    _os.getenv("BATCH_INTERVAL_SECONDS", _os.getenv("BATCH_DELAY_SECONDS", "4.2"))
)
# Max simultaneous in-flight Gemini calls (semaphore)
BATCH_CONCURRENCY = int(_os.getenv("BATCH_CONCURRENCY", "3"))


async def _run_batch(images_folder: Path, db_session_factory):
    global _batch_status
    _batch_status = {"running": True, "progress": 0, "total": 0, "results": [], "error": None}
    try:
        groups = group_images_by_product(images_folder)
        items = list(groups.items())
        _batch_status["total"] = len(items)

        results: list = []
        semaphore = asyncio.Semaphore(BATCH_CONCURRENCY)
        stop_event = asyncio.Event()
        completed = 0

        async def _process_one(product_key: str, image_paths: list):
            nonlocal completed
            async with semaphore:
                if stop_event.is_set():
                    # already stopped — still count as processed so progress is accurate
                    completed += 1
                    _batch_status["progress"] = completed
                    return
                try:
                    images_data = []
                    for p in image_paths[:4]:
                        images_data.append((p.read_bytes(), p.name))

                    if len(images_data) == 1:
                        from ai.gemini_extractor import extract_from_image
                        extraction = await extract_from_image(images_data[0][0])
                    else:
                        extraction = await extract_from_multiple_images(images_data)

                    validation = validate_product(extraction)

                    db = db_session_factory()
                    try:
                        product = Product(
                            item_name=extraction.get("ITEM_NAME", ""),
                            barcode=extraction.get("BARCODE", ""),
                            manufacturer=extraction.get("MANUFACTURER", ""),
                            brand=extraction.get("BRAND", ""),
                            weight=extraction.get("WEIGHT", ""),
                            packaging_type=extraction.get("PACKAGING TYPE", ""),
                            country=extraction.get("COUNTRY", ""),
                            variant=extraction.get("VARIANT", ""),
                            type_=extraction.get("TYPE", ""),
                            fragrance_flavor=extraction.get("FRAGRANCE_FLAVOR", ""),
                            promotion=extraction.get("PROMOTION", ""),
                            addons=extraction.get("ADDONS", ""),
                            tagline=extraction.get("TAGLINE", ""),
                            confidence_score=float(extraction.get("confidence_score") or 0),
                            field_confidence=json.dumps(extraction.get("field_confidence", {})),
                            product_key=product_key,
                            image_paths=json.dumps([str(p) for p in image_paths]),
                            status="pending",
                            created_at=datetime.utcnow(),
                        )
                        db.add(product)
                        db.commit()
                        db.refresh(product)
                        product_id = product.id
                    finally:
                        db.close()

                    results.append({
                        "product_key": product_key,
                        "id": product_id,
                        "item_name": extraction.get("ITEM_NAME", ""),
                        "brand": extraction.get("BRAND", ""),
                        "confidence": extraction.get("confidence_score", 0),
                        "images": len(images_data),
                        "validation_ok": validation["is_valid"],
                        "warnings": validation["warnings"],
                        "status": "success",
                    })

                except QuotaExceededError as e:
                    # Signal remaining dispatches to stop; record the quota hit
                    stop_event.set()
                    _batch_status["error"] = (
                        f"Quota reached after {len(results)} products — {e}"
                    )
                    results.append({"product_key": product_key, "status": "quota_error", "error": str(e)})

                except Exception as e:
                    results.append({"product_key": product_key, "status": "error", "error": str(e)})

                finally:
                    completed += 1
                    _batch_status["progress"] = completed
                    _batch_status["results"] = list(results)

        # Dispatcher: space task creation by BATCH_INTERVAL_SECONDS (rate control).
        # asyncio.Semaphore inside each task caps in-flight calls.
        pending_tasks = []
        for idx, (product_key, image_paths) in enumerate(items):
            if stop_event.is_set():
                break
            if idx > 0:
                await asyncio.sleep(BATCH_INTERVAL_SECONDS)
            if stop_event.is_set():
                break
            task = asyncio.create_task(_process_one(product_key, image_paths))
            pending_tasks.append(task)

        # Wait for all in-flight tasks to finish
        if pending_tasks:
            await asyncio.gather(*pending_tasks, return_exceptions=True)

        _batch_status["running"] = False
        _batch_status["results"] = list(results)

    except Exception as e:
        _batch_status["running"] = False
        _batch_status["error"] = str(e)


@router.post("/batch")
async def start_batch(
    background_tasks: BackgroundTasks,
    images_folder: str = str(DEFAULT_IMAGES_FOLDER),
    db: Session = Depends(get_db),
):
    global _batch_status
    if _batch_status.get("running"):
        raise HTTPException(409, "Batch already running")

    folder = Path(images_folder)
    if not folder.exists():
        raise HTTPException(404, f"Images folder not found: {images_folder}. Unzip the product images first.")

    groups = group_images_by_product(folder)
    if not groups:
        raise HTTPException(400, "No images found in folder")

    from database.models import SessionLocal
    background_tasks.add_task(_run_batch, folder, SessionLocal)

    return {
        "message": f"Batch started: {len(groups)} products detected",
        "product_count": len(groups),
        "status": "started",
        "concurrency": BATCH_CONCURRENCY,
        "interval_seconds": BATCH_INTERVAL_SECONDS,
    }


@router.get("/batch/status")
def batch_status():
    return _batch_status


@router.get("/batch/export")
def batch_export(
    format: str = "xlsx",
    db: Session = Depends(get_db),
):
    products = db.query(Product).order_by(Product.created_at.desc()).all()
    dicts = [
        {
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
            "status": p.status or "pending",
        }
        for p in products
    ]

    if format.lower() == "csv":
        data = export_to_csv(dicts)
        return Response(
            content=data,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=predictions.csv"},
        )
    data = export_to_excel(dicts)
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=predictions.xlsx"},
    )
