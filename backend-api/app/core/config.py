"""Application configuration and environment settings for TomatoCare AI."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT: Path = Path(__file__).resolve().parent.parent.parent
ENV_FILE_PATH: Path = BACKEND_ROOT / ".env"

# Load .env explicitly so environment variables are available regardless of CWD.
load_dotenv(dotenv_path=ENV_FILE_PATH, override=False)

_PLACEHOLDER_PREFIXES = ("your_", "changeme", "replace_", "example")


class Settings(BaseSettings):
    """Typed environment settings loaded from `.env` and OS environment."""

    APP_NAME: str = "TomatoCare AI Backend"
    APP_VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    MODEL_PATH: str = "models/tomato_best.pt"
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.0-flash"
    OPENWEATHER_API_KEY: Optional[str] = None

    MAX_IMAGE_SIZE_MB: int = 15
    DEBUG_SAVE_UPLOADS: bool = False

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def diseases_data_path(self) -> Path:
        """Return the absolute path to the VietGAP knowledge base JSON file."""
        return BACKEND_ROOT / "app" / "data" / "diseases_vietgap.json"

    def resolve_model_path(self) -> Path:
        """Resolve `MODEL_PATH` relative to `backend-api/` if not already absolute."""
        raw_path = Path(self.MODEL_PATH)
        if raw_path.is_absolute():
            return raw_path

        candidate = (BACKEND_ROOT / raw_path).resolve()
        if candidate.is_file():
            return candidate

        return (Path.cwd() / raw_path).resolve()

    @staticmethod
    def is_configured_key(api_key: Optional[str]) -> bool:
        """Check whether an optional API key is non-empty and not a template placeholder."""
        if not api_key:
            return False
        cleaned = api_key.strip()
        if not cleaned:
            return False
        lowered = cleaned.lower()
        return not any(lowered.startswith(prefix) for prefix in _PLACEHOLDER_PREFIXES)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached singleton Settings instance."""
    return Settings()


settings = get_settings()
