"""AI Agronomist VietGAP Chatbot API route with Gemini and offline rule-based fallback."""

from __future__ import annotations

import logging
from functools import lru_cache
from typing import Any

from fastapi import APIRouter
from fastapi.concurrency import run_in_threadpool

from app.core.config import Settings, settings
from app.schemas.response_models import ChatRequest, ChatResponse
from app.services.ai_inference import load_vietgap_catalog

logger = logging.getLogger(__name__)

router = APIRouter(tags=["AI Agronomist Chat"])

_DISEASE_KEYWORD_RULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "Early_blight",
        (
            "mốc sương sớm",
            "cháy lá sớm",
            "early blight",
            "alternaria",
            "score 250ec",
            "bia bắn",
        ),
    ),
    (
        "Late_blight",
        (
            "mốc sương muộn",
            "cháy lá muộn",
            "mốc sương",
            "late blight",
            "phytophthora",
            "ridomil",
            "sương muối",
        ),
    ),
    (
        "Bacterial_spot",
        (
            "đốm vi khuẩn",
            "vi khuẩn",
            "bacterial spot",
            "xanthomonas",
            "kasumin",
            "sũng nước",
        ),
    ),
    (
        "Leaf_Mold",
        (
            "mốc lá",
            "leaf mold",
            "passalora",
            "daconil",
            "mốc nhung",
        ),
    ),
    (
        "Septoria_leaf_spot",
        (
            "septoria",
            "đốm lá septoria",
            "manzate",
            "chấm đen li ti",
        ),
    ),
    (
        "Spider_mites_Two-spotted_spider_mite",
        (
            "nhện đỏ",
            "spider mite",
            "tetranychus",
            "ortus",
            "mạng tơ",
            "bụi cám",
        ),
    ),
    (
        "Tomato_mosaic_virus",
        (
            "khảm lá",
            "mosaic",
            "tomv",
            "lá dương xỉ",
            "exin",
            "chitosan",
        ),
    ),
    (
        "Target_Spot",
        (
            "đốm vòng",
            "target spot",
            "corynespora",
            "amistar",
            "thủng rách",
        ),
    ),
    (
        "Tomato_Yellow_Leaf_Curl_Virus",
        (
            "xoăn vàng lá",
            "xoăn lá",
            "tylcv",
            "bọ phấn trắng",
            "oshin",
            "chùn ngọn",
        ),
    ),
    (
        "Tomato_healthy",
        (
            "khỏe mạnh",
            "canxi-bo",
            "chăm sóc",
            "bón phân",
            "tomato_healthy",
        ),
    ),
)

_OFF_TOPIC_KEYWORDS: tuple[str, ...] = (
    "chứng khoán",
    "tiền ảo",
    "crypto",
    "bitcoin",
    "lập trình",
    "python code",
    "javascript",
    "chính trị",
    "bóng đá",
    "xổ số",
)


@lru_cache(maxsize=1)
def _get_catalog() -> dict[str, dict[str, Any]]:
    """Cache the VietGAP 10-class knowledge base for fast offline/prompt lookup."""
    return load_vietgap_catalog()


def _build_system_prompt(catalog: dict[str, dict[str, Any]]) -> str:
    """Build the Vietnamese VietGAP Agronomist system prompt grounded in all 10 classes."""
    knowledge_lines: list[str] = []
    for idx, entry in enumerate(catalog.values(), start=1):
        knowledge_lines.append(
            f"{idx}. {entry['disease_id']} ({entry['name_vi']} - {entry['category']}):\n"
            f"   - Triệu chứng: {entry['symptoms_vi']}\n"
            f"   - Thuốc ưu tiên: {entry['primary_medicine']}\n"
            f"   - Liều pha bình 20L: {entry['dosage_20l']}\n"
            f"   - Thuốc luân phiên: {entry['rotation_medicine']}\n"
            f"   - Thời gian cách ly (PHI): {entry['phi_days']} ngày\n"
            f"   - Phòng ngừa: {entry['prevention_vi']}"
        )

    catalog_text = "\n".join(knowledge_lines)
    return (
        "BẠN LÀ KỸ SƯ NÔNG HỌC CAO CẤP (CHUYÊN GIA CÂY CÀ CHUA & TIÊU CHUẨN VIETGAP) "
        "CỦA HỆ THỐNG TOMATOCARE AI.\n"
        "- Xưng hô gần gũi, tôn trọng với bà con nông dân Việt Nam (\"bác\", \"nhà vườn\").\n"
        "- Trả lời ngắn gọn, thực tế ngoài đồng ruộng/nhà kính (đặc biệt vùng Đà Lạt - Lâm Đồng).\n"
        "- Mọi khuyến cáo thuốc BVTV bắt buộc đúng hoạt chất, đúng liều lượng pha cho bình 20 lít, "
        "nêu thuốc luân phiên chống kháng và nhấn mạnh thời gian cách ly an toàn (PHI).\n"
        "- Nhắc bà con mang đồ bảo hộ khi pha và phun thuốc; từ chối lịch sự nếu câu hỏi ngoài lĩnh vực nông nghiệp cà chua.\n\n"
        f"CƠ SỞ TRI THỨC VIETGAP 10 LỚP CHẨN ĐOÁN:\n{catalog_text}"
    )


