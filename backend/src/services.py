from __future__ import annotations

from datetime import timedelta
from typing import Any

from sqlalchemy.orm import Session

from .config import AUTO_APPROVE_MAX_KWP, DEFAULT_SLA_DAYS, DISCLAIMER, utcnow
from .models import Application, AuditEvent, Document, RuleSetMeta, RuleSetting, User
from .shared import (
    APPROVED,
    APPROVED_WITH_CONDITIONS,
    DEFAULT_RULES,
    DEFAULT_THRESHOLDS,
    REJECTED,
    SUBMITTED,
    evaluate,
    is_clean,
    required_documents,
)

ENGINE_VERSION = "engine v2.4"


# --- rule settings --------------------------------------------------------
def ensure_rule_settings(db: Session) -> None:
    existing = {r.code for r in db.query(RuleSetting).all()}
    for rule in DEFAULT_RULES:
        if rule.code not in existing:
            db.add(RuleSetting(code=rule.code, threshold=rule.threshold, enabled=True))
    if db.get(RuleSetMeta, 1) is None:
        db.add(RuleSetMeta(id=1, version=1, updated_by="seed"))
    db.commit()


def load_rule_settings(db: Session) -> dict[str, float]:
    rows = db.query(RuleSetting).all()
    return {r.code: r.threshold for r in rows} or dict(DEFAULT_THRESHOLDS)


def load_disabled_rules(db: Session) -> set[str]:
    return {r.code for r in db.query(RuleSetting).all() if not r.enabled}


# --- verdicts -------------------------------------------------------------
def application_payload(app: Application) -> dict[str, Any]:
    return {
        "country": app.country,
        "peak_capacity_kwp": app.peak_capacity_kwp,
        "inverter_capacity_kva": app.inverter_capacity_kva,
        "roof_area_m2": app.roof_area_m2,
        "roof_load_kg_m2": app.roof_load_kg_m2,
        "ridge_setback_m": app.ridge_setback_m,
        "voltage_rise_pct": app.voltage_rise_pct,
        "cos_phi": app.cos_phi,
        "missing_documents": missing_documents(app),
    }


def missing_documents(app: Application) -> list[str]:
    have = {d.label for d in app.documents}
    return [d for d in required_documents(app.country) if d not in have]


def verdict_for(db: Session, app: Application, thresholds=None, disabled=None):
    thresholds = thresholds if thresholds is not None else load_rule_settings(db)
    disabled = disabled if disabled is not None else load_disabled_rules(db)
    return evaluate(application_payload(app), thresholds, disabled)


def record_run(app: Application, verdict) -> dict[str, Any]:
    """Freeze the deterministic verdict onto the dossier as the AI draft."""
    draft: dict[str, Any] = {
        "recommendation": verdict.recommendation,
        "confidence": verdict.confidence,
        "blocking": verdict.blocking,
        "review": verdict.review,
        "conditions": verdict.conditions,
        "summary": verdict.summary,
        "engine": ENGINE_VERSION,
        "ran_at": utcnow().isoformat(timespec="seconds"),
        "disclaimer": DISCLAIMER,
        "results": [r.__dict__ for r in verdict.results],
    }
    app.ai = draft
    return draft


def explanation_chunks(app: Application) -> list[str]:
    """Mock streaming LLM (EXT-3). Deterministic template; never changes the verdict."""
    ai = app.ai or {}
    results = ai.get("results") or []
    opening = (f"{app.reference}: {ai.get('summary', '')}")
    lines = [opening]
    for r in results:
        lines.append(f"[{r['code']}] {r['message']} Legal reference: {r['legal_ref']} — not legally verified.")
    lines.append("This explanation is generated text. The recommendation above was computed "
                 "deterministically by the rule engine and only an admin decision is binding.")
    return lines


# --- audit ----------------------------------------------------------------
def log(db: Session, app: Application, kind: str, title: str, detail: str = "",
        actor: str = "system", when=None) -> AuditEvent:
    event = AuditEvent(application=app, kind=kind, title=title, detail=detail,
                       actor=actor, created_at=when or utcnow())
    db.add(event)
    return event


# --- serialization --------------------------------------------------------
def sla(app: Application) -> dict[str, Any]:
    deadline = app.submitted_at + timedelta(days=app.sla_days)
    days_used = max(0, (utcnow() - app.submitted_at).days)
    overdue_days = max(0, (utcnow() - deadline).days)
    return {
        "deadline": deadline.date().isoformat(),
        "days_used": days_used,
        "days_left": max(0, (deadline - utcnow()).days),
        "overdue": overdue_days > 0 and app.status == SUBMITTED,
        "overdue_days": overdue_days,
    }


def marker_color(app: Application) -> str:
    return {"SUBMITTED": "chart-1", "APPROVED": "success",
            "APPROVED_WITH_CONDITIONS": "accent", "REJECTED": "error"}[app.status]


def applicant_summary(app: Application) -> dict[str, Any]:
    """Applicant view: no AI internals (AC-3.3)."""
    return {
        "id": app.id,
        "reference": app.reference,
        "status": app.status,
        "country": app.country,
        "city": app.city,
        "address": app.address,
        "postcode": app.postcode,
        "installation_type": app.installation_type,
        "peak_capacity_kwp": app.peak_capacity_kwp,
        "inverter_capacity_kva": app.inverter_capacity_kva,
        "roof_area_m2": app.roof_area_m2,
        "planned_commissioning": app.planned_commissioning,
        "submitted_at": app.submitted_at.date().isoformat(),
        "decided_at": app.decided_at.date().isoformat() if app.decided_at else None,
        "decided_by": app.decided_by,
        "decided_by_ai": app.decided_by == "ai",
        "consent_at": app.consent_at.isoformat(timespec="seconds") if app.consent_at else None,
        "submitted_by": app.applicant.username,
        "submitted_by_name": app.applicant.name,
        "conditions_text": app.conditions_text,
        "rejection_reason": app.rejection_reason,
        "decision_rationale": app.decision_rationale,
        "sla": sla(app),
        "documents": [document_out(d) for d in app.documents],
        "events": [
            {"kind": e.kind, "title": e.title, "detail": e.detail, "actor": e.actor,
             "at": e.created_at.isoformat(timespec="seconds")}
            for e in sorted(app.events, key=lambda e: e.created_at)
        ],
    }


