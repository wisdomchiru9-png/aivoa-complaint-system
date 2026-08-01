from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel


class ComplaintCreate(BaseModel):
    customer_name: Optional[str] = None
    product_name: Optional[str] = None
    batch_number: Optional[str] = None
    complaint_type: Optional[str] = None
    description: Optional[str] = None


class ComplaintOut(BaseModel):
    id: str
    complaint_number: Optional[str]
    customer_name: Optional[str]
    product_name: Optional[str]
    batch_number: Optional[str]
    complaint_type: Optional[str]
    description: Optional[str]
    date_received: Optional[datetime]
    status: str
    source: str

    ai_summary: Optional[str] = None
    ai_completeness_score: Optional[float] = None
    ai_missing_fields: Optional[str] = None
    ai_root_cause_suggestion: Optional[str] = None
    ai_capa_recommendation: Optional[str] = None
    ai_risk_level: Optional[str] = None
    ai_risk_rationale: Optional[str] = None
    is_possible_duplicate: Optional[bool] = False
    duplicate_of_complaint_id: Optional[str] = None
    duplicate_confidence: Optional[float] = None

    class Config:
        from_attributes = True


class ParseTextRequest(BaseModel):
    """Used when the user pastes raw email text instead of uploading a file."""
    raw_text: str


class CAPAActionOut(BaseModel):
    id: str
    action_type: str
    description: str
    owner: Optional[str]
    due_date: Optional[datetime]
    ai_generated: bool
    status: str

    class Config:
        from_attributes = True


class AIWorkflowResult(BaseModel):
    """What the LangGraph workflow returns — this populates the AI Copilot panel."""
    extracted_fields: dict
    summary: str
    completeness_score: float
    missing_fields: List[str]
    root_cause_suggestion: str
    capa_recommendation: str
    risk_level: str
    risk_rationale: str
    is_possible_duplicate: bool
    duplicate_of: Optional[str] = None
    duplicate_confidence: Optional[float] = None
