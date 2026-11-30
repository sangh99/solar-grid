from datetime import datetime

from src.config import clock
from tests.conftest import auth, login


# --- UC-1 sign in ---------------------------------------------------------
def test_sign_in_routes_by_role(client):
    applicant = client.post("/api/auth/login",
                            json={"username": "anna.schmidt", "password": "solargrid-demo"})
    assert applicant.status_code == 200
    assert applicant.json()["user"]["role"] == "applicant"
    admin = client.post("/api/auth/login",
                        json={"username": "admin", "password": "solargrid-demo"})
    assert admin.json()["user"]["role"] == "admin"


def test_invalid_password_does_not_disclose_which_field(client):
    r = client.post("/api/auth/login", json={"username": "anna.schmidt", "password": "wrong"})
    assert r.status_code == 401
    body = r.json()["error"]
    assert body["code"] == "AUTH_INVALID"
    assert "which field" in body["detail"]
    unknown = client.post("/api/auth/login", json={"username": "nobody", "password": "wrong"})
    assert unknown.status_code == 401
    assert unknown.json()["error"]["message"] == body["message"]


def test_applicant_cannot_reach_admin_routes(client):
    token = login(client, "anna.schmidt")
    for path in ("/api/admin/applications", "/api/admin/rules", "/api/admin/queue"):
        assert client.get(path, headers=auth(token)).status_code == 403, path


def test_unauthenticated_requests_are_rejected(client):
    assert client.get("/api/applications").status_code == 401
    assert client.get("/api/applications/1/documents/1").status_code == 401
    assert client.get("/api/admin/queue").status_code == 401


# --- UC-2 submit ---------------------------------------------------------
def _payload(**kw):
    body = {
        "country": "DE", "full_name": "Anna Schmidt", "email": "anna.schmidt@example.eu",
        "address": "Musterstraße 14", "postcode": "10115", "city": "Berlin",
        "peak_capacity_kwp": 9.4, "inverter_capacity_kva": 8.0, "roof_area_m2": 44,
        "planned_commissioning": "2027-01-15", "feed_in_mode": "surplus",
        "consent": True,
        "documents": [
            {"label": "Proof of ownership", "filename": "a.pdf"},
            {"label": "Site plan", "filename": "b.pdf"},
            {"label": "Inverter datasheet", "filename": "c.pdf"},
            {"label": "Operator notification (DE-02)", "filename": "d.pdf"},
        ],
    }
    body.update(kw)
    return body


def test_clean_application_is_auto_approved_by_the_agent(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(), headers=auth(token))
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["status"] == "APPROVED"
    assert created["decided_by"] == "ai"
    # Applicant sees the attribution, never the AI internals.
    view = client.get(f"/api/applications/{created['id']}", headers=auth(token)).json()
    assert view["decided_by_ai"] is True
    assert view["decision_label"]["title"] == "Approved – decided by AI agent"
    assert "ai" not in view or view.get("ai") is None


def test_non_clean_application_stays_submitted_with_a_draft(client):
    token = login(client, "lucas.martin")
    body = _payload(country="FR", city="Lyon", postcode="69008",
                    peak_capacity_kwp=31.0, inverter_capacity_kva=28.0,
                    email="lucas.martin@example.eu",
                    documents=[
                        {"label": "Proof of ownership", "filename": "a.pdf"},
                        {"label": "Site plan", "filename": "b.pdf"},
                        {"label": "Inverter datasheet", "filename": "c.pdf"},
                        {"label": "Consuel attestation (FR-01)", "filename": "d.pdf"},
                    ])
    r = client.post("/api/applications", json=body, headers=auth(token))
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["status"] == "SUBMITTED"  # never auto-rejected
    assert created["ai"]["recommendation"] == "REJECTED"  # draft only
    assert created["consent_at"] is not None


def test_missing_consent_is_rejected(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(consent=False), headers=auth(token))
    assert r.status_code == 422
    assert "consent" in r.json()["error"]["fields"]


def test_missing_documents_are_rejected(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications",
                    json=_payload(documents=[{"label": "Site plan", "filename": "b.pdf"}]),
                    headers=auth(token))
    assert r.status_code == 422
    assert "documents" in r.json()["error"]["fields"]


def test_negative_or_out_of_range_capacity_is_rejected_per_field(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(peak_capacity_kwp=-4),
                    headers=auth(token))
    assert r.status_code == 422
    assert "peak_capacity_kwp" in r.json()["error"]["fields"]


