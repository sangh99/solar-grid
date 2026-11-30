"""Shared contract: fixed states, severity tiers, rule engine, document matrix,
error contract. Imported by API tests and mirrored by the client's constants."""

from dataclasses import dataclass, field
from typing import Any

AUTO_APPROVE_MAX_KWP = 10.8
DISCLAIMER = "Rule citations are not legally verified and are not legal advice."

# --- Application state machine (PD-3) -------------------------------------
SUBMITTED = "SUBMITTED"
APPROVED = "APPROVED"
APPROVED_WITH_CONDITIONS = "APPROVED_WITH_CONDITIONS"
REJECTED = "REJECTED"

STATES = (SUBMITTED, APPROVED, APPROVED_WITH_CONDITIONS, REJECTED)

ALLOWED_TRANSITIONS = {
    SUBMITTED: {APPROVED, APPROVED_WITH_CONDITIONS, REJECTED},
    APPROVED: {APPROVED_WITH_CONDITIONS, REJECTED, SUBMITTED},
    APPROVED_WITH_CONDITIONS: {APPROVED, REJECTED, SUBMITTED},
    REJECTED: {APPROVED, APPROVED_WITH_CONDITIONS, SUBMITTED},
}

STATE_LABELS = {
    SUBMITTED: "In review",
    APPROVED: "Approved",
    APPROVED_WITH_CONDITIONS: "Approved with conditions",
    REJECTED: "Rejected",
}


class TransitionError(ValueError):
    pass


def assert_transition(current: str, target: str) -> None:
    if target not in STATES:
        raise TransitionError(f"unknown state {target}")
    if target not in ALLOWED_TRANSITIONS[current]:
        raise TransitionError(f"cannot move {current} -> {target}")


# --- Severity tiers and override chains (PD-4) ----------------------------
BLOCKING = "BLOCKING"
REVIEW = "REVIEW"
CONDITION = "CONDITION"
WARNING = "WARNING"
SEVERITIES = (BLOCKING, REVIEW, CONDITION, WARNING)

# An outcome may lower a severity only along its chain; the engine never
# auto-rejects, so BLOCKING always lands in SUBMITTED for a human.
OVERRIDE_CHAINS = {
    BLOCKING: (BLOCKING, REVIEW, CONDITION, WARNING),
    REVIEW: (REVIEW, CONDITION, WARNING),
    CONDITION: (CONDITION, WARNING),
    WARNING: (WARNING,),
}


@dataclass
class Rule:
    code: str
    name: str
    description: str
    threshold: float
    unit: str
    severity: str
    countries: tuple[str, ...]
    legal_ref: str
    min_value: float
    max_value: float


DEFAULT_RULES: tuple[Rule, ...] = (
    Rule("EU-01", "Peak power without grid study",
         "Rooftop systems above this peak require a DSO study.",
         30.0, "kWp", BLOCKING, ("DE", "FR", "ES", "NL"),
         "EU 2016/631 Art. 13", 5.0, 100.0),
    Rule("DE-02", "Inverter reactive-power reserve",
         "Minimum cos phi reserve declared on the datasheet.",
         0.95, "cos phi", REVIEW, ("DE",),
         "VDE-AR-N 4105 §5.2", 0.80, 1.0),
    Rule("FR-01", "Roof static load reserve",
         "Required reserve for mounting plus snow load.",
         45.0, "kg/m²", WARNING, ("FR",),
         "Arrêté 2023-07-12, PLU Art. 11", 10.0, 120.0),
    Rule("ES-01", "Ridge setback distance",
         "Minimum panel setback from ridge and eaves.",
         0.8, "m", REVIEW, ("ES",),
         "CTE DB-SE-AE §3.3", 0.3, 3.0),
    Rule("NL-01", "Voltage-rise headroom",
         "Max modelled voltage rise at the feed-in point.",
         3.0, "%", BLOCKING, ("NL",),
         "NEN 7250 / Eurocode 1", 1.0, 10.0),
)

DEFAULT_THRESHOLDS = {r.code: r.threshold for r in DEFAULT_RULES}


