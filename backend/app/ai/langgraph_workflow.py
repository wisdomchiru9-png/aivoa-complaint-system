"""
LangGraph workflow for the Customer Complaint Copilot.

Pipeline:

    raw_text / form_fields
            |
            v
     [extract_fields]  -- pulls structured fields out of free text (email/PDF/manual)
            |
            v
     [check_completeness]  -- flags missing mandatory fields
            |
            v
     [check_duplicate]  -- compares against existing complaints in DB
            |
            v
   -----------------------------------------------------------
   |            |                |                |          |
[summarize] [root_cause]   [capa_recommend]  [risk_classify]  |
   |            |                |                |          |
   -----------------------------------------------------------
            |
            v
       [aggregate]  -- merges everything into the final AIWorkflowResult

This fan-out/fan-in shape is exactly what LangGraph's StateGraph is good at:
each node reads/writes a shared state dict, and independent nodes
(summarize, root_cause, capa_recommend, risk_classify) can be computed
without depending on each other, then joined in `aggregate`.
"""
from typing import TypedDict, Optional, List

from langgraph.graph import StateGraph, END

from app.ai.groq_client import call_groq

MANDATORY_FIELDS = ["customer_name", "product_name", "batch_number", "complaint_type", "description"]


class ComplaintState(TypedDict, total=False):
    raw_text: str
    existing_complaints: List[dict]   # [{id, product_name, batch_number, description}, ...]

    extracted_fields: dict
    completeness_score: float
    missing_fields: List[str]

    summary: str
    root_cause_suggestion: str
    capa_recommendation: str
    risk_level: str
    risk_rationale: str

    is_possible_duplicate: bool
    duplicate_of: Optional[str]
    duplicate_confidence: Optional[float]


# ---------------------------------------------------------------------------
# Nodes
# ---------------------------------------------------------------------------

def extract_fields(state: ComplaintState) -> ComplaintState:
    system = (
        "You are a pharmaceutical QMS assistant. Extract structured complaint fields "
        "from the raw text (which may be an email, a scanned-document transcript, or "
        "free-form notes). Respond ONLY with JSON, no preamble, matching this schema: "
        '{"customer_name": str|null, "product_name": str|null, "batch_number": str|null, '
        '"complaint_type": str|null (one of: quality, packaging, efficacy, adverse_event, '
        'labeling, other), "description": str|null}'
    )
    result = call_groq(system, state["raw_text"])
    if isinstance(result, dict) and not result.get("_parse_error"):
        state["extracted_fields"] = result
    else:
        state["extracted_fields"] = {f: None for f in MANDATORY_FIELDS}
    return state


def check_completeness(state: ComplaintState) -> ComplaintState:
    fields = state.get("extracted_fields", {})
    missing = [f for f in MANDATORY_FIELDS if not fields.get(f)]
    score = round(100 * (len(MANDATORY_FIELDS) - len(missing)) / len(MANDATORY_FIELDS), 1)
    state["missing_fields"] = missing
    state["completeness_score"] = score
    return state


def check_duplicate(state: ComplaintState) -> ComplaintState:
    existing = state.get("existing_complaints", [])
    fields = state.get("extracted_fields", {})

    if not existing or not fields.get("description"):
        state["is_possible_duplicate"] = False
        state["duplicate_of"] = None
        state["duplicate_confidence"] = None
        return state

    system = (
        "You detect duplicate pharmaceutical complaints. Given a NEW complaint and a list of "
        "EXISTING complaints, decide if the new one is likely a duplicate of one of them "
        "(same product/batch and similar issue described differently). Respond ONLY with JSON: "
        '{"is_duplicate": bool, "duplicate_id": str|null, "confidence": float (0-1)}'
    )
    user = (
        f"NEW COMPLAINT: {fields}\n\n"
        f"EXISTING COMPLAINTS: {existing}"
    )
    result = call_groq(system, user)
    if isinstance(result, dict) and not result.get("_parse_error"):
        state["is_possible_duplicate"] = bool(result.get("is_duplicate", False))
        state["duplicate_of"] = result.get("duplicate_id")
        state["duplicate_confidence"] = result.get("confidence")
    else:
        state["is_possible_duplicate"] = False
        state["duplicate_of"] = None
        state["duplicate_confidence"] = None
    return state


