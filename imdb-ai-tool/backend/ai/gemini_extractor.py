import json
import re
import os
import asyncio
import warnings
from PIL import Image
import io

warnings.filterwarnings("ignore", category=FutureWarning)
import google.generativeai as genai

# ---------------------------------------------------------------------------
# Shared GenerationConfig — JSON mode + low-temp ceiling cap for speed
# ---------------------------------------------------------------------------
GEN_CONFIG = genai.types.GenerationConfig(
    temperature=0.1,       # deterministic → faster convergence on fixed schema
    top_p=0.9,
    max_output_tokens=1536,                 # hard ceiling; prevents runaway output
    response_mime_type="application/json",  # skip markdown wrapper = less output
)

# ---------------------------------------------------------------------------
# Quota / retry
# ---------------------------------------------------------------------------

class QuotaExceededError(Exception):
    """Raised when all retry attempts fail due to Gemini rate-limiting."""
    pass


async def _generate_with_retry(model, parts, max_retries: int = 4):
    """
    Async call to model.generate_content_async() with exponential-backoff
    retries on quota / rate-limit errors (429 / ResourceExhausted).
    Non-quota errors are re-raised immediately.
    Raises QuotaExceededError after max_retries.
    """
    delay = 3  # seconds before first retry
    for attempt in range(max_retries + 1):
        try:
            # generate_content_async frees the event loop during the HTTP call,
            # which allows batch requests to overlap (vs blocking generate_content)
            return await model.generate_content_async(parts, generation_config=GEN_CONFIG)
        except Exception as exc:
            msg = str(exc).lower()
            is_quota = (
                "resourceexhausted" in type(exc).__name__.lower()
                or "429" in str(exc)
                or "quota" in msg
                or "rate limit" in msg
                or "exceeded your current quota" in msg
                or "too many requests" in msg
            )
            if not is_quota:
                raise  # non-quota error – propagate immediately

            if attempt < max_retries:
                wait = delay
                if hasattr(exc, "retry_delay") and exc.retry_delay:
                    try:
                        wait = exc.retry_delay.total_seconds()
                    except Exception:
                        pass
                await asyncio.sleep(wait)
                delay = min(delay * 2, 60)   # cap at 60 s
            else:
                raise QuotaExceededError(
                    "Gemini free-tier quota reached — resets ~midnight Pacific. "
                    "Switch to GEMINI_MODEL=gemini-2.5-flash-lite in your .env "
                    "(1,000 req/day free vs 250), or enable billing in Google AI Studio."
                ) from exc