# --- Required-documents matrix -------------------------------------------
DOCUMENTS = {
    "DE": ["Proof of ownership", "Site plan", "Inverter datasheet", "Operator notification (DE-02)"],
    "FR": ["Proof of ownership", "Site plan", "Inverter datasheet", "Consuel attestation (FR-01)"],
    "ES": ["Proof of ownership", "Site plan", "Inverter datasheet", "Ridge setback plan (ES-01)"],
    "NL": ["Proof of ownership", "Site plan", "Inverter datasheet", "Voltage-rise study (NL-01)"],
}

COUNTRY_NAMES = {"DE": "Germany", "FR": "France", "ES": "Spain", "NL": "Netherlands"}

# --- City centroids -------------------------------------------------------
# Single source of truth for the deterministic geocoding fallback (seed + submissions).
CITIES: dict[str, tuple[float, float, str]] = {
    "Berlin": (52.5200, 13.4050, "DE"), "Freising": (48.4028, 11.7489, "DE"),
    "Munich": (48.1351, 11.5820, "DE"), "Augsburg": (48.3705, 10.8978, "DE"),
    "Leipzig": (51.3397, 12.3731, "DE"), "Lyon": (45.7640, 4.8357, "FR"),
    "Nantes": (47.2184, -1.5536, "FR"), "Paris": (48.8566, 2.3522, "FR"),
    "Bordeaux": (44.8378, -0.5792, "FR"), "Sevilla": (37.3891, -5.9845, "ES"),
    "Madrid": (40.4168, -3.7038, "ES"), "Valencia": (39.4699, -0.3763, "ES"),
    "Utrecht": (52.0907, 5.1214, "NL"), "Amsterdam": (52.3676, 4.9041, "NL"),
    "Rotterdam": (51.9244, 4.4777, "NL"),
}


def city_centroid(city: str) -> tuple[float, float, str] | None:
    """Case-insensitive city lookup; None when the city is not in the table."""
    wanted = city.strip().casefold()
    for name, value in CITIES.items():
        if name.casefold() == wanted:
            return value
    return None

GRID_OPERATORS = {
    "DE": "Stromnetz Berlin",
    "FR": "Enedis ARA",
    "ES": "i-DE Redes Eléctricas",
    "NL": "Stedin",
}


def required_documents(country: str) -> list[str]:
    return list(DOCUMENTS[country])


# --- Deterministic rule engine (PD-2) ------------------------------------
@dataclass
class RuleResult:
    code: str
    name: str
    severity: str
    outcome: str
    message: str
    legal_ref: str
    measured: str
    threshold_note: str


@dataclass
class Verdict:
    recommendation: str
    confidence: float
    blocking: int = 0
    review: int = 0
    conditions: list[str] = field(default_factory=list)
    results: list[RuleResult] = field(default_factory=list)
    summary: str = ""


