"""Weather integration and VietGAP fungal outbreak risk service."""

from __future__ import annotations

import logging
from typing import Tuple

import httpx

from app.core.config import Settings, settings
from app.schemas.response_models import WeatherAlertResponse

logger = logging.getLogger(__name__)

_OPENWEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"
_DEFAULT_CITY = "Da Lat"
_FALLBACK_TEMP_C = 24.0
_FALLBACK_HUMIDITY_PCT = 88.0


def _evaluate_fungal_risk(
    location: str,
    temperature_c: float,
    humidity_pct: float,
) -> Tuple[str, str]:
    """Classify fungal outbreak risk and compose Vietnamese VietGAP alert message."""
    if humidity_pct > 85.0:
        return (
            "Cao",
            (
                f"🔴 CẢNH BÁO ĐỎ VIETGAP: Độ ẩm tại {location} đạt {humidity_pct:.0f}% "
                f"(vượt ngưỡng 85%) ở nhiệt độ {temperature_c:.1f}°C — điều kiện cực kỳ thuận lợi "
                "cho nấm Mốc sương muộn (Phytophthora infestans) và Mốc lá bùng phát. "
                "Nhà vườn cần mở thông gió nhà kính ngay, tỉa thoáng lá chân, ngừng tưới phun mưa "
                "sau 15h và kiểm tra mặt dưới lá vào sáng sớm."
            ),
        )

    if humidity_pct >= 70.0:
        return (
            "Trung bình",
            (
                f"🟠 CẢNH BÁO TRUNG BÌNH VIETGAP: Độ ẩm tại {location} là {humidity_pct:.0f}% "
                f"(nhiệt độ {temperature_c:.1f}°C). Cần theo dõi chặt Cháy lá sớm và Đốm lá Septoria "
                "trên lá già; ưu tiên tưới nhỏ giọt buổi sáng và giữ luống trồng thông thoáng."
            ),
        )

    return (
        "Thấp",
        (
            f"🟢 AN TOÀN VIETGAP: Thời tiết tại {location} ({temperature_c:.1f}°C, "
            f"độ ẩm {humidity_pct:.0f}%) khô ráo, nguy cơ nấm sương thấp. Tiếp tục chăm sóc cân đối "
            "và kiểm tra mặt dưới lá định kỳ để phòng Nhện đỏ hai chấm khi trời nắng ấm."
        ),
    )


def _build_fallback_response(city: str) -> WeatherAlertResponse:
    """Return realistic Da Lat highland fallback metrics with red VietGAP warning."""
    cleaned_city = city.strip() or _DEFAULT_CITY
    if cleaned_city.lower() in {"da lat", "đà lạt", "dalat", "da lat, vn"}:
        display_location = "Đà Lạt, Lâm Đồng"
    else:
        display_location = f"{cleaned_city} (Dữ liệu dự phòng Đà Lạt)"

    risk_level, alert_message_vi = _evaluate_fungal_risk(
        location=display_location,
        temperature_c=_FALLBACK_TEMP_C,
        humidity_pct=_FALLBACK_HUMIDITY_PCT,
    )
    return WeatherAlertResponse(
        location=display_location,
        temperature_c=_FALLBACK_TEMP_C,
        humidity_pct=_FALLBACK_HUMIDITY_PCT,
        risk_level=risk_level,
        alert_message_vi=alert_message_vi,
    )


class WeatherService:
    """Fetch OpenWeatherMap observations with graceful VietGAP highland fallback."""

    async def get_weather_alert(self, city: str = _DEFAULT_CITY) -> WeatherAlertResponse:
        """Retrieve weather conditions for `city` and evaluate fungal disease risk."""
        target_city = city.strip() or _DEFAULT_CITY
        api_key = settings.OPENWEATHER_API_KEY

        if not Settings.is_configured_key(api_key):
            return _build_fallback_response(target_city)

        params = {
            "q": target_city,
            "appid": api_key.strip(),
            "units": "metric",
            "lang": "vi",
        }

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                response = await client.get(_OPENWEATHER_URL, params=params)
                response.raise_for_status()
                payload = response.json()

            main_data = payload.get("main", {})
            temperature_c = round(float(main_data["temp"]), 1)
            humidity_pct = round(float(main_data["humidity"]), 1)
            humidity_pct = min(100.0, max(0.0, humidity_pct))
            location = str(payload.get("name") or target_city)

            risk_level, alert_message_vi = _evaluate_fungal_risk(
                location=location,
                temperature_c=temperature_c,
                humidity_pct=humidity_pct,
            )
            return WeatherAlertResponse(
                location=location,
                temperature_c=temperature_c,
                humidity_pct=humidity_pct,
                risk_level=risk_level,
                alert_message_vi=alert_message_vi,
            )
        except (httpx.HTTPError, KeyError, TypeError, ValueError) as exc:
            logger.warning(
                "OpenWeatherMap lookup failed for '%s' (%s); using Da Lat fallback.",
                target_city,
                exc,
            )
            return _build_fallback_response(target_city)


weather_service = WeatherService()
