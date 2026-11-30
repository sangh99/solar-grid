"""Demo data for SolarGrid EU: 42 dossiers across DE/FR/ES/NL that tell the
PRD story (auto-approved clean cases, conditional drafts, blocking rejections,
SLA-overdue files). Run `python -m src.seed` to reset the dataset."""

from __future__ import annotations

import hashlib
from datetime import timedelta

from sqlalchemy.orm import Session

from .auth.security import hash_password
from .config import utcnow
from .db import Base, SessionLocal, engine
from .doc_mocks import german_document
from .models import Application, Document, RuleSetMeta, RuleSetting, User
from .services import record_run, verdict_for
from .shared import (
    APPROVED,
    APPROVED_WITH_CONDITIONS,
    CITIES,
    REJECTED,
    SUBMITTED,
    required_documents,
)

USERS = [
    ("anna.schmidt", "Anna Schmidt", "anna.schmidt@example.eu", "applicant"),
    ("lucas.martin", "Lucas Martin", "lucas.martin@example.eu", "applicant"),
    ("m.kuipers", "Mila Kuipers", "m.kuipers@example.eu", "applicant"),
    ("j.weber", "Jonas Weber", "j.weber@example.eu", "applicant"),
    ("s.dupont", "Sophie Dupont", "s.dupont@example.eu", "applicant"),
    ("r.fernandez", "Rosa Fernandez", "r.fernandez@example.eu", "applicant"),
    ("admin", "Grid Admin", "admin@solargrid.eu", "admin"),
]
PASSWORD = "solargrid-demo"

