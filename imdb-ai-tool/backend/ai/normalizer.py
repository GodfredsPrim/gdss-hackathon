"""
Post-processing normalizer that aligns AI output to ground-truth formatting conventions.
Run on every extraction result before returning to the client.
"""
import re

# Exact packaging vocabulary from ground truth
PACKAGING_CANONICAL = {
    "plastic bottle": "PLASTIC BOTTLE",
    "plastic bttle": "PLASTIC BOTTLE",
    "plastic bttl": "PLASTIC BOTTLE",
    "bttle": "PLASTIC BOTTLE",
    "bttl": "PLASTIC BOTTLE",
    "glass jar": "GLASS JAR",
    "glass tub": "GLASS JAR",
    "glass bottle": "GLASS JAR",
    "glass bttle": "GLASS JAR",
    "tetra pack": "TETRA PAK",
    "tetra pak": "TETRA PAK",
    "tetrapak": "TETRA PAK",
    "tetrapack": "TETRA PAK",
    "carton": "CARTON",
    "cardboard box": "BOX",
    "cardboard carton": "CARTON",
    "plastic bag": "PLASTIC BAG",
    "plastic pouch": "POUCH",
    "stand-up pouch": "POUCH",
    "standup pouch": "POUCH",
    "sachet": "SACHET",
    "sach": "SACHET",
    "bottle": "BOTTLE",
    "can": "CAN",
    "tin": "TIN",
    "box": "BOX",
    "tub": "TUB",
    "plastic tub": "TUB",
    "pouch": "POUCH",
    "tube": "TUBE",
    "wrapped": "WRAPPED",
    "wrapper": "WRAPPED",
    "blister": "BLISTER PACK",
    "blister pack": "BLISTER PACK",
    "jar": "GLASS JAR",
    "drum": "DRUM",
    "aerosol": "AEROSOL",
    "spray": "SPRAY BOTTLE",
    "spray bottle": "SPRAY BOTTLE",
}

# Weight unit normalization
_WEIGHT_PATTERN = re.compile(
    r"(\d+(?:\.\d+)?)\s*(g|kg|ml|l|oz|lb|lbs)\b", re.IGNORECASE
)
_UNIT_MAP = {
    "g": "G", "kg": "KG", "ml": "ML", "l": "L",
    "oz": "OZ", "lb": "LB", "lbs": "LBS",
}


def normalize_weight(weight: str) -> str:
    if not weight:
        return ""
    w = weight.strip().upper()
    # already correct format?
    m = re.match(r"^(\d+(?:\.\d+)?)\s*(G|KG|ML|L|OZ|LB|LBS)$", w.replace(" ", ""))
    if m:
        val = m.group(1)
        unit = m.group(2)
        # remove trailing zeros in decimal but keep significant ones
        if "." in val:
            val = val.rstrip("0").rstrip(".")
        return f"{val}{unit}"
    # parse from messy string
    m2 = _WEIGHT_PATTERN.search(weight)
    if m2:
        val = m2.group(1)
        unit = _UNIT_MAP.get(m2.group(2).lower(), m2.group(2).upper())
        if "." in val:
            val = val.rstrip("0").rstrip(".")
        return f"{val}{unit}"
    # multipack e.g. 2GX100PCS → keep as-is uppercased
    return weight.strip().upper()


def normalize_packaging(packaging: str) -> str:
    if not packaging:
        return ""
    key = packaging.strip().lower()
    # exact lookup
    if key in PACKAGING_CANONICAL:
        return PACKAGING_CANONICAL[key]
    # partial / fuzzy lookup
    for k, v in PACKAGING_CANONICAL.items():
        if k in key or key in k:
            return v
    return packaging.strip().upper()


def normalize_barcode(barcode: str) -> str:
    if not barcode:
        return ""
    cleaned = re.sub(r"\D", "", str(barcode))
    return cleaned if cleaned else ""


# Patterns that contain a country name rather than being the name itself
_COUNTRY_PREFIX_PATTERNS = re.compile(
    r"^(?:"
    r"MADE\s+IN|"
    r"PRODUCT\s+OF|"
    r"PRODUCTS?\s+OF|"
    r"MANUFACTURED\s+IN|"
    r"PRODUCED\s+IN|"
    r"FABRICATED\s+IN|"
    r"FABRIQUÉ\s+EN|"       # French
    r"PRODUIT\s+(?:AU|EN|AUX)|"  # French
    r"HECHO\s+EN|"           # Spanish
    r"HERGESTELLT\s+IN|"     # German
    r"ORIGIN[:\s]+|"
    r"COUNTRY\s+OF\s+ORIGIN[:\s]+"
    r")\s*",
    re.IGNORECASE,
)


def normalize_country(country: str) -> str:
    if not country:
        return ""
    cleaned = country.strip()
    # Strip "Made in", "Product of", etc. prefixes and return just the country name
    extracted = _COUNTRY_PREFIX_PATTERNS.sub("", cleaned).strip()
    return extracted.upper() if extracted else cleaned.upper()


def normalize_sparse_field(value: str, field: str) -> str:
    """
    Sparse fields (VARIANT, PROMOTION, ADDONS, TAGLINE) should be left empty
    unless the value is substantive.  Remove placeholder text the AI sometimes returns.
    """
    if not value:
        return ""
    v = value.strip()
    # reject placeholder / uncertain values
    junk = {
        "n/a", "na", "none", "not applicable", "not available",
        "unknown", "-", "--", "null", "not found", "not visible",
        "not detected", "not specified", "not stated",
    }
    if v.lower() in junk:
        return ""
    # VARIANT: only keep recognised variant words
    if field == "VARIANT":
        allowed_variants = {
            "original", "low fat", "unsalted", "salted", "light",
            "classic", "premium", "extra", "special", "regular",
            "full fat", "skimmed", "semi-skimmed", "diet", "zero",
            "sugar free", "organic", "natural",
        }
        if v.lower() not in allowed_variants:
            return ""
    return v.upper() if field not in ("TAGLINE", "ITEM_NAME") else v


def normalize_all(data: dict) -> dict:
    """Apply all normalizers to an extraction result dict.
    Pass-through keys (ocr_text, corrections, raw_response, multi_image, etc.)
    are preserved as-is via the dict() copy.
    """
    out = dict(data)
    out["BARCODE"] = normalize_barcode(data.get("BARCODE", ""))
    out["WEIGHT"] = normalize_weight(data.get("WEIGHT", ""))
    out["PACKAGING TYPE"] = normalize_packaging(data.get("PACKAGING TYPE", ""))
    out["COUNTRY"] = normalize_country(data.get("COUNTRY", ""))
    # uppercase the main text fields
    for field in ("MANUFACTURER", "BRAND", "TYPE", "FRAGRANCE_FLAVOR"):
        out[field] = (data.get(field) or "").strip().upper()
    # sparse fields — apply conservative filter
    for field in ("VARIANT", "PROMOTION", "ADDONS", "TAGLINE"):
        out[field] = normalize_sparse_field(data.get(field, ""), field)
    # ITEM_NAME: keep as-is but strip leading/trailing whitespace
    out["ITEM_NAME"] = (data.get("ITEM_NAME") or "").strip().upper()
    return out