# ---------------------------------------------------------------------------
# Prompt — concise OCR transcription + field extraction + self-verify (single call)
# ---------------------------------------------------------------------------
EXTRACTION_PROMPT = """You are a retail master-data specialist building an IMDB (Item Master Database) for a West African retail chain.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
3-STEP PROCESS (all in this single response)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STEP 1 — OCR TRANSCRIBE (concise)
  Read the KEY on-pack text only: the printed tag/label at the bottom, brand name,
  product name, weight marking, barcode digits, manufacturer name, country-of-origin,
  and any explicit promo/flavor/addon wording.
  ALSO scan for: country flag emojis (🇬🇭 🇳🇬 🇬🇧 etc.) or flag IMAGES/GRAPHICS on the
  packaging — describe them as "[FLAG: COUNTRY_NAME]" in the ocr_text so they are
  available for the COUNTRY field in STEP 2.
  Skip decorative copy and repeated marketing phrases.
  Write these as a single compact string into "ocr_text".

STEP 2 — EXTRACT
  Using the OCR text from STEP 1, fill the 13 IMDB fields by the rules below.

STEP 3 — SELF-VERIFY & CORRECT
  Compare every extracted field value against "ocr_text".
  • If the value IS supported by the OCR text → keep it.
  • If the value CONTRADICTS or is NOT FOUND in the OCR text → correct it and
    record the correction in the "corrections" array.
  • Lower the field's confidence score if the OCR text is ambiguous.
  "corrections" must be an EMPTY ARRAY [] if nothing was changed.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CRITICAL: IMAGE TAG RULE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Every product image has a PRINTED TAG at the BOTTOM of the image containing
the full descriptive product name.  READ THIS TAG FIRST — it is the PRIMARY
source for ITEM_NAME and many other fields.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FIELD-BY-FIELD RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ITEM_NAME   — Read the bottom image tag. Transcribe exactly, uppercase.
BARCODE     — Numeric digits ONLY, no spaces, no dashes.
MANUFACTURER— Full company name as on the label.
BRAND       — Brand name exactly as printed.
WEIGHT      — Net weight/volume with unit, NO space. Examples: 250G, 500ML, 1L.
PACKAGING TYPE — Exact vocab ONLY: TUB, GLASS JAR, SACHET, BOTTLE, PLASTIC BOTTLE, CAN, BOX, TIN, TETRA PAK, POUCH, PLASTIC BAG, WRAPPED, CARTON
COUNTRY     — Country of manufacture / nationality of origin. Check ALL of these sources in order:
              1. Explicit text phrases — extract ONLY the country name (not the full phrase):
                 • "Made in Ghana" → GHANA
                 • "Made in Nigeria" → NIGERIA
                 • "Made in China" → CHINA
                 • "Product of Nigeria" → NIGERIA
                 • "Manufactured in India" → INDIA
                 • "Fabriqué en France" → FRANCE
                 • "Produit au Maroc" → MOROCCO
                 • "Hecho en España" → SPAIN
                 Any phrase of the form "Made in [X]", "Product of [X]", "Manufactured in [X]",
                 "Produced in [X]" — return X as the COUNTRY value.
              2. Country flag EMOJI printed on the pack (e.g. 🇬🇭 = GHANA, 🇳🇬 = NIGERIA, 🇬🇧 = UNITED KINGDOM)
              3. Country flag IMAGE or SYMBOL visible anywhere on the packaging — identify it by its distinctive
                 colors, patterns, or symbols even when no text names the country
              4. ISO country code printed on pack (GH = GHANA, NG = NIGERIA, ZA = SOUTH AFRICA, GB/UK = UNITED KINGDOM)
              Return ONLY the English country name in UPPERCASE (never the full "Made in …" phrase).
              Leave empty only if none of the above are found.
VARIANT     — ONLY: ORIGINAL, LOW FAT, UNSALTED, SALTED, DIET, LIGHT, CLASSIC, PREMIUM. Empty otherwise.
TYPE        — Short product category: MAYONNAISE, POWDER, SALTED MARGARINE, etc. Empty if unclear.
FRAGRANCE_FLAVOR — Flavor/fragrance if applicable: STRAWBERRY, LEMON, JOLLOF, etc. Empty if not flavored.
PROMOTION   — ONLY if explicit promo text on-pack (e.g. "BUY NOW GHS33"). Empty otherwise.
ADDONS      — ONLY for bundle content text (e.g. "25+5 FREE ENVELOPE"). Empty otherwise.
TAGLINE     — Short marketing tagline if on pack. Empty if none.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FLAG & SYMBOL REFERENCE (for COUNTRY field)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
West African / common African flags:
  Black star on gold·red·green tricolor            → GHANA
  Green·white·green vertical stripes               → NIGERIA
  Orange·white·green (reversed Irish order)        → IVORY COAST
  Green·yellow·red with green star                 → SENEGAL
  Red·yellow·green vertical                        → GUINEA / MALI (check star)
  Green·white·blue horizontal                      → SIERRA LEONE
  Red·green with yellow star (top-left)            → BURKINA FASO
  Multicolor Y-shape                               → SOUTH AFRICA
  Red·yellow·green with Ashanti gold elements      → GHANA (alternate design)

International / imported product flags:
  Union Jack (red+blue+white crosses)              → UNITED KINGDOM
  Stars and Stripes (red+white stripes, blue canton)→ UNITED STATES
  Blue·white·red vertical tricolor                 → FRANCE
  Black·red·gold horizontal bands                  → GERMANY
  Red·white·blue horizontal bands                  → NETHERLANDS
  Red background with yellow stars                 → CHINA
  Orange·white·green with blue Ashoka wheel        → INDIA
  Green with yellow diamond + blue globe           → BRAZIL
  Red·white stripes with blue canton + crescent    → MALAYSIA
  Green with white crescent and star               → PAKISTAN / SAUDI ARABIA
  Green·white·red vertical (Italian order)         → ITALY
  Red·yellow·red horizontal (wider yellow)         → SPAIN
  Red with white crescent and star                 → TURKEY
  Green·white·black + red vertical stripe          → UAE
  Red·white horizontal                             → INDONESIA / POLAND (check context)
  Red·white·blue diagonal                          → THAILAND (5 stripes)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STRICT RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Return empty string "" when not clearly visible — NEVER guess
- COUNTRY, VARIANT, PROMOTION, ADDONS are empty in most products
- ITEM_NAME, BRAND, MANUFACTURER, WEIGHT, PACKAGING TYPE must always be attempted
- All text values UPPERCASE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FEW-SHOT EXAMPLES (actual ground truth)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Example 1 — Margarine (no corrections):
{
  "ocr_text": "BLUE BAND 250G PLASTIC TUB SPREAD FOR BREAD MARAGARINE SALTED UPFIELD GHANA MANUFACTURING LIMITED 6034000482027 250g Made in Ghana",
  "ITEM_NAME": "BLUE BAND 250G PLASTIC TUB SPREAD FOR BREAD MARAGARINE SALTED UPFIELD GHANA MANUFACTURING LIMITED",
  "BARCODE": "6034000482027",
  "MANUFACTURER": "UPFIELD GHANA MANUFACTURING LIMITED",
  "BRAND": "BLUE BAND",
  "WEIGHT": "250G",
  "PACKAGING TYPE": "TUB",
  "COUNTRY": "GHANA",
  "VARIANT": "SALTED",
  "TYPE": "SALTED MARGARINE",
  "FRAGRANCE_FLAVOR": "",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": "SPREAD FOR BREAD",
  "confidence_score": 92,
  "field_confidence": {"ITEM_NAME":92,"BARCODE":95,"MANUFACTURER":88,"BRAND":97,"WEIGHT":98,"PACKAGING TYPE":95,"COUNTRY":90,"VARIANT":70,"TYPE":90,"FRAGRANCE_FLAVOR":99,"PROMOTION":99,"ADDONS":99,"TAGLINE":85},
  "corrections": []
}

Example 2 — Barcode OCR mismatch (correction applied):
{
  "ocr_text": "MAGGI JOLLOF SEASONING PWDR 8G SACHET NESTLE NIGERIA LTD 6151100033369 Made in Nigeria",
  "ITEM_NAME": "MAGGI JOLLOF SEASONING PWDR 8G SACHET NESTLE NIGERIA LTD",
  "BARCODE": "6151100033369",
  "MANUFACTURER": "NESTLE NIGERIA LTD",
  "BRAND": "MAGGI",
  "WEIGHT": "8G",
  "PACKAGING TYPE": "SACHET",
  "COUNTRY": "NIGERIA",
  "VARIANT": "",
  "TYPE": "POWDER",
  "FRAGRANCE_FLAVOR": "JOLLOF",
  "PROMOTION": "",
  "ADDONS": "",
  "TAGLINE": "",
  "confidence_score": 91,
  "field_confidence": {"ITEM_NAME":91,"BARCODE":94,"MANUFACTURER":87,"BRAND":98,"WEIGHT":97,"PACKAGING TYPE":96,"COUNTRY":91,"VARIANT":70,"TYPE":88,"FRAGRANCE_FLAVOR":89,"PROMOTION":99,"ADDONS":99,"TAGLINE":70},
  "corrections": [
    {"field": "BARCODE", "from": "6151100033360", "to": "6151100033369", "reason": "OCR text clearly shows last digit as 9, not 0"}
  ]
}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Now execute STEP 1 → STEP 2 → STEP 3 and return ONLY valid JSON — no markdown, no explanation:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{
  "ocr_text": "<key on-pack text from STEP 1>",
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
  },
  "corrections": []
}"""

