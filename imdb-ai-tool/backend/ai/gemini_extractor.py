import json
import re
import os
import warnings
from PIL import Image
import io

warnings.filterwarnings("ignore", category=FutureWarning)
import google.generativeai as genai

# ---------------------------------------------------------------------------
# Prompt — few-shot GT examples + strict sparse-field rules
# ---------------------------------------------------------------------------
EXTRACTION_PROMPT = """You are a retail master-data specialist building an IMDB (Item Master Database) for a West African retail chain.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CRITICAL: IMAGE TAG RULE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Every product image has a PRINTED TAG at the BOTTOM of the image containing the full descriptive product name.
READ THIS TAG FIRST — it is your PRIMARY source for ITEM_NAME and many other fields.
Transcribe it as accurately as possible, including any abbreviations the tag uses.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FIELD-BY-FIELD RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ITEM_NAME   — Read the bottom image tag. Transcribe exactly, uppercase. Contains brand + flavor/type + weight + packaging + manufacturer abbreviation.
BARCODE     — Numeric digits ONLY, no spaces, no dashes. Read the barcode number carefully.
MANUFACTURER— Full company name as on the label. Always try to fill this.
BRAND       — Brand name exactly as printed. Always try to fill this.
WEIGHT      — Net weight/volume with unit, NO space between number and unit. Examples: 250G, 500ML, 1L, 2.2KG, 1.8G, 909ML
PACKAGING TYPE — Exact vocabulary ONLY: TUB, GLASS JAR, SACHET, BOTTLE, PLASTIC BOTTLE, CAN, BOX, TIN, TETRA PAK, POUCH, PLASTIC BAG, WRAPPED, CARTON
COUNTRY     — Country of manufacture ONLY if clearly printed. Leave empty if not explicitly stated. DO NOT guess.
VARIANT     — ONLY fill if the label explicitly says: ORIGINAL, LOW FAT, UNSALTED, SALTED, DIET, LIGHT, CLASSIC, PREMIUM. Leave empty otherwise.
TYPE        — Short product category: MAYONNAISE, POWDER, SALTED MARGARINE, TOMATO MIX, BAR, BLACK TEA, BUTTER, 3 IN 1. Leave empty if unclear.
FRAGRANCE_FLAVOR — Flavor/fragrance/variety if applicable: STRAWBERRY, LEMON, JOLLOF, COLA, MALT, ROSE. Leave empty if not a flavored product.
PROMOTION   — ONLY fill if explicit promotional text is on-pack (e.g. "BUY NOW GHS33", "50% OFF", "PROMO"). Leave empty otherwise — most products have NO promotion.
ADDONS      — ONLY fill for bundle content text like "25+5 FREE ENVELOPE", "1PCS 2G", "SPOON INCLUDED". Leave empty otherwise.
TAGLINE     — Short marketing tagline if on pack (e.g. "LOW FAT SPREAD FOR BREAD", "SUPPORTS ENERGY RELEASE", "PREMIUM"). Leave empty if none.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STRICT RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Return empty string "" when not clearly visible — NEVER guess
- COUNTRY, VARIANT, PROMOTION, ADDONS are empty in most products — be very conservative
- ITEM_NAME, BRAND, MANUFACTURER, WEIGHT, PACKAGING TYPE must always be attempted
- All text values UPPERCASE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FEW-SHOT EXAMPLES (actual ground truth)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Example 1 — Margarine:
{
  "ITEM_NAME": "BLUE BAND 250G PLASTIC TUB SPREAD FOR BREAD MARAGARINE SALTED UPFIELD GHANA MANUFACTURING LIMITED",
  "BARCODE": "6034000482027",
  "MANUFACTURER": "UPFIELD",
  "BRAND": "BLUE BAND",
  "WEIGHT": "250G",
  "PACKAGING TYPE": "TUB",
  "COUNTRY": "GHANA",
  "VARIANT": "ORIGINAL",
  "TYPE": "SALTED MARGARINE",
  "FRAGRANCE_FLAVOR": "",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": "LOW FAT SPREAD FOR BREAD"
}

Example 2 — Mayonnaise with flavor:
{
  "ITEM_NAME": "BAMA MAYONNAISE WITH A DASH OF LEMON 909ML GLASS JAR GB FOODS",
  "BARCODE": "8410300363439",
  "MANUFACTURER": "GB FOODS",
  "BRAND": "BAMA",
  "WEIGHT": "909ML",
  "PACKAGING TYPE": "GLASS JAR",
  "COUNTRY": "",
  "VARIANT": "",
  "TYPE": "MAYONNAISE",
  "FRAGRANCE_FLAVOR": "LEMON",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": ""
}

Example 3 — Teabag with addon bundle:
{
  "ITEM_NAME": "GOLDEN VICTORIA SPICY GINGER 25+5 FREE ENVELOPE TEABAGS 60G BOX CARDBOARD JAYAF",
  "BARCODE": "",
  "MANUFACTURER": "MADHU JAYANTI INTERNATIONAL PVT LTD",
  "BRAND": "GOLDEN VICTORIA",
  "WEIGHT": "2G",
  "PACKAGING TYPE": "BOX",
  "COUNTRY": "",
  "VARIANT": "",
  "TYPE": "",
  "FRAGRANCE_FLAVOR": "SPICY GINGER",
  "PROMOTION": "",
  "ADDONS": "5 FREE ENVELOPE",
  "TAGLINE": ""
}

Example 4 — Drink with flavour, no promotion:
{
  "ITEM_NAME": "JOJONAVI STRAWBERRY JUICE DRINK 330ML CAN NAT VET PHAT FOOD CO. LIMITED VIETNAM",
  "BARCODE": "8936085525966",
  "MANUFACTURER": "NAM VIET PHAT FOOD CO. LIMITED",
  "BRAND": "JOJONAVI",
  "WEIGHT": "330ML",
  "PACKAGING TYPE": "CAN",
  "COUNTRY": "VIETNAM",
  "VARIANT": "",
  "TYPE": "",
  "FRAGRANCE_FLAVOR": "STRAWBERRY",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": ""
}

Example 5 — Seasoning sachet:
{
  "ITEM_NAME": "MAGGI JOLLOF SEASONING PWDR 8G SACHET NESTLE NIGERIA LTD",
  "BARCODE": "6151100033369",
  "MANUFACTURER": "NESTLE",
  "BRAND": "MAGGI",
  "WEIGHT": "8G",
  "PACKAGING TYPE": "SACHET",
  "COUNTRY": "NIGERIA",
  "VARIANT": "",
  "TYPE": "POWDER",
  "FRAGRANCE_FLAVOR": "JOLLOF",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": ""
}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Now analyze the product image(s) and return ONLY valid JSON — no markdown, no explanation:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{
  "ITEM_NAME": "",
  "BARCODE": "",
  "MANUFACTURER": "",
  "BRAND": "",
  "WEIGHT": "",
  "PACKAGING TYPE": "",
  "COUNTRY": "",
  "VARIANT": "",
  "TYPE": "",
  "FRAGRANCE_FLAVOR": "",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": "",
  "confidence_score": 85,
  "field_confidence": {
    "ITEM_NAME": 90, "BARCODE": 85, "MANUFACTURER": 70, "BRAND": 95,
    "WEIGHT": 80, "PACKAGING TYPE": 90, "COUNTRY": 60, "VARIANT": 50,
    "TYPE": 88, "FRAGRANCE_FLAVOR": 40, "PROMOTION": 30, "ADDONS": 20, "TAGLINE": 65
  }
}"""

