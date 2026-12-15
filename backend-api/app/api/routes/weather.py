"""Weather monitoring and fungal outbreak risk API route."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.schemas.response_models import WeatherAlertResponse
from app.services.weather_service import weather_service

router = APIRouter(tags=["Weather"])


@router.get(
    "/weather",
    response_model=WeatherAlertResponse,
    summary="Get weather conditions and VietGAP fungal outbreak risk alert",
)
async def get_weather_alert(
    city: str = Query(
        default="Da Lat",
        min_length=1,
        max_length=100,
        description="City name for weather lookup (defaults to Da Lat).",
    ),
) -> WeatherAlertResponse:
    """Return live OpenWeatherMap metrics or Da Lat highland fallback with VietGAP fungal alert."""
    return await weather_service.get_weather_alert(city=city)
