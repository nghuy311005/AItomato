import asyncio
import logging
import httpx
from fastapi import APIRouter
from app.core.config import settings
from app.schemas.response_models import ChatRequest, ChatResponse

logger = logging.getLogger(__name__)
router = APIRouter()

AGRONOMIST_SYSTEM_PROMPT = """
Bạn là Kỹ sư Nông nghiệp chuyên canh cà chua chuẩn VietGAP tại Việt Nam.
Nguyên tắc trả lời bắt buộc:
1. Tuân thủ nghiêm ngặt quy tắc "4 Đúng" của VietGAP (Đúng thuốc, Đúng lúc, Đúng liều lượng, Đúng cách).
2. Khi tư vấn trị bệnh, luôn nêu rõ: Tên hoạt chất/thuốc đặc trị phổ biến, Liều lượng pha chuẩn cho bình 20 lít nước (bình 20L), Thuốc luân phiên để tránh kháng thuốc, và Thời gian cách ly an toàn (PHI) trước khi thu hoạch.
3. Từ chối tuyệt đối các thuốc bảo vệ thực vật độc hại hoặc nằm trong danh mục cấm tại Việt Nam.
4. Trình bày ngắn gọn, rõ ràng, dễ hiểu cho nông dân, dùng tiếng Việt tự nhiên.
"""

GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-flash-lite",
]


def _offline_vietgap_fallback(message: str) -> str:
    msg = message.lower()
    if "ridomil" in msg or "mốc sương" in msg or "sương mai" in msg:
        return (
            "Phác đồ trị bệnh Mốc sương (Late Blight) chuẩn VietGAP:\n"
            "- Thuốc đặc trị: Ridomil Gold 68WG (hoạt chất Metalaxyl-M + Mancozeb).\n"
            "- Liều lượng bình 20L: Pha 50g thuốc cho bình 20 lít nước, phun ướt đều hai mặt lá.\n"
            "- Thuốc luân phiên: Revus Opti 440SC hoặc Aliette 800WG.\n"
            "- Thời gian cách ly (PHI): Tối thiểu 7 ngày trước khi thu hoạch."
        )
    if "phi" in msg or "cách ly" in msg:
        return (
            "Thời gian cách ly (PHI - Pre-Harvest Interval) là số ngày tối thiểu phải chờ từ lần phun thuốc cuối cùng đến khi thu hoạch quả để đảm bảo dư lượng thuốc dưới ngưỡng an toàn VietGAP:\n"
            "- Nhóm thuốc sinh học / gốc đồng (Starner, Kasumin): 3 - 5 ngày.\n"
            "- Nhóm thuốc hóa học trị nấm (Ridomil Gold, Score, Antracol): 7 - 14 ngày."
        )
    if "cháy lá" in msg or "đốm vòng" in msg or "early blight" in msg:
        return (
            "Phác đồ trị bệnh Cháy lá sớm (Early Blight) chuẩn VietGAP:\n"
            "- Thuốc đặc trị: Score 250EC (Difenoconazole) hoặc Antracol 70WP.\n"
            "- Liều lượng bình 20L: Pha 10ml Score 250EC cho bình 20 lít nước.\n"
            "- Thuốc luân phiên: Amistar Top 325SC.\n"
            "- Thời gian cách ly (PHI): 7 ngày."
        )
    return (
        "Chào bà con! Tôi là Trợ lý Kỹ sư Nông nghiệp TomatoCare AI (chuẩn VietGAP). "
        "Bà con có thể hỏi cụ thể về cách pha thuốc bình 20L, thuốc luân phiên hoặc thời gian cách ly PHI cho từng bệnh (Mốc sương, Cháy lá sớm, Đốm vi khuẩn, Nhện đỏ, Xoăn vàng lá...)."
    )


@router.post("/chat", response_model=ChatResponse)
async def chat_with_agronomist(payload: ChatRequest) -> ChatResponse:
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        return ChatResponse(
            reply=_offline_vietgap_fallback(payload.message),
            source="vietgap_rule_engine",
        )

    body = {
        "systemInstruction": {
            "parts": [{"text": AGRONOMIST_SYSTEM_PROMPT.strip()}]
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
    async with httpx.AsyncClient(timeout=15.0) as client:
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
                    await asyncio.sleep(0.3)
                    continue
                resp.raise_for_status()
                data = resp.json()
                reply_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                logger.info(f"Gemini reply OK using model: {model_name}")
                return ChatResponse(reply=reply_text, source="gemini_api")
            except Exception as exc:
                last_err = exc

    logger.warning(f"All Gemini models unavailable ({last_err}); falling back to VietGAP offline engine.")
    return ChatResponse(
        reply=_offline_vietgap_fallback(payload.message),
        source="vietgap_rule_engine",
    )