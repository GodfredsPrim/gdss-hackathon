from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.models import get_db, Product

router = APIRouter(prefix="/api", tags=["metrics"])

SECONDS_PER_MANUAL_ENTRY = 300  # 5 min manual vs ~10 s automated


@router.get("/metrics")
def get_metrics(db: Session = Depends(get_db)):
    products = db.query(Product).all()
    total = len(products)

    if total == 0:
        return {
            "total_records": 0,
            "approved": 0,
            "pending": 0,
            "rejected": 0,
            "avg_confidence": 0,
            "high_confidence": 0,
            "medium_confidence": 0,
            "low_confidence": 0,
            "time_saved_minutes": 0,
            "confidence_distribution": [],
        }

    approved = sum(1 for p in products if p.status == "approved")
    pending = sum(1 for p in products if p.status == "pending")
    rejected = sum(1 for p in products if p.status == "rejected")

    scores = [p.confidence_score or 0 for p in products]
    avg_conf = sum(scores) / total
    high = sum(1 for s in scores if s >= 90)
    medium = sum(1 for s in scores if 70 <= s < 90)
    low = sum(1 for s in scores if s < 70)

    time_saved = (total * SECONDS_PER_MANUAL_ENTRY) // 60

    # bucket distribution for chart
    buckets = {f"{i*10}-{i*10+9}%": 0 for i in range(10)}
    for s in scores:
        bucket = min(int(s // 10) * 10, 90)
        key = f"{bucket}-{bucket+9}%"
        buckets[key] = buckets.get(key, 0) + 1

    return {
        "total_records": total,
        "approved": approved,
        "pending": pending,
        "rejected": rejected,
        "avg_confidence": round(avg_conf, 1),
        "high_confidence": high,
        "medium_confidence": medium,
        "low_confidence": low,
        "time_saved_minutes": time_saved,
        "confidence_distribution": [
            {"range": k, "count": v} for k, v in buckets.items()
        ],
    }
