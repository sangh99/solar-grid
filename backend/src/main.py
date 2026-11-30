from __future__ import annotations

import json
import time
from datetime import date
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import (
    FileResponse,
    HTMLResponse,
    JSONResponse,
    RedirectResponse,
    Response,
    StreamingResponse,
)
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy.orm import Session

from .auth.roles import ADMIN
from .auth.security import (
    create_token,
    current_user,
    hash_password,
    require_admin,
    require_applicant,
    verify_password,
)
from .config import (
    AUTO_APPROVE_MAX_KWP,
    DEFAULT_SLA_DAYS,
    DISCLAIMER,
    OSM_TILE_URL,
    SPA_DIR,
    utcnow,
)
from .db import Base, SessionLocal, engine, get_db
from .models import Application, Document, RuleSetMeta, RuleSetting, User
from .services import (
    CoordinateError,
    admin_detail,
    applicant_summary,
    create_application,
    ensure_rule_settings,
    explanation_chunks,
    log,
    marker_color,
    record_run,
    rule_rows,
    sla,
    status_counts,
    verdict_for,
)
from .shared import (
    APPROVED,
    APPROVED_WITH_CONDITIONS,
    COUNTRY_NAMES,
    DEFAULT_THRESHOLDS,
    GRID_OPERATORS,
    REJECTED,
    STATES,
    SUBMITTED,
    TransitionError,
    assert_transition,
    required_documents,
)

app = FastAPI(title="SolarGrid EU", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        ensure_rule_settings(db)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "time": utcnow().isoformat(timespec="seconds")}


# --- auth -----------------------------------------------------------------
class LoginIn(BaseModel):
    username: str = Field(min_length=1)
    password: str = Field(min_length=1)


def user_out(user: User) -> dict[str, Any]:
    return {"id": user.id, "username": user.username, "name": user.name,
            "email": user.email, "role": user.role,
            "initials": "".join(p[0].upper() for p in user.name.split()[:2])}


@app.post("/api/auth/login")
def login(body: LoginIn, db: Annotated[Session, Depends(get_db)]):
    user = db.query(User).filter(User.username == body.username.strip().lower()).first()
    if user is None or not verify_password(body.password, user.password_hash):
        from .auth.security import auth_error
        raise auth_error()
    return {"token": create_token(user), "user": user_out(user)}


@app.get("/api/auth/me")
def me(user: Annotated[User, Depends(current_user)]):
    return user_out(user)


@app.post("/api/auth/logout")
def logout():
    return {"ok": True}


# --- reference data -------------------------------------------------------
@app.get("/api/meta")
def meta():
    return {
        "auto_approve_max_kwp": AUTO_APPROVE_MAX_KWP,
        "disclaimer": DISCLAIMER,
        "sla_days": DEFAULT_SLA_DAYS,
        "states": list(STATES),
        "countries": [{"code": c, "name": n, "documents": required_documents(c),
                       "grid_operator": GRID_OPERATORS[c]} for c, n in COUNTRY_NAMES.items()],
        "today": utcnow().date().isoformat(),
        "osm_tile_url": OSM_TILE_URL,
    }


# --- applications (applicant) --------------------------------------------
class DocumentIn(BaseModel):
    label: str
    filename: str
    size_kb: int = 120


class ApplicationIn(BaseModel):
    country: Literal["DE", "FR", "ES", "NL"]
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    address: str = Field(min_length=3, max_length=200)
    postcode: str = Field(min_length=3, max_length=10)
    city: str = Field(min_length=2, max_length=120)
    peak_capacity_kwp: float
    inverter_capacity_kva: float
    roof_area_m2: float | None = 0
    roof_load_kg_m2: float | None = 0
    ridge_setback_m: float | None = 0
    voltage_rise_pct: float | None = 0
    cos_phi: float | None = 0.95
    planned_commissioning: str
    feed_in_mode: Literal["surplus", "full", "self"] = "surplus"
    installation_type: str | None = "Rooftop · residential"
    grid_operator: str | None = ""
    consent: bool = False
    documents: list[DocumentIn] = []

    @field_validator("peak_capacity_kwp")
    @classmethod
    def _kwp_range(cls, v: float) -> float:
        if v < 0.5 or v > 135:
            raise ValueError("Enter 0.5 – 135.0 kWp for a residential rooftop system.")
        return v

    @field_validator("inverter_capacity_kva")
    @classmethod
    def _kva_range(cls, v: float) -> float:
        if v < 0.5 or v > 200:
            raise ValueError("Enter 0.5 – 200.0 kVA for the inverter.")
        return v

    @field_validator("planned_commissioning")
    @classmethod
    def _future_date(cls, v: str) -> str:
        try:
            when = date.fromisoformat(v)
        except ValueError:
            raise ValueError("Use an ISO date, e.g. 2026-12-15.")
        if when <= utcnow().date():
            raise ValueError(f"Choose a date after today ({utcnow().date().isoformat()}).")
        return v