def test_past_commissioning_date_is_rejected(client):
    token = login(client, "anna.schmidt")
    r = client.post("/api/applications", json=_payload(planned_commissioning="2020-01-01"),
                    headers=auth(token))
    assert r.status_code == 422
    assert "planned_commissioning" in r.json()["error"]["fields"]


# --- UC-3 applicant isolation --------------------------------------------
def test_applicant_cannot_read_another_applicants_dossier_or_documents(client):
    anna = login(client, "anna.schmidt")
    lucas = login(client, "lucas.martin")
    lucas_apps = client.get("/api/applications", headers=auth(lucas)).json()["items"]
    foreign = lucas_apps[0]
    assert client.get(f"/api/applications/{foreign['id']}", headers=auth(anna)).status_code == 403
    if foreign["documents"]:
        doc_id = foreign["documents"][0]["id"]
        r = client.get(f"/api/applications/{foreign['id']}/documents/{doc_id}",
                       headers=auth(anna))
        assert r.status_code == 403


def test_applicant_list_only_returns_own_applications(client):
    token = login(client, "anna.schmidt")
    data = client.get("/api/applications", headers=auth(token)).json()
    assert all(item["submitted_by"] == "anna.schmidt" for item in data["items"])
    assert data["total"] >= 1


def test_applicant_payload_hides_rule_results_and_severities(client):
    token = login(client, "anna.schmidt")
    items = client.get("/api/applications", headers=auth(token)).json()["items"]
    for item in items:
        assert "ai" not in item
        assert "BLOCKING" not in str(item)


# --- UC-4 dashboard ------------------------------------------------------
def test_admin_queue_counts_match_seed(client, fresh):
    token = login(client, "admin")
    queue = client.get("/api/admin/queue", headers=auth(token)).json()
    assert queue["counts"]["ALL"] == 42
    assert queue["counts"]["SUBMITTED"] == 18
    assert queue["counts"]["APPROVED"] == 11
    assert queue["counts"]["APPROVED_WITH_CONDITIONS"] == 7
    assert queue["counts"]["REJECTED"] == 6
    assert len(queue["markers"]) == 42
    assert len(queue["overdue"]) == 6


def test_list_view_is_server_side_sorted_and_paginated(client, fresh):
    token = login(client, "admin")
    page_one = client.get("/api/admin/applications?sort=sla&dir=asc&page=1&page_size=8",
                          headers=auth(token)).json()
    page_two = client.get("/api/admin/applications?sort=sla&dir=asc&page=2&page_size=8",
                          headers=auth(token)).json()
    assert page_one["total"] == 42 and page_one["pages"] == 6
    assert len(page_one["items"]) == 8
    dates = [i["submitted_at"] for i in page_one["items"]]
    assert dates == sorted(dates)
    assert page_two["items"][0]["submitted_at"] >= dates[-1]


def test_list_filters_by_status_and_search(client, fresh):
    token = login(client, "admin")
    rejected = client.get("/api/admin/applications?status=REJECTED", headers=auth(token)).json()
    assert rejected["total"] == 6
    found = client.get("/api/admin/applications?q=SG-2026-1042", headers=auth(token)).json()
    assert found["total"] == 1 and found["items"][0]["reference"] == "SG-2026-1042"


def test_queue_filters_markers_but_keeps_counts_global(client, fresh):
    token = login(client, "admin")
    submitted = client.get("/api/admin/queue?status=SUBMITTED", headers=auth(token)).json()
    assert len(submitted["markers"]) == 18
    assert all(m["status"] == "SUBMITTED" for m in submitted["markers"])
    assert submitted["counts"]["ALL"] == 42 and submitted["counts"]["SUBMITTED"] == 18
    assert submitted["total"] == 18

    everything = client.get("/api/admin/queue?status=ALL", headers=auth(token)).json()
    assert len(everything["markers"]) == 42

    overdue = client.get("/api/admin/queue?overdue=true", headers=auth(token)).json()
    assert len(overdue["markers"]) == 6
    assert len(overdue["overdue"]) == 6

    searched = client.get("/api/admin/queue?q=SG-2026-1042", headers=auth(token)).json()
    assert [m["reference"] for m in searched["markers"]] == ["SG-2026-1042"]

    empty = client.get("/api/admin/queue?q=zzzz-no-match", headers=auth(token)).json()
    assert empty["markers"] == [] and empty["counts"]["ALL"] == 42

def test_overdue_filter_exposes_sla_breaches(client, fresh):
    token = login(client, "admin")
    data = client.get("/api/admin/applications?overdue=true", headers=auth(token)).json()
    assert data["total"] == 6
    assert all(i["sla"]["overdue"] for i in data["items"])