def evaluate(application: dict[str, Any], thresholds: dict[str, float] | None = None,
             disabled: set[str] | None = None) -> Verdict:
    """Pure function: same input, same verdict. No LLM, no clock, no I/O."""
    thresholds = {**DEFAULT_THRESHOLDS, **(thresholds or {})}
    disabled = disabled or set()
    country = application["country"]
    kwp = float(application["peak_capacity_kwp"])
    kva = float(application.get("inverter_capacity_kva") or 0)
    results: list[RuleResult] = []
    blocking = review = 0
    conditions: list[str] = []

    if "EU-01" not in disabled:
        limit = thresholds["EU-01"]
        export_cap = round(min(kva, kwp * 0.7), 2) if kva else round(kwp * 0.7, 2)
        if kwp > limit:
            blocking += 1
            results.append(RuleResult(
                "EU-01", "Peak power without grid study", BLOCKING, "FAIL",
                f"{kwp:.2f} kWp exceeds the {limit:.1f} kWp study-free peak; a DSO study is required.",
                "EU 2016/631 Art. 13", f"{kwp:.2f} kWp", f"limit {limit:.1f} kWp"))
        elif kwp > AUTO_APPROVE_MAX_KWP:
            conditions.append(
                f"Export capped at {export_cap:.2f} kVA (70% of peak) between 11:00 and 15:00 "
                f"until the feeder is reinforced (rule EU-01).")
            results.append(RuleResult(
                "EU-01", "Peak power without grid study", CONDITION, "PASS WITH LIMIT",
                f"{kwp:.2f} kWp is under the {limit:.1f} kWp study-free peak, but above the "
                f"{AUTO_APPROVE_MAX_KWP:.1f} kWp automatic-approval ceiling; "
                f"export may be capped at {export_cap:.2f} kVA.",
                "EU 2016/631 Art. 13", f"{kwp:.2f} kWp", f"limit {limit:.1f} kWp"))
        else:
            results.append(RuleResult(
                "EU-01", "Peak power without grid study", BLOCKING, "PASS",
                f"{kwp:.2f} kWp is below the {limit:.1f} kWp study-free peak.",
                "EU 2016/631 Art. 13", f"{kwp:.2f} kWp", f"limit {limit:.1f} kWp"))

    if country == "DE" and "DE-02" not in disabled:
        cos_phi = float(application.get("cos_phi") or 0.95)
        limit = thresholds["DE-02"]
        if cos_phi < limit:
            review += 1
            conditions.append(
                f"File an inverter datasheet declaring cos phi ≥ {limit:.2f} (rule DE-02).")
            results.append(RuleResult(
                "DE-02", "Inverter reactive-power reserve", REVIEW, "NEEDS HUMAN CHECK",
                f"Declared cos phi {cos_phi:.2f} is below the {limit:.2f} reserve; request the datasheet.",
                "VDE-AR-N 4105 §5.2", f"{cos_phi:.2f}", f"required ≥ {limit:.2f}"))
        else:
            results.append(RuleResult(
                "DE-02", "Inverter reactive-power reserve", REVIEW, "PASS",
                f"Declared cos phi {cos_phi:.2f} meets the {limit:.2f} reserve.",
                "VDE-AR-N 4105 §5.2", f"{cos_phi:.2f}", f"required ≥ {limit:.2f}"))

    if country == "FR" and "FR-01" not in disabled:
        load = float(application.get("roof_load_kg_m2") or 0)
        limit = thresholds["FR-01"]
        if load > limit:
            blocking += 1
            results.append(RuleResult(
                "FR-01", "Roof static load reserve", BLOCKING, "FAIL",
                f"Declared roof load {load:.0f} kg/m² exceeds the {limit:.0f} kg/m² reserve.",
                "Arrêté 2023-07-12, PLU Art. 11", f"{load:.0f} kg/m²", f"limit {limit:.0f} kg/m²"))
        else:
            results.append(RuleResult(
                "FR-01", "Roof static load reserve", WARNING, "PASS, NOTE",
                f"Declared roof load {load:.0f} kg/m² fits the {limit:.0f} kg/m² reserve.",
                "Arrêté 2023-07-12, PLU Art. 11", f"{load:.0f} kg/m²", f"limit {limit:.0f} kg/m²"))

    if country == "ES" and "ES-01" not in disabled:
        setback = float(application.get("ridge_setback_m") or 0)
        limit = thresholds["ES-01"]
        if setback < limit:
            review += 1
            conditions.append(
                f"Confirm the ridge setback of at least {limit:.2f} m on the site plan (rule ES-01).")
            results.append(RuleResult(
                "ES-01", "Ridge setback distance", REVIEW, "NEEDS HUMAN CHECK",
                f"Setback {setback:.2f} m is under the {limit:.2f} m guide; confirm on the site plan.",
                "CTE DB-SE-AE §3.3", f"{setback:.2f} m", f"required ≥ {limit:.2f} m"))
        else:
            results.append(RuleResult(
                "ES-01", "Ridge setback distance", REVIEW, "PASS",
                f"Setback {setback:.2f} m meets the {limit:.2f} m guide.",
                "CTE DB-SE-AE §3.3", f"{setback:.2f} m", f"required ≥ {limit:.2f} m"))

    if country == "NL" and "NL-01" not in disabled:
        rise = float(application.get("voltage_rise_pct") or 0)
        limit = thresholds["NL-01"]
        if rise > limit:
            blocking += 1
            results.append(RuleResult(
                "NL-01", "Voltage-rise headroom", BLOCKING, "FAIL",
                f"Modelled rise {rise:.1f}% exceeds the {limit:.1f}% headroom.",
                "NEN 7250 / Eurocode 1", f"{rise:.1f}%", f"limit {limit:.1f}%"))
        else:
            results.append(RuleResult(
                "NL-01", "Voltage-rise headroom", WARNING, "PASS, NOTE",
                f"Modelled rise {rise:.1f}% is inside the {limit:.1f}% headroom.",
                "NEN 7250 / Eurocode 1", f"{rise:.1f}%", f"limit {limit:.1f}%"))

    missing = application.get("missing_documents") or []
    if missing:
        blocking += 1
        results.append(RuleResult(
            "DOC", "Required documents on file", BLOCKING, "FAIL",
            "Missing " + ", ".join(missing) + "; grid compliance cannot be cleared without it.",
            "National grid-connection document list",
            f"{len(missing)} missing", "all required documents present"))

    if kva and kva < kwp * 0.6:
        conditions.append(
            f"Export limited to {kva:.2f} kVA until the feeder study is filed (rule EU-01).")

    if blocking:
        recommendation = REJECTED  # draft only: a human must decide
    elif review or conditions:
        recommendation = APPROVED_WITH_CONDITIONS
    else:
        recommendation = APPROVED

    total = max(len(results), 1)
    passed = sum(1 for r in results if r.outcome in ("PASS", "PASS, NOTE", "PASS WITH LIMIT"))
    confidence = round(min(0.99, 0.55 + 0.4 * passed / total - 0.15 * blocking), 2)

    return Verdict(
        recommendation=recommendation, confidence=confidence, blocking=blocking,
        review=review, conditions=conditions, results=results,
        summary=_summary(recommendation, blocking, review, conditions, results),
    )