@app.post("/api/applications", status_code=201)
def submit_application(body: ApplicationIn,
                       user: Annotated[User, Depends(require_applicant)],
                       db: Annotated[Session, Depends(get_db)]):
    wanted = set(required_documents(body.country))
    labels = {d.label for d in body.documents}
    if not wanted.issubset(labels):
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "Required documents are missing.",
                      "fields": {"documents": "Upload all required documents for "
                                             f"{COUNTRY_NAMES[body.country]}: "
                                             + ", ".join(sorted(wanted - labels))}}})
    if not body.consent:
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "Consent is required.",
                      "fields": {"consent": "Consent is required — tick the box so we may "
                                            "legally review your application."}}})
    payload = body.model_dump()
    payload["documents"] = [d.model_dump() for d in body.documents]
    payload["grid_operator"] = body.grid_operator or GRID_OPERATORS[body.country]
    try:
        created = create_application(db, user, payload)
    except CoordinateError as exc:
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "The address could not be located.",
                      "fields": {"city": f"We could not locate \"{exc.city}\". "
                                         "Enter the city the rooftop is in."}}})
    return admin_detail(created)


@app.get("/api/applications")
def list_my_applications(user: Annotated[User, Depends(require_applicant)],
                         db: Annotated[Session, Depends(get_db)]):
    rows = (db.query(Application).filter(Application.applicant_id == user.id)
            .order_by(Application.submitted_at.desc()).all())
    items = []
    for app in rows:
        item = applicant_summary(app)
        item["decision_label"] = _applicant_decision_label(app)
        items.append(item)
    counts = {s: sum(1 for r in rows if r.status == s) for s in STATES}
    return {"items": items, "counts": counts, "total": len(items),
            "applicant": {"username": user.username, "name": user.name}}


def _applicant_decision_label(app: Application) -> dict[str, str]:
    if app.status == APPROVED:
        return {"title": "Approved – decided by AI agent" if app.decided_by == "ai"
                else "Approved by grid staff",
                "sub": "Rule citations not legally verified"}
    if app.status == APPROVED_WITH_CONDITIONS:
        count = len([c for c in (app.conditions_text or "").split("\n") if c.strip()]) or 1
        return {"title": f"{count} condition{'s' if count != 1 else ''} open",
                "sub": f"Due {(app.decided_at or app.submitted_at).date().isoformat()}"}
    if app.status == REJECTED:
        first = (app.rejection_reason or "See reason").split(". ")[0]
        return {"title": f"Blocked: {first[:60]}", "sub": "See reason · can reapply"}
    s = sla(app)
    return {"title": f"In review · day {s['days_used']} of {app.sla_days}",
            "sub": "Checks running against the current rule set"}


def _owned_or_admin(db: Session, user: User, application_id: int) -> Application:
    obj = db.get(Application, application_id)
    if obj is None:
        raise HTTPException(status_code=404, detail={
            "error": {"code": "NOT_FOUND", "status": 404,
                      "message": "The requested resource does not exist.",
                      "detail": None, "fields": {}}})
    if user.role != ADMIN and obj.applicant_id != user.id:
        # AC-3.4 / NFR-1: never serve another applicant's data.
        raise HTTPException(status_code=403, detail={
            "error": {"code": "FORBIDDEN", "status": 403,
                      "message": "You do not have access to this resource.",
                      "detail": None, "fields": {}}})
    return obj


@app.get("/api/applications/{application_id}")
def get_application(application_id: int, user: Annotated[User, Depends(current_user)],
                    db: Annotated[Session, Depends(get_db)]):
    obj = _owned_or_admin(db, user, application_id)
    if user.role == ADMIN:
        return admin_detail(obj)
    out = applicant_summary(obj)
    out["decision_label"] = _applicant_decision_label(obj)
    return out