# --- UC-5 / UC-6 decisions ----------------------------------------------
def _first_submitted_id(client, token):
    rows = client.get("/api/admin/applications?status=SUBMITTED&page_size=50",
                      headers=auth(token)).json()["items"]
    return rows[0]["id"]


def test_admin_approves_with_conditions_and_it_reaches_the_applicant(client, fresh):
    admin = login(client, "admin")
    app_id = _first_submitted_id(client, admin)
    detail = client.get(f"/api/applications/{app_id}", headers=auth(admin)).json()
    assert detail["ai"]["results"], "rule results must be visible to admins"
    assert detail["ai"]["recommendation"] in ("APPROVED", "APPROVED_WITH_CONDITIONS", "REJECTED")

    r = client.post(f"/api/admin/applications/{app_id}/decision", headers=auth(admin), json={
        "outcome": "APPROVED_WITH_CONDITIONS",
        "conditions": "1. File the inverter certificate before connection.",
        "rationale": "Feeder fits with the midday export cap; certificate required.",
    })
    assert r.status_code == 200, r.text
    decided = r.json()
    assert decided["status"] == "APPROVED_WITH_CONDITIONS"
    assert decided["decided_by"] == "admin"
    assert "inverter certificate" in decided["conditions_text"]
    kinds = [e["kind"] for e in decided["events"]]
    assert "decision" in kinds and "ai_rule_run" in kinds


def test_admin_override_of_ai_draft_is_logged(client, fresh):
    admin = login(client, "admin")
    app_id = _first_submitted_id(client, admin)
    before = client.get(f"/api/applications/{app_id}", headers=auth(admin)).json()
    ai_call = before["ai"]["recommendation"]
    target = "REJECTED" if ai_call != "REJECTED" else "APPROVED"
    body = {"outcome": target, "rationale": "Field check contradicts the draft after a site visit."}
    if target == "REJECTED":
        body["rejection_reason"] = "Blocking rule confirmed on site."
    r = client.post(f"/api/admin/applications/{app_id}/decision", headers=auth(admin), json=body)
    assert r.status_code == 200, r.text
    after = r.json()
    assert after["override_of_ai"] is True
    assert any(e["kind"] == "override" for e in after["events"])


def test_rejection_requires_a_reason(client, fresh):
    admin = login(client, "admin")
    app_id = _first_submitted_id(client, admin)
    r = client.post(f"/api/admin/applications/{app_id}/decision", headers=auth(admin), json={
        "outcome": "REJECTED", "rationale": "Blocking rule stands.", "rejection_reason": ""})
    assert r.status_code == 422
    assert "rejection_reason" in r.json()["error"]["fields"]


def test_applicant_sees_the_admin_rejection_reason(client, fresh):
    admin = login(client, "admin")
    rows = client.get("/api/admin/applications?status=SUBMITTED&page_size=50",
                      headers=auth(admin)).json()["items"]
    target = next(i for i in rows if i["applicant"] == "anna.schmidt")
    r = client.post(f"/api/admin/applications/{target['id']}/decision", headers=auth(admin), json={
        "outcome": "REJECTED", "rationale": "Blocking DE-02 rule stands.",
        "rejection_reason": "The inverter certificate is missing (rule DE-02)."})
    assert r.status_code == 200
    anna = login(client, "anna.schmidt")
    view = client.get(f"/api/applications/{target['id']}", headers=auth(anna)).json()
    assert view["status"] == "REJECTED"
    assert "rule DE-02" in view["rejection_reason"]


# --- UC-7 rules ----------------------------------------------------------
def test_rule_edit_save_and_rerun_flips_the_outcome(client, fresh):
    admin = login(client, "admin")
    rules = client.get("/api/admin/rules", headers=auth(admin)).json()
    current = next(r for r in rules["rules"] if r["code"] == "EU-01")
    assert current["threshold"] == 30.0

    # A 22 kWp German dossier is currently conditional (above the auto ceiling).
    queue = client.get("/api/admin/applications?page_size=100", headers=auth(admin)).json()
    target = next(i for i in queue["items"]
                  if i["reference"] == "SG-2026-1014")
    before = client.get(f"/api/applications/{target['id']}", headers=auth(admin)).json()
    assert before["ai"]["recommendation"] == "APPROVED_WITH_CONDITIONS"

    body = {"rules": [{"code": r["code"], "threshold": r["threshold"], "enabled": r["enabled"]}
                      for r in rules["rules"]]}
    for row in body["rules"]:
        if row["code"] == "EU-01":
            row["threshold"] = 15.0
    sim = client.post("/api/admin/rules/simulate", json=body, headers=auth(admin)).json()
    assert sim["changed"] >= 1
    assert any(c["id"] == target["id"] for c in sim["changes"])

    saved = client.put("/api/admin/rules", json=body, headers=auth(admin))
    assert saved.status_code == 200
    assert saved.json()["meta"]["version"] == rules["meta"]["version"] + 1

    rerun = client.post(f"/api/admin/applications/{target['id']}/rerun", headers=auth(admin))
    assert rerun.status_code == 200
    flipped = rerun.json()
    assert flipped["ai"]["recommendation"] == "REJECTED"
    assert any(e["kind"] == "rerun" for e in flipped["events"])
    assert flipped["status"] == before["status"]  # re-run never decides on its own