def admin_detail(app: Application) -> dict[str, Any]:
    data = applicant_summary(app)
    data["ai"] = app.ai
    data["sla"] = sla(app)
    data["override_of_ai"] = app.override_of_ai
    data["applicant"] = {"username": app.applicant.username, "name": app.applicant.name,
                         "email": app.applicant.email}
    data["missing_documents"] = missing_documents(app)
    data["grid_operator"] = app.grid_operator
    data["marker_color"] = marker_color(app)
    data["lat"] = app.lat
    data["lng"] = app.lng
    return data


def document_out(doc: Document) -> dict[str, Any]:
    return {"id": doc.id, "label": doc.label, "filename": doc.filename,
            "size_kb": doc.size_kb, "content_type": doc.content_type,
            "uploaded_at": doc.uploaded_at.date().isoformat()}


def next_reference(db: Session) -> str:
    year = utcnow().year
    count = db.query(Application).count()
    return f"SG-{year}-{1000 + count + 1}"


def create_application(db: Session, user: User, payload: dict[str, Any]) -> Application:
    app = Application(
        reference=next_reference(db),
        applicant=user,
        country=payload["country"],
        grid_operator=payload.get("grid_operator") or "",
        full_name=payload["full_name"],
        email=payload["email"],
        address=payload["address"],
        postcode=payload["postcode"],
        city=payload["city"],
        lat=payload.get("lat") or 0.0,
        lng=payload.get("lng") or 0.0,
        installation_type=payload.get("installation_type") or "Rooftop · residential",
        peak_capacity_kwp=payload["peak_capacity_kwp"],
        inverter_capacity_kva=payload["inverter_capacity_kva"],
        roof_area_m2=payload.get("roof_area_m2") or 0.0,
        roof_load_kg_m2=payload.get("roof_load_kg_m2") or 0.0,
        ridge_setback_m=payload.get("ridge_setback_m") or 0.0,
        voltage_rise_pct=payload.get("voltage_rise_pct") or 0.0,
        cos_phi=payload.get("cos_phi") or 0.95,
        feed_in_mode=payload.get("feed_in_mode") or "surplus",
        planned_commissioning=payload["planned_commissioning"],
        status=SUBMITTED,
        sla_days=DEFAULT_SLA_DAYS,
        submitted_at=utcnow(),
        consent_at=utcnow() if payload.get("consent") else None,
    )
    db.add(app)
    db.flush()
    for label in payload.get("documents", []):
        db.add(Document(application=app, label=label["label"],
                        filename=label["filename"], size_kb=label.get("size_kb", 120),
                        content_type="application/pdf",
                        content=label.get("content", "%PDF-1.4 demo placeholder")))
    db.flush()
    log(db, app, "submitted", f"Submitted by {user.username}",
        f"Consent recorded {utcnow().isoformat(timespec='seconds')} · {len(app.documents)} files",
        actor=user.username)

    verdict = verdict_for(db, app)
    record_run(app, verdict)
    db.flush()
    log(db, app, "ai_rule_run",
        f"AI rule run · draft: {verdict.recommendation.lower().replace('_', ' ')}",
        f"{verdict.blocking} blocking · {verdict.review} review · deterministic",
        actor="sge-reviewer")

    # PD-1: auto-approve only unambiguously clean applications, never reject.
    if is_clean(verdict, {"peak_capacity_kwp": app.peak_capacity_kwp}):
        app.status = APPROVED
        app.decided_at = utcnow()
        app.decided_by = "ai"
        app.decision_rationale = "All applicable rules passed cleanly; auto-approved by the AI agent."
        log(db, app, "decision", "Approved by AI agent — clean case",
            "Outcome matches the deterministic draft; human override remains possible.",
            actor="ai")
    db.commit()
    db.refresh(app)
    return app


def rule_rows(db: Session) -> list[dict[str, Any]]:
    settings = {r.code: r for r in db.query(RuleSetting).all()}
    rows = []
    for rule in DEFAULT_RULES:
        setting = settings.get(rule.code)
        rows.append({
            "code": rule.code, "name": rule.name, "description": rule.description,
            "threshold": setting.threshold if setting else rule.threshold,
            "default_threshold": rule.threshold,
            "unit": rule.unit, "severity": rule.severity,
            "countries": list(rule.countries), "legal_ref": rule.legal_ref,
            "min": rule.min_value, "max": rule.max_value,
            "enabled": setting.enabled if setting else True,
        })
    return rows


def status_counts(db: Session) -> dict[str, int]:
    rows = db.query(Application).all()
    counts = {"ALL": len(rows), SUBMITTED: 0, APPROVED: 0,
              APPROVED_WITH_CONDITIONS: 0, REJECTED: 0, "OVERDUE": 0}
    for app in rows:
        counts[app.status] += 1
        if sla(app)["overdue"]:
            counts["OVERDUE"] += 1
    return counts


def auto_approve_ceiling() -> float:
    return AUTO_APPROVE_MAX_KWP