@app.get("/api/applications/{application_id}/documents/{document_id}")
def download_document(application_id: int, document_id: int,
                      user: Annotated[User, Depends(current_user)],
                      db: Annotated[Session, Depends(get_db)]):
    obj = _owned_or_admin(db, user, application_id)  # AC-3.4 owner scoping
    doc = db.get(Document, document_id)
    if doc is None or doc.application_id != obj.id:
        raise HTTPException(status_code=404, detail={
            "error": {"code": "NOT_FOUND", "status": 404, "message": "Document not found.",
                      "detail": None, "fields": {}}})
    # content is stored latin-1 decoded; re-encode so PDF byte offsets stay valid
    return Response(content=(doc.content or "%PDF-1.4 demo").encode("latin-1", "replace"),
                    media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{doc.filename}"'})


@app.post("/api/applications/{application_id}/documents", status_code=201)
async def upload_document(application_id: int,
                          user: Annotated[User, Depends(require_applicant)],
                          db: Annotated[Session, Depends(get_db)],
                          label: Annotated[str, Form()] = "",
                          file: Annotated[UploadFile | None, File()] = None):
    obj = _owned_or_admin(db, user, application_id)
    if file is None:
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "No file received.", "fields": {"file": "Choose a PDF."}}})
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "PDF only.", "fields": {"file": "Upload a PDF (max 10 MB)."}}})
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "File too large.",
                      "fields": {"file": "PDF only, max 10 MB each."}}})
    # One document per required label: re-upload replaces the placeholder.
    for existing in list(obj.documents):
        if existing.label == (label or file.filename):
            db.delete(existing)
    db.flush()
    doc = Document(application=obj, label=label or file.filename or "Document",
                   filename=file.filename or "upload.pdf",
                   size_kb=max(1, len(data) // 1024),
                   content_type="application/pdf",
                   content=data.decode("latin-1"))
    db.add(doc)
    log(db, obj, "document_uploaded", f"Document uploaded: {doc.filename}",
        f"label: {doc.label}", actor=user.username)
    db.commit()
    return {"id": doc.id, "label": doc.label, "filename": doc.filename,
            "size_kb": doc.size_kb}


# --- admin queue ----------------------------------------------------------
SORT_KEYS = {"reference": Application.reference,
             "status": Application.status,
             "sla": Application.submitted_at,
             "capacity": Application.peak_capacity_kwp,
             "submitted": Application.submitted_at}


@app.get("/api/admin/applications")
def admin_list(admin: Annotated[User, Depends(require_admin)],
               db: Annotated[Session, Depends(get_db)],
               status: str | None = None,
               q: str | None = None,
               overdue: bool = False,
               sort: str = "sla",
               dir: Literal["asc", "desc"] = "asc",
               page: int = Query(1, ge=1),
               page_size: int = Query(8, ge=1, le=100)):
    rows = db.query(Application).all()
    counts = status_counts(db)
    if status and status != "ALL":
        rows = [r for r in rows if r.status == status]
    if overdue:
        rows = [r for r in rows if sla(r)["overdue"]]
    if q:
        needle = q.strip().lower()
        rows = [r for r in rows if needle in (
            f"{r.reference} {r.applicant.username} {r.city} {r.address} {r.country}").lower()]

    def key(r: Application):
        if sort == "sla":
            return r.submitted_at
        if sort == "capacity":
            return r.peak_capacity_kwp
        if sort == "reference":
            return r.reference
        return getattr(r, {"status": "status", "submitted": "submitted_at"}
                       .get(sort, "submitted_at"))

    rows.sort(key=key, reverse=(dir == "desc"))
    total = len(rows)
    start = (page - 1) * page_size
    page_rows = rows[start:start + page_size]
    return {
        "items": [_admin_row(r) for r in page_rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, -(-total // page_size)),
        "sort": sort,
        "dir": dir,
        "counts": counts,
    }


def _admin_row(app: Application) -> dict[str, Any]:
    s = sla(app)
    return {
        "id": app.id, "reference": app.reference, "status": app.status,
        "applicant": app.applicant.username, "applicant_initials":
            "".join(p[0].upper() for p in app.applicant.name.split()[:2]),
        "applicant_name": app.applicant.name,
        "city": app.city, "country": app.country,
        "installation_type": app.installation_type,
        "peak_capacity_kwp": app.peak_capacity_kwp,
        "inverter_capacity_kva": app.inverter_capacity_kva,
        "roof_area_m2": app.roof_area_m2,
        "submitted_at": app.submitted_at.date().isoformat(),
        "sla": s, "marker_color": marker_color(app),
        "ai_recommendation": (app.ai or {}).get("recommendation"),
    }


@app.get("/api/admin/queue")
def admin_queue(admin: Annotated[User, Depends(require_admin)],
                db: Annotated[Session, Depends(get_db)],
                status: str | None = None,
                q: str | None = None,
                overdue: bool = False):
    all_rows = db.query(Application).all()
    # facet counts stay global, the marker set follows the filters
    counts = status_counts(db)
    rows = all_rows
    if status and status != "ALL":
        rows = [r for r in rows if r.status == status]
    if overdue:
        rows = [r for r in rows if sla(r)["overdue"]]
    if q:
        needle = q.strip().lower()
        rows = [r for r in rows if needle in (
            f"{r.reference} {r.applicant.username} {r.city} {r.address} {r.country}").lower()]
    markers = [{"id": r.id, "reference": r.reference, "lat": r.lat, "lng": r.lng,
                "city": r.city, "country": r.country, "status": r.status,
                "color": marker_color(r), "kwp": r.peak_capacity_kwp,
                "applicant": r.applicant.username} for r in rows]
    overdue_rows = sorted([r for r in rows if sla(r)["overdue"]],
                          key=lambda r: r.submitted_at)
    upcoming = sorted([r for r in all_rows if r.status == SUBMITTED],
                      key=lambda r: r.submitted_at)
    return {
        "counts": counts,
        "total": len(rows),
        "markers": markers,
        "overdue": [_admin_row(r) for r in overdue_rows],
        "next_in_queue": [_admin_row(r) for r in upcoming[:3]],
        "sla_days": DEFAULT_SLA_DAYS,
        "legend": [{"status": SUBMITTED, "color": "chart-1"},
                   {"status": APPROVED, "color": "success"},
                   {"status": APPROVED_WITH_CONDITIONS, "color": "accent"},
                   {"status": REJECTED, "color": "error"}],
    }


# --- admin decisions ------------------------------------------------------
class DecisionIn(BaseModel):
    outcome: Literal["APPROVED", "APPROVED_WITH_CONDITIONS", "REJECTED"]
    conditions: str | None = ""
    rationale: str = Field(min_length=5, max_length=2000)
    rejection_reason: str | None = ""


@app.post("/api/admin/applications/{application_id}/decision")
def decide(application_id: int, body: DecisionIn,
           admin: Annotated[User, Depends(require_admin)],
           db: Annotated[Session, Depends(get_db)]):
    obj = db.get(Application, application_id)
    if obj is None:
        raise HTTPException(status_code=404, detail={"error": {
            "code": "NOT_FOUND", "status": 404,
            "message": "The requested resource does not exist.", "detail": None, "fields": {}}})
    try:
        assert_transition(obj.status, body.outcome)
    except TransitionError as exc:
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": str(exc), "fields": {}}})
    if body.outcome == REJECTED and not (body.rejection_reason or "").strip():
        raise HTTPException(status_code=422, detail={
            "error": {"code": "VALIDATION", "status": 422,
                      "message": "Some fields need attention.",
                      "detail": "A rejection reason is required.",
                      "fields": {"rejection_reason":
                                 "Explain why the blocking rule stands."}}})
    previous_ai = (obj.ai or {}).get("recommendation")
    obj.status = body.outcome
    obj.decided_at = utcnow()
    obj.decided_by = admin.username
    obj.decision_rationale = body.rationale
    obj.conditions_text = (body.conditions or "").strip() or None
    obj.rejection_reason = (body.rejection_reason or "").strip() or None
    obj.override_of_ai = bool(previous_ai and previous_ai != body.outcome)
    label = body.outcome.lower().replace("_", " ")
    log(db, obj, "decision", f"Decision: {label} — {admin.username}",
        body.rationale, actor=admin.username)
    if obj.override_of_ai:
        log(db, obj, "override",
            f"Admin overrode the AI draft ({(previous_ai or '').lower().replace('_', ' ')} → {label})",
            "The admin decision is authoritative.", actor=admin.username)
    db.commit()
    db.refresh(obj)
    return admin_detail(obj)


@app.post("/api/admin/applications/{application_id}/rerun")
def rerun(application_id: int, admin: Annotated[User, Depends(require_admin)],
          db: Annotated[Session, Depends(get_db)]):
    obj = db.get(Application, application_id)
    if obj is None:
        raise HTTPException(status_code=404, detail={"error": {
            "code": "NOT_FOUND", "status": 404,
            "message": "The requested resource does not exist.", "detail": None, "fields": {}}})
    before = (obj.ai or {}).get("recommendation")
    verdict = verdict_for(db, obj)
    record_run(obj, verdict)
    log(db, obj, "rerun", "Re-ran the AI rule check",
        f"{before or 'none'} → {verdict.recommendation} under the saved rule set · "
        f"{verdict.blocking} blocking · {verdict.review} review", actor=admin.username)
    db.commit()
    db.refresh(obj)
    return admin_detail(obj)


@app.get("/api/admin/applications/{application_id}/explanation")
def explanation(application_id: int,
                admin: Annotated[User, Depends(require_admin)],
                db: Annotated[Session, Depends(get_db)]):
    obj = db.get(Application, application_id)
    if obj is None:
        raise HTTPException(status_code=404, detail={"error": {
            "code": "NOT_FOUND", "status": 404,
            "message": "The requested resource does not exist.", "detail": None, "fields": {}}})
    chunks = explanation_chunks(obj)

    def stream():
        for chunk in chunks:
            yield f"data: {json.dumps({'delta': chunk})}\n\n"
            time.sleep(0.25)
        yield "data: [DONE]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")


# --- rules settings -------------------------------------------------------
class RulePatch(BaseModel):
    code: str
    threshold: float
    enabled: bool = True


class RulesIn(BaseModel):
    rules: list[RulePatch]


def _rule_meta(db: Session) -> dict[str, Any]:
    meta_row = db.get(RuleSetMeta, 1)
    counts = status_counts(db)
    return {"version": meta_row.version if meta_row else 1,
            "updated_at": (meta_row.updated_at.date().isoformat() if meta_row else None),
            "updated_by": meta_row.updated_by if meta_row else "seed",
            "applications_in_scope": counts["ALL"],
            "overdue": counts["OVERDUE"]}


@app.get("/api/admin/rules")
def get_rules(admin: Annotated[User, Depends(require_admin)],
              db: Annotated[Session, Depends(get_db)]):
    return {"rules": rule_rows(db), "meta": _rule_meta(db),
            "disclaimer": DISCLAIMER,
            "defaults": DEFAULT_THRESHOLDS}


def _thresholds_from(payload: list[RulePatch]) -> tuple[dict, set]:
    thresholds = dict(DEFAULT_THRESHOLDS)
    disabled: set[str] = set()
    for row in payload:
        thresholds[row.code] = row.threshold
        if not row.enabled:
            disabled.add(row.code)
    return thresholds, disabled


@app.post("/api/admin/rules/simulate")
def simulate_rules(body: RulesIn, admin: Annotated[User, Depends(require_admin)],
                   db: Annotated[Session, Depends(get_db)]):
    thresholds, disabled = _thresholds_from(body.rules)
    rows = db.query(Application).order_by(Application.submitted_at).all()
    changes = []
    for obj in rows:
        before = (obj.ai or {}).get("recommendation")
        after = verdict_for(db, obj, thresholds, disabled)
        new_severity = None
        if after.blocking:
            new_severity = "BLOCKING"
        elif after.review:
            new_severity = "REVIEW"
        elif after.conditions:
            new_severity = "CONDITION"
        if before and before != after.recommendation:
            changes.append({
                "id": obj.id, "reference": obj.reference,
                "applicant": obj.applicant.username, "city": obj.city,
                "submitted_at": obj.submitted_at.date().isoformat(),
                "peak_capacity_kwp": obj.peak_capacity_kwp,
                "current": before, "simulated": after.recommendation,
                "severity": new_severity,
                "rule": next((r.code for r in after.results
                              if r.outcome in ("FAIL", "NEEDS HUMAN CHECK")), "EU-01"),
            })
    review = sum(1 for c in changes if c["severity"] == "REVIEW")
    blocking = sum(1 for c in changes if c["severity"] == "BLOCKING")
    return {"changes": changes, "changed": len(changes), "total": len(rows),
            "new_review": review, "new_blocking": blocking,
            "unchanged": len(rows) - len(changes),
            "run_at": utcnow().isoformat(timespec="seconds")}


@app.put("/api/admin/rules")
def save_rules(body: RulesIn, admin: Annotated[User, Depends(require_admin)],
               db: Annotated[Session, Depends(get_db)]):
    for row in body.rules:
        setting = db.get(RuleSetting, row.code)
        if setting is None:
            continue
        setting.threshold = row.threshold
        setting.enabled = row.enabled
        setting.updated_at = utcnow()
    meta_row = db.get(RuleSetMeta, 1) or RuleSetMeta(id=1)
    meta_row.version = (meta_row.version or 1) + 1
    meta_row.updated_at = utcnow()
    meta_row.updated_by = admin.username
    db.add(meta_row)
    db.commit()
    return {"rules": rule_rows(db), "meta": _rule_meta(db)}


@app.post("/api/admin/rules/reset")
def reset_rules(admin: Annotated[User, Depends(require_admin)],
                db: Annotated[Session, Depends(get_db)]):
    for rule in rule_rows(db):
        setting = db.get(RuleSetting, rule["code"])
        if setting is None:
            continue
        setting.threshold = rule["default_threshold"]
        setting.enabled = True
        setting.updated_at = utcnow()
    meta_row = db.get(RuleSetMeta, 1) or RuleSetMeta(id=1)
    meta_row.version = (meta_row.version or 1) + 1
    meta_row.updated_at = utcnow()
    meta_row.updated_by = admin.username
    db.add(meta_row)
    db.commit()
    return {"rules": rule_rows(db), "meta": _rule_meta(db)}


@app.exception_handler(HTTPException)
def http_error(request, exc: HTTPException):
    if isinstance(exc.detail, dict) and "error" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(status_code=exc.status_code, content={"error": {
        "code": "HTTP", "status": exc.status_code, "message": str(exc.detail),
        "detail": None, "fields": {}}})


@app.exception_handler(RequestValidationError)
def validation_error(request, exc):
    fields: dict[str, str] = {}
    for err in getattr(exc, "errors", list)():
        loc = [str(p) for p in err.get("loc", []) if p not in ("body", "query")]
        fields[".".join(loc) or "form"] = err.get("msg", "Invalid value")
    return JSONResponse(status_code=422, content={"error": {
        "code": "VALIDATION", "status": 422,
        "message": "Some fields need attention.",
        "detail": "; ".join(f"{k}: {v}" for k, v in fields.items()) or None,
        "fields": fields}})


# --- demo helpers ---------------------------------------------------------
@app.post("/api/demo/reseed")
def reseed(admin: Annotated[User, Depends(require_admin)]):
    from .seed import reset_and_seed
    reset_and_seed()
    return {"ok": True, "reseeded_at": utcnow().isoformat(timespec="seconds")}


@app.get("/api/admin/seed-users")
def seed_user_check(admin: Annotated[User, Depends(require_admin)],
                    db: Annotated[Session, Depends(get_db)]):
    users = db.query(User).all()
    return {"users": [user_out(u) for u in users]}


# --- single-page app ------------------------------------------------------
# The preview URL opens this service at "/", so the API also serves the built
# client: "/" redirects to /sign-in (a real screen, never a not-found page) and
# every other client route falls back to index.html for the React router.
SPA_INDEX = Path(SPA_DIR).resolve() / "index.html"


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/sign-in", status_code=307)


@app.get("/{client_path:path}", include_in_schema=False)
def spa(client_path: str):
    if client_path.startswith("api/"):
        raise HTTPException(status_code=404, detail={"error": {
            "code": "NOT_FOUND", "status": 404,
            "message": "The requested resource does not exist.",
            "detail": None, "fields": {}}})
    candidate = (Path(SPA_DIR).resolve() / client_path).resolve()
    if client_path and SPA_INDEX.parent in candidate.parents and candidate.is_file():
        return FileResponse(candidate)
    if SPA_INDEX.is_file():
        return FileResponse(SPA_INDEX, media_type="text/html")
    # Without a build the API still answers with a usable pointer, not a 404.
    return HTMLResponse(
        "<!doctype html><meta charset='utf-8'><title>SolarGrid EU</title>"
        "<p style='font-family:system-ui;padding:2rem'>The web client is not built in this "
        "container. Run <code>npm run build</code> in <code>frontend/</code>, or open the "
        "<code>web</code> service at port 4173.</p>", status_code=200)


__all__ = ["app", "hash_password"]
