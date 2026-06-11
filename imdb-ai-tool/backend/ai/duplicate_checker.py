import re
from rapidfuzz import fuzz


def _norm(text: str) -> str:
    if not text:
        return ""
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text.lower())).strip()


def _norm_weight(w: str) -> str:
    if not w:
        return ""
    s = w.lower().replace(" ", "")
    s = s.replace("1kg", "1000g").replace("0.5kg", "500g").replace("0.5l", "500ml").replace("1l", "1000ml")
    return re.sub(r"\s+", "", s)


def compute_similarity(new_p: dict, existing: dict) -> dict:
    scores: dict[str, float] = {}

    new_bc = re.sub(r"\D", "", str(new_p.get("BARCODE") or ""))
    ex_bc = re.sub(r"\D", "", str(existing.get("barcode") or existing.get("BARCODE") or ""))
    scores["BARCODE"] = 100.0 if (new_bc and ex_bc and new_bc == ex_bc) else 0.0

    scores["ITEM_NAME"] = fuzz.token_sort_ratio(_norm(new_p.get("ITEM_NAME", "")), _norm(existing.get("item_name") or existing.get("ITEM_NAME", "")))
    scores["BRAND"] = fuzz.token_sort_ratio(_norm(new_p.get("BRAND", "")), _norm(existing.get("brand") or existing.get("BRAND", "")))
    scores["WEIGHT"] = fuzz.ratio(_norm_weight(new_p.get("WEIGHT", "")), _norm_weight(existing.get("weight") or existing.get("WEIGHT", "")))
    scores["MANUFACTURER"] = fuzz.token_sort_ratio(_norm(new_p.get("MANUFACTURER", "")), _norm(existing.get("manufacturer") or existing.get("MANUFACTURER", "")))

    if scores["BARCODE"] == 100:
        overall = 100.0
    else:
        weights = {"ITEM_NAME": 0.35, "BRAND": 0.30, "WEIGHT": 0.20, "MANUFACTURER": 0.15}
        overall = sum(scores[k] * v for k, v in weights.items())

    return {
        "overall_similarity": round(overall, 1),
        "field_scores": scores,
        "is_exact_barcode_match": scores["BARCODE"] == 100,
    }


def _classify(sim: dict) -> str:
    if sim["is_exact_barcode_match"]:
        return "exact_barcode"
    s = sim["overall_similarity"]
    if s >= 95:
        return "near_duplicate"
    if s >= 85:
        return "likely_duplicate"
    return "possible_duplicate"


def find_duplicates(new_p: dict, existing_products: list[dict], threshold: float = 75.0) -> list[dict]:
    matches = []
    for ex in existing_products:
        sim = compute_similarity(new_p, ex)
        if sim["overall_similarity"] >= threshold:
            matches.append({"product": ex, "similarity": sim, "match_type": _classify(sim)})
    matches.sort(key=lambda x: x["similarity"]["overall_similarity"], reverse=True)
    return matches[:5]


def format_duplicate_report(matches: list[dict]) -> dict:
    if not matches:
        return {"has_duplicates": False, "count": 0, "matches": [], "recommendation": "No duplicates found. Safe to add."}

    top = matches[0]
    s = top["similarity"]["overall_similarity"]
    mt = top["match_type"]

    if mt == "exact_barcode":
        rec = "EXACT BARCODE MATCH — product already exists in database."
    elif s >= 95:
        rec = f"NEAR DUPLICATE ({s}% match) — very likely the same product. Review before adding."
    elif s >= 85:
        rec = f"LIKELY DUPLICATE ({s}% match) — review carefully before adding."
    else:
        rec = f"POSSIBLE DUPLICATE ({s}% match) — similar product found. Verify if different."

    return {
        "has_duplicates": True,
        "count": len(matches),
        "top_similarity": s,
        "match_type": mt,
        "recommendation": rec,
        "matches": [
            {
                "id": m["product"].get("id"),
                "item_name": m["product"].get("item_name") or m["product"].get("ITEM_NAME", ""),
                "brand": m["product"].get("brand") or m["product"].get("BRAND", ""),
                "barcode": m["product"].get("barcode") or m["product"].get("BARCODE", ""),
                "weight": m["product"].get("weight") or m["product"].get("WEIGHT", ""),
                "similarity": m["similarity"]["overall_similarity"],
                "match_type": m["match_type"],
                "field_scores": m["similarity"]["field_scores"],
            }
            for m in matches
        ],
    }
