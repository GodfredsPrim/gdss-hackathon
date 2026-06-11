from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from database.models import get_db, Product
from exports.excel_exporter import export_to_excel, export_to_csv, COLUMN_HEADERS, COLUMN_KEYS

router = APIRouter(prefix="/api", tags=["export"])


def _products_to_dicts(products: list[Product]) -> list[dict]:
    return [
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


@router.get("/export")
def export_catalog(
    format: str = Query("xlsx", description="csv or xlsx"),
    db: Session = Depends(get_db),
):
    products = db.query(Product).filter(Product.status != "rejected").order_by(Product.created_at.desc()).all()
    dicts = _products_to_dicts(products)

    if format.lower() == "csv":
        data = export_to_csv(dicts)
        return Response(
            content=data,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=predictions.csv"},
        )
    else:
        data = export_to_excel(dicts)
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=predictions.xlsx"},
        )