# reference, applicant, city, street, status, submitted days ago, fields, decision
NAMED = [
    ("SG-2026-1847", "lucas.martin", "Lyon", "14 rue des Artisans", SUBMITTED, 16,
     {"peak_capacity_kwp": 12.40, "inverter_capacity_kva": 10.00, "roof_area_m2": 58, "roof_load_kg_m2": 38, "installation_type": "Single-family rooftop, south 32°", "postcode": "69008", "planned_commissioning": "2026-12-20"}, {}),
    ("SG-2026-1042", "anna.schmidt", "Berlin", "Sonnenweg 14", APPROVED, 16,
     {"peak_capacity_kwp": 9.8, "inverter_capacity_kva": 8.0, "roof_area_m2": 48, "postcode": "10115", "planned_commissioning": "2026-12-15"}, {"by": "ai"}),
    ("SG-2026-1038", "anna.schmidt", "Berlin", "Lagerhalle Ost", APPROVED_WITH_CONDITIONS, 22,
     {"peak_capacity_kwp": 28.0, "inverter_capacity_kva": 25.0, "roof_area_m2": 210, "postcode": "10245", "installation_type": "Warehouse · commercial", "planned_commissioning": "2026-12-30"},
     {"by": "admin", "conditions": "1. File the inverter grid certificate (EN 50549).\n"
              "2. Cap export at 19.60 kVA until the feeder study lands.", "rationale": "Large commercial roof; export cap and certificate keep the feeder inside limits."}),
    ("SG-2026-1031", "anna.schmidt", "Berlin", "Gartenstr. 7", SUBMITTED, 9,
     {"peak_capacity_kwp": 9.6, "inverter_capacity_kva": 8.0, "roof_area_m2": 44, "postcode": "10115", "planned_commissioning": "2026-12-18"}, {}),
    ("SG-2026-1024", "anna.schmidt", "Berlin", "Mauerpark 3", REJECTED, 35,
     {"peak_capacity_kwp": 15.2, "inverter_capacity_kva": 12.5, "roof_area_m2": 42, "installation_type": "Facade · 42 m²", "postcode": "10435", "planned_commissioning": "2026-12-10"},
     {"reason": "The inverter exceeds the per-phase limit at connection point M-1042 "
                 "(rule DE-02) and the roof plan shows 18 m² of shading that was not "
                 "declared. Please submit a three-phase inverter certificate and an "
                 "updated shading report.", "rationale": "Blocking rule stands: no compliant certificate on file."}),
    ("SG-2026-0988", "anna.schmidt", "Freising", "Am Wörth 12", SUBMITTED, 18,
     {"peak_capacity_kwp": 9.8, "inverter_capacity_kva": 8.0, "roof_area_m2": 52, "postcode": "85354", "planned_commissioning": "2026-12-22"}, {}),
    ("SG-2026-0995", "lucas.martin", "Lyon", "7e · rue de Gerland 88", SUBMITTED, 16,
     {"peak_capacity_kwp": 44.0, "inverter_capacity_kva": 48.0, "roof_area_m2": 310, "roof_load_kg_m2": 52, "installation_type": "Warehouse · commercial", "postcode": "69007", "planned_commissioning": "2027-01-15"}, {}),
    ("SG-2026-1007", "m.kuipers", "Utrecht", "Lange Nieuwstraat 40", APPROVED_WITH_CONDITIONS, 15,
     {"peak_capacity_kwp": 18.5, "inverter_capacity_kva": 16.0, "roof_area_m2": 124, "voltage_rise_pct": 2.6, "postcode": "3512", "planned_commissioning": "2027-01-08"},
     {"by": "admin", "conditions": "1. Confirm the modelled voltage rise of 2.6% on the "
              "final grid study.", "rationale": "Within headroom but the study must be on file."}),
    ("SG-2026-1014", "j.weber", "Augsburg", "Bauernhofweg 3", SUBMITTED, 9,
     {"peak_capacity_kwp": 22.0, "inverter_capacity_kva": 20.0, "roof_area_m2": 190, "installation_type": "Barn 22 kWp", "postcode": "86150", "planned_commissioning": "2027-01-20"}, {}),
    ("SG-2026-1021", "s.dupont", "Nantes", "3 rue des Halles", APPROVED, 7,
     {"peak_capacity_kwp": 15.0, "inverter_capacity_kva": 15.0, "roof_area_m2": 96, "roof_load_kg_m2": 32, "installation_type": "Carport 15 kVA", "postcode": "44000", "planned_commissioning": "2026-12-28"}, {"by": "admin"}),
    ("SG-2026-1028", "r.fernandez", "Sevilla", "Calle Patio 9", REJECTED, 6,
     {"peak_capacity_kwp": 8.2, "inverter_capacity_kva": 7.0, "roof_area_m2": 40, "ridge_setback_m": 0.4, "postcode": "41004", "planned_commissioning": "2026-12-12"},
     {"reason": "Ridge setback measured at 0.40 m against the 0.80 m guide (rule ES-01). "
                 "A revised plan showing a compliant setback is required.", "rationale": "Review rule could not be cleared from the documents provided."}),
    ("SG-2026-1036", "m.kuipers", "Utrecht", "Row houses · Kanaalweg 22", APPROVED_WITH_CONDITIONS, 4,
     {"peak_capacity_kwp": 11.5, "inverter_capacity_kva": 10.0, "roof_area_m2": 124, "voltage_rise_pct": 2.9, "postcode": "3522", "planned_commissioning": "2027-01-05"},
     {"by": "admin", "conditions": "1. Cap export at 8.05 kVA between 11:00 and 15:00.", "rationale": "Voltage rise close to the limit; export cap keeps it inside."}),
    ("SG-2026-0915", "anna.schmidt", "Munich", "Leopoldstr. 200", SUBMITTED, 22,
     {"peak_capacity_kwp": 29.7, "inverter_capacity_kva": 27.0, "roof_area_m2": 240, "installation_type": "Apartment block roof", "postcode": "80804", "planned_commissioning": "2027-02-01"}, {}),
]

