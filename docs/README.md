# SolarGrid EU — demo docs

## Run it

```
# API (seeds 42 dossiers on start)
cd backend && pip install -r requirements.txt && python -m src.seed
uvicorn src.main:app --port 8000

# Web
cd frontend && npm install && npm run dev     # proxies /api to :8000
```

Demo logins (password `solargrid-demo`): `anna.schmidt`, `lucas.martin` (applicants), `admin` (reviewer).

## Journeys and where they live

| Journey | UI | API | Tests |
|---|---|---|---|
| JN-1 apply (UC-2) | `/applicant-application-form` | `POST /api/applications`, `POST /api/applications/{id}/documents` | `test_api.py::test_clean_application_is_auto_approved_by_the_agent`, `test_missing_consent_is_rejected`, `test_missing_documents_are_rejected` |
| JN-2 outcome (UC-3) | `/applicant-applications`, `/applicant-application-detail` | `GET /api/applications[/{id}]` | `test_applicant_payload_hides_rule_results_and_severities`, `test_applicant_sees_the_admin_rejection_reason` |
| JN-3 dashboard (UC-4) | `/admin-dashboard` | `GET /api/admin/queue`, `GET /api/admin/applications` | `test_admin_queue_counts_match_seed`, `test_list_view_is_server_side_sorted_and_paginated` |
| JN-4 decide (UC-5, UC-6) | `/admin-application-detail` | `POST .../decision`, `GET .../explanation` | `test_admin_approves_with_conditions_and_it_reaches_the_applicant`, `test_admin_override_of_ai_draft_is_logged`, `test_streamed_explanation_cannot_change_the_verdict` |
| JN-5 rules (UC-7) | `/admin-rules-settings` | `POST .../simulate`, `PUT`/`POST /api/admin/rules[/reset]`, `POST .../rerun` | `test_rule_edit_save_and_rerun_flips_the_outcome`, `test_reset_restores_eu_defaults` |
| JN-6 SLA (UC-8) | dashboard badges + Overdue card | `sla()` via injectable `clock` | `test_overdue_filter_exposes_sla_breaches`, `test_sla_flag_uses_the_injectable_clock` |

## Decisions worth knowing

- **PD-1 auto-approve only.** The agent auto-approves a case only when the deterministic
  verdict is APPROVED, no blocking/review results exist, `conditions` is empty and peak ≤ 10.8 kWp.
  Everything else stays SUBMITTED with a drafted recommendation; nothing is auto-rejected.
- **PD-2 explanation can't decide.** `evaluate()` in `backend/src/shared.py` is pure; the
  SSE endpoint streams a template from the frozen verdict and never writes back.
- **PD-3/PD-4 shared contract.** States, transitions, severity tiers, override chains, the
  `requiredDocuments()` matrix and the error contract live in `backend/src/shared.py`
  (the frontend mirrors the labels in `frontend/src/kit/format.ts`).
- **SLA via injectable clock.** `backend/src/config.py::clock.now()`; tests freeze it.

## Deviations from the stack pack

The approved plan named a Node/npm-workspace + Express/lowdb stack, but the approved stack pack
for this project is `hackathon-web` (React 19/Vite + FastAPI + SQLAlchemy/SQLite). Per AGENTS.md
the pack wins: the backend is FastAPI + SQLAlchemy/SQLite, the frontend is Vite + React 18 +
React Router 6 + Tailwind 3.4 + Leaflet (versions pinned for stable Leaflet/markercluster
interop). No auth module existed in the starter workspace, so auth (JWT, roles, `require_role`)
lives in `backend/src/auth/` and `frontend/src/kit/auth.tsx`, following the pack's described shape.
