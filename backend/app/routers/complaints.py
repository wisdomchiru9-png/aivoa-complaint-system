import random
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database import get_db
from app import models, schemas
from app.ai.langgraph_workflow import run_complaint_workflow
from app.ai.groq_client import call_groq
from pypdf import PdfReader
import io

router = APIRouter(prefix="/api/complaints", tags=["complaints"])


class StatusUpdate(BaseModel):
    status: str


def _gen_complaint_number() -> str:
    return f"CMP-{datetime.utcnow().strftime('%Y%m')}-{random.randint(1000, 9999)}"


def _existing_complaints_context(db: Session, exclude_id: str | None = None) -> list[dict]:
    q = db.query(models.Complaint)
    if exclude_id:
        q = q.filter(models.Complaint.id != exclude_id)
    rows = q.order_by(models.Complaint.created_at.desc()).limit(50).all()
    return [
        {
            "id": c.id,
            "product_name": c.product_name,
            "batch_number": c.batch_number,
            "description": c.description,
        }
        for c in rows
    ]


def _apply_ai_result(complaint: models.Complaint, result: dict):
    fields = result.get("extracted_fields", {})
    complaint.customer_name = complaint.customer_name or fields.get("customer_name")
    complaint.product_name = complaint.product_name or fields.get("product_name")
    complaint.batch_number = complaint.batch_number or fields.get("batch_number")
    complaint.complaint_type = complaint.complaint_type or fields.get("complaint_type")
    complaint.description = complaint.description or fields.get("description")

    complaint.ai_summary = result.get("summary")
    complaint.ai_completeness_score = result.get("completeness_score")
    complaint.ai_missing_fields = ",".join(result.get("missing_fields", []))
    complaint.ai_root_cause_suggestion = result.get("root_cause_suggestion")
    complaint.ai_capa_recommendation = result.get("capa_recommendation")
    risk_level_str = result.get("risk_level")
    if risk_level_str:
        try:
            complaint.ai_risk_level = models.RiskLevel(risk_level_str)
        except ValueError:
            complaint.ai_risk_level = models.RiskLevel.medium
    complaint.ai_risk_rationale = result.get("risk_rationale")
    complaint.is_possible_duplicate = result.get("is_possible_duplicate", False)
    complaint.duplicate_of_complaint_id = result.get("duplicate_of")
    complaint.duplicate_confidence = result.get("duplicate_confidence")


@router.get("", response_model=list[schemas.ComplaintOut])
def list_complaints(db: Session = Depends(get_db)):
    return db.query(models.Complaint).order_by(models.Complaint.created_at.desc()).all()


@router.get("/{complaint_id}", response_model=schemas.ComplaintOut)
def get_complaint(complaint_id: str, db: Session = Depends(get_db)):
    complaint = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(404, "Complaint not found")
    return complaint


