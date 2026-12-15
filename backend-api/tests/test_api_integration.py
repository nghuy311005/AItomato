"""End-to-end integration tests for the TomatoCare AI FastAPI backend."""

from __future__ import annotations

import io
import sys
import time
from pathlib import Path

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402
from app.services.ai_inference import TOMATO_CLASSES  # noqa: E402


def _create_synthetic_leaf_jpeg() -> bytes:
    """Create a synthetic green leaf with brown necrotic lesions on a light background."""
    img = np.full((256, 256, 3), 240, dtype=np.uint8)
    # Green leaf body
    img[40:216, 48:208] = [45, 130, 50]
    # Brown/yellow lesion patches inside the leaf
    img[85:135, 90:145] = [110, 75, 35]
    img[145:175, 125:170] = [175, 155, 45]

    pil_image = Image.fromarray(img, mode="RGB")
    buffer = io.BytesIO()
    pil_image.save(buffer, format="JPEG", quality=92)
    return buffer.getvalue()


def _create_non_leaf_jpeg() -> bytes:
    """Create a solid blue/gray non-leaf image (e.g., desk/wall/sky) for guardrail testing."""
    img = np.full((256, 256, 3), [70, 110, 185], dtype=np.uint8)
    img[64:192, 64:192] = [130, 135, 145]

    pil_image = Image.fromarray(img, mode="RGB")
    buffer = io.BytesIO()
    pil_image.save(buffer, format="JPEG", quality=92)
    return buffer.getvalue()


def run_integration_suite() -> None:
    """Execute end-to-end API contract and YOLOv8 inference tests."""
    with TestClient(app) as client:
        # 1. GET /health
        t0 = time.perf_counter()
        health_resp = client.get("/health")
        health_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert health_resp.status_code == 200, health_resp.text
        health_data = health_resp.json()
        assert health_data["status"] == "ok"
        assert health_data["model_loaded"] is True
        print(f"[PASS] GET /health ({health_ms} ms) -> model_loaded={health_data['model_loaded']}")

        # 2. POST /api/v1/diagnose (valid JPEG image)
        jpeg_bytes = _create_synthetic_leaf_jpeg()
        t0 = time.perf_counter()
        diag_resp = client.post(
            "/api/v1/diagnose",
            files={"file": ("synthetic_leaf.jpg", jpeg_bytes, "image/jpeg")},
        )
        diag_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert diag_resp.status_code == 200, diag_resp.text
        diag_data = diag_resp.json()

        assert diag_data["disease_id"] in TOMATO_CLASSES, diag_data
        assert isinstance(diag_data["name_vi"], str) and len(diag_data["name_vi"]) > 0
        assert isinstance(diag_data["name_en"], str) and len(diag_data["name_en"]) > 0
        assert 0.0 <= diag_data["confidence"] <= 100.0
        assert 0.0 <= diag_data["severity_pct"] <= 100.0
        assert diag_data["severity_level"] in {"Khỏe mạnh", "Nhẹ", "Trung bình", "Nặng"}
        assert isinstance(diag_data["bbox"], list) and len(diag_data["bbox"]) == 4
        assert all(0.0 <= float(coord) <= 1.0 for coord in diag_data["bbox"])
        assert diag_data["inference_time_ms"] >= 0.0

        proto = diag_data["vietgap_protocol"]
        for key in ("primary_medicine", "dosage_20l", "rotation_medicine", "prevention_vi"):
            assert isinstance(proto[key], str) and len(proto[key]) > 0
        assert isinstance(proto["phi_days"], int) and proto["phi_days"] >= 0
        print(
            f"[PASS] POST /api/v1/diagnose ({diag_ms} ms) -> "
            f"{diag_data['disease_id']} ({diag_data['confidence']}%, "
            f"severity={diag_data['severity_pct']}% {diag_data['severity_level']})"
        )

        # 3. POST /api/v1/diagnose (non-leaf blue/gray image -> 422 NOT_A_TOMATO_LEAF)
        non_leaf_bytes = _create_non_leaf_jpeg()
        t0 = time.perf_counter()
        non_leaf_resp = client.post(
            "/api/v1/diagnose",
            files={"file": ("wall_desk.jpg", non_leaf_bytes, "image/jpeg")},
        )
        non_leaf_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert non_leaf_resp.status_code == 422, non_leaf_resp.text
        non_leaf_data = non_leaf_resp.json()
        assert non_leaf_data["error_code"] == "NOT_A_TOMATO_LEAF"
        assert isinstance(non_leaf_data["detail"], str) and len(non_leaf_data["detail"]) > 0
        print(
            f"[PASS] POST /api/v1/diagnose non-leaf guardrail ({non_leaf_ms} ms) -> "
            f"HTTP 422 ({non_leaf_data['error_code']})"
        )

        # 4. POST /api/v1/diagnose (invalid non-image file)
        t0 = time.perf_counter()
        bad_resp = client.post(
            "/api/v1/diagnose",
            files={"file": ("not_an_image.txt", b"hello tomato", "text/plain")},
        )
        bad_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert bad_resp.status_code == 400, bad_resp.text
        print(f"[PASS] POST /api/v1/diagnose invalid MIME ({bad_ms} ms) -> HTTP 400")

        # 4. GET /api/v1/weather
        t0 = time.perf_counter()
        weather_resp = client.get("/api/v1/weather", params={"city": "Da Lat"})
        weather_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert weather_resp.status_code == 200, weather_resp.text
        weather_data = weather_resp.json()
        assert isinstance(weather_data["location"], str) and len(weather_data["location"]) > 0
        assert isinstance(weather_data["temperature_c"], (int, float))
        assert 0.0 <= weather_data["humidity_pct"] <= 100.0
        assert weather_data["risk_level"] in {"Cao", "Trung bình", "Thấp"}
        assert isinstance(weather_data["alert_message_vi"], str) and len(weather_data["alert_message_vi"]) > 0
        print(
            f"[PASS] GET /api/v1/weather ({weather_ms} ms) -> "
            f"{weather_data['location']} {weather_data['temperature_c']}C, "
            f"{weather_data['humidity_pct']}% ({weather_data['risk_level']})"
        )

        # 5. POST /api/v1/chat
        t0 = time.perf_counter()
        chat_resp = client.post(
            "/api/v1/chat",
            json={"message": "Cách trị bệnh Mốc sương muộn chuẩn VietGAP bình 20 lít?"},
        )
        chat_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert chat_resp.status_code == 200, chat_resp.text
        chat_data = chat_resp.json()
        assert isinstance(chat_data["reply"], str) and "Ridomil" in chat_data["reply"]
        assert chat_data["source"] in {"gemini", "vietgap_rule_engine"}
        print(f"[PASS] POST /api/v1/chat ({chat_ms} ms) -> source={chat_data['source']}")


if __name__ == "__main__":
    run_integration_suite()
