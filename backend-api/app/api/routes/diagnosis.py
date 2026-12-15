"""Diagnosis API route for tomato leaf disease classification and VietGAP advice."""

from __future__ import annotations

import logging

from fastapi import APIRouter, File, HTTPException, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.schemas.response_models import DiagnosisResponse
from app.services.ai_inference import InvalidLeafImageError, TomatoInferenceService
from app.utils.image_helper import validate_and_read_image

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Diagnosis"])


@router.post(
    "/diagnose",
    response_model=DiagnosisResponse,
    summary="Diagnose tomato leaf disease from an uploaded image",
)
async def diagnose_leaf(
    request: Request,
    file: UploadFile = File(..., description="Tomato leaf image (JPEG, PNG, or WebP)."),
) -> DiagnosisResponse | JSONResponse:
    """Validate an uploaded tomato leaf image, run YOLOv8 + OpenCV severity, and return VietGAP protocol."""
    image_bgr = await validate_and_read_image(
        file=file,
        max_size_mb=settings.MAX_IMAGE_SIZE_MB,
    )

    service: TomatoInferenceService | None = getattr(
        request.app.state, "inference_service", None
    )
    if service is None:
        service = TomatoInferenceService.get_instance()
        request.app.state.inference_service = service

    try:
        return await run_in_threadpool(service.predict, image_bgr)
    except InvalidLeafImageError as exc:
        logger.info("Rejected non-tomato-leaf upload: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": str(exc),
                "error_code": "NOT_A_TOMATO_LEAF",
            },
        )
    except (FileNotFoundError, RuntimeError, KeyError, ValueError) as exc:
        logger.exception("Inference pipeline failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi xử lý mô hình chẩn đoán AI: {exc}",
        ) from exc
