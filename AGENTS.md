# Repo Contract

Stack pack: `hackathon-web`. Primary directories: frontend, backend, docs.

## Project context

<!-- Written from the approved INT-001, PB-001, PRD-001, UI-001 and CHG-001. -->

**SolarGrid EU** — a demo portal where EU homeowners apply for rooftop solar grid connection
and grid-connection reviewers triage and decide those applications. A deterministic rule engine
pre-checks every submission: unambiguously clean cases (≤ 10.8 kWp, every applicable rule
passing, no conditions) are auto-approved with the visible attribution "Approved – decided by
AI agent"; everything else stays SUBMITTED with a drafted, legally-referenced recommendation
that a human must decide. The AI never rejects.

### Roles and access

| Role | Persona | Lands on | May call |
|---|---|---|---|
| `applicant` | Homeowner (anna.schmidt, lucas.martin, …) | `/applicant-applications` | own applications and own documents only — 403 otherwise |
| `admin` | Grid-connection reviewer (admin) | `/admin-dashboard` | queue, dossiers, decisions, rules |

Route table: `frontend/src/routes.tsx`-equivalent is `frontend/src/App.tsx` guarded by
`RequireAuth role=…`; server-side every route is guarded by `require_role` in
`backend/src/auth/security.py`, and applicant dossiers are owner-scoped
(`_owned_or_admin`) so a foreign id returns 403 (NFR-1, AC-3.4).

### Where things live

- `backend/src/shared.py` — the shared contract: states, transitions, severity tiers,
  override chains, rule engine (`evaluate`), `requiredDocuments()` matrix, error contract.
- `backend/src/services.py` — verdict freezing, audit log, SLA, serializers (applicant view
  hides AI internals).
- `backend/src/main.py` — all HTTP routes. `backend/src/seed.py` — `python -m src.seed`
  resets the 42-dossier demo dataset.
- `frontend/src/pages/` — one page per approved design screen; `frontend/src/kit/` — AsyncView,
  formatting, shell, badges, dormant design states.

### Build the whole PRD, ready to demo

Every page keeps the ids its approved design stamps (`data-testid`), including the alternate
states (error/loading/empty/simulated) that live in `DormantState` blocks. UI is the approved
design converted to JSX; sample data always comes from the API. Offline-safe: the map falls back
to a cached canvas, the explanation stream falls back to the frozen deterministic summary, and
the demo needs no external service.

### Environment

```
/tmp/venv/bin/pip install -r requirements-dev.txt   # backend/: ruff + pyright for the lint gate
/tmp/venv/bin/python -m src.seed && /tmp/venv/bin/uvicorn src.main:app --port 8000   # backend/
npm install && npm run dev                                                          # frontend/
```

Tests: `/tmp/venv/bin/pytest` (backend), `npm test -- --run` (frontend),
`npm run typecheck`, `npm run lint`, `npx vite build`. `.sdlc/investigation/env.sh`
exports the venv and session secret for platform verification runs.
