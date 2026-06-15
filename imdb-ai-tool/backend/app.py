import os
import warnings
warnings.filterwarnings("ignore", category=FutureWarning)
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from database.models import init_db
from routes.extract import router as extract_router
from routes.products import router as products_router
from routes.export import router as export_router
from routes.batch import router as batch_router
from routes.metrics import router as metrics_router
from routes.score import router as score_router
from routes.chat import router as chat_router

app = FastAPI(
    title="IMDB AI Auto-Fill Pro",
    description="Retail product cataloging with AI extraction, validation, and duplicate detection.",
    version="1.0.0",
)

origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()
    os.makedirs("uploads", exist_ok=True)

app.include_router(extract_router)
app.include_router(products_router)
app.include_router(export_router)
app.include_router(batch_router)
app.include_router(metrics_router)
app.include_router(score_router)
app.include_router(chat_router)

@app.get("/health")
def health():
    return {"status": "ok", "service": "IMDB AI Auto-Fill Pro"}