FILLERS = [
    ("SG-2026-0860", "lucas.martin", "Paris", "18 rue Oberkampf", APPROVED, 30,
     {"peak_capacity_kwp": 7.4, "inverter_capacity_kva": 6.5, "roof_area_m2": 36, "roof_load_kg_m2": 30, "postcode": "75011"}, {"by": "ai"}),
    ("SG-2026-0865", "r.fernandez", "Madrid", "Calle Mayor 41", SUBMITTED, 13,
     {"peak_capacity_kwp": 9.9, "inverter_capacity_kva": 9.0, "roof_area_m2": 46, "ridge_setback_m": 1.1, "postcode": "28013"}),
    ("SG-2026-0871", "m.kuipers", "Amsterdam", "Prinsengracht 512", REJECTED, 25,
     {"peak_capacity_kwp": 25.3, "inverter_capacity_kva": 22.0, "roof_area_m2": 140, "voltage_rise_pct": 4.1, "postcode": "1017"},
     {"reason": "Modelled voltage rise of 4.1% exceeds the 3.0% headroom at the feed-in "
                 "point (rule NL-01). Reapply with a grid study showing the mitigation.", "rationale": "Blocking NL-01 stands; the feeder cannot absorb the modelled rise."}),
    ("SG-2026-0878", "j.weber", "Leipzig", "Karl-Liebknecht-Str. 5", APPROVED, 26,
     {"peak_capacity_kwp": 8.4, "inverter_capacity_kva": 7.5, "roof_area_m2": 40, "postcode": "04107"}, {}),
    ("SG-2026-0883", "s.dupont", "Bordeaux", "12 quai des Chartrons", APPROVED, 24,
     {"peak_capacity_kwp": 6.2, "inverter_capacity_kva": 6.0, "roof_area_m2": 34, "roof_load_kg_m2": 28, "postcode": "33000"}, {}),
    ("SG-2026-0890", "lucas.martin", "Valencia", "Carrer de la Pau 22", REJECTED, 28,
     {"peak_capacity_kwp": 19.0, "inverter_capacity_kva": 17.0, "roof_area_m2": 110, "ridge_setback_m": 0.5, "postcode": "46001"},
     {"reason": "Ridge setback 0.50 m is below the 0.80 m guide (rule ES-01) and the "
                 "south edge is not dimensioned on the plan."}),
    ("SG-2026-0897", "m.kuipers", "Rotterdam", "Witte de Withstraat 8", SUBMITTED, 21,
     {"peak_capacity_kwp": 10.2, "inverter_capacity_kva": 9.0, "roof_area_m2": 52, "voltage_rise_pct": 2.4, "postcode": "3012"}),
    ("SG-2026-0904", "j.weber", "Munich", "Dachauer Str. 90", APPROVED_WITH_CONDITIONS, 20,
     {"peak_capacity_kwp": 19.8, "inverter_capacity_kva": 18.0, "roof_area_m2": 120, "postcode": "80335"},
     {"by": "admin", "conditions": "1. File the DE-02 operator notification before commissioning."}),
    ("SG-2026-0911", "r.fernandez", "Sevilla", "Avenida de la Constitución 3", SUBMITTED, 12,
     {"peak_capacity_kwp": 12.0, "inverter_capacity_kva": 10.0, "roof_area_m2": 64, "ridge_setback_m": 0.9, "postcode": "41001"}),
    ("SG-2026-0920", "anna.schmidt", "Berlin", "Wollankstraße 12", APPROVED_WITH_CONDITIONS, 33,
     {"peak_capacity_kwp": 9.8, "inverter_capacity_kva": 8.0, "roof_area_m2": 44, "postcode": "13359"},
     {"by": "ai", "conditions": "1. Install a smart meter (rule DE-02).\n"
              "2. Limit feed-in to 70% at peak (rule EU-01).\n"
              "3. Confirm roof load reserve 18 m²."}),
    ("SG-2026-0927", "lucas.martin", "Nantes", "Rue Crébillon 14", APPROVED, 18,
     {"peak_capacity_kwp": 7.8, "inverter_capacity_kva": 7.0, "roof_area_m2": 38, "roof_load_kg_m2": 26, "postcode": "44000"}, {}),
    ("SG-2026-0934", "s.dupont", "Lyon", "Montée de la Grande Côte 6", SUBMITTED, 17,
     {"peak_capacity_kwp": 8.8, "inverter_capacity_kva": 8.0, "roof_area_m2": 42, "roof_load_kg_m2": 34, "postcode": "69001"}),
    ("SG-2026-0941", "j.weber", "Freising", "Obere Hauptstr. 30", APPROVED, 16,
     {"peak_capacity_kwp": 10.4, "inverter_capacity_kva": 9.0, "roof_area_m2": 50, "postcode": "85354"}, {}),
    ("SG-2026-0948", "m.kuipers", "Utrecht", "Oudegracht 112", SUBMITTED, 12,
     {"peak_capacity_kwp": 9.4, "inverter_capacity_kva": 8.0, "roof_area_m2": 44, "voltage_rise_pct": 2.1, "postcode": "3511"}),
    ("SG-2026-0955", "r.fernandez", "Madrid", "Calle de Alcalá 200", REJECTED, 14,
     {"peak_capacity_kwp": 33.0, "inverter_capacity_kva": 30.0, "roof_area_m2": 260, "ridge_setback_m": 1.2, "postcode": "28028"},
     {"reason": "33.00 kWp exceeds the 30.0 kWp study-free peak, so a DSO study is "
                 "required (rule EU-01). Reapply with the study attached."}),
    ("SG-2026-0962", "anna.schmidt", "Berlin", "Prenzlauer Allee 88", APPROVED, 13,
     {"peak_capacity_kwp": 6.6, "inverter_capacity_kva": 6.0, "roof_area_m2": 32, "postcode": "10405"}, {}),
    ("SG-2026-0969", "lucas.martin", "Paris", "Rue de Rivoli 90", APPROVED_WITH_CONDITIONS, 12,
     {"peak_capacity_kwp": 14.6, "inverter_capacity_kva": 13.0, "roof_area_m2": 78, "roof_load_kg_m2": 40, "postcode": "75001"},
     {"by": "admin", "conditions": "1. Confirm roof load reserve 45 kg/m² in writing."}),
    ("SG-2026-0976", "s.dupont", "Bordeaux", "Cours de l'Intendance 4", SUBMITTED, 11,
     {"peak_capacity_kwp": 11.2, "inverter_capacity_kva": 10.0, "roof_area_m2": 58, "roof_load_kg_m2": 31, "postcode": "33000"}),
    ("SG-2026-1001", "j.weber", "Leipzig", "Georg-Schumann-Str. 110", SUBMITTED, 13,
     {"peak_capacity_kwp": 13.5, "inverter_capacity_kva": 12.0, "roof_area_m2": 70, "postcode": "04155"}),
    ("SG-2026-1008", "m.kuipers", "Amsterdam", "Jordaan · Elandsgracht 44", APPROVED, 10,
     {"peak_capacity_kwp": 5.6, "inverter_capacity_kva": 5.0, "roof_area_m2": 28, "voltage_rise_pct": 1.8, "postcode": "1016"}, {}),
    ("SG-2026-1015", "r.fernandez", "Valencia", "Carrer de Xàtiva 12", APPROVED_WITH_CONDITIONS, 9,
     {"peak_capacity_kwp": 16.0, "inverter_capacity_kva": 14.0, "roof_area_m2": 88, "ridge_setback_m": 0.7, "postcode": "46002"},
     {"by": "admin", "conditions": "1. Re-measure the ridge setback; 0.70 m is under the guide."}),
    ("SG-2026-1022", "s.dupont", "Nantes", "Île de Nantes, Quai 3", REJECTED, 8,
     {"peak_capacity_kwp": 12.8, "inverter_capacity_kva": 11.0, "roof_area_m2": 66, "roof_load_kg_m2": 58, "postcode": "44200"},
     {"reason": "Declared roof load 58 kg/m² exceeds the 45 kg/m² reserve (rule FR-01). "
                 "A structural survey is required before resubmission."}),
    ("SG-2026-1029", "j.weber", "Augsburg", "Maximilianstr. 22", SUBMITTED, 7,
     {"peak_capacity_kwp": 7.2, "inverter_capacity_kva": 6.5, "roof_area_m2": 36, "postcode": "86150"}),
    ("SG-2026-1046", "lucas.martin", "Lyon", "Rue Victor Hugo 30", SUBMITTED, 6,
     {"peak_capacity_kwp": 10.5, "inverter_capacity_kva": 9.0, "roof_area_m2": 50, "roof_load_kg_m2": 29, "postcode": "69002"}),
    ("SG-2026-1053", "m.kuipers", "Rotterdam", "Nieuwe Binnenweg 60", APPROVED, 5,
     {"peak_capacity_kwp": 8.0, "inverter_capacity_kva": 7.0, "roof_area_m2": 38, "voltage_rise_pct": 2.0, "postcode": "3014"}, {}),
    ("SG-2026-1060", "anna.schmidt", "Berlin", "Kastanienallee 21", SUBMITTED, 4,
     {"peak_capacity_kwp": 8.9, "inverter_capacity_kva": 8.0, "roof_area_m2": 40, "postcode": "10435"}),
    ("SG-2026-1074", "s.dupont", "Paris", "Boulevard Voltaire 120", SUBMITTED, 2,
     {"peak_capacity_kwp": 9.2, "inverter_capacity_kva": 8.0, "roof_area_m2": 44, "roof_load_kg_m2": 33, "postcode": "75011"}),
    ("SG-2026-1081", "j.weber", "Munich", "Sendlinger Str. 14", APPROVED, 3,
     {"peak_capacity_kwp": 9.0, "inverter_capacity_kva": 8.0, "roof_area_m2": 42, "postcode": "80331"}, {}),
    ("SG-2026-1095", "anna.schmidt", "Berlin", "Frankfurter Allee 200", SUBMITTED, 1,
     {"peak_capacity_kwp": 10.8, "inverter_capacity_kva": 9.5, "roof_area_m2": 48, "postcode": "10365"}),
]


