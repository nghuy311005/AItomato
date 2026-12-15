"""Pydantic v2 request and response schemas for TomatoCare AI Backend."""

from __future__ import annotations

from typing import List, Literal

from pydantic import BaseModel, Field, field_validator

SeverityLevel = Literal["Khỏe mạnh", "Nhẹ", "Trung bình", "Nặng"]


class VietGAPProtocol(BaseModel):
    """VietGAP treatment and safety protocol for a diagnosed tomato leaf disease."""

    primary_medicine: str = Field(..., description="Recommended primary VietGAP treatment.")
    dosage_20l: str = Field(..., description="Dosage instructions per 20-liter sprayer tank.")
    rotation_medicine: str = Field(..., description="Alternative active ingredients for rotation.")
    phi_days: int = Field(..., ge=0, description="Minimum Pre-Harvest Interval in days.")
    prevention_vi: str = Field(..., description="Preventive agronomic measures in Vietnamese.")


class DiagnosisResponse(BaseModel):
    """Complete leaf disease diagnosis, severity metrics, and VietGAP protocol."""

    disease_id: str = Field(..., description="Canonical disease class identifier.")
    name_vi: str = Field(..., description="Vietnamese disease name.")
    name_en: str = Field(..., description="English disease name.")
    confidence: float = Field(..., ge=0.0, le=100.0, description="Model confidence (0-100%).")
    severity_pct: float = Field(
        ..., ge=0.0, le=100.0, description="Estimated infected leaf area percentage (0-100%)."
    )
    severity_level: SeverityLevel = Field(..., description="Severity tier in Vietnamese.")
    bbox: List[float] = Field(
        ...,
        min_length=4,
        max_length=4,
        description="Normalized bounding box [x_min, y_min, x_max, y_max] in [0.0, 1.0].",
    )
    inference_time_ms: float = Field(
        ..., ge=0.0, description="YOLOv8 inference latency in milliseconds."
    )
    vietgap_protocol: VietGAPProtocol


class WeatherAlertResponse(BaseModel):
    """Current weather metrics and fungal outbreak risk alert in Vietnamese."""

    location: str = Field(..., description="Location / city name.")
    temperature_c: float = Field(..., description="Ambient temperature in Celsius.")
    humidity_pct: float = Field(..., ge=0.0, le=100.0, description="Relative humidity (%).")
    risk_level: str = Field(..., description="Fungal outbreak risk level.")
    alert_message_vi: str = Field(..., description="Actionable VietGAP weather advisory in Vietnamese.")


class ChatRequest(BaseModel):
    """User message payload for the AI Agronomist chatbot."""

    message: str = Field(..., min_length=1, max_length=2000, description="User question in Vietnamese or English.")

    @field_validator("message")
    @classmethod
    def validate_non_empty_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Tin nhắn không được để trống.")
        return cleaned


class ChatResponse(BaseModel):
    """AI Agronomist chatbot response with source attribution."""

    reply: str = Field(..., description="Agronomist response text.")
    source: str = Field(..., description="Response engine source (e.g., 'gemini' or 'vietgap_offline').")
