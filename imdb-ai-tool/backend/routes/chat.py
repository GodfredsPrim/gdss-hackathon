import os
import warnings
warnings.filterwarnings("ignore", category=FutureWarning)

from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional, Dict, Any
import google.generativeai as genai

router = APIRouter()

SYSTEM_PROMPT = """You are an AI assistant embedded in IMDB AI Auto-Fill Pro — a West African retail product cataloging system that uses Google Gemini vision AI to extract product data from images.

The system extracts these 13 IMDB (Item Master Database) fields:
1. ITEM_NAME — Full descriptive product name (read from printed tag at bottom of image)
2. BARCODE — EAN-8/12/13/14 numeric digits only, no spaces
3. MANUFACTURER — Full company name as on label
4. BRAND — Brand name exactly as printed
5. WEIGHT — Net weight/volume with unit, no space (e.g., 250G, 500ML, 1.5L)
6. PACKAGING TYPE — Container type (TUB, CAN, BOTTLE, BAG, BOX, SACHET, POUCH, CARTON, JAR, TUBE)
7. COUNTRY — Country of manufacture
8. VARIANT — Product variant (ORIGINAL, MINT, LEMON, etc.) — leave empty if unknown
9. TYPE — Product category (e.g., SALTED MARGARINE, COOKING OIL, POWDER)
10. FRAGRANCE_FLAVOR — Specific scent or flavor if applicable, else empty
11. PROMOTION — Current promotion text (e.g., BUY 2 GET 1 FREE), else empty
12. ADDONS — Included extras (e.g., FREE GIFT INSIDE), else empty
13. TAGLINE — Marketing tagline from packaging, else empty

Confidence scores: ≥90% = high (green), 70–89% = medium (yellow), <70% = low (red).
Product statuses: pending (awaiting review), approved (verified), rejected (invalid/duplicate).

Be helpful, concise, and practical. Focus on catalog management, data quality, and helping users get the most out of the system. Respond in 2–4 sentences unless the user requests detail. Avoid unnecessary filler."""


class ChatRequest(BaseModel):
    message: str
    context: Optional[Dict[str, Any]] = None


@router.post("/api/chat")
async def chat(req: ChatRequest):
    try:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            return {"response": "AI assistant unavailable — GEMINI_API_KEY not configured."}

        genai.configure(api_key=api_key)
        model = genai.GenerativeModel("gemini-2.5-flash")

        ctx_parts = []
        if req.context:
            m = req.context.get("metrics")
            if m:
                ctx_parts.append(
                    f"Catalog stats: {m.get('total_records', 0)} total products — "
                    f"{m.get('approved', 0)} approved, {m.get('pending', 0)} pending, "
                    f"{m.get('rejected', 0)} rejected. Avg confidence: {m.get('avg_confidence', 0)}%. "
                    f"High confidence: {m.get('high_confidence', 0)}, medium: {m.get('medium_confidence', 0)}, "
                    f"low: {m.get('low_confidence', 0)}."
                )
            p = req.context.get("current_product")
            if p:
                ctx_parts.append(
                    f"Currently reviewing: '{p.get('ITEM_NAME', 'Unknown')}' "
                    f"(Brand: {p.get('BRAND', '?')}, Barcode: {p.get('BARCODE', '?')}, "
                    f"Confidence: {p.get('confidence_score', '?')}%)."
                )
            tab = req.context.get("tab")
            if tab:
                ctx_parts.append(f"User is on the {tab} page.")

        context_block = "\n".join(ctx_parts)
        prompt = f"{SYSTEM_PROMPT}\n\n"
        if context_block:
            prompt += f"Context:\n{context_block}\n\n"
        prompt += f"User: {req.message}"

        response = await model.generate_content_async(prompt)
        return {"response": response.text.strip()}

    except Exception as e:
        msg = str(e).lower()
        is_quota = (
            "resourceexhausted" in type(e).__name__.lower()
            or "429" in str(e)
            or "quota" in msg
            or "rate limit" in msg
        )
        if is_quota:
            return {
                "response": (
                    "Gemini free-tier quota reached — the AI assistant is temporarily unavailable. "
                    "It resets ~midnight Pacific time. Switch to GEMINI_MODEL=gemini-2.5-flash-lite "
                    "in your .env for 4× more daily quota, or enable billing in Google AI Studio."
                )
            }
        return {"response": f"I ran into an issue: {str(e)[:120]}. Please try again."}
