"""
Accuracy scorer: compares saved product predictions against output_results.xlsx ground truth.
Matching strategy: exact barcode first, then fuzzy BRAND + WEIGHT match.
"""
import re
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from rapidfuzz import fuzz

from database.models import get_db, Product

router = APIRouter(prefix="/api", tags=["score"])

import os as _os
_gt_env = _os.getenv("GROUND_TRUTH_PATH")
if _gt_env:
    GT_PATH = Path(_gt_env)
else:
    GT_PATH = Path(__file__).parent.parent / "data" / "output_results.xlsx"
    if not GT_PATH.exists():
        GT_PATH = Path(__file__).parent.parent.parent.parent / "output_results.xlsx"
    if not GT_PATH.exists():
        GT_PATH = Path(__file__).parent.parent.parent / "output_results.xlsx"

FIELDS = [
    "ITEM_NAME", "BARCODE", "MANUFACTURER", "BRAND", "WEIGHT",
    "PACKAGING TYPE", "COUNTRY", "VARIANT", "TYPE",
    "FRAGRANCE_FLAVOR", "PROMOTION", "ADDONS", "TAGLINE",
]

# DB field → GT column name mapping
DB_TO_GT = {
    "item_name": "ITEM_NAME",
    "barcode": "BARCODE",
    "manufacturer": "MANUFACTURER",
    "brand": "BRAND",
    "weight": "WEIGHT",
    "packaging_type": "PACKAGING  TYPE",   # note double space in GT header
    "country": "COUNTRY",
    "variant": "VARIANT",
    "type_": "TYPE",
    "fragrance_flavor": "FRAGRANCE_FLAVOR",
    "promotion": "PROMOTION",
    "addons": "ADDONS",
    "tagline": "TAGLINE",
}


def _load_gt() -> list[dict]:
    try:
        import openpyxl
        wb = openpyxl.load_workbook(str(GT_PATH))
        ws = wb.active
        headers = [str(c.value).strip() if c.value else "" for c in ws[1]]
        rows = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            d = {}
            for h, v in zip(headers, row):
                d[h] = str(v).strip() if v is not None else ""
            rows.append(d)
        return rows
    except Exception as e:
        raise HTTPException(500, f"Cannot load ground truth file: {e}")


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").upper().strip())


def _exact_score(pred: str, gt: str) -> float:
    return 100.0 if _norm(pred) == _norm(gt) else 0.0


def _fuzzy_score(pred: str, gt: str) -> float:
    p, g = _norm(pred), _norm(gt)
    if not p and not g:
        return 100.0
    if not p or not g:
        return 0.0
    return float(fuzz.token_sort_ratio(p, g))


def _match_product_to_gt(product: Product, gt_rows: list[dict]) -> dict | None:
    """Find the best-matching GT row for a given product."""
    pred_bc = re.sub(r"\D", "", product.barcode or "")

    # 1. exact barcode match
    if pred_bc:
        for row in gt_rows:
            gt_bc = re.sub(r"\D", "", row.get("BARCODE", ""))
            if gt_bc and pred_bc == gt_bc:
                return row

    # 2. fuzzy BRAND + WEIGHT match
    best, best_row = 0.0, None
    for row in gt_rows:
        brand_s = _fuzzy_score(product.brand or "", row.get("BRAND", ""))
        weight_s = _fuzzy_score(product.weight or "", row.get("WEIGHT", ""))
        name_s = _fuzzy_score(product.item_name or "", row.get("ITEM_NAME", ""))
        combined = brand_s * 0.35 + weight_s * 0.25 + name_s * 0.40
        if combined > best:
            best, best_row = combined, row
    if best >= 65.0:
        return best_row
    return None


@router.get("/score")
def score_predictions(db: Session = Depends(get_db)):
    gt_rows = _load_gt()
    products = db.query(Product).all()

    if not products:
        return {
            "matched": 0,
            "unmatched": 0,
            "overall_score": 0,
            "field_scores": {},
            "detail": [],
        }

    field_totals: dict[str, list[float]] = {f: [] for f in FIELDS}
    detail = []
    matched_count = 0

    for product in products:
        gt = _match_product_to_gt(product, gt_rows)
        if gt is None:
            detail.append({
                "id": product.id,
                "brand": product.brand,
                "item_name": product.item_name,
                "matched": False,
                "field_scores": {},
            })
            continue

        matched_count += 1
        row_scores: dict[str, float] = {}

        for db_key, gt_col in DB_TO_GT.items():
            pred_val = str(getattr(product, db_key) or "")
            gt_val = gt.get(gt_col, "") or ""
            # barcode & weight → exact; others → fuzzy
            if db_key in ("barcode", "weight"):
                s = _exact_score(pred_val, gt_val)
            else:
                s = _fuzzy_score(pred_val, gt_val)
            canonical_col = gt_col.replace("  ", " ")  # normalise double-space header
            row_scores[canonical_col] = round(s, 1)
            field_totals[canonical_col] = field_totals.get(canonical_col, [])
            field_totals[canonical_col].append(s)

        row_avg = sum(row_scores.values()) / len(row_scores) if row_scores else 0
        detail.append({
            "id": product.id,
            "brand": product.brand,
            "item_name": product.item_name,
            "matched": True,
            "gt_item_name": gt.get("ITEM_NAME", ""),
            "overall": round(row_avg, 1),
            "field_scores": row_scores,
        })

    # aggregate per-field averages
    field_averages = {}
    for col, scores in field_totals.items():
        field_averages[col] = round(sum(scores) / len(scores), 1) if scores else 0.0

    overall = round(sum(field_averages.values()) / len(field_averages), 1) if field_averages else 0.0

    return {
        "matched": matched_count,
        "unmatched": len(products) - matched_count,
        "total_gt_rows": len(gt_rows),
        "overall_score": overall,
        "field_scores": field_averages,
        "detail": sorted(detail, key=lambda x: x.get("overall", 0), reverse=True),
    }
