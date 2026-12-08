"""Leaf lesion segmentation and severity calculation module for TomatoCare AI."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np


class LeafSeverityAnalyzer:
    """Analyze tomato leaf images to quantify lesion area percentage and severity.

    Uses HSV color-space segmentation with OpenCV and NumPy to separate the leaf
    silhouette from plain backgrounds, identify necrotic/chlorotic/mosaic regions,
    and compute normalized bounding coordinates.
    """

    HEALTHY_CLASS_ID = "Tomato_healthy"
    HEALTHY_BBOX: list[float] = [0.05, 0.05, 0.95, 0.95]

    def analyze(self, image_bgr: np.ndarray, disease_id: str) -> dict[str, Any]:
        """Compute lesion severity metrics and normalized bounding box for a leaf image.

        Args:
            image_bgr: Input leaf image in OpenCV BGR format (`H x W x 3`).
            disease_id: Normalized predicted tomato leaf class identifier.

        Returns:
            Dictionary containing `severity_pct`, `severity_level`, and `bbox`
            formatted as `[x_min, y_min, x_max, y_max]` in `[0.0, 1.0]`.
        """
        bgr = self._ensure_bgr(image_bgr)

        if disease_id == self.HEALTHY_CLASS_ID:
            return {
                "severity_pct": 0.0,
                "severity_level": "Khỏe mạnh",
                "bbox": list(self.HEALTHY_BBOX),
            }

        hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
        leaf_mask = self._segment_leaf_mask(hsv)
        total_leaf_pixels = int(np.count_nonzero(leaf_mask))

        if total_leaf_pixels == 0:
            height, width = bgr.shape[:2]
            leaf_mask = np.ones((height, width), dtype=np.uint8) * 255
            total_leaf_pixels = height * width

        lesion_mask = self._detect_lesion_mask(hsv, leaf_mask)
        infected_pixels = int(np.count_nonzero(lesion_mask))

        raw_pct = (infected_pixels / max(total_leaf_pixels, 1)) * 100.0
        severity_pct = round(min(100.0, max(1.0, raw_pct)), 2)
        severity_level = self._classify_severity(severity_pct)

        bbox = self._compute_normalized_bbox(
            lesion_mask=lesion_mask,
            leaf_mask=leaf_mask,
            image_shape=bgr.shape[:2],
        )

        return {
            "severity_pct": severity_pct,
            "severity_level": severity_level,
            "bbox": bbox,
        }

    @staticmethod
    def _ensure_bgr(image: np.ndarray) -> np.ndarray:
        """Validate and normalize an input NumPy image into 3-channel uint8 BGR."""
        if not isinstance(image, np.ndarray) or image.size == 0:
            raise ValueError("Input image must be a non-empty NumPy array.")

        if image.ndim == 2:
            return cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
        if image.ndim == 3 and image.shape[2] == 4:
            return cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
        if image.ndim == 3 and image.shape[2] == 3:
            return image.astype(np.uint8, copy=False)

        raise ValueError(
            f"Unsupported image shape {image.shape}; expected HxWx3 BGR image."
        )

    @staticmethod
    def _segment_leaf_mask(hsv: np.ndarray) -> np.ndarray:
        """Segment the tomato leaf silhouette away from white, gray, and black backgrounds."""
        # Exclude plain white/light-gray backgrounds (low saturation + high brightness)
        # and very dark/black backgrounds (very low brightness).
        white_gray_bg = cv2.inRange(
            hsv, np.array([0, 0, 175]), np.array([179, 28, 255])
        )
        neutral_gray_bg = cv2.inRange(
            hsv, np.array([0, 0, 40]), np.array([179, 20, 175])
        )
        black_bg = cv2.inRange(
            hsv, np.array([0, 0, 0]), np.array([179, 255, 24])
        )

        background_mask = cv2.bitwise_or(white_gray_bg, neutral_gray_bg)
        background_mask = cv2.bitwise_or(background_mask, black_bg)
        foreground_mask = cv2.bitwise_not(background_mask)

        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        cleaned = cv2.morphologyEx(foreground_mask, cv2.MORPH_OPEN, kernel)
        cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_CLOSE, kernel)

        # Fill interior holes so dark necrotic spots inside the leaf remain part of total_leaf_pixels.
        contours, _ = cv2.findContours(
            cleaned, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        if not contours:
            return cleaned

        img_area = hsv.shape[0] * hsv.shape[1]
        min_contour_area = max(32.0, img_area * 0.005)
        filled_mask = np.zeros_like(cleaned)
        significant = [c for c in contours if cv2.contourArea(c) >= min_contour_area]
        if not significant:
            significant = [max(contours, key=cv2.contourArea)]

        cv2.drawContours(filled_mask, significant, -1, 255, thickness=cv2.FILLED)
        return filled_mask

    @staticmethod
    def _detect_lesion_mask(hsv: np.ndarray, leaf_mask: np.ndarray) -> np.ndarray:
        """Detect chlorotic, necrotic, dark fungal, and mosaic patches inside the leaf."""
        # Yellowing / chlorotic halos (Early blight, TYLCV, Leaf Mold upper surface)
        yellow_mask = cv2.inRange(
            hsv, np.array([18, 35, 60]), np.array([36, 255, 255])
        )

        # Brown, rust, and dark necrotic lesions (Late/Early blight, Target/Bacterial/Septoria)
        brown_necrotic_mask = cv2.inRange(
            hsv, np.array([0, 28, 20]), np.array([18, 255, 195])
        )
        deep_necrotic_mask = cv2.inRange(
            hsv, np.array([0, 10, 10]), np.array([179, 255, 52])
        )

        # Pale gray/white mosaic patches or spider-mite stippling inside the leaf
        mosaic_white_mask = cv2.inRange(
            hsv, np.array([0, 0, 155]), np.array([179, 45, 255])
        )

        combined = cv2.bitwise_or(yellow_mask, brown_necrotic_mask)
        combined = cv2.bitwise_or(combined, deep_necrotic_mask)
        combined = cv2.bitwise_or(combined, mosaic_white_mask)

        lesions_in_leaf = cv2.bitwise_and(combined, leaf_mask)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        return cv2.morphologyEx(lesions_in_leaf, cv2.MORPH_OPEN, kernel)

    @staticmethod
    def _classify_severity(severity_pct: float) -> str:
        """Map lesion percentage to Vietnamese VietGAP severity levels."""
        if severity_pct == 0.0:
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
        """Compute `[x_min, y_min, x_max, y_max]` normalized to `[0.0, 1.0]`."""
        height, width = image_shape
        min_area = max(25.0, height * width * 0.002)

        contours, _ = cv2.findContours(
            lesion_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        significant = [c for c in contours if cv2.contourArea(c) >= min_area]

        if not significant:
            leaf_contours, _ = cv2.findContours(
                leaf_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )
            significant = leaf_contours

        if not significant:
            return [0.05, 0.05, 0.95, 0.95]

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

        x_min = round(max(0.0, min(x_mins) / max(width, 1)), 4)
        y_min = round(max(0.0, min(y_mins) / max(height, 1)), 4)
        x_max = round(min(1.0, max(x_maxs) / max(width, 1)), 4)
        y_max = round(min(1.0, max(y_maxs) / max(height, 1)), 4)

        return [x_min, y_min, x_max, y_max]
