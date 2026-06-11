from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import datetime
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./database/products.db")

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    # 13 required IMDB columns (exact ground-truth names stored as snake_case)
    item_name = Column(Text)
    barcode = Column(String(30), index=True)
    manufacturer = Column(String(300))
    brand = Column(String(200))
    weight = Column(String(50))
    packaging_type = Column(String(100))   # stored as "PACKAGING TYPE" in export
    country = Column(String(100))
    variant = Column(String(200))
    type_ = Column("type", String(200))    # column "TYPE" in DB; avoid Python keyword
    fragrance_flavor = Column(String(200))
    promotion = Column(String(300))
    addons = Column(String(300))
    tagline = Column(Text)
    # metadata
    confidence_score = Column(Float, default=0.0)
    field_confidence = Column(Text)        # JSON string {"ITEM_NAME": 90, …}
    product_key = Column(String(50))       # image prefix, e.g. S231985315
    image_paths = Column(Text)            # JSON list of uploaded image paths
    status = Column(String(20), default="pending")  # pending/approved/rejected
    created_at = Column(DateTime, default=datetime.utcnow)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    os.makedirs("database", exist_ok=True)
    Base.metadata.create_all(bind=engine)
