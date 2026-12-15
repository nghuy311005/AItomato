"""FastAPI application entrypoint for TomatoCare AI Backend."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import chat, diagnosis, weather
from app.core.config import settings
from app.services.ai_inference import TomatoInferenceService

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Preload YOLOv8 classification model and VietGAP knowledge base on startup."""
    logger.info("Starting TomatoCare AI Backend; preloading YOLOv8 model...")
    app.state.inference_service = TomatoInferenceService.get_instance()
    logger.info("TomatoCare AI model preloaded successfully.")
    try:
        yield
    finally:
        app.state.inference_service = None
        logger.info("TomatoCare AI Backend shutdown complete.")


app = FastAPI(
    title="TomatoCare AI Backend",
    description=(
        "Smart agriculture backend serving 10-class tomato leaf disease diagnosis "
        "(YOLOv8 + OpenCV HSV severity), VietGAP treatment protocols, "
        "real-time fungal weather alerts, and an AI Agronomist chatbot."
    ),
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(diagnosis.router, prefix=settings.API_V1_STR)
app.include_router(weather.router, prefix=settings.API_V1_STR)
app.include_router(chat.router, prefix=settings.API_V1_STR)


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, object]:
    """Return service health and model initialization status."""
    model_loaded = getattr(app.state, "inference_service", None) is not None
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "model_loaded": model_loaded,
    }