def _format_disease_protocol(entry: dict[str, Any]) -> str:
    """Format a structured Vietnamese VietGAP recommendation for a single disease."""
    return (
        f"📋 **Phác đồ VietGAP: {entry['name_vi']}** ({entry['name_en']})\n"
        f"• **Nhóm tác nhân:** {entry['category']}\n"
        f"• **Triệu chứng nhận biết:** {entry['symptoms_vi']}\n"
        f"• **Thuốc ưu tiên:** {entry['primary_medicine']}\n"
        f"• **Liều lượng bình 20 lít:** {entry['dosage_20l']}\n"
        f"• **Thuốc luân phiên chống kháng:** {entry['rotation_medicine']}\n"
        f"• **Thời gian cách ly (PHI):** {entry['phi_days']} ngày trước khi thu hoạch.\n"
        f"• **Phòng ngừa:** {entry['prevention_vi']}\n\n"
        "🧤 *Lưu ý an toàn: Phun vào sáng sớm hoặc chiều mát, trang bị khẩu trang, găng tay và kính bảo hộ khi pha thuốc.*"
    )


def _offline_vietgap_reply(message: str, catalog: dict[str, dict[str, Any]]) -> str:
    """Deterministic Vietnamese VietGAP agricultural rule-based fallback engine."""
    q = message.lower().strip()

    if any(kw in q for kw in _OFF_TOPIC_KEYWORDS):
        return (
            "🌱 Tôi là Trợ lý Kỹ sư Nông học chuyên về cây cà chua và tiêu chuẩn VietGAP của TomatoCare AI. "
            "Tôi chưa hỗ trợ các chủ đề ngoài nông nghiệp; bác hãy đặt câu hỏi về sâu bệnh cà chua, "
            "cách pha thuốc bình 20 lít hoặc thời gian cách ly (PHI) để tôi hỗ trợ nhé!"
        )

    if ("phân biệt" in q or "khác nhau" in q) and (
        "cháy lá sớm" in q or "early blight" in q or "septoria" in q
    ):
        early = catalog["Early_blight"]
        septoria = catalog["Septoria_leaf_spot"]
        return (
            "🔍 **Phân biệt Cháy lá sớm & Đốm lá Septoria trên cà chua:**\n\n"
            f"1️⃣ **{early['name_vi']}:** {early['symptoms_vi']}\n"
            f"   → Đặc trị: {early['primary_medicine']} ({early['dosage_20l']}, PHI {early['phi_days']} ngày).\n\n"
            f"2️⃣ **{septoria['name_vi']}:** {septoria['symptoms_vi']}\n"
            f"   → Đặc trị: {septoria['primary_medicine']} ({septoria['dosage_20l']}, PHI {septoria['phi_days']} ngày).\n\n"
            "💡 Cả hai đều khởi phát từ lá già phía gốc, nên tỉa lá chân trước khi phun."
        )

    for disease_id, keywords in _DISEASE_KEYWORD_RULES:
        if any(kw in q for kw in keywords):
            entry = catalog.get(disease_id)
            if entry is not None:
                return _format_disease_protocol(entry)

    if any(kw in q for kw in ("phi", "cách ly", "thu hoạch")):
        phi_lines = [
            f"• **{entry['name_vi']}** ({entry['primary_medicine']}): **{entry['phi_days']} ngày**"
            for entry in catalog.values()
            if entry["disease_id"] != "Tomato_healthy"
        ]
        joined = "\n".join(phi_lines)
        return (
            "⏱️ **Bảng thời gian cách ly an toàn (PHI) chuẩn VietGAP cho 9 nhóm bệnh hại cà chua:**\n\n"
            f"{joined}\n\n"
            "• **Lá khỏe mạnh (Canxi-Bo):** 0 ngày.\n"
            "📌 Tuyệt đối tuân thủ đủ số ngày ngừng phun trước khi thu hái để đảm bảo dư lượng dưới ngưỡng an toàn."
        )

    if any(kw in q for kw in ("20l", "20 l", "bình 20", "liều lượng", "pha thuốc")):
        dosage_lines = [
            f"• **{entry['name_vi']}:** {entry['primary_medicine']} — {entry['dosage_20l']} (PHI: {entry['phi_days']} ngày)"
            for entry in catalog.values()
            if entry["disease_id"] != "Tomato_healthy"
        ]
        return (
            "🧪 **Hướng dẫn liều lượng pha chuẩn VietGAP cho bình 20 lít nước:**\n\n"
            + "\n".join(dosage_lines)
            + "\n\n💡 Khuấy tan đều thuốc trong nước sạch, phun phủ kỹ mặt dưới lá vào sáng sớm hoặc chiều mát."
        )

    if any(kw in q for kw in ("độ ẩm", "88%", "85%", "đà lạt", "thời tiết", "mưa", "nhà kính")):
        late = catalog["Late_blight"]
        mold = catalog["Leaf_Mold"]
        return (
            "🌦️ **Khuyến cáo phòng nấm mùa ẩm cao (> 85%, vùng Đà Lạt / nhà kính):**\n\n"
            f"Độ ẩm cao kéo dài dễ kích hoạt **{late['name_vi']}** (*Phytophthora infestans*) và **{mold['name_vi']}**.\n"
            "1. Mở cửa thông gió nhà kính ban ngày để hạ độ ẩm xuống dưới 80%.\n"
            "2. Ngừng tưới phun mưa sau 15h chiều, giữ mặt luống thoát nước tốt.\n"
            f"3. Khi phát hiện chớm bệnh Mốc sương muộn, phun **{late['primary_medicine']}** ({late['dosage_20l']}, PHI {late['phi_days']} ngày); "
            f"nếu Mốc lá nhà kính, dùng **{mold['primary_medicine']}** ({mold['dosage_20l']}, PHI {mold['phi_days']} ngày)."
        )

    if any(kw in q for kw in ("danh sách", "10 bệnh", "mấy bệnh", "các bệnh", "những bệnh")):
        names = "\n".join(
            f"{idx}. **{entry['name_vi']}** (`{entry['disease_id']}`) — PHI: {entry['phi_days']} ngày"
            for idx, entry in enumerate(catalog.values(), start=1)
        )
        return f"📚 **TomatoCare AI hỗ trợ nhận diện và tư vấn VietGAP cho 10 lớp lá cà chua:**\n\n{names}"

    return (
        "🌱 **Chào bác nông dân! Tôi là Trợ lý Kỹ sư Nông học VietGAP của TomatoCare AI.**\n\n"
        "Bác có thể hỏi tôi về:\n"
        "• Phác đồ & triệu chứng của **10 trạng thái lá cà chua** (Mốc sương muộn, Cháy lá sớm, Đốm vi khuẩn, Mốc lá, Đốm lá Septoria, Nhện đỏ, Virus khảm lá, Đốm vòng, Xoăn vàng lá TYLCV, Lá khỏe mạnh)\n"
        "• **Liều lượng pha chuẩn cho bình 20 lít** và thuốc luân phiên chống kháng\n"
        "• **Thời gian cách ly (PHI)** an toàn trước thu hoạch\n"
        "• **Phòng nấm bệnh mùa ẩm > 85%** tại Đà Lạt và nhà kính\n\n"
        "Bác đang cần tư vấn bệnh nào trên vườn cà chua hôm nay ạ?"
    )


