"""YOLOv8 leaf disease inference and OpenCV HSV severity analysis service."""

from __future__ import annotations

import json
import logging
import os
import tempfile
import time
from pathlib import Path
from typing import Any, Optional

import cv2
import numpy as np
from ultralytics import YOLO

from app.core.config import settings
from app.schemas.response_models import (
    DiagnosisResponse,
    SeverityLevel,
    VietGAPProtocol,
)

logger = logging.getLogger(__name__)

TOMATO_CLASSES: tuple[str, ...] = (
    "Tomato_healthy",
    "Bacterial_spot",
    "Early_blight",
    "Late_blight",
    "Leaf_Mold",
    "Septoria_leaf_spot",
    "Spider_mites_Two-spotted_spider_mite",
    "Tomato_mosaic_virus",
    "Target_Spot",
    "Tomato_Yellow_Leaf_Curl_Virus",
)

_CLASS_ALIAS_MAP: dict[str, str] = {
    "healthy": "Tomato_healthy",
    "tomato_healthy": "Tomato_healthy",
    "bacterial_spot": "Bacterial_spot",
    "early_blight": "Early_blight",
    "late_blight": "Late_blight",
    "leaf_mold": "Leaf_Mold",
    "septoria_leaf_spot": "Septoria_leaf_spot",
    "spider_mites": "Spider_mites_Two-spotted_spider_mite",
    "spider_mites_two-spotted_spider_mite": "Spider_mites_Two-spotted_spider_mite",
    "spider_mites two-spotted_spider_mite": "Spider_mites_Two-spotted_spider_mite",
    "tomato_mosaic_virus": "Tomato_mosaic_virus",
    "target_spot": "Target_Spot",
    "tomato_yellow_leaf_curl_virus": "Tomato_Yellow_Leaf_Curl_Virus",
}

_HEALTHY_CLASS_ID = "Tomato_healthy"
_HEALTHY_BBOX: list[float] = [0.05, 0.05, 0.95, 0.95]
_MIN_FOLIAGE_RATIO = 0.12
_MIN_CONFIDENCE_PCT = 75.0


class InvalidLeafImageError(ValueError):
    """Raised when an uploaded image fails tomato leaf foliage or confidence checks."""


def load_vietgap_catalog(data_path: Optional[Path] = None) -> dict[str, dict[str, Any]]:
    """Load the 10-class VietGAP disease knowledge base keyed by `disease_id`."""
    target_path = data_path or settings.diseases_data_path
    if not target_path.is_file():
        raise FileNotFoundError(
            f"VietGAP knowledge base file not found at '{target_path}'."
        )

    with target_path.open("r", encoding="utf-8") as fp:
        records: list[dict[str, Any]] = json.load(fp)

    return {entry["disease_id"]: entry for entry in records}


