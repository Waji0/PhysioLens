# app/core/config.py
from pydantic_settings import BaseSettings
from functools import lru_cache
from urllib.parse import urlparse, urlunparse

class Settings(BaseSettings):
    PROJECT_NAME: str
    API_V1_STR: str = "/api/v1"
    
    # Keep your FULL NeonDB URL here (including ?sslmode=...)
    DATABASE_URL: str
    
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = ""

    # Email delivery (console | smtp | resend)
    EMAIL_PROVIDER: str = "console"
    EMAIL_FROM: str = "NeuralStride 3D <no-reply@neuralstride.app>"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_USE_TLS: bool = True
    RESEND_API_KEY: str = ""

    # First admin (used by seed script only — set via .env)
    FIRST_ADMIN_EMAIL: str = "admin@physio.app"
    FIRST_ADMIN_PASSWORD: str = ""

    @property
    def ALLOWED_ORIGINS(self) -> list[str]:
        origins = [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://127.0.0.1:5173",
            "http://127.0.0.1:3000",
        ]
        if self.FRONTEND_URL:
            origins.append(self.FRONTEND_URL.rstrip("/"))
        if self.CORS_ORIGINS:
            origins.extend(
                o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()
            )
        return list(dict.fromkeys(origins))

    @property
    def CLEAN_DATABASE_URL(self) -> str:
        """
        Strips query parameters like sslmode and channel_binding.
        AsyncPG crashes if these are passed via the URL string.
        """
        parsed = urlparse(self.DATABASE_URL)
        # Remove the query string entirely
        clean_parsed = parsed._replace(query="")
        return urlunparse(clean_parsed)

    class Config:
        env_file = ".env"

@lru_cache()
def get_settings():
    return Settings()

settings = get_settings()