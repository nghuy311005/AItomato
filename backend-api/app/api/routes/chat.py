"""AI Agronomist VietGAP Chatbot API route using Gemini REST API with 10-class offline fallback."""

from __future__ import annotations

import asyncio
import logging
from functools import lru_cache
from typing import Any

import httpx
from fastapi import APIRouter

from app.core.config import Settings, settings
from app.schemas.response_models import ChatRequest, ChatResponse
from app.services.ai_inference import load_vietgap_catalog

logger = logging.getLogger(__name__)
router = APIRouter(tags=["AI Agronomist Chat"])

AGRONOMIST_SYSTEM_PROMPT = """
Bạn là Kỹ sư Nông nghiệp chuyên canh cà chua chuẩn VietGAP tại Việt Nam.
Nguyên tắc trả lời bắt buộc:
1. Tuân thủ nghiêm ngặt quy tắc "4 Đúng" của VietGAP (Đúng thuốc, Đúng lúc, Đúng liều lượng, Đúng cách).
2. Khi tư vấn trị bệnh, luôn nêu rõ: Tên hoạt chất/thuốc đặc trị phổ biến, Liều lượng pha chuẩn cho bình 20 lít nước (bình 20L), Thuốc luân phiên để tránh kháng thuốc, và Thời gian cách ly an toàn (PHI) trước khi thu hoạch.
3. Từ chối tuyệt đối các thuốc bảo vệ thực vật độc hại hoặc nằm trong danh mục cấm tại Việt Nam.
4. Trình bày ngắn gọn, rõ ràng, dễ hiểu cho nông dân, dùng tiếng Việt tự nhiên.
""".strip()

GEMINI_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-flash-lite",
)

_DISEASE_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("Early_blight", ("mốc sương sớm", "cháy lá sớm", "early blight", "alternaria", "score", "bia bắn")),
    ("Late_blight", ("mốc sương muộn", "cháy lá muộn", "mốc sương", "sương mai", "late blight", "phytophthora", "ridomil")),
    ("Bacterial_spot", ("đốm vi khuẩn", "vi khuẩn", "bacterial spot", "xanthomonas", "kasumin")),
    ("Leaf_Mold", ("mốc lá", "leaf mold", "passalora", "daconil")),
    ("Septoria_leaf_spot", ("septoria", "đốm lá septoria", "manzate")),
    ("Spider_mites_Two-spotted_spider_mite", ("nhện đỏ", "spider mite", "tetranychus", "ortus")),
    ("Tomato_mosaic_virus", ("khảm lá", "mosaic", "tomv", "exin", "chitosan")),
    ("Target_Spot", ("đốm vòng", "target spot", "corynespora", "amistar")),
    ("Tomato_Yellow_Leaf_Curl_Virus", ("xoăn vàng lá", "xoăn lá", "tylcv", "bọ phấn trắng", "oshin")),
    ("Tomato_healthy", ("khỏe mạnh", "canxi-bo", "chăm sóc")),
)


@lru_cache(maxsize=1)
def _get_catalog() -> dict[str, dict[str, Any]]:
    return load_vietgap_catalog()


def _offline_vietgap_fallback(message: str) -> str:
    """Accurate 10-class VietGAP fallback backed directly by diseases_vietgap.json."""
    catalog = _get_catalog()
    msg = message.lower().strip()

    for disease_id, keywords in _DISEASE_KEYWORDS:
        if any(kw in msg for kw in keywords):
            entry = catalog.get(disease_id)
            if entry:
                return (
                    f"Phác đồ trị {entry['name_vi']} ({entry['name_en']}) chuẩn VietGAP:\n"
                    f"- Thuốc đặc trị: {entry['primary_medicine']}\n"
                    f"- Liều lượng bình 20L: {entry['dosage_20l']}\n"
                    f"- Thuốc luân phiên: {entry['rotation_medicine']}\n"
                    f"- Thời gian cách ly (PHI): Tối thiểu {entry['phi_days']} ngày trước khi thu hoạch.\n"
                    f"- Phòng ngừa: {entry['prevention_vi']}"
                )

    if "phi" in msg or "cách ly" in msg or "thu hoạch" in msg:
        lines = [
            f"- {entry['name_vi']} ({entry['primary_medicine']}): {entry['phi_days']} ngày"
            for entry in catalog.values()
            if entry["disease_id"] != "Tomato_healthy"
        ]
        return (
            "Thời gian cách ly (PHI - Pre-Harvest Interval) chuẩn VietGAP là số ngày tối thiểu "
            "phải ngừng phun thuốc trước khi thu hoạch quả:\n" + "\n".join(lines)
        )

    return (
        "Chào bà con! Tôi là Trợ lý Kỹ sư Nông nghiệp TomatoCare AI (chuẩn VietGAP). "
        "Bà con có thể hỏi cụ thể về cách pha thuốc bình 20L, thuốc luân phiên hoặc thời gian "
        "cách ly PHI cho 10 bệnh lá cà chua (Mốc sương muộn, Cháy lá sớm, Đốm vi khuẩn, Mốc lá, "
        "Septoria, Nhện đỏ, Virus khảm lá, Đốm vòng, Xoăn vàng lá TYLCV...)."
    )


@router.post("/chat", response_model=ChatResponse)
async def chat_with_agronomist(payload: ChatRequest) -> ChatResponse:
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not Settings.is_configured_key(api_key):
        return ChatResponse(
            reply=_offline_vietgap_fallback(payload.message),
            source="vietgap_rule_engine",
        )

    body = {
        "systemInstruction": {
            "parts": [{"text": AGRONOMIST_SYSTEM_PROMPT}]
        },
        "contents": [
            {
                "role": "user",
                "parts": [{"text": payload.message}],
            }
        ],
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 700,
        },
    }

    last_err = None
    async with httpx.AsyncClient(timeout=10.0) as client:
        for model_name in GEMINI_MODELS:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            try:
                resp = await client.post(
                    url,
                    json=body,
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": api_key,
                    },
                )
                if resp.status_code in (404, 429, 503):
                    last_err = f"{model_name} -> HTTP {resp.status_code}"
                    await asyncio.sleep(0.25)
                    continue
                resp.raise_for_status()
                data = resp.json()
                reply_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                logger.info("Gemini reply OK using model: %s", model_name)
                return ChatResponse(reply=reply_text, source="gemini_api")
            except Exception as exc:
                last_err = exc

    logger.warning("All Gemini models unavailable (%s); falling back to VietGAP offline engine.", last_err)
    return ChatResponse(
        reply=_offline_vietgap_fallback(payload.message),
        source="vietgap_rule_engine",
    )