def address_coordinate(city: str, address: str) -> tuple[float, float, str]:
    """City centroid plus a deterministic per-address offset (~1-4 km), so two
    dossiers in one city are separate markers. No network, no randomness."""
    lat0, lng0, country = CITIES[city]
    digest = hashlib.sha256(f"{city}|{address}".encode()).digest()
    # Two independent 16-bit values mapped to +-0.012 deg (~1.3 km) / +-0.020 deg lng.
    dlat = (int.from_bytes(digest[0:2], "big") / 65535 - 0.5) * 0.024
    dlng = (int.from_bytes(digest[2:4], "big") / 65535 - 0.5) * 0.040
    return round(lat0 + dlat, 4), round(lng0 + dlng, 4), country


def _documents(country: str) -> list[tuple[str, str, int]]:
    names = {
        "Proof of ownership": "Grundbuchauszug.pdf",
        "Site plan": "Lageplan_12kWp.pdf",
        "Inverter datasheet": "Inverter_Datasheet.pdf",
        "Operator notification (DE-02)": "Netzbetreiber_Meldung_DE02.pdf",
        "Consuel attestation (FR-01)": "Consuel_Attestation.pdf",
        "Ridge setback plan (ES-01)": "Ridge_Setback_Plan.pdf",
        "Voltage-rise study (NL-01)": "Voltage_Rise_Study.pdf",
    }
    return [(label, names[label], 120 + 40 * i) for i, label in enumerate(required_documents(country))]