REQUIRED_FIELDS = [
    "ITEM_NAME", "BARCODE", "MANUFACTURER", "BRAND", "WEIGHT",
    "PACKAGING TYPE", "COUNTRY", "VARIANT", "TYPE",
    "FRAGRANCE_FLAVOR", "PROMOTION", "ADDONS", "TAGLINE",
]


def configure_gemini():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY environment variable not set")
    genai.configure(api_key=api_key)
    return genai.GenerativeModel("gemini-2.5-flash")


def _preprocess_image(image_bytes: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(image_bytes))
    if image.mode in ("RGBA", "LA", "P"):
        bg = Image.new("RGB", image.size, (255, 255, 255))
        if image.mode == "P":
            image = image.convert("RGBA")
        mask = image.split()[-1] if image.mode in ("RGBA", "LA") else None
        bg.paste(image, mask=mask)
        image = bg
    elif image.mode != "RGB":
        image = image.convert("RGB")
    image.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
    return image


def extract_json_from_response(text: str) -> dict:
    text = text.strip()
    m = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
    if m:
        text = m.group(1).strip()
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end != -1:
        text = text[start : end + 1]
    return json.loads(text)


def _fill_defaults(result: dict) -> dict:
    for field in REQUIRED_FIELDS:
        if field not in result:
            result[field] = ""
    result.setdefault("confidence_score", 0)
    result.setdefault("field_confidence", {f: 50 for f in REQUIRED_FIELDS})
    for f in REQUIRED_FIELDS:
        result["field_confidence"].setdefault(f, 50)
    # always strip non-digits from barcode
    if result.get("BARCODE"):
        result["BARCODE"] = re.sub(r"\D", "", str(result["BARCODE"]))
    return result


async def extract_from_image(image_bytes: bytes) -> dict:
    from ai.normalizer import normalize_all
    model = configure_gemini()
    image = _preprocess_image(image_bytes)
    response = model.generate_content([EXTRACTION_PROMPT, image])
    result = extract_json_from_response(response.text)
    result = _fill_defaults(result)
    result = normalize_all(result)
    result["raw_response"] = response.text
    result["multi_image"] = False
    return result


async def extract_from_multiple_images(images_data: list[tuple[bytes, str]]) -> dict:
    from ai.normalizer import normalize_all
    model = configure_gemini()

    multi_header = (
        "You are a retail master-data specialist. "
        "You have MULTIPLE images of the SAME product (front, back, sides). "
        "Aggregate ALL visible information across every image. "
        "The image tag at the BOTTOM of any view is the primary source for ITEM_NAME.\n\n"
    )

    parts = [multi_header + EXTRACTION_PROMPT]
    for image_bytes, _ in images_data:
        parts.append(_preprocess_image(image_bytes))

    response = model.generate_content(parts)
    result = extract_json_from_response(response.text)
    result = _fill_defaults(result)
    result = normalize_all(result)
    result["raw_response"] = response.text
    result["multi_image"] = True
    return result
