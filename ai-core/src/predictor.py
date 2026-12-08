"""YOLOv8 tomato leaf disease inference module for TomatoCare AI."""

from __future__ import annotations

import argparse
import io
import json
import time
from pathlib import Path
from typing import Any, Union

import cv2
import numpy as np
from PIL import Image
from ultralytics import YOLO

try:
    from .severity_calculator import LeafSeverityAnalyzer
except ImportError:
    from severity_calculator import LeafSeverityAnalyzer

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


class TomatoDiseasePredictor:
    """Unified YOLOv8 classifier and OpenCV lesion severity predictor."""

    DEFAULT_WEIGHTS_PATH = "ai-core/weights/tomato_best.pt"

    def __init__(self, weights_path: str = DEFAULT_WEIGHTS_PATH) -> None:
        """Initialize the YOLOv8 classification model and severity analyzer.

        Args:
            weights_path: Path to the pre-trained `tomato_best.pt` weights file.

        Raises:
            FileNotFoundError: If `tomato_best.pt` cannot be located at runtime.
        """
        resolved_weights = self._resolve_weights_path(weights_path)
        self.weights_path = resolved_weights
        self.model = YOLO(str(resolved_weights))
        self.severity_analyzer = LeafSeverityAnalyzer()

    @staticmethod
    def _resolve_weights_path(weights_path: str) -> Path:
        """Resolve weights path from either workspace root or `ai-core/` directory."""
        ai_core_root = Path(__file__).resolve().parent.parent
        raw_path = Path(weights_path)

        candidates: list[Path] = []
        if raw_path.is_absolute():
            candidates.append(raw_path)
        else:
            candidates.append(Path.cwd() / raw_path)
            candidates.append(ai_core_root / raw_path)
            if raw_path.parts and raw_path.parts[0] == ai_core_root.name:
                candidates.append(ai_core_root.joinpath(*raw_path.parts[1:]))
            candidates.append(ai_core_root / "weights" / raw_path.name)

        for candidate in candidates:
            if candidate.is_file():
                return candidate.resolve()

        expected_location = ai_core_root / "weights" / "tomato_best.pt"
        raise FileNotFoundError(
            f"Model weights file not found (checked '{weights_path}'). "
            f"Please place the pre-trained 'tomato_best.pt' file inside "
            f"'{expected_location.parent}' (i.e. ai-core/weights/tomato_best.pt)."
        )

    @staticmethod
    def _load_image_bgr(
        image_source: Union[str, Path, bytes, np.ndarray],
    ) -> np.ndarray:
        """Load or decode an image input into a 3-channel BGR NumPy array."""
        if isinstance(image_source, np.ndarray):
            if image_source.size == 0:
                raise ValueError("Provided NumPy image array is empty.")
            if image_source.ndim == 2:
                return cv2.cvtColor(image_source, cv2.COLOR_GRAY2BGR)
            if image_source.ndim == 3 and image_source.shape[2] == 4:
                return cv2.cvtColor(image_source, cv2.COLOR_BGRA2BGR)
            if image_source.ndim == 3 and image_source.shape[2] == 3:
                return image_source.astype(np.uint8, copy=False)
            raise ValueError(f"Unsupported image array shape: {image_source.shape}")

        if isinstance(image_source, (bytes, bytearray)):
            buffer = np.frombuffer(image_source, dtype=np.uint8)
            decoded = cv2.imdecode(buffer, cv2.IMREAD_COLOR)
            if decoded is not None:
                return decoded
            with Image.open(io.BytesIO(image_source)) as pil_img:
                rgb = np.array(pil_img.convert("RGB"))
                return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

        if isinstance(image_source, (str, Path)):
            path = Path(image_source)
            if not path.is_file():
                raise FileNotFoundError(f"Input image file not found: '{path}'")
            try:
                file_bytes = np.fromfile(str(path), dtype=np.uint8)
                decoded = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
                if decoded is not None:
                    return decoded
            except OSError:
                pass
            with Image.open(path) as pil_img:
                rgb = np.array(pil_img.convert("RGB"))
                return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

        raise TypeError(
            "Unsupported image_source type; expected str, Path, bytes, or np.ndarray."
        )

    @staticmethod
    def _normalize_class_name(raw_name: str) -> str:
        """Normalize YOLOv8 class labels (stripping `Tomato___` prefixes) to canonical IDs."""
        cleaned = raw_name.strip()
        if cleaned.startswith("Tomato___"):
            cleaned = cleaned[len("Tomato___") :]

        if cleaned in TOMATO_CLASSES:
            return cleaned

        lookup_key = cleaned.lower().replace(" ", "_")
        if lookup_key in _CLASS_ALIAS_MAP:
            return _CLASS_ALIAS_MAP[lookup_key]

        raw_key = cleaned.lower()
        if raw_key in _CLASS_ALIAS_MAP:
            return _CLASS_ALIAS_MAP[raw_key]

        return cleaned

    def predict(
        self, image_source: Union[str, Path, bytes, np.ndarray]
    ) -> dict[str, Any]:
        """Run tomato leaf disease classification and lesion severity quantification.

        Args:
            image_source: File path, raw image bytes, or BGR NumPy array.

        Returns:
            JSON-serializable dictionary with `disease_id`, `confidence`,
            `severity_pct`, `severity_level`, `bbox`, and `inference_time_ms`.
        """
        image_bgr = self._load_image_bgr(image_source)

        start_time = time.perf_counter()
        results = self.model.predict(source=image_bgr, imgsz=224, verbose=False)
        inference_time_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

        if not results or results[0].probs is None:
            raise RuntimeError(
                "YOLOv8 model did not return classification probabilities (`probs`). "
                "Ensure tomato_best.pt is a YOLOv8 classification model."
            )

        result = results[0]
        top1_idx = int(result.probs.top1)
        raw_conf = float(result.probs.top1conf)
        confidence = round(raw_conf * 100.0 if raw_conf <= 1.0 else raw_conf, 2)

        names_map = result.names
        if isinstance(names_map, dict):
            raw_label = str(names_map.get(top1_idx, f"class_{top1_idx}"))
        else:
            raw_label = str(names_map[top1_idx])

        disease_id = self._normalize_class_name(raw_label)
        severity_info = self.severity_analyzer.analyze(image_bgr, disease_id)

        return {
            "disease_id": disease_id,
            "confidence": confidence,
            "severity_pct": severity_info["severity_pct"],
            "severity_level": severity_info["severity_level"],
            "bbox": severity_info["bbox"],
            "inference_time_ms": inference_time_ms,
        }


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run TomatoCare AI YOLOv8 leaf disease & severity inference."
    )
    parser.add_argument(
        "--image",
        required=True,
        help="Path to the input tomato leaf image.",
    )
    parser.add_argument(
        "--weights",
        default=TomatoDiseasePredictor.DEFAULT_WEIGHTS_PATH,
        help="Path to the YOLOv8 weights file (default: ai-core/weights/tomato_best.pt).",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    predictor = TomatoDiseasePredictor(weights_path=args.weights)
    prediction = predictor.predict(args.image)
    print(json.dumps(prediction, ensure_ascii=False, indent=2))