def summarize(state: ComplaintState) -> ComplaintState:
    system = "Summarize this pharmaceutical customer complaint in 2-3 concise sentences for a QA reviewer. Respond with plain text only, no JSON."
    state["summary"] = call_groq(system, str(state.get("extracted_fields", {})), json_mode=False)
    return state


def root_cause(state: ComplaintState) -> ComplaintState:
    system = (
        "You are a pharmaceutical quality expert. Based on the complaint details, suggest the "
        "most likely root cause category (e.g. manufacturing deviation, packaging defect, "
        "storage/transport condition, raw material issue, labeling error) and a brief rationale. "
        "Respond with plain text only, 2-4 sentences, no JSON."
    )
    state["root_cause_suggestion"] = call_groq(
        system, str(state.get("extracted_fields", {})), use_context_model=True, json_mode=False
    )
    return state


def capa_recommend(state: ComplaintState) -> ComplaintState:
    system = (
        "You are a pharmaceutical QA specialist. Suggest one Corrective Action and one "
        "Preventive Action for this complaint. Respond with plain text only, formatted as:\n"
        "Corrective: <...>\nPreventive: <...>"
    )
    state["capa_recommendation"] = call_groq(
        system, str(state.get("extracted_fields", {})), use_context_model=True, json_mode=False
    )
    return state


def risk_classify(state: ComplaintState) -> ComplaintState:
    system = (
        "You are a pharmaceutical risk assessment assistant. Classify the risk level of this "
        "complaint as one of: low, medium, high, critical (critical = adverse patient safety "
        "event or GMP/regulatory reporting trigger). Respond ONLY with JSON: "
        '{"risk_level": str, "rationale": str}'
    )
    result = call_groq(system, str(state.get("extracted_fields", {})))
    if isinstance(result, dict) and not result.get("_parse_error"):
        state["risk_level"] = result.get("risk_level", "medium")
        state["risk_rationale"] = result.get("rationale", "")
    else:
        state["risk_level"] = "medium"
        state["risk_rationale"] = "Unable to determine automatically; defaulted to medium for manual review."
    return state


def aggregate(state: ComplaintState) -> ComplaintState:
    # No-op join node — LangGraph waits for all fan-in branches before running this.
    return state


# ---------------------------------------------------------------------------
# Graph assembly
# ---------------------------------------------------------------------------

def build_complaint_graph():
    graph = StateGraph(ComplaintState)

    graph.add_node("extract_fields", extract_fields)
    graph.add_node("check_completeness", check_completeness)
    graph.add_node("check_duplicate", check_duplicate)
    graph.add_node("summarize", summarize)
    graph.add_node("root_cause", root_cause)
    graph.add_node("capa_recommend", capa_recommend)
    graph.add_node("risk_classify", risk_classify)
    graph.add_node("aggregate", aggregate)

    graph.set_entry_point("extract_fields")
    graph.add_edge("extract_fields", "check_completeness")
    graph.add_edge("check_completeness", "check_duplicate")

    # Fan-out
    graph.add_edge("check_duplicate", "summarize")
    graph.add_edge("check_duplicate", "root_cause")
    graph.add_edge("check_duplicate", "capa_recommend")
    graph.add_edge("check_duplicate", "risk_classify")

    # Fan-in
    graph.add_edge("summarize", "aggregate")
    graph.add_edge("root_cause", "aggregate")
    graph.add_edge("capa_recommend", "aggregate")
    graph.add_edge("risk_classify", "aggregate")

    graph.add_edge("aggregate", END)

    return graph.compile()


complaint_graph = build_complaint_graph()


def run_complaint_workflow(raw_text: str, existing_complaints: list[dict]) -> ComplaintState:
    initial_state: ComplaintState = {
        "raw_text": raw_text,
        "existing_complaints": existing_complaints,
    }
    return complaint_graph.invoke(initial_state)
