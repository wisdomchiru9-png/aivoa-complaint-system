import random
from datetime import datetime

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas
from app.ai.langgraph_workflow import run_complaint_workflow
from pypdf import PdfReader
import io

router = APIRouter(prefix="/api/complaints", tags=["complaints"])


def _gen_complaint_number() -> str:
    return f"CMP-{datetime.utcnow().strftime('%Y%m')}-{random.randint(1000, 9999)}"


def _existing_complaints_context(db: Session) -> list[dict]:
    rows = db.query(models.Complaint).order_by(models.Complaint.created_at.desc()).limit(50).all()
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
    complaint.ai_risk_level = result.get("risk_level")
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
    result = run_complaint_workflow(raw_text, _existing_complaints_context(db))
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

    result = run_complaint_workflow(payload.raw_text, _existing_complaints_context(db))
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

    result = run_complaint_workflow(text, _existing_complaints_context(db))
    _apply_ai_result(complaint, result)
    db.commit()
    db.refresh(complaint)
    return complaint


@router.patch("/{complaint_id}/status")
def update_status(complaint_id: str, status: str, db: Session = Depends(get_db)):
    complaint = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(404, "Complaint not found")
    complaint.status = status
    db.commit()
    return {"ok": True}
