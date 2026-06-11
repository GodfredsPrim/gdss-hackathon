# IMDB AI Auto-Fill Pro

> Retail cataloging system that converts product images into structured IMDB records with AI extraction, confidence scoring, validation, and duplicate detection.

## Hackathon Pitch
"IMDB AI Auto-Fill Pro transforms product images into clean, validated master-data records in seconds. Upload an image (or all 3–4 views of a product) and receive a database-ready record with barcode validation, duplicate detection, confidence scoring, and one-click Excel/CSV export. Our solution reduces cataloging time from 5+ minutes to under 10 seconds while improving data consistency across the retail ecosystem."

---

## Quick Start

### 1. Backend

```bash
cd backend
# Add your Gemini API key
# Edit .env → set GEMINI_API_KEY=your_key_here

pip install -r requirements.txt
python -m uvicorn app:app --reload
```
API docs: http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
npm install   # (already done if you ran the setup)
npm run dev
```
UI: http://localhost:5173

### 3. Unzip product images

Unzip `product images-*.zip` into the project root so the batch processor can find them:
```
imdb-ai-tool/
  product images/
    S231985315_580556436.jpg
    S231985315_580556437.jpg
    ...
```

---

## Features

| Feature | Description |
|---------|-------------|
| Single-image extraction | Upload one product image → Gemini extracts all 13 IMDB fields |
| Multi-image aggregation | Upload 3–4 views → AI combines evidence across all angles |
| Confidence scoring | Per-field and overall confidence with green/yellow/red indicators |
| Validation engine | Barcode checksum, weight format, country list, field presence checks |
| Duplicate detection | RapidFuzz similarity across barcode, brand, weight, name |
| Batch mode | Process all 45 products from the dataset folder automatically |
| Export | `predictions.xlsx` and `predictions.csv` with exact 13-column schema |
| Dashboard | Recharts: confidence distribution, status breakdown, time-saved metric |

## 13 Required IMDB Columns (exact order)

| # | Column | Example |
|---|--------|---------|
| 1 | ITEM_NAME | BLUE BAND 250G PLASTIC TUB SPREAD FOR BREAD |
| 2 | BARCODE | 6034000482027 |
| 3 | MANUFACTURER | UPFIELD GHANA MANUFACTURING LIMITED |
| 4 | BRAND | BLUE BAND |
| 5 | WEIGHT | 250G |
| 6 | PACKAGING TYPE | TUB |
| 7 | COUNTRY | GHANA |
| 8 | VARIANT | ORIGINAL |
| 9 | TYPE | SALTED MARGARINE |
| 10 | FRAGRANCE_FLAVOR | (empty if n/a) |
| 11 | PROMOTION | (empty if n/a) |
| 12 | ADDONS | (empty if n/a) |
| 13 | TAGLINE | LOW FAT SPREAD FOR BREAD |

## Tech Stack

- **AI**: Google Gemini 2.5 Flash Vision (multi-image aggregation)
- **Backend**: FastAPI + SQLite + SQLAlchemy
- **Validation**: Regex + RapidFuzz fuzzy matching + business rules
- **Export**: pandas + openpyxl (styled Excel)
- **Frontend**: React + Vite + TailwindCSS + Recharts + react-dropzone
