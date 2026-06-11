import re
from typing import Optional

VALID_COUNTRIES = {
    "ghana", "nigeria", "kenya", "south africa", "ethiopia", "tanzania",
    "uganda", "egypt", "morocco", "senegal", "ivory coast", "cote d'ivoire",
    "cameroon", "zambia", "zimbabwe", "mozambique", "madagascar", "malawi",
    "usa", "united states", "united states of america", "uk", "united kingdom",
    "germany", "france", "italy", "spain", "netherlands", "belgium",
    "china", "japan", "south korea", "india", "brazil", "canada",
    "australia", "new zealand", "singapore", "malaysia", "thailand",
    "indonesia", "vietnam", "philippines", "pakistan", "bangladesh",
    "turkey", "russia", "poland", "sweden", "denmark", "norway",
    "finland", "switzerland", "austria", "portugal", "greece",
    "saudi arabia", "uae", "united arab emirates", "qatar", "kuwait",
    "ireland", "mexico", "argentina", "chile", "colombia", "peru",
    "israel", "lebanon", "jordan", "iran", "iraq",
}

VALID_PACKAGING = {
    "bottle", "can", "box", "sachet", "pouch", "jar", "tube", "carton",
    "bag", "tin", "wrapper", "blister pack", "spray bottle", "dispenser",
    "tetra pak", "tetra pack", "plastic bottle", "glass bottle",
    "aluminum can", "plastic can", "paper box", "cardboard box",
    "stand-up pouch", "flat pouch", "bucket", "barrel", "tub",
    "plastic tub", "glass jar", "plastic jar", "glass tub",
    "aerosol", "pump bottle", "squeeze bottle", "drum",
}


def validate_barcode(barcode: str) -> dict:
    if not barcode:
        return {"valid": False, "error": "Barcode is empty", "severity": "warning"}
    cleaned = re.sub(r"\D", "", str(barcode))
    if not cleaned:
        return {"valid": False, "error": "Barcode contains no digits", "severity": "error"}
    if len(cleaned) == 8:
        return {"valid": True, "format": "EAN-8", "normalized": cleaned}
    if len(cleaned) == 12:
        return {"valid": True, "format": "UPC-A", "normalized": cleaned}
    if len(cleaned) == 13:
        ok = _ean13_checksum(cleaned)
        return {
            "valid": True,
            "format": "EAN-13" + ("" if ok else " (checksum warning)"),
            "normalized": cleaned,
            **({"warning": "Checksum mismatch — verify against physical barcode"} if not ok else {}),
        }
    if len(cleaned) == 14:
        return {"valid": True, "format": "ITF-14", "normalized": cleaned}
    return {
        "valid": False,
        "error": f"Unusual barcode length {len(cleaned)} (expected 8/12/13/14)",
        "severity": "warning",
    }


def _ean13_checksum(barcode: str) -> bool:
    try:
        digits = [int(d) for d in barcode]
        total = sum(d * (3 if i % 2 else 1) for i, d in enumerate(digits[:-1]))
        return (10 - total % 10) % 10 == digits[-1]
    except Exception:
        return False


def validate_weight(weight: str) -> dict:
    if not weight:
        return {"valid": False, "error": "Weight is empty", "severity": "warning"}

    w = weight.strip().upper()

    pattern = r"^(\d+(?:\.\d+)?)\s*(G|KG|ML|L|OZ|LB|LBS)$"
    m = re.match(pattern, w.replace(" ", ""))
    if m:
        value, unit = float(m.group(1)), m.group(2)
        # normalise unit spacing to match ground truth style
        normalized = f"{int(value) if value == int(value) else value}{unit}"
        return {"valid": True, "normalized": normalized}

    # allow "500 ML" style with space
    m2 = re.match(r"^(\d+(?:\.\d+)?)\s+(G|KG|ML|L|OZ|LB|LBS)$", w)
    if m2:
        value, unit = float(m2.group(1)), m2.group(2)
        normalized = f"{int(value) if value == int(value) else value} {unit}"
        return {"valid": True, "normalized": normalized}

    # multi-pack e.g. 12x330ML
    if re.match(r"^\d+\s*[xX]\s*\d+", w):
        return {"valid": True, "normalized": w, "format": "multipack"}

    return {
        "valid": False,
        "error": f"Cannot parse weight '{weight}'. Expected e.g. '250G', '500 ML', '1.5 KG'",
        "severity": "warning",
    }


def validate_country(country: str) -> dict:
    if not country:
        return {"valid": False, "error": "Country not found", "severity": "info"}
    normalized = country.strip().lower()
    if normalized in VALID_COUNTRIES:
        return {"valid": True, "normalized": country.strip().upper()}
    for vc in VALID_COUNTRIES:
        if normalized in vc or vc in normalized:
            return {"valid": True, "normalized": country.strip().upper(), "note": "partial match"}
    return {
        "valid": False,
        "error": f"Unrecognised country '{country}'",
        "severity": "warning",
        "suggestion": "Verify the country name",
    }


def validate_packaging(packaging: str) -> dict:
    if not packaging:
        return {"valid": False, "error": "Packaging type empty", "severity": "warning"}
    normalized = packaging.strip().lower()
    if normalized in VALID_PACKAGING:
        return {"valid": True}
    for vp in VALID_PACKAGING:
        if normalized in vp or vp in normalized:
            return {"valid": True, "note": "fuzzy match"}
    return {"valid": True, "note": f"Custom packaging: '{packaging}'"}


def validate_product(data: dict) -> dict:
    results: dict = {}
    errors: list[str] = []
    warnings: list[str] = []

    bc = validate_barcode(data.get("BARCODE", ""))
    results["BARCODE"] = bc
    if not bc["valid"]:
        (errors if bc.get("severity") == "error" else warnings).append(f"Barcode: {bc.get('error','Invalid')}")

    w = validate_weight(data.get("WEIGHT", ""))
    results["WEIGHT"] = w
    if not w["valid"]:
        warnings.append(f"Weight: {w.get('error','Invalid')}")

    c = validate_country(data.get("COUNTRY", ""))
    results["COUNTRY"] = c
    if not c["valid"] and c.get("severity") not in ("info",):
        warnings.append(f"Country: {c.get('error','Invalid')}")

    results["PACKAGING TYPE"] = validate_packaging(data.get("PACKAGING TYPE", ""))

    for field in ("ITEM_NAME", "BRAND", "MANUFACTURER", "TYPE"):
        val = (data.get(field) or "").strip()
        if len(val) < 2:
            results[field] = {"valid": False, "error": f"{field} is missing or too short", "severity": "warning"}
            warnings.append(f"{field} appears empty")
        else:
            results[field] = {"valid": True}

    score = max(0, min(100, 100 - len(errors) * 20 - len(warnings) * 5))
    return {
        "is_valid": len(errors) == 0,
        "validation_score": score,
        "errors": errors,
        "warnings": warnings,
        "field_results": results,
    }
