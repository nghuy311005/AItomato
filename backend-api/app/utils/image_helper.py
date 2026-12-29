"""Image validation and OpenCV BGR decoding utilities for TomatoCare AI."""

from __future__ import annotations

import io
from typing import FrozenSet

import cv2
import numpy as np
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_IMAGE_MIME_TYPES: FrozenSet[str] = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
    }
)


def decode_image_bytes(image_bytes: bytes) -> np.ndarray:
    """Decode raw image bytes into an upright 3-channel uint8 OpenCV BGR NumPy array.

    Decodes via Pillow + `ImageOps.exif_transpose` first so mobile camera photos
    with EXIF orientation tags are rotated upright before inference, falling back
    to `cv2.imdecode` if needed.

    Raises:
        ValueError: If the payload is empty or cannot be decoded into a valid image.
    """
    if not image_bytes:
        raise ValueError("Uploaded image payload is empty.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as pil_img:
            normalized = ImageOps.exif_transpose(pil_img).convert("RGB")
            rgb_array = np.array(normalized, dtype=np.uint8)
        if rgb_array.size > 0:
            return cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    except (UnidentifiedImageError, OSError, ValueError):
        pass

    buffer = np.frombuffer(image_bytes, dtype=np.uint8)
    decoded = cv2.imdecode(buffer, cv2.IMREAD_COLOR)
    if decoded is not None and decoded.size > 0:
        return _ensure_bgr(decoded)

    raise ValueError("Unable to decode uploaded image bytes.")


def _ensure_bgr(image: np.ndarray) -> np.ndarray:
    """Normalize a decoded NumPy image array to 3-channel uint8 BGR."""
    if image.ndim == 2:
        return cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    if image.ndim == 3 and image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
    if image.ndim == 3 and image.shape[2] == 3:
        return image.astype(np.uint8, copy=False)
    raise ValueError(f"Unsupported decoded image shape: {image.shape}")


async def validate_and_read_image(
    file: UploadFile,
    max_size_mb: int = 15,
) -> np.ndarray:
    """Validate uploaded file MIME type and size, then decode to OpenCV BGR."""
    raw_content_type = (file.content_type or "").split(";")[0].strip().lower()
    if raw_content_type not in ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Định dạng tệp không được hỗ trợ ('{file.content_type}'). "
                "Vui lòng tải lên ảnh JPEG, PNG hoặc WebP."
            ),
        )

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tệp ảnh tải lên bị rỗng.",
        )

    max_bytes = max_size_mb * 1024 * 1024
    if len(image_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Kích thước ảnh vượt quá giới hạn tối đa {max_size_mb}MB.",
        )

    try:
        return decode_image_bytes(image_bytes)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không thể đọc dữ liệu ảnh. Vui lòng kiểm tra lại tệp ảnh hợp lệ.",
        ) from exc
