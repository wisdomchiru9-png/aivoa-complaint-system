"""
Application configuration.

All secrets are read from environment variables / a local .env file.
Never commit a real .env file or API key to GitHub.
"""
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # --- Database ---
    # Example: postgresql://user:password@localhost:5432/aivoa_complaints
    database_url: str = "postgresql://postgres:postgres@localhost:5432/aivoa_complaints"

    # --- Groq / LLM ---
    groq_api_key: str = ""
    groq_primary_model: str = "gemma2-9b-it"
    groq_context_model: str = "llama-3.3-70b-versatile"

    # --- App ---
    app_name: str = "AIVOA Complaint Management System"
    cors_origins: list[str] = ["http://localhost:3000", "http://localhost:5173"]

    class Config:
        env_file = ".env"


settings = Settings()
