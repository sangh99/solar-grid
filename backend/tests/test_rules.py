from datetime import datetime

from src.config import clock
from src.shared import (APPROVED, APPROVED_WITH_CONDITIONS, BLOCKING, OVERRIDE_CHAINS,
                        REJECTED, REVIEW, STATE_LABELS, SUBMITTED, STATES,
                        TransitionError, assert_transition, evaluate, is_clean,
                        required_documents)


def app(**kw):
    base = dict(country="DE", peak_capacity_kwp=9.0, inverter_capacity_kva=8.0,
                roof_area_m2=40, roof_load_kg_m2=30, ridge_setback_m=1.0,
                voltage_rise_pct=2.0, cos_phi=0.95, missing_documents=[])
    base.update(kw)
    return base


# --- rule engine ----------------------------------------------------------
def test_clean_german_application_auto_approves():
    verdict = evaluate(app())
    assert verdict.recommendation == APPROVED
    assert verdict.blocking == 0 and verdict.review == 0
    assert is_clean(verdict, {"peak_capacity_kwp": 9.0})


def test_peak_above_ceiling_is_not_auto_approved():
    # 30.0 kWp still passes EU-01 but exceeds the 10.8 kWp auto-approval ceiling.
    verdict = evaluate(app(peak_capacity_kwp=30.0, inverter_capacity_kva=25.0))
    assert verdict.recommendation == APPROVED_WITH_CONDITIONS
    assert verdict.conditions
    assert not is_clean(verdict, {"peak_capacity_kwp": 30.0})


def test_peak_above_threshold_is_blocking_but_never_auto_rejected():
    verdict = evaluate(app(peak_capacity_kwp=31.0, inverter_capacity_kva=28.0))
    assert verdict.recommendation == REJECTED  # draft only
    assert verdict.blocking == 1
    assert not is_clean(verdict, {"peak_capacity_kwp": 31.0})
    assert "human decision" in verdict.summary


def test_missing_documents_block():
    verdict = evaluate(app(missing_documents=["Operator notification (DE-02)"]))
    assert verdict.blocking == 1
    assert "Operator notification" in verdict.summary


def test_rule_threshold_is_deterministic_and_respects_overrides():
    a = app(peak_capacity_kwp=20.0, inverter_capacity_kva=18.0)
    first = evaluate(a)
    assert first.recommendation == APPROVED_WITH_CONDITIONS
    second = evaluate(a)
    assert first.results == second.results and first.recommendation == second.recommendation
    stricter = evaluate(a, thresholds={"EU-01": 15.0})
    assert stricter.blocking == 1 and stricter.recommendation == REJECTED


def test_low_cos_phi_on_german_site_triggers_review_condition():
    verdict = evaluate(app(cos_phi=0.88))
    assert verdict.review == 1
    assert verdict.recommendation == APPROVED_WITH_CONDITIONS


def test_disabled_rule_is_skipped():
    verdict = evaluate(app(peak_capacity_kwp=19.0, inverter_capacity_kva=17.0),
                       disabled={"EU-01"})
    assert not any(r.code == "EU-01" for r in verdict.results)


def test_french_roof_overload_blocks():
    verdict = evaluate(app(country="FR", peak_capacity_kwp=8.0,
                           inverter_capacity_kva=7.0, roof_load_kg_m2=60))
    assert verdict.blocking == 1
    assert any(r.code == "FR-01" and r.outcome == "FAIL" for r in verdict.results)


# --- shared matrices ------------------------------------------------------
def test_required_documents_per_country():
    assert required_documents("DE")[3] == "Operator notification (DE-02)"
    assert "Consuel attestation (FR-01)" in required_documents("FR")
    assert "Voltage-rise study (NL-01)" in required_documents("NL")
    assert len(required_documents("ES")) == 4


def test_override_chains_only_lower_severity():
    assert OVERRIDE_CHAINS[BLOCKING][-1] == "WARNING"
    assert OVERRIDE_CHAINS[REVIEW][0] == REVIEW
    assert BLOCKING not in OVERRIDE_CHAINS[REVIEW]


# --- state machine --------------------------------------------------------
def test_every_state_has_a_label():
    assert set(STATE_LABELS) == set(STATES)


def test_state_machine_allows_decision_and_full_reset():
    assert_transition(SUBMITTED, APPROVED)
    assert_transition(SUBMITTED, APPROVED_WITH_CONDITIONS)
    assert_transition(SUBMITTED, REJECTED)
    assert_transition(REJECTED, SUBMITTED)


def test_state_machine_rejects_unknown_target():
    try:
        assert_transition(SUBMITTED, "AUTO_REJECTED")
    except TransitionError:
        pass
    else:
        raise AssertionError("unknown state must not be reachable")


def test_clock_is_injectable():
    clock.freeze(datetime(2030, 1, 1))
    try:
        assert clock.now() == datetime(2030, 1, 1)
    finally:
        clock.reset()
