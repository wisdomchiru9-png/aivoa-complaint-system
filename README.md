# AIVOA — AI-Powered Customer Complaint Management System

A pharmaceutical Quality Management System (QMS) module for logging, triaging, and
assessing customer complaints using an AI agent workflow.

## Why this matters (QMS context)

In pharmaceutical manufacturing (API and FDF — Finished Dosage Form), the **Customer
Complaint module** is a regulatory-mandated part of the QMS. Complaints are an early
warning signal for product quality or safety issues and feed directly into:

- **CAPA** (Corrective and Preventive Action) — the formal process for fixing the
  immediate issue and preventing recurrence.
- **Root Cause Analysis** — required to understand *why* a defect happened
  (manufacturing deviation, raw material, packaging line, storage/transport, etc).
- **Risk-based classification** — complaints that indicate a patient safety issue or
  a GMP violation may trigger regulatory reporting (e.g. to FDA/CDSCO) and potentially
  a product recall.
- **Duplicate/trend detection** — spotting that multiple complaints reference the same
  batch or defect type is what turns an isolated incident into a signal worth
  investigating at the batch/line level.

This project automates the first-pass triage of that process with an LLM agent
pipeline, so a QA reviewer gets a pre-filled, risk-assessed complaint record instead
of a blank form.

## Architecture

```
React + Redux (frontend)
        |
        v
FastAPI backend  ---->  PostgreSQL (complaints, CAPA actions)
        |
        v
LangGraph workflow (app/ai/langgraph_workflow.py)
        |
        +--> extract_fields        (Groq gemma2-9b-it)
        +--> check_completeness    (local logic)
        +--> check_duplicate       (Groq gemma2-9b-it, vs. last 50 complaints)
        +--> summarize             (Groq gemma2-9b-it)
        +--> root_cause            (Groq llama-3.3-70b-versatile)
        +--> capa_recommend        (Groq llama-3.3-70b-versatile)
        +--> risk_classify         (Groq gemma2-9b-it)
        +--> aggregate             (merge -> AIWorkflowResult)
```

The graph fans out from `check_duplicate` into four independent nodes
(summarize / root_cause / capa_recommend / risk_classify) that don't depend on each
other, then joins in `aggregate` — this is the natural shape for LangGraph's
`StateGraph` and mirrors how a QA reviewer would actually triage: read once,
then produce several parallel outputs.

## Setup

### 1. Database
```bash
createdb aivoa_complaints   # or create it via your Postgres/MySQL client of choice
```

### 2. Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env: set DATABASE_URL and GROQ_API_KEY (get a key at https://console.groq.com)
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```
Visit http://localhost:5173.

### 4. Demo data
Use the sample complaint emails in `backend/sample_data/` — paste their contents
into the "Paste Email Text" tab, or save one as a `.txt`/`.pdf` and use the upload
tab, to see the full AI extraction + risk assessment pipeline run end-to-end.

## Bonus AI features implemented

- ✅ Complaint Completeness Checker (`check_completeness` node)
- ✅ Root Cause Recommendation (`root_cause` node)
- ✅ Duplicate Complaint Detection (`check_duplicate` node)
- ✅ CAPA Recommendation (`capa_recommend` node)
- ✅ Complaint Summary (`summarize` node)
- ✅ AI Risk Classification (`risk_classify` node)

## Notes for the demo video

When walking through the code end-to-end, the natural path to show is:
1. Frontend: `ComplaintForm.jsx` / `FileUpload.jsx` → dispatches a Redux thunk in
   `complaintsSlice.js` → calls `api.js`.
2. Backend: request hits `routers/complaints.py` → saves the raw complaint row →
   calls `run_complaint_workflow()`.
3. AI: `ai/langgraph_workflow.py` runs the graph, `ai/groq_client.py` makes the
   actual Groq calls.
4. Response flows back → Redux store updates → `AICopilotPanel.jsx` and
   `ComplaintList.jsx` re-render with the AI Copilot output.