def _call_gemini_sync(api_key: str, system_prompt: str, user_message: str) -> str:
    """Invoke google-generativeai synchronously inside a worker thread."""
    import google.generativeai as genai

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel(
        model_name=settings.GEMINI_MODEL,
        system_instruction=system_prompt,
    )
    result = model.generate_content(user_message)
    text = getattr(result, "text", None)
    if not text or not text.strip():
        raise RuntimeError("Gemini returned an empty response.")
    return text.strip()


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Ask the TomatoCare AI VietGAP Agronomist chatbot",
)
async def chat_with_agronomist(payload: ChatRequest) -> ChatResponse:
    """Answer tomato agronomy questions via Gemini AI with deterministic VietGAP offline fallback."""
    catalog = _get_catalog()
    api_key = settings.GEMINI_API_KEY

    if Settings.is_configured_key(api_key):
        system_prompt = _build_system_prompt(catalog)
        try:
            reply_text = await run_in_threadpool(
                _call_gemini_sync,
                api_key.strip(),
                system_prompt,
                payload.message,
            )
            return ChatResponse(reply=reply_text, source="gemini")
        except Exception as exc:
            logger.warning(
                "Gemini API call failed (%s); falling back to VietGAP offline engine.",
                exc,
            )

    fallback_reply = _offline_vietgap_reply(payload.message, catalog)
    return ChatResponse(reply=fallback_reply, source="vietgap_rule_engine")