@router.post("", response_model=schemas.ComplaintOut)
def create_complaint_manual(payload: schemas.ComplaintCreate, db: Session = Depends(get_db)):
    """Manual entry via the 'Log Customer Complaint' form (no AI extraction needed,
    the fields are already structured) — still runs risk/CAPA/summary AI steps."""
    complaint = models.Complaint(
        complaint_number=_gen_complaint_number(),
        customer_name=payload.customer_name,
        product_name=payload.product_name,
        batch_number=payload.batch_number,
        complaint_type=payload.complaint_type,
        description=payload.description,
        source=models.ComplaintSource.manual,
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    raw_text = (
        f"Customer: {payload.customer_name}\nProduct: {payload.product_name}\n"
        f"Batch: {payload.batch_number}\nType: {payload.complaint_type}\n"
        f"Description: {payload.description}"
    )
    result = run_complaint_workflow(raw_text, _existing_complaints_context(db, exclude_id=complaint.id))
    _apply_ai_result(complaint, result)
    db.commit()
    db.refresh(complaint)
    return complaint


@router.post("/parse-text", response_model=schemas.ComplaintOut)
def create_complaint_from_text(payload: schemas.ParseTextRequest, db: Session = Depends(get_db)):
    """Used for pasted email text — runs full extraction + AI Copilot pipeline."""
    complaint = models.Complaint(
        complaint_number=_gen_complaint_number(),
        raw_input_text=payload.raw_text,
        source=models.ComplaintSource.email,
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    result = run_complaint_workflow(payload.raw_text, _existing_complaints_context(db, exclude_id=complaint.id))
    _apply_ai_result(complaint, result)
    db.commit()
    db.refresh(complaint)
    return complaint


@router.post("/upload", response_model=schemas.ComplaintOut)
async def create_complaint_from_file(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Accepts a PDF (complaint letter) — extracts text, then runs the AI Copilot pipeline.
    Production-grade OCR is not implemented (per assignment note); this handles
    text-based PDFs, which is sufficient for demo purposes."""
    raw_bytes = await file.read()
    text = ""
    if file.filename.lower().endswith(".pdf"):
        reader = PdfReader(io.BytesIO(raw_bytes))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    else:
        text = raw_bytes.decode("utf-8", errors="ignore")

    complaint = models.Complaint(
        complaint_number=_gen_complaint_number(),
        raw_input_text=text,
        original_filename=file.filename,
        source=models.ComplaintSource.pdf,
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    result = run_complaint_workflow(text, _existing_complaints_context(db, exclude_id=complaint.id))
    _apply_ai_result(complaint, result)
    db.commit()
    db.refresh(complaint)
    return complaint


@router.patch("/{complaint_id}/status")
def update_status(complaint_id: str, payload: StatusUpdate, db: Session = Depends(get_db)):
    complaint = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(404, "Complaint not found")
    valid_statuses = [s.value for s in models.ComplaintStatus]
    if payload.status not in valid_statuses:
        raise HTTPException(400, f"Invalid status. Must be one of: {valid_statuses}")
    complaint.status = models.ComplaintStatus(payload.status)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# CAPA (Corrective & Preventive Action) management
# ---------------------------------------------------------------------------

@router.get("/{complaint_id}/capa-actions", response_model=list[schemas.CAPAActionOut])
def list_capa_actions(complaint_id: str, db: Session = Depends(get_db)):
    complaint = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(404, "Complaint not found")
    return complaint.capa_actions


@router.post("/{complaint_id}/capa-actions", response_model=schemas.CAPAActionOut)
def create_capa_action(
    complaint_id: str,
    payload: schemas.CAPAActionCreate,
    db: Session = Depends(get_db),
):
    complaint = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(404, "Complaint not found")
    action = models.CAPAAction(
        complaint_id=complaint.id,
        action_type=payload.action_type,
        description=payload.description,
        owner=payload.owner,
        due_date=payload.due_date,
        ai_generated=payload.ai_generated,
        status="open",
    )
    db.add(action)
    db.commit()
    db.refresh(action)
    return action


@router.patch("/{complaint_id}/capa-actions/{action_id}", response_model=schemas.CAPAActionOut)
def update_capa_action(
    complaint_id: str,
    action_id: str,
    payload: schemas.CAPAActionUpdate,
    db: Session = Depends(get_db),
):
    action = (
        db.query(models.CAPAAction)
        .filter(models.CAPAAction.id == action_id, models.CAPAAction.complaint_id == complaint_id)
        .first()
    )
    if not action:
        raise HTTPException(404, "CAPA action not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(action, field, value)
    db.commit()
    db.refresh(action)
    return action


@router.delete("/{complaint_id}/capa-actions/{action_id}")
def delete_capa_action(complaint_id: str, action_id: str, db: Session = Depends(get_db)):
    action = (
        db.query(models.CAPAAction)
        .filter(models.CAPAAction.id == action_id, models.CAPAAction.complaint_id == complaint_id)
        .first()
    )
    if not action:
        raise HTTPException(404, "CAPA action not found")
    db.delete(action)
    db.commit()
    return {"ok": True}


@router.post("/{complaint_id}/capa-actions/generate", response_model=list[schemas.CAPAActionOut])
def generate_capa_actions(complaint_id: str, db: Session = Depends(get_db)):
    """Use the LLM to convert the unstructured CAPA recommendation (already stored
    on the complaint) into structured CAPA action rows, then persist them."""
    complaint = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(404, "Complaint not found")

    capa_text = complaint.ai_capa_recommendation or ""
    description = complaint.description or ""
    complaint_type = complaint.complaint_type or ""

    if not capa_text.strip():
        raise HTTPException(400, "No AI CAPA recommendation available yet for this complaint.")

    system_prompt = (
        "You are a pharmaceutical QMS CAPA analyst. Given a complaint's description, "
        "complaint type, and a free-text CAPA recommendation, split it into a list of "
        "distinct Corrective and Preventive action items.\n\n"
        "Return STRICT JSON ONLY with the shape:\n"
        "{\n"
        '  "actions": [\n'
        '    { "action_type": "corrective" | "preventive", "description": "...", '
        '"owner_suggestion": "Quality Assurance | Production | Regulatory Affairs | Warehouse | " \n'
        '      "Customer Service | Supplier Quality Engineering | Marketing | R&D | Lab | Other", '
        '"due_days_from_now": integer >= 1 }\n'
        "  ]\n"
        "}\n\n"
        "Guidelines:\n"
        "- Corrective = fix the immediate issue (short-term, days to weeks).\n"
        "- Preventive = stop recurrence (longer-term, weeks to months).\n"
        "- Keep descriptions concrete, actionable, and compliant with GMP expectations.\n"
        "- Assign a realistic owner_suggestion based on the action.\n"
        "- due_days_from_now: corrective actions typically 3-14 days; preventive 30-90 days.\n"
        "- Aim for 2-6 total actions split across corrective and preventive.\n"
        "Do NOT include any markdown fences or prose outside the JSON."
    )

    user_prompt = (
        f"Complaint type: {complaint_type or '(unspecified)'}\n"
        f"Complaint description: {description or '(none)'}\n\n"
        f"CAPA recommendation to break into actions:\n---\n{capa_text}\n---"
    )

    result = call_groq(system_prompt, user_prompt, use_context_model=True, json_mode=True, temperature=0.2)

    actions_raw = []
    if isinstance(result, dict):
        actions_raw = result.get("actions", [])
        if not actions_raw and "_raw" in result:
            actions_raw = []

    created = []
    for item in actions_raw:
        action_type = item.get("action_type", "corrective")
        if action_type not in ("corrective", "preventive"):
            action_type = "corrective"
        due_days = int(item.get("due_days_from_now") or (14 if action_type == "corrective" else 45))
        due_date = datetime.utcnow() + timedelta(days=due_days)
        owner = item.get("owner_suggestion")

        action = models.CAPAAction(
            complaint_id=complaint.id,
            action_type=action_type,
            description=item.get("description", "").strip(),
            owner=owner,
            due_date=due_date,
            ai_generated=True,
            status="open",
        )
        if action.description:
            db.add(action)
            created.append(action)

    db.commit()
    for a in created:
        db.refresh(a)
    return created