class TomatoInferenceService:
    """Singleton-style YOLOv8 classifier + OpenCV HSV lesion severity service."""

    _instance: Optional[TomatoInferenceService] = None

    def __init__(
        self,
        model_path: Optional[Path] = None,
        data_path: Optional[Path] = None,
    ) -> None:
        resolved_model = Path(model_path) if model_path else settings.resolve_model_path()
        if not resolved_model.is_file():
            raise FileNotFoundError(
                f"YOLOv8 weights file not found at '{resolved_model}'."
            )

        self.model_path: Path = resolved_model
        self.model: YOLO = YOLO(str(resolved_model))
        self.disease_catalog: dict[str, dict[str, Any]] = load_vietgap_catalog(data_path)
        logger.info("Loaded TomatoCare YOLOv8 weights from %s", resolved_model)

    @classmethod
    def get_instance(cls) -> TomatoInferenceService:
        """Return the shared singleton instance, initializing it if needed."""
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    @staticmethod
    def normalize_class_name(raw_name: str) -> str:
        """Normalize YOLOv8 class label (stripping `Tomato___` prefix) to canonical ID."""
        cleaned = raw_name.strip()
        if cleaned.startswith("Tomato___"):
            cleaned = cleaned[len("Tomato___") :]

        if cleaned in TOMATO_CLASSES:
            return cleaned

        underscore_key = cleaned.lower().replace(" ", "_")
        if underscore_key in _CLASS_ALIAS_MAP:
            return _CLASS_ALIAS_MAP[underscore_key]

        lowered_key = cleaned.lower()
        if lowered_key in _CLASS_ALIAS_MAP:
            return _CLASS_ALIAS_MAP[lowered_key]

        return cleaned

    @staticmethod
    def _compute_foliage_ratio(image_bgr: np.ndarray) -> float:
        """Compute fraction of pixels matching natural tomato foliage/lesion HSV tones."""
        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)

        # Healthy green foliage (H: 25-95), yellowing/chlorotic (H: 15-30),
        # and necrotic leaf brown (H: 0-25) with moderate saturation to exclude gray/white walls.
        healthy_green = cv2.inRange(hsv, np.array([25, 30, 25]), np.array([95, 255, 255]))
        yellow_chlorotic = cv2.inRange(hsv, np.array([15, 35, 40]), np.array([30, 255, 255]))
        necrotic_brown = cv2.inRange(hsv, np.array([0, 35, 20]), np.array([25, 255, 200]))

        foliage_mask = cv2.bitwise_or(healthy_green, yellow_chlorotic)
        foliage_mask = cv2.bitwise_or(foliage_mask, necrotic_brown)

        total_pixels = max(image_bgr.shape[0] * image_bgr.shape[1], 1)
        return float(np.count_nonzero(foliage_mask)) / float(total_pixels)

    @classmethod
    def _extract_leaf_roi(cls, image_bgr: np.ndarray) -> np.ndarray:
        """Crop tightly around the primary foliage region to remove distracting camera background."""
        height, width = image_bgr.shape[:2]
        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)

        # Focus on foliage-colored foreground so desks/walls/hands are excluded
        green = cv2.inRange(hsv, np.array([25, 28, 25]), np.array([95, 255, 255]))
        yellow = cv2.inRange(hsv, np.array([15, 32, 40]), np.array([30, 255, 255]))
        brown = cv2.inRange(hsv, np.array([0, 32, 20]), np.array([25, 255, 200]))
        mask = cv2.bitwise_or(green, yellow)
        mask = cv2.bitwise_or(mask, brown)

        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)

        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return image_bgr

        img_area = float(height * width)
        # Prefer significant contours close to the center of the camera frame
        significant = [c for c in contours if cv2.contourArea(c) >= img_area * 0.03]
        if not significant:
            significant = [max(contours, key=cv2.contourArea)]

        largest = max(significant, key=cv2.contourArea)
        area_ratio = cv2.contourArea(largest) / max(img_area, 1.0)
        if area_ratio < 0.08 or area_ratio > 0.90:
            return image_bgr

        x, y, w, h = cv2.boundingRect(largest)
        pad_x = int(w * 0.12)
        pad_y = int(h * 0.12)
        x1 = max(0, x - pad_x)
        y1 = max(0, y - pad_y)
        x2 = min(width, x + w + pad_x)
        y2 = min(height, y + h + pad_y)

        # Expand shorter side toward a square crop to match PlantVillage training aspect
        crop_w = x2 - x1
        crop_h = y2 - y1
        if crop_w > crop_h:
            diff = crop_w - crop_h
            y1 = max(0, y1 - diff // 2)
            y2 = min(height, y1 + crop_w)
            if y2 - y1 < crop_w:
                y1 = max(0, y2 - crop_w)
        elif crop_h > crop_w:
            diff = crop_h - crop_w
            x1 = max(0, x1 - diff // 2)
            x2 = min(width, x1 + crop_h)
            if x2 - x1 < crop_h:
                x1 = max(0, x2 - crop_h)

        roi = image_bgr[y1:y2, x1:x2]
        return roi if roi.size > 0 else image_bgr

    @staticmethod
    def _center_square_crop(image_bgr: np.ndarray, ratio: float = 0.85) -> np.ndarray:
        """Return a centered square crop matching the camera framing guide."""
        height, width = image_bgr.shape[:2]
        side = max(32, int(min(height, width) * ratio))
        y1 = max(0, (height - side) // 2)
        x1 = max(0, (width - side) // 2)
        return image_bgr[y1 : y1 + side, x1 : x1 + side]

    @staticmethod
    def _normalize_lighting(image_bgr: np.ndarray) -> np.ndarray:
        """Apply mild CLAHE on luminance channel to stabilize dim or harsh outdoor lighting."""
        lab = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
        l_norm = clahe.apply(l_ch)
        return cv2.cvtColor(cv2.merge((l_norm, a_ch, b_ch)), cv2.COLOR_LAB2BGR)

    def predict(self, image_bgr: np.ndarray) -> DiagnosisResponse:
        """Run foliage guardrail, YOLOv8 classification (raw + flip + leaf ROI), HSV severity, and VietGAP lookup."""
        if image_bgr is None or image_bgr.size == 0:
            raise ValueError("Input BGR image array cannot be empty.")

        height, width = image_bgr.shape[:2]

        # Save latest upload to temp directory for quick accuracy debugging (never in repo).
        try:
            debug_path = Path(tempfile.gettempdir()) / "tomatocare_last_upload.jpg"
            cv2.imwrite(str(debug_path), image_bgr)
        except OSError:
            pass

        # Step A: OpenCV plant/leaf color ratio check
        foliage_ratio = self._compute_foliage_ratio(image_bgr)
        if foliage_ratio < _MIN_FOLIAGE_RATIO:
            logger.info(
                "Rejected low foliage image (%dx%d, foliage_ratio=%.2f%%)",
                width,
                height,
                foliage_ratio * 100.0,
            )
            raise InvalidLeafImageError(
                "Không phát hiện lá cà chua trong ảnh. Vui lòng đưa camera lại gần và chụp rõ một chiếc lá cà chua."
            )

        # Build clean TTA views WITHOUT CLAHE (CLAHE amplifies screen moiré/noise into fake Septoria dots).
        leaf_roi = self._extract_leaf_roi(image_bgr)
        roi_is_distinct = leaf_roi.shape[:2] != image_bgr.shape[:2]
        tta_views = [image_bgr, cv2.flip(image_bgr, 1)]
        weights_list = [0.55, 0.45]
        if roi_is_distinct:
            tta_views = [image_bgr, cv2.flip(image_bgr, 1), leaf_roi]
            weights_list = [0.45, 0.25, 0.30]

        start_time = time.perf_counter()
        results = self.model.predict(source=tta_views, imgsz=224, verbose=False)
        inference_time_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

        if not results or any(r.probs is None for r in results):
            raise RuntimeError(
                "YOLOv8 model did not return classification probabilities (`probs`). "
                "Verify that models/tomato_best.pt is a classification model."
            )

        # Weighted average of softmax probabilities across clean views
        weights = np.array(weights_list, dtype=np.float32)
        prob_vectors = np.stack(
            [r.probs.data.detach().cpu().numpy().astype(np.float32) for r in results],
            axis=0,
        )
        avg_probs = np.average(prob_vectors, axis=0, weights=weights[: len(prob_vectors)])
        names_map = results[0].names

        def _label_for(idx: int) -> str:
            if isinstance(names_map, dict):
                return str(names_map.get(idx, f"class_{idx}"))
            return str(names_map[idx])

        top3_indices = np.argsort(avg_probs)[::-1][:3]
        top3_summary = [
            f"{self.normalize_class_name(_label_for(int(i)))}:{avg_probs[int(i)] * 100.0:.1f}%"
            for i in top3_indices
        ]
        raw_top1_idx = int(np.argmax(prob_vectors[0]))
        logger.info(
            "Diagnose %dx%d foliage=%.1f%% roi_crop=%s raw_top1=%s(%.1f%%) avg_top3=[%s]",
            width,
            height,
            foliage_ratio * 100.0,
            roi_is_distinct,
            self.normalize_class_name(_label_for(raw_top1_idx)),
            prob_vectors[0][raw_top1_idx] * 100.0,
            ", ".join(top3_summary),
        )

        top1_idx = int(top3_indices[0])
        raw_conf = float(avg_probs[top1_idx])
        confidence = round(raw_conf * 100.0 if raw_conf <= 1.0 else raw_conf, 2)
        confidence = min(100.0, max(0.0, confidence))

        # Step B: Confidence threshold gate to reject out-of-distribution objects
        if confidence < _MIN_CONFIDENCE_PCT:
            raise InvalidLeafImageError(
                "Hình ảnh không rõ ràng hoặc không phải lá cà chua. Vui lòng chụp lại cận cảnh mặt lá đủ ánh sáng."
            )

        raw_label = _label_for(top1_idx)

        disease_id = self.normalize_class_name(raw_label)
        severity_pct, severity_level, bbox = self._analyze_severity(image_bgr, disease_id)

        disease_info = self.disease_catalog.get(disease_id)
        if disease_info is None:
            raise KeyError(
                f"Predicted disease class '{disease_id}' is missing from diseases_vietgap.json."
            )

        protocol = VietGAPProtocol(
            primary_medicine=disease_info["primary_medicine"],
            dosage_20l=disease_info["dosage_20l"],
            rotation_medicine=disease_info["rotation_medicine"],
            phi_days=int(disease_info["phi_days"]),
            prevention_vi=disease_info["prevention_vi"],
        )

        return DiagnosisResponse(
            disease_id=disease_id,
            name_vi=disease_info["name_vi"],
            name_en=disease_info["name_en"],
            confidence=confidence,
            severity_pct=severity_pct,
            severity_level=severity_level,
            bbox=bbox,
            inference_time_ms=inference_time_ms,
            vietgap_protocol=protocol,
        )

    def _analyze_severity(
        self,
        image_bgr: np.ndarray,
        disease_id: str,
    ) -> tuple[float, SeverityLevel, list[float]]:
        """Compute lesion severity percentage, Vietnamese tier, and normalized bbox."""
        if disease_id == _HEALTHY_CLASS_ID:
            return 0.0, "Khỏe mạnh", list(_HEALTHY_BBOX)

        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)
        leaf_mask = self._segment_leaf_mask(hsv)
        total_leaf_pixels = int(np.count_nonzero(leaf_mask))

        if total_leaf_pixels == 0:
            height, width = image_bgr.shape[:2]
            leaf_mask = np.full((height, width), 255, dtype=np.uint8)
            total_leaf_pixels = height * width

        lesion_mask = self._detect_lesion_mask(hsv, leaf_mask)
        infected_pixels = int(np.count_nonzero(lesion_mask))

        raw_pct = (infected_pixels / max(total_leaf_pixels, 1)) * 100.0
        severity_pct = round(min(100.0, max(1.0, raw_pct)), 2)
        severity_level = self._classify_severity(severity_pct)
        bbox = self._compute_normalized_bbox(
            lesion_mask=lesion_mask,
            leaf_mask=leaf_mask,
            image_shape=image_bgr.shape[:2],
        )
        return severity_pct, severity_level, bbox

    @staticmethod
    def _segment_leaf_mask(hsv: np.ndarray) -> np.ndarray:
        """Isolate the leaf silhouette from plain white, gray, and black backgrounds."""
        white_gray_bg = cv2.inRange(hsv, np.array([0, 0, 175]), np.array([179, 28, 255]))
        neutral_gray_bg = cv2.inRange(hsv, np.array([0, 0, 40]), np.array([179, 20, 175]))
        black_bg = cv2.inRange(hsv, np.array([0, 0, 0]), np.array([179, 255, 24]))

        background_mask = cv2.bitwise_or(white_gray_bg, neutral_gray_bg)
        background_mask = cv2.bitwise_or(background_mask, black_bg)
        foreground_mask = cv2.bitwise_not(background_mask)

        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        cleaned = cv2.morphologyEx(foreground_mask, cv2.MORPH_OPEN, kernel)
        cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_CLOSE, kernel)

        contours, _ = cv2.findContours(cleaned, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return cleaned

        img_area = hsv.shape[0] * hsv.shape[1]
        min_contour_area = max(32.0, img_area * 0.005)
        significant = [c for c in contours if cv2.contourArea(c) >= min_contour_area]
        if not significant:
            significant = [max(contours, key=cv2.contourArea)]

        filled_mask = np.zeros_like(cleaned)
        cv2.drawContours(filled_mask, significant, -1, 255, thickness=cv2.FILLED)
        return filled_mask

    @staticmethod
    def _detect_lesion_mask(hsv: np.ndarray, leaf_mask: np.ndarray) -> np.ndarray:
        """Detect chlorotic, necrotic, dark fungal, and mosaic stippling inside leaf."""
        yellow_mask = cv2.inRange(hsv, np.array([18, 35, 60]), np.array([36, 255, 255]))
        brown_necrotic_mask = cv2.inRange(hsv, np.array([0, 28, 20]), np.array([18, 255, 195]))
        deep_necrotic_mask = cv2.inRange(hsv, np.array([0, 10, 10]), np.array([179, 255, 52]))
        mosaic_white_mask = cv2.inRange(hsv, np.array([0, 0, 155]), np.array([179, 45, 255]))

        combined = cv2.bitwise_or(yellow_mask, brown_necrotic_mask)
        combined = cv2.bitwise_or(combined, deep_necrotic_mask)
        combined = cv2.bitwise_or(combined, mosaic_white_mask)

        lesions_in_leaf = cv2.bitwise_and(combined, leaf_mask)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        return cv2.morphologyEx(lesions_in_leaf, cv2.MORPH_OPEN, kernel)

    @staticmethod
    def _classify_severity(severity_pct: float) -> SeverityLevel:
        """Map infected leaf percentage to Vietnamese VietGAP severity tier."""
        if severity_pct <= 0.0:
            return "Khỏe mạnh"
        if severity_pct < 20.0:
            return "Nhẹ"
        if severity_pct <= 50.0:
            return "Trung bình"
        return "Nặng"

    @staticmethod
    def _compute_normalized_bbox(
        lesion_mask: np.ndarray,
        leaf_mask: np.ndarray,
        image_shape: tuple[int, int],
    ) -> list[float]:
        """Compute normalized bounding box `[x_min, y_min, x_max, y_max]` in `[0.0, 1.0]`."""
        height, width = image_shape
        min_area = max(25.0, height * width * 0.002)

        contours, _ = cv2.findContours(lesion_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        significant = [c for c in contours if cv2.contourArea(c) >= min_area]

        if not significant:
            leaf_contours, _ = cv2.findContours(
                leaf_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )
            significant = leaf_contours

        if not significant:
            return list(_HEALTHY_BBOX)

        x_mins: list[int] = []
        y_mins: list[int] = []
        x_maxs: list[int] = []
        y_maxs: list[int] = []

        for contour in significant:
            x, y, w, h = cv2.boundingRect(contour)
            x_mins.append(x)
            y_mins.append(y)
            x_maxs.append(x + w)
            y_maxs.append(y + h)

        return [
            round(max(0.0, min(x_mins) / max(width, 1)), 4),
            round(max(0.0, min(y_mins) / max(height, 1)), 4),
            round(min(1.0, max(x_maxs) / max(width, 1)), 4),
            round(min(1.0, max(y_maxs) / max(height, 1)), 4),
        ]
