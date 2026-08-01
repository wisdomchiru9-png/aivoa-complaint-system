import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    Column, String, Text, DateTime, ForeignKey, Enum, Float, Boolean, Integer
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base


def gen_uuid():
    return str(uuid.uuid4())


class ComplaintSource(str, enum.Enum):
    manual = "manual"
    email = "email"
    pdf = "pdf"


class ComplaintStatus(str, enum.Enum):
    new = "new"
    under_review = "under_review"
    investigating = "investigating"
    capa_assigned = "capa_assigned"
    closed = "closed"


class RiskLevel(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    complaint_number = Column(String, unique=True, index=True)

    # Core fields shown on the "Log Customer Complaint" form
    customer_name = Column(String, nullable=True)
    product_name = Column(String, nullable=True)
    batch_number = Column(String, nullable=True)
    complaint_type = Column(String, nullable=True)  # e.g. quality, packaging, efficacy
    description = Column(Text, nullable=True)
    date_received = Column(DateTime, default=datetime.utcnow)

    source = Column(Enum(ComplaintSource), default=ComplaintSource.manual)
    raw_input_text = Column(Text, nullable=True)      # raw email/PDF text before AI extraction
    original_filename = Column(String, nullable=True)

    status = Column(Enum(ComplaintStatus), default=ComplaintStatus.new)

    # AI Copilot outputs
    ai_summary = Column(Text, nullable=True)
    ai_completeness_score = Column(Float, nullable=True)   # 0-100
    ai_missing_fields = Column(Text, nullable=True)        # comma-separated
    ai_root_cause_suggestion = Column(Text, nullable=True)
    ai_capa_recommendation = Column(Text, nullable=True)
    ai_risk_level = Column(Enum(RiskLevel), nullable=True)
    ai_risk_rationale = Column(Text, nullable=True)
    is_possible_duplicate = Column(Boolean, default=False)
    duplicate_of_complaint_id = Column(String, ForeignKey("complaints.id"), nullable=True)
    duplicate_confidence = Column(Float, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    capa_actions = relationship("CAPAAction", back_populates="complaint")


class CAPAAction(Base):
    """Corrective and Preventive Action items linked to a complaint."""
    __tablename__ = "capa_actions"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    complaint_id = Column(String, ForeignKey("complaints.id"))
    action_type = Column(String)   # "corrective" | "preventive"
    description = Column(Text)
    owner = Column(String, nullable=True)
    due_date = Column(DateTime, nullable=True)
    ai_generated = Column(Boolean, default=True)
    status = Column(String, default="open")

    complaint = relationship("Complaint", back_populates="capa_actions")