def _summary(rec: str, blocking: int, review: int, conditions: list[str],
             results: list[RuleResult]) -> str:
    if rec == REJECTED:
        head = (f"Draft recommendation: do not connect yet. {blocking} blocking rule"
                f"{'s' if blocking != 1 else ''} remain open, so this dossier needs a human decision.")
    elif rec == APPROVED_WITH_CONDITIONS:
        head = ("Draft recommendation: approve with conditions. No blocking rule fails, "
                "but review items or export limits need to be written into the decision.")
    else:
        head = "Draft recommendation: approve. Every applicable rule passes cleanly."
    parts = [head]
    if conditions:
        parts.append(" ".join(conditions))
    failing = [r for r in results if r.outcome in ("FAIL", "NEEDS HUMAN CHECK", "PASS WITH LIMIT")]
    if failing:
        parts.append(" ".join(
            f"[{r.code}] {r.message}" for r in failing))
    return " ".join(parts)


def is_clean(verdict: Verdict, application: dict[str, Any]) -> bool:
    """PD-1: the agent may only auto-approve, and only unambiguously clean cases."""
    return (verdict.recommendation == APPROVED
            and verdict.blocking == 0
            and verdict.review == 0
            and not verdict.conditions
            and float(application["peak_capacity_kwp"]) <= 10.8)


# --- API error contract ---------------------------------------------------
ERROR_CODES = {
    "AUTH_INVALID": (401, "Username and password did not match."),
    "AUTH_REQUIRED": (401, "Sign in to continue."),
    "FORBIDDEN": (403, "You do not have access to this resource."),
    "NOT_FOUND": (404, "The requested resource does not exist."),
    "VALIDATION": (422, "Some fields need attention."),
    "RULE_ENGINE": (500, "The rule engine could not complete."),
}


def error_body(code: str, detail: str | None = None, fields: dict | None = None) -> dict:
    status, message = ERROR_CODES[code]
    return {"error": {"code": code, "status": status,
                      "message": message, "detail": detail, "fields": fields or {}}}