def reset_and_seed() -> None:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        _seed(db)


def _seed(db: Session) -> None:
    users: dict[str, User] = {}
    for username, name, email, role in USERS:
        user = User(username=username, name=name, email=email, role=role,
                    password_hash=hash_password(PASSWORD))
        db.add(user)
        users[username] = user
    db.flush()

    for code in ("EU-01", "DE-02", "FR-01", "ES-01", "NL-01"):
        from .shared import DEFAULT_THRESHOLDS
        db.add(RuleSetting(code=code, threshold=DEFAULT_THRESHOLDS[code], enabled=True))
    db.add(RuleSetMeta(id=1, version=14, updated_at=utcnow() - timedelta(days=16),
                       updated_by="admin"))
    db.flush()

    entries = []
    for named in NAMED:
        entries.append((named[0], named[1], named[2], named[3], named[4], named[5],
                        named[6], named[7]))
    for filler in FILLERS:
        ref, who, city, street, status, days, fields = filler[:7]
        decision = filler[7] if len(filler) > 7 else {}
        entries.append((ref, who, city, street, status, days, fields, decision))

    for ref, who, city, street, status, days_ago, fields, decision in entries:
        lat, lng, country = address_coordinate(city, street)
        user = users[who]
        submitted = utcnow() - timedelta(days=days_ago)
        app = Application(
            reference=ref, applicant=user, country=country,
            grid_operator={"DE": "Stromnetz Berlin", "FR": "Enedis ARA",
                           "ES": "i-DE Redes Eléctricas", "NL": "Stedin"}[country],
            full_name=user.name, email=user.email,
            address=street, postcode=fields.get("postcode", "00000"), city=city,
            lat=lat, lng=lng,
            installation_type=fields.get("installation_type", "Rooftop · residential"),
            peak_capacity_kwp=fields["peak_capacity_kwp"],
            inverter_capacity_kva=fields["inverter_capacity_kva"],
            roof_area_m2=fields.get("roof_area_m2", 0),
            roof_load_kg_m2=fields.get("roof_load_kg_m2", 32),
            ridge_setback_m=fields.get("ridge_setback_m", 1.0),
            voltage_rise_pct=fields.get("voltage_rise_pct", 2.0),
            cos_phi=fields.get("cos_phi", 0.95),
            feed_in_mode="surplus", planned_commissioning=fields.get(
                "planned_commissioning", "2027-01-15"),
            status=SUBMITTED, sla_days=14, submitted_at=submitted,
            consent_at=submitted,
        )
        db.add(app)
        db.flush()
        for label, filename, size in _documents(country):
            if ref == "SG-2026-1024" and label == "Operator notification (DE-02)":
                continue  # the hero rejection is documentary
            mock = german_document(app, label) if country == "DE" else None
            db.add(Document(application=app, label=label, filename=filename,
                            size_kb=size, content_type="application/pdf",
                            content=mock.decode("latin-1") if mock
                            else "%PDF-1.4 demo placeholder",
                            uploaded_at=submitted))

    db.flush()

    for app in db.query(Application).order_by(Application.submitted_at).all():
        _apply_story(db, app)

    db.commit()


