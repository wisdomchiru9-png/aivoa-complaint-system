"""
Thin wrapper around the Groq API.

- gemma2-9b-it is used for the bulk of structured extraction/classification tasks
  (fast + cheap, good enough for structured JSON output).
- llama-3.3-70b-versatile is used where we want stronger reasoning
  (root cause suggestion, CAPA recommendation) — set use_context_model=True.
"""
import json
import re

import httpx
from groq import Groq

from app.config import settings

_http_client = httpx.Client()
_client = Groq(api_key=settings.groq_api_key, http_client=_http_client)


def _extract_json(text: str) -> dict:
    """LLMs sometimes wrap JSON in markdown fences or add stray text — strip that."""
    cleaned = re.sub(r"```json|```", "", text).strip()
    # Grab the first {...} block in case the model added preamble.
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if match:
        cleaned = match.group(0)
    return json.loads(cleaned)


def call_groq(system_prompt: str, user_prompt: str, use_context_model: bool = False,
              json_mode: bool = True, temperature: float = 0.2) -> dict | str:
    model = settings.groq_context_model if use_context_model else settings.groq_primary_model

    response = _client.chat.completions.create(
        model=model,
        temperature=temperature,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    )
    content = response.choices[0].message.content

    if json_mode:
        try:
            return _extract_json(content)
        except (json.JSONDecodeError, AttributeError):
            # Fall back gracefully rather than crashing the whole workflow
            return {"_raw": content, "_parse_error": True}
    return content