def test_reset_restores_eu_defaults(client, fresh):
    admin = login(client, "admin")
    r = client.post("/api/admin/rules/reset", headers=auth(admin))
    assert r.status_code == 200
    thresholds = {x["code"]: x["threshold"] for x in r.json()["rules"]}
    assert thresholds["EU-01"] == 30.0


# --- UC-8 SLA ------------------------------------------------------------
def test_sla_overdue_flag_uses_the_injectable_clock(client, fresh):
    admin = login(client, "admin")
    real_now = clock.now()
    try:
        clock.freeze(datetime(2030, 1, 1))
        data = client.get("/api/admin/applications?status=SUBMITTED&page_size=100",
                          headers=auth(admin)).json()
        assert data["total"] == 18
        assert all(i["sla"]["overdue"] for i in data["items"])
    finally:
        clock.freeze(real_now)
        clock.reset()


# --- uploads -------------------------------------------------------------
def test_authenticated_upload_and_scoped_download(client):
    anna = login(client, "anna.schmidt")
    app_id = client.get("/api/applications", headers=auth(anna)).json()["items"][0]["id"]
    r = client.post(f"/api/applications/{app_id}/documents", headers=auth(anna),
                    files={"file": ("proof.pdf", b"%PDF-1.4 test", "application/pdf")},
                    data={"label": "Proof of ownership"})
    assert r.status_code == 201, r.text
    doc = r.json()

    lucas = login(client, "lucas.martin")
    assert client.get(f"/api/applications/{app_id}/documents/{doc['id']}",
                      headers=auth(lucas)).status_code == 403
    ok = client.get(f"/api/applications/{app_id}/documents/{doc['id']}", headers=auth(anna))
    assert ok.status_code == 200 and ok.headers["content-type"] == "application/pdf"


def test_upload_rejects_non_pdf(client):
    anna = login(client, "anna.schmidt")
    app_id = client.get("/api/applications", headers=auth(anna)).json()["items"][0]["id"]
    r = client.post(f"/api/applications/{app_id}/documents", headers=auth(anna),
                    files={"file": ("evil.exe", b"MZ", "application/x-msdownload")})
    assert r.status_code == 422


# --- AI panel stream ----------------------------------------------------
def test_streamed_explanation_cannot_change_the_verdict(client, fresh):
    admin = login(client, "admin")
    app_id = _first_submitted_id(client, admin)
    before = client.get(f"/api/applications/{app_id}", headers=auth(admin)).json()["ai"]
    stream = client.get(f"/api/admin/applications/{app_id}/explanation", headers=auth(admin))
    assert stream.status_code == 200
    assert "text/event-stream" in stream.headers["content-type"]
    assert "[DONE]" in stream.text
    after = client.get(f"/api/applications/{app_id}", headers=auth(admin)).json()["ai"]
    assert before["recommendation"] == after["recommendation"]
    assert before["results"] == after["results"]


def test_meta_exposes_disclaimer_and_document_matrix(client):
    meta = client.get("/api/meta").json()
    assert meta["auto_approve_max_kwp"] == 10.8
    assert "not legal advice" in meta["disclaimer"]
    de = next(c for c in meta["countries"] if c["code"] == "DE")
    assert "Operator notification (DE-02)" in de["documents"]


# --- preview start page ---------------------------------------------------
def test_root_redirects_to_a_real_screen(client):
    r = client.get("/", follow_redirects=False)
    assert r.status_code in (302, 307)
    assert r.headers["location"] == "/sign-in"


def test_root_followed_lands_on_a_page_not_a_json_404(client):
    r = client.get("/", follow_redirects=True)
    assert r.status_code == 200
    assert "application/json" not in r.headers.get("content-type", "")
    assert "SolarGrid EU" in r.text


def test_unknown_api_path_still_returns_the_error_contract(client):
    r = client.get("/api/does-not-exist")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "NOT_FOUND"