def _apply_story(db: Session, app: Application) -> None:
    app.events.clear()
    db.flush()
    from .services import log
    log(db, app, "submitted", f"Submitted by {app.applicant.username}",
        f"{len(app.documents)} files · consent recorded", actor=app.applicant.username,
        when=app.submitted_at)

    verdict = verdict_for(db, app)
    record_run(app, verdict)
    log(db, app, "ai_rule_run",
        f"AI rule run · draft: {verdict.recommendation.lower().replace('_', ' ')}",
        f"{verdict.blocking} blocking · {verdict.review} review · deterministic",
        actor="sge-reviewer", when=app.submitted_at + timedelta(hours=2))

    # Decide the seeded status from the deterministic draft, except where the
    # story needs an admin override (a large but clean-ish app approved by hand).
    target = None
    for named in NAMED:
        if named[0] == app.reference:
            target = named[4]
    for filler in FILLERS:
        if len(filler) > 7 and filler[0] == app.reference:
            target = filler[4]
    if target is None:
        target = SUBMITTED

    if app.reference in ("SG-2026-1042", "SG-2026-0920"):
        target = APPROVED if app.reference == "SG-2026-1042" else APPROVED_WITH_CONDITIONS

    decided_at = app.submitted_at + timedelta(days=min(9, max(1, (utcnow() - app.submitted_at).days // 2)))
    if target == SUBMITTED:
        app.status = SUBMITTED
        return

    app.status = target
    app.decided_at = decided_at
    decision = {}
    for named in NAMED:
        if named[0] == app.reference:
            decision = named[7]
    for filler in FILLERS:
        if len(filler) > 7 and filler[0] == app.reference:
            decision = filler[7]

    app.decided_by = decision.get("by") or ("ai" if target == APPROVED and not decision.get("rationale") else "admin")
    if target == REJECTED:
        app.decided_by = "admin"
        app.rejection_reason = decision.get("reason") or (
            "A blocking rule stands; see the rule evaluation in the decision letter.")
        app.decision_rationale = decision.get("rationale") or (
            "Blocking rule confirmed after review; applicant may resubmit with corrected documents.")
    elif target == APPROVED_WITH_CONDITIONS:
        app.conditions_text = decision.get("conditions") or "\n".join(
            verdict.conditions or ["1. Confirm the installation meets the current rule set."])
        app.decision_rationale = decision.get("rationale") or (
            "No blocking rule fails; conditions keep the connection inside the feeder and rule limits.")
    else:
        app.decision_rationale = decision.get("rationale") or (
            "All applicable rules pass cleanly." if app.decided_by == "ai"
            else "Documents complete and all rules satisfied.")

    app.override_of_ai = bool(app.ai and app.ai["recommendation"] != target)
    log(db, app, "decision", f"Decision: {target.lower().replace('_', ' ')} — {app.decided_by}",
        app.decision_rationale or "", actor=app.decided_by or "system", when=decided_at)
    if app.reference == "SG-2026-0920":
        log(db, app, "override", "Admin overrode FR-01: REVIEW → field check",
            "Plan inconclusive — request south-edge photo.", actor="admin",
            when=decided_at - timedelta(days=2))
    if app.reference == "SG-2026-1847":
        log(db, app, "override", "Admin overrode FR-01: REVIEW → field check",
            "Plan inconclusive — request south-edge photo.", actor="admin",
            when=utcnow() - timedelta(days=8))
        log(db, app, "rerun", "Re-run after new evidence",
            "Applicant added roof photo; draft flipped to approve with conditions.",
            actor="admin", when=utcnow() - timedelta(days=2))


if __name__ == "__main__":
    reset_and_seed()
    with SessionLocal() as db:
        print(f"seeded {db.query(Application).count()} applications, "
              f"{db.query(User).count()} users")