REQUIRED_FIELDS = [
    "ITEM_NAME", "BARCODE", "MANUFACTURER", "BRAND", "WEIGHT",
    "PACKAGING TYPE", "COUNTRY", "VARIANT", "TYPE",
    "FRAGRANCE_FLAVOR", "PROMOTION", "ADDONS", "TAGLINE",
]

# Image max dimension — env-tunable, default 1024 px (fast + legible for labels)
_IMAGE_MAX = int(os.getenv("GEMINI_IMAGE_MAX", "1024"))


def configure_gemini():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY environment variable not set")
    genai.configure(api_key=api_key)
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite")
    return genai.GenerativeModel(model_name)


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
    # Env-tunable max dimension: smaller = faster image tokens + upload time
    image.thumbnail((_IMAGE_MAX, _IMAGE_MAX), Image.Resampling.LANCZOS)
    return image


def extract_json_from_response(text: str) -> dict:
    """Parse JSON from response; handles bare JSON or markdown-fenced blocks."""
    text = text.strip()
    m = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
    if m:
        text = m.group(1).strip()
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end != -1:
        text = text[start: end + 1]
    return json.loads(text)


def _fill_defaults(result: dict) -> dict:
    for field in REQUIRED_FIELDS:
        if field not in result:
            result[field] = ""
    result.setdefault("confidence_score", 0)
    result.setdefault("field_confidence", {f: 50 for f in REQUIRED_FIELDS})
    for f in REQUIRED_FIELDS:
        result["field_confidence"].setdefault(f, 50)
    # self-verify fields
    result.setdefault("ocr_text", "")
    result.setdefault("corrections", [])
    # always strip non-digits from barcode
    if result.get("BARCODE"):
        result["BARCODE"] = re.sub(r"\D", "", str(result["BARCODE"]))
    return result


async def extract_from_image(image_bytes: bytes) -> dict:
    from ai.normalizer import normalize_all
    model = configure_gemini()
    image = _preprocess_image(image_bytes)
    response = await _generate_with_retry(model, [EXTRACTION_PROMPT, image])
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

    response = await _generate_with_retry(model, parts)
    result = extract_json_from_response(response.text)
    result = _fill_defaults(result)
    result = normalize_all(result)
    result["raw_response"] = response.text
    result["multi_image"] = True
    return result
