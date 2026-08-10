"""
Application configuration.

All secrets are read from environment variables / a local .env file.
Never commit a real .env file or API key to GitHub.
"""
import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # --- Database ---
    # Defaults to a local SQLite file for zero-install local dev.
    # For Postgres, set DATABASE_URL env var (Render sets this automatically).
    # SQLite path uses /tmp/ on Render (writable ephemeral dir).
    default_db: str = "sqlite:///./aivoa_complaints.db"
    if os.environ.get("RENDER"):
        default_db = f"sqlite:////tmp/aivoa_complaints.db"
    database_url: str = default_db

    # --- Groq / LLM ---
    groq_api_key: str = ""
    groq_primary_model: str = "llama-3.1-8b-instant"
    groq_context_model: str = "llama-3.3-70b-versatile"

    # --- App ---
    app_name: str = "AIVOA Complaint Management System"
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:5176",
        "http://localhost:5177",
        "http://localhost:5178",
        "https://frontend-zeta-eight-khvgs39t8e.vercel.app",
        "https://frontend-rip0473up-ds3346589-1510s-projects.vercel.app",
    ]

    class Config:
        env_file = ".env"


settings = Settings()
