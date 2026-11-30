# SolarGrid EU — manual end-to-end test cases

Manual acceptance suite for the SolarGrid EU grid-connection demo portal. Every case carries a
stable `E2E-<AREA>-<NN>` id so the follow-up Playwright work item can reference it directly.
These are **manual** cases: no automation, no test dependencies, no application source changes
(scope: CHG-002, requirements: PRD-001).

Areas: `SIGNIN`, `ACCESS`, `APPS`, `FORM`, `DETAIL`, `QUEUE`, `DOSSIER`, `RULES`.

---

## How to run these

1. **Seed the backend** (resets the 42-dossier demo dataset, all logins and the rule set to v14):

   ```
   cd backend && python -m src.seed
   ```

   The seed prints `seeded 42 applications, 7 users`. Never start a case from a mutated
   dataset — re-run the seed instead. Dossiers are addressed by their `SG-2026-*` reference; a fresh
   seed re-creates the same references, the same statuses and the same order **relative to the
   seed day** (see "Dates" below).

2. **Start the API** (port 8000) and the **frontend** (port 5173, proxies `/api` to 8000):

   ```
   cd backend && uvicorn src.main:app --port 8000
   cd frontend && npm run dev
   ```

3. Open `http://localhost:5173/sign-in` in a clean browser profile (or clear the
   `solargrid.token` localStorage key between sessions — each case states which role is signed
   in).

### Dates and SLA counters

The seed stamps `submitted_at` relative to *the moment you run it* (`days ago` in the dataset
table below) and SLA deadlines are `submitted_at + 14 days`. So the **overdue sets and the
`days used` counters are stable**, but the concrete ISO dates are not: on a seed day of
`D` the six overdue files are `SG-2026-0915` (22 d, +8 over), `SG-2026-0897` (21 d, +7),
`SG-2026-0988` (18 d, +4), `SG-2026-0934` (17 d, +3), `SG-2026-1847` (16 d, +2) and
`SG-2026-0995` (16 d, +2). Expectations below are written as *"22 d / +8 over"*, not as fixed
dates. The reference run for this document was seeded on **2026-11-30**; every ISO date shown in
an expected result is from that run.

### Demo accounts

Password for **every** account: `solargrid-demo` (shown on the sign-in card as
`demo: solargrid-demo`).

| Username | Name | Role | Lands on | Seeded dossiers |
|---|---|---|---|---|
| `anna.schmidt` | Anna Schmidt | applicant | `/applicant-applications` | 10 |
| `lucas.martin` | Lucas Martin | applicant | `/applicant-applications` | 7 |
| `m.kuipers` | Mila Kuipers | applicant | `/applicant-applications` | 7 |
| `j.weber` | Jonas Weber | applicant | `/applicant-applications` | 7 |
| `s.dupont` | Sophie Dupont | applicant | `/applicant-applications` | 6 |
| `r.fernandez` | Rosa Fernandez | applicant | `/applicant-applications` | 5 |
| `admin` | Grid Admin | admin | `/admin-dashboard` | — (sees all 42) |

### The dataset the cases assume (42 dossiers)

`id` is the DB row id, stable for a fresh seed, and is what appears in
`?id=<n>` URLs. **Cases address dossiers by `reference`**; use the id only to build deep links.
Capacities are `peak_capacity_kwp / inverter_capacity_kva`.

| id | Reference | Applicant | Country · City | kWp / kVA | Status | Submitted |
|---|---|---|---|---|---|---|
| 1 | SG-2026-1847 | lucas.martin | FR · Lyon | 12.4 / 10.0 | SUBMITTED | 16 d ago |
| 2 | SG-2026-1042 | anna.schmidt | DE · Berlin | 9.8 / 8.0 | APPROVED (by AI) | 16 d ago |
| 3 | SG-2026-1038 | anna.schmidt | DE · Berlin | 28.0 / 25.0 | APPROVED_WITH_CONDITIONS | 22 d ago |
| 4 | SG-2026-1031 | anna.schmidt | DE · Berlin | 9.6 / 8.0 | SUBMITTED | 9 d ago |
| 5 | SG-2026-1024 | anna.schmidt | DE · Berlin | 15.2 / 12.5 | REJECTED | 35 d ago |
| 6 | SG-2026-0988 | anna.schmidt | DE · Freising | 9.8 / 8.0 | SUBMITTED | 18 d ago |
| 7 | SG-2026-0995 | lucas.martin | FR · Lyon | 44.0 / 48.0 | SUBMITTED | 16 d ago |
| 8 | SG-2026-1007 | m.kuipers | NL · Utrecht | 18.5 / 16.0 | APPROVED_WITH_CONDITIONS | 15 d ago |
| 9 | SG-2026-1014 | j.weber | DE · Augsburg | 22.0 / 20.0 | SUBMITTED | 9 d ago |
| 10 | SG-2026-1021 | s.dupont | FR · Nantes | 15.0 / 15.0 | APPROVED | 7 d ago |
| 11 | SG-2026-1028 | r.fernandez | ES · Sevilla | 8.2 / 7.0 | REJECTED | 6 d ago |
| 12 | SG-2026-1036 | m.kuipers | NL · Utrecht | 11.5 / 10.0 | APPROVED_WITH_CONDITIONS | 4 d ago |
| 13 | SG-2026-0915 | anna.schmidt | DE · Munich | 29.7 / 27.0 | SUBMITTED | 22 d ago |
| 14 | SG-2026-0860 | lucas.martin | FR · Paris | 7.4 / 6.5 | APPROVED | 30 d ago |
| 15 | SG-2026-0865 | r.fernandez | ES · Madrid | 9.9 / 9.0 | SUBMITTED | 13 d ago |
| 16 | SG-2026-0871 | m.kuipers | NL · Amsterdam | 25.3 / 22.0 | REJECTED | 25 d ago |
| 17 | SG-2026-0878 | j.weber | DE · Leipzig | 8.4 / 7.5 | APPROVED | 26 d ago |
| 18 | SG-2026-0883 | s.dupont | FR · Bordeaux | 6.2 / 6.0 | APPROVED | 24 d ago |
| 19 | SG-2026-0890 | lucas.martin | ES · Valencia | 19.0 / 17.0 | REJECTED | 28 d ago |
| 20 | SG-2026-0897 | m.kuipers | NL · Rotterdam | 10.2 / 9.0 | SUBMITTED | 21 d ago |
| 21 | SG-2026-0904 | j.weber | DE · Munich | 19.8 / 18.0 | APPROVED_WITH_CONDITIONS | 20 d ago |
| 22 | SG-2026-0911 | r.fernandez | ES · Sevilla | 12.0 / 10.0 | SUBMITTED | 12 d ago |
| 23 | SG-2026-0920 | anna.schmidt | DE · Berlin | 9.8 / 8.0 | APPROVED_WITH_CONDITIONS | 33 d ago |
| 24 | SG-2026-0927 | lucas.martin | FR · Nantes | 7.8 / 7.0 | APPROVED | 18 d ago |
| 25 | SG-2026-0934 | s.dupont | FR · Lyon | 8.8 / 8.0 | SUBMITTED | 17 d ago |
| 26 | SG-2026-0941 | j.weber | DE · Freising | 10.4 / 9.0 | APPROVED | 16 d ago |
| 27 | SG-2026-0948 | m.kuipers | NL · Utrecht | 9.4 / 8.0 | SUBMITTED | 12 d ago |
| 28 | SG-2026-0955 | r.fernandez | ES · Madrid | 33.0 / 30.0 | REJECTED | 14 d ago |
| 29 | SG-2026-0962 | anna.schmidt | DE · Berlin | 6.6 / 6.0 | APPROVED | 13 d ago |
| 30 | SG-2026-0969 | lucas.martin | FR · Paris | 14.6 / 13.0 | APPROVED_WITH_CONDITIONS | 12 d ago |
| 31 | SG-2026-0976 | s.dupont | FR · Bordeaux | 11.2 / 10.0 | SUBMITTED | 11 d ago |
| 32 | SG-2026-1001 | j.weber | DE · Leipzig | 13.5 / 12.0 | SUBMITTED | 13 d ago |
| 33 | SG-2026-1008 | m.kuipers | NL · Amsterdam | 5.6 / 5.0 | APPROVED | 10 d ago |
| 34 | SG-2026-1015 | r.fernandez | ES · Valencia | 16.0 / 14.0 | APPROVED_WITH_CONDITIONS | 9 d ago |
| 35 | SG-2026-1022 | s.dupont | FR · Nantes | 12.8 / 11.0 | REJECTED | 8 d ago |
| 36 | SG-2026-1029 | j.weber | DE · Augsburg | 7.2 / 6.5 | SUBMITTED | 7 d ago |
| 37 | SG-2026-1046 | lucas.martin | FR · Lyon | 10.5 / 9.0 | SUBMITTED | 6 d ago |
| 38 | SG-2026-1053 | m.kuipers | NL · Rotterdam | 8.0 / 7.0 | APPROVED | 5 d ago |
| 39 | SG-2026-1060 | anna.schmidt | DE · Berlin | 8.9 / 8.0 | SUBMITTED | 4 d ago |
| 40 | SG-2026-1074 | s.dupont | FR · Paris | 9.2 / 8.0 | SUBMITTED | 2 d ago |
| 41 | SG-2026-1081 | j.weber | DE · Munich | 9.0 / 8.0 | APPROVED | 3 d ago |
| 42 | SG-2026-1095 | anna.schmidt | DE · Berlin | 10.8 / 9.5 | SUBMITTED | 1 d ago |

Aggregates a fresh seed always produces (asserted by `E2E-QUEUE-01`):

| ALL | SUBMITTED | APPROVED | APPROVED_WITH_CONDITIONS | REJECTED | OVERDUE |
|---|---|---|---|---|---|
| 42 | 18 | 11 | 7 | 6 | 6 |

Rule set at seed (version **v14**): `EU-01` 30 kWp BLOCKING (all countries), `DE-02` 0.95
cos phi REVIEW (DE), `FR-01` 45 kg/m² WARNING (FR), `ES-01` 0.8 m REVIEW (ES), `NL-01` 3.0 %
BLOCKING (NL). Auto-approval ceiling: **10.8 kWp** (`GET /api/meta → auto_approve_max_kwp`).

---

## Case index

`Exec` column: **run** = executed against a freshly seeded app while authoring this document
(2026-11-30, seed day 2026-11-30); **written** = authored from screens, API contract and code
inspection, not executed (reason in *Known deviations* or the case itself).

| ID | Area | Title | Role | Priority | Exec |
|---|---|---|---|---|---|
| E2E-SIGNIN-01 | Sign-in | Applicant signs in and lands on My applications | applicant | P1 | run |
| E2E-SIGNIN-02 | Sign-in | Admin signs in and lands on the review queue | admin | P1 | run |
| E2E-SIGNIN-03 | Sign-in | Wrong password shows the inline error state | anonymous | P1 | run |
| E2E-SIGNIN-04 | Sign-in | Quick-link sign-in buttons route by role | anonymous | P1 | run |
| E2E-SIGNIN-05 | Sign-in | eID button is visibly unavailable | anonymous | P2 | run |
| E2E-SIGNIN-06 | Sign-in | Empty credentials are refused like a wrong password | anonymous | P2 | run |
| E2E-ACCESS-01 | Access control | Anonymous visit to a guarded applicant route redirects to sign-in | anonymous | P1 | run |
| E2E-ACCESS-02 | Access control | Anonymous visit to a guarded admin route redirects to sign-in | anonymous | P1 | run |
| E2E-ACCESS-03 | Access control | Applicant is refused the admin dashboard and rules settings in the UI | applicant | P1 | run |
| E2E-ACCESS-04 | Access control | Admin is refused the applicant screens in the UI | admin | P2 | run |
| E2E-ACCESS-05 | Access control | API refuses anonymous requests with 401 | anonymous | P1 | run |
| E2E-ACCESS-06 | Access control | API refuses an applicant on admin endpoints with 403 | applicant | P1 | run |
| E2E-ACCESS-07 | Access control | Foreign dossier by id returns 403 on the API | applicant | P1 | run |
| E2E-ACCESS-08 | Access control | Foreign dossier document download returns 403 | applicant | P1 | run |
| E2E-APPS-01 | My applications | List shows only the signed-in applicant's own dossiers | applicant | P1 | run |
| E2E-APPS-02 | My applications | Conditions banner links to the right conditional dossier | applicant | P1 | run |
| E2E-APPS-03 | My applications | Opening a dossier from the list | applicant | P1 | run |
| E2E-APPS-04 | My applications | Empty state for an applicant with no dossiers | applicant | P2 | written |
| E2E-APPS-05 | My applications | List error state offers a retry | applicant | P2 | run |
| E2E-APPS-06 | My applications | Mobile card layout, row ids and sign-out | applicant | P3 | run |
| E2E-FORM-01 | New application | Required-field validation on an empty submit | applicant | P1 | run |
| E2E-FORM-02 | New application | Email and field-length validation | applicant | P2 | run |
| E2E-FORM-03 | New application | Peak-capacity range validation | applicant | P1 | run |
| E2E-FORM-04 | New application | Commissioning-date validation | applicant | P1 | run |
| E2E-FORM-05 | New application | Country switch re-renders the required-documents checklist | applicant | P1 | run |
| E2E-FORM-06 | New application | Submission without GDPR consent is refused | applicant | P1 | run |
| E2E-FORM-07 | New application | Clean ≤ 10.8 kWp submission auto-approves with the AI attribution | applicant | P1 | run |
| E2E-FORM-08 | New application | 12.4 kWp submission stays SUBMITTED with a drafted recommendation | applicant | P1 | run |
| E2E-FORM-09 | New application | Blocking 33 kWp submission stays SUBMITTED — the AI never rejects | applicant | P1 | run |
| E2E-FORM-10 | New application | Save draft returns to My applications | applicant | P3 | run |
| E2E-DETAIL-01 | Application detail | Status, attribution and timeline for an auto-approved dossier | applicant | P1 | run |
| E2E-DETAIL-02 | Application detail | Applicant view hides AI internals (UI and API) | applicant | P1 | run |
| E2E-DETAIL-03 | Application detail | Conditions are listed for an approved-with-conditions dossier | applicant | P1 | run |
| E2E-DETAIL-04 | Application detail | Rejection reason and the fix list | applicant | P1 | run |
| E2E-DETAIL-05 | Application detail | Decision-letter PDF download | applicant | P1 | written |
| E2E-DETAIL-06 | Application detail | Correct-and-resubmit path | applicant | P2 | run |
| E2E-DETAIL-07 | Application detail | Required-documents matrix on a completed dossier | applicant | P2 | run |
| E2E-DETAIL-08 | Application detail | In-review dossier and the no-id fallback | applicant | P2 | run |
| E2E-QUEUE-01 | Review queue | Per-state counts in the header and the filter pills | admin | P1 | run |
| E2E-QUEUE-02 | Review queue | Search by reference, applicant and town | admin | P1 | run |
| E2E-QUEUE-03 | Review queue | Oldest-SLA-first sort | admin | P1 | run |
| E2E-QUEUE-04 | Review queue | Map view: status-coloured clusters and legend | admin | P1 | run |
| E2E-QUEUE-05 | Review queue | Map ⇄ list toggle | admin | P2 | run |
| E2E-QUEUE-06 | Review queue | Open a dossier from a map popup | admin | P1 | run |
| E2E-QUEUE-07 | Review queue | Tile-server failure falls back to canvas markers | admin | P2 | run |
| E2E-QUEUE-08 | Review queue | Offline / cached-copy state | admin | P2 | written |
| E2E-QUEUE-09 | Review queue | Server-side pagination with a status filter | admin | P1 | run |
| E2E-QUEUE-10 | Review queue | CSV export of the current page | admin | P2 | run |
| E2E-QUEUE-11 | Review queue | Top-file deep link and the overdue triage shortcut | admin | P1 | run |
| E2E-DOSSIER-01 | Dossier review | Dossier header and the rule-evaluation panel | admin | P1 | run |
| E2E-DOSSIER-02 | Dossier review | AI draft panel and the streamed explanation | admin | P1 | run |
| E2E-DOSSIER-03 | Dossier review | Re-run rules writes an audit entry | admin | P1 | run |
| E2E-DOSSIER-04 | Dossier review | Re-run draft | admin | P2 | run |
| E2E-DOSSIER-05 | Dossier review | Copy rationale | admin | P3 | run |
| E2E-DOSSIER-06 | Dossier review | Preview the applicant view | admin | P2 | written |
| E2E-DOSSIER-07 | Dossier review | Approve a dossier | admin | P1 | run |
| E2E-DOSSIER-08 | Dossier review | Approve with conditions, visible to the applicant | admin | P1 | run |
| E2E-DOSSIER-09 | Dossier review | Reject with a mandatory rationale | admin | P1 | run |
| E2E-DOSSIER-10 | Dossier review | Every decision writes the audit/ledger entry | admin | P1 | run |
| E2E-RULES-01 | Rules settings | Read the rule set with defaults and severities | admin | P1 | run |
| E2E-RULES-02 | Rules settings | Edit a threshold and preview the impact | admin | P1 | run |
| E2E-RULES-03 | Rules settings | Enable/disable a rule and preview | admin | P2 | run |
| E2E-RULES-04 | Rules settings | Save the draft rule set | admin | P1 | run |
| E2E-RULES-05 | Rules settings | Re-run an affected dossier after a rule change | admin | P1 | run |
| E2E-RULES-06 | Rules settings | Discard the simulation without saving | admin | P2 | run |
| E2E-RULES-07 | Rules settings | Reset to the EU defaults | admin | P1 | run |

---

## 1. Sign-in — `/sign-in`

Screen ids: `sign-in.form.username-applicants-anna-schmidt-or-luca`,
`sign-in.input.username`, `sign-in.input.password`,
`sign-in.button.sign-in-to-my-workspace`, `sign-in.link.anna-applicant`,
`sign-in.link.admin-review`, `sign-in.button.sign-in-with-eid-unavailable-in-demo`,
`sign-in.link.help`, and in the error state `sign-in.form.username-password-those-details-did-not`,
`sign-in.input.username-2`, `sign-in.input.password-2`,
`sign-in.button.try-signing-in-again`, `sign-in.button.clear-and-retype`,
`sign-in.link.continue-as-admin-instead`.

### E2E-SIGNIN-01 — Applicant signs in and lands on My applications
| Field | Content |
|---|---|
| ID | E2E-SIGNIN-01 |
| Title | Valid applicant credentials open My applications |
| Role | anonymous → applicant |
| Preconditions | Fresh seed; no session (clear `solargrid.token`); open `/sign-in`. |
| Test data | username `anna.schmidt`, password `solargrid-demo`. |
| Steps | 1. `/sign-in` is shown with heading "Sign in" and the form `data-testid="sign-in.form.username-applicants-anna-schmidt-or-luca"`. 2. Type `anna.schmidt` in `sign-in.input.username`. 3. Type `solargrid-demo` in `sign-in.input.password`. 4. Click `sign-in.button.sign-in-to-my-workspace`. |
| Expected result | URL becomes `/applicant-applications`; the header shows the initials `AS` and `anna.schmidt`; heading "My applications"; the list shows exactly Anna's 10 references (SG-2026-1095, -1060, -1031, -0962, -1042, -0988, -0915, -1038, -0920, -1024). `POST /api/auth/login` returns `200` with `{"token": …, "user": {"role": "applicant"}}`; `GET /api/applications` returns `total: 10`. |
| Priority | P1 |

### E2E-SIGNIN-02 — Admin signs in and lands on the review queue
| Field | Content |
|---|---|
| ID | E2E-SIGNIN-02 |
| Title | Valid admin credentials open the review dashboard |
| Role | anonymous → admin |
| Preconditions | Fresh seed; no session; `/sign-in`. |
| Test data | username `admin`, password `solargrid-demo`. |
| Steps | 1. Enter `admin` in `sign-in.input.username`. 2. Enter `solargrid-demo` in `sign-in.input.password`. 3. Click `sign-in.button.sign-in-to-my-workspace`. |
| Expected result | URL becomes `/admin-dashboard`; header shows `signed in as admin`; the nav shows Review queue / Open review / Rules settings; H1 reads "Review queue: 42 applications, 6 overdue". `POST /api/auth/login` → `200`, `user.role = "admin"`. |
| Priority | P1 |

### E2E-SIGNIN-03 — Wrong password shows the inline error state
| Field | Content |
|---|---|
| ID | E2E-SIGNIN-03 |
| Title | Invalid credentials stay on the sign-in screen with a single retry hint |
| Role | anonymous |
| Preconditions | Fresh seed; no session; `/sign-in`. |
| Test data | username `anna.schmidt`, password `wrong-password`. |
| Steps | 1. Enter `anna.schmidt` in `sign-in.input.username`. 2. Enter `wrong-password` in `sign-in.input.password`. 3. Click `sign-in.button.sign-in-to-my-workspace`. |
| Expected result | URL stays `/sign-in`; an `role="alert"` banner reads "Sign-in failed — username and password did not match." with the hint "For your security we cannot say which field was wrong." and `REF AUTH-401`; the error form `sign-in.form.username-password-those-details-did-not` replaces the default form and shows `sign-in.button.try-signing-in-again`, `sign-in.button.clear-and-retype`, `sign-in.link.continue-as-admin-instead`; `POST /api/auth/login` returns `401` with `error.code = "AUTH_INVALID"`. |
| Priority | P1 |

### E2E-SIGNIN-04 — Quick-link sign-in buttons route by role
| Field | Content |
|---|---|
| ID | E2E-SIGNIN-04 |
| Title | One-tap demo buttons open the correct workspace without typing credentials |
| Role | anonymous |
| Preconditions | Fresh seed; no session; `/sign-in`. |
| Test data | Demo password `solargrid-demo` is applied by both quick links; roles `anna.schmidt` and `admin`. |
| Steps | 1. Click `sign-in.link.anna-applicant`. 2. Assert the landing page. 3. Click `applicant-applications.link.sign-out` to return to `/sign-in`. 4. Click `sign-in.link.admin-review`. |
| Expected result | Step 2: URL `/applicant-applications`, header `anna.schmidt`. Step 3: back on `/sign-in`, no session token. Step 4: URL `/admin-dashboard`, header `signed in as admin`. Both produce `POST /api/auth/login` `200`. |
| Priority | P1 |

### E2E-SIGNIN-05 — eID button is visibly unavailable
| Field | Content |
|---|---|
| ID | E2E-SIGNIN-05 |
| Title | The eID sign-in affordance is disabled in the demo |
| Role | anonymous |
| Preconditions | Fresh seed; `/sign-in`. |
| Test data | — |
| Steps | 1. Locate `sign-in.button.sign-in-with-eid-unavailable-in-demo`. 2. Attempt to activate it (click / keyboard). 3. Compare against `sign-in.button.sign-in-to-my-workspace`. |
| Expected result | The eID button carries the label "Sign in with eID — unavailable in demo", is rendered disabled (greyed, `disabled` attribute, not focusable focus target), and clicking it performs no navigation and sends no request. The primary submit button stays enabled. |
| Priority | P2 |

### E2E-SIGNIN-06 — Empty credentials are refused like a wrong password
| Field | Content |
|---|---|
| ID | E2E-SIGNIN-06 |
| Title | Submitting the sign-in form with no input shows the same generic error |
| Role | anonymous |
| Preconditions | Fresh seed; `/sign-in`; both fields empty. |
| Test data | username `""`, password `""`. |
| Steps | 1. Leave `sign-in.input.username` and `sign-in.input.password` empty. 2. Click `sign-in.button.sign-in-to-my-workspace`. |
| Expected result | Same error surface as E2E-SIGNIN-03 (banner "Sign-in failed — username and password did not match.", `REF AUTH-401`); no field is singled out; `POST /api/auth/login` returns `401 AUTH_INVALID`. |
| Priority | P2 |

---

## 2. Access control

Server guards: `require_role` on every admin route, owner scoping (`_owned_or_admin`) on
applicant dossiers and documents (`backend/src/main.py`), both implementing NFR-1 / AC-3.4.

### E2E-ACCESS-01 — Anonymous visit to a guarded applicant route redirects to sign-in
| Field | Content |
|---|---|
| ID | E2E-ACCESS-01 |
| Title | No session means no applicant workspace |
| Role | anonymous |
| Preconditions | Fresh seed; no session. |
| Test data | URL `/applicant-applications`. |
| Steps | 1. Navigate directly to `/applicant-applications`. |
| Expected result | The app briefly renders "Loading workspace…" then redirects to `/sign-in`; no dossier data is rendered; `GET /api/applications` was not called with a token, and a direct call returns `401 AUTH_REQUIRED`. |
| Priority | P1 |

### E2E-ACCESS-02 — Anonymous visit to a guarded admin route redirects to sign-in
| Field | Content |
|---|---|
| ID | E2E-ACCESS-02 |
| Title | No session means no review queue |
| Role | anonymous |
| Preconditions | Fresh seed; no session. |
| Test data | URLs `/admin-dashboard`, `/admin-rules-settings`, `/admin-application-detail`. |
| Steps | 1. Navigate to `/admin-dashboard`. 2. Navigate to `/admin-rules-settings`. 3. Navigate to `/admin-application-detail`. |
| Expected result | Each visit lands on `/sign-in`; the review queue never renders; `GET /api/admin/queue` without a token returns `401`. |
| Priority | P1 |

### E2E-ACCESS-03 — Applicant is refused the admin dashboard and rules settings in the UI
| Field | Content |
|---|---|
| ID | E2E-ACCESS-03 |
| Title | An applicant cannot open admin screens even by typing the URL |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`. |
| Test data | URLs `/admin-dashboard`, `/admin-rules-settings`, `/admin-application-detail?id=1`. |
| Steps | 1. From `/applicant-applications`, type `/admin-dashboard` in the address bar. 2. Repeat with `/admin-rules-settings`. 3. Repeat with `/admin-application-detail?id=1`. |
| Expected result | Every attempt redirects to `/applicant-applications`; no admin nav, count cards or rule editor ever renders; the shell stays the applicant shell (`applicant-applications.link.brand`). The underlying calls return `403`: `GET /api/admin/queue`, `GET /api/admin/rules`, `GET /api/admin/applications`. |
| Priority | P1 |

### E2E-ACCESS-04 — Admin is refused the applicant screens in the UI
| Field | Content |
|---|---|
| ID | E2E-ACCESS-04 |
| Title | An admin cannot open applicant screens |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`. |
| Test data | URLs `/applicant-applications`, `/applicant-application-form`, `/applicant-application-detail?id=2`. |
| Steps | 1. From `/admin-dashboard`, navigate to each URL above. |
| Expected result | Each attempt redirects to `/admin-dashboard`; no applicant shell renders; `GET /api/applications` with the admin token returns `403` (`Requires role: applicant.`). |
| Priority | P2 |

### E2E-ACCESS-05 — API refuses anonymous requests with 401
| Field | Content |
|---|---|
| ID | E2E-ACCESS-05 |
| Title | Every protected endpoint rejects a missing token |
| Role | anonymous |
| Preconditions | Fresh seed; no token. |
| Test data | `GET /api/applications`, `GET /api/applications/2`, `GET /api/admin/queue`, `GET /api/admin/rules`, `POST /api/admin/applications/4/decision`. |
| Steps | 1. Call each endpoint with no `Authorization` header. 2. Repeat once with `Authorization: Bearer not-a-real-token`. |
| Expected result | Every call returns `401` with body `{"error": {"code": "AUTH_REQUIRED" or "AUTH_INVALID", "status": 401, …}}` and no dossier data. Both the missing and the invalid token cases are refused. |
| Priority | P1 |

### E2E-ACCESS-06 — API refuses an applicant on admin endpoints with 403
| Field | Content |
|---|---|
| ID | E2E-ACCESS-06 |
| Title | The server enforces the role, not just the hidden link |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; token for `anna.schmidt`. |
| Test data | `GET /api/admin/queue`, `GET /api/admin/applications`, `GET /api/admin/rules`, `POST /api/admin/applications/4/rerun`, `POST /api/admin/rules/reset`. |
| Steps | 1. Call each endpoint with Anna's bearer token. |
| Expected result | Every call returns `403` with `error.code = "FORBIDDEN"`, `detail: "Requires role: admin."`, and an empty result — no queue counts, no rule rows, no re-run. The admin equivalent of the same calls returns `200`. |
| Priority | P1 |

### E2E-ACCESS-07 — Foreign dossier by id returns 403 on the API
| Field | Content |
|---|---|
| ID | E2E-ACCESS-07 |
| Title | An applicant cannot read another applicant's dossier by id |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; Anna signed in; Lucas owns SG-2026-1847 (id 1), SG-2026-0995 (id 7), SG-2026-1046 (id 37) and four more. |
| Test data | Anna's token; target id `37` (`SG-2026-1046`, lucas.martin). |
| Steps | 1. `GET /api/applications/37` with Anna's token. 2. Open the UI URL `/applicant-application-detail?id=37` while signed in as Anna. |
| Expected result | Step 1 returns `403` `{"error": {"code": "FORBIDDEN", "message": "You do not have access to this resource."}}` and **no** fields of SG-2026-1046. Step 2 renders the error panel "We could not load this view" / "You do not have access to this resource." with `ERR FORBIDDEN · RETRY SAFE` — never the dossier. Anna's own `GET /api/applications/2` still returns `200`. |
| Priority | P1 |

### E2E-ACCESS-08 — Foreign dossier document download returns 403
| Field | Content |
|---|---|
| ID | E2E-ACCESS-08 |
| Title | Uploads are private to their applicant |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; Anna signed in; Lucas's dossier SG-2026-1046 has 4 seeded documents. |
| Test data | Anna's token; `GET /api/applications/37/documents/<document id>`. |
| Steps | 1. As `lucas.martin`, `GET /api/applications/37` and read `documents[0].id`. 2. As `anna.schmidt`, request that document URL. 3. Request one of Anna's own documents (`GET /api/applications/2` → `documents[0].id`) with Anna's token. |
| Expected result | Step 2 returns `403 FORBIDDEN` with no PDF bytes. Step 3 returns `200` with `Content-Type: application/pdf` and the seeded placeholder payload. Anonymous requests to either URL return `401`. |
| Priority | P1 |

---

## 3. My applications — `/applicant-applications`

Screen ids: `applicant-applications.link.brand`, `…link.my-applications`,
`…link.new-application`, `…link.i-want-to-start-a-new-application`,
`…link.view-conditions`, `…link.sign-out`,
`…link.i-want-to-create-my-first-application` (empty state),
`…button.i-want-to-try-loading-again` (loading/error alternates).
Row ids exist only in the mobile card layout: `…link.sg-2026-1042-approved-sonnenweg-14-10115`,
`…link.sg-2026-1038-conditional-lagerhalle-ost`, `…link.sg-2026-1031-submitted-gartenstr-7-9-6-k`,
`…link.sg-2026-1024-rejected-mauerpark-3-15-2-k`; other rows generate
`…link.<reference>-<status>`. The desktop table rows are links **without** `data-testid` — use
the row's `Open` link or the reference text (see Known deviations D-9).

### E2E-APPS-01 — List shows only the signed-in applicant's own dossiers
| Field | Content |
|---|---|
| ID | E2E-APPS-01 |
| Title | My applications lists only my dossiers with a state summary |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-applications`. |
| Test data | Anna's 10 references; expected summary `10 requests · 2 approved · 2 conditional · 5 in review · 1 rejected`. |
| Steps | 1. Read the intro line under the H1. 2. Read the `role="note"` summary line. 3. Inspect every row of the "Applications table" section. 4. Repeat steps 1–3 signed in as `lucas.martin`. |
| Expected result | Step 2 shows exactly "10 requests · 2 approved · 2 conditional · 5 in review · 1 rejected. Select a row to open its dossier." Step 3 shows only Anna's 10 references with statuses matching the dataset table and no reference belonging to `lucas.martin` (`SG-2026-1847`, `-0995`, `-1046`, `-0860`, `-0890`, `-0927`, `-0969`). Step 4 shows Lucas's 7 references and the summary "7 requests · 3 approved · 2 conditional · 1 in review · 1 rejected". `GET /api/applications` returns `total` 10 / 7 respectively. |
| Priority | P1 |

### E2E-APPS-02 — Conditions banner links to the right conditional dossier
| Field | Content |
|---|---|
| ID | E2E-APPS-02 |
| Title | The conditions banner deep-links to the conditional dossier it names |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-applications`. Anna has two conditional dossiers (SG-2026-1038, SG-2026-0920); the banner names the first in list order, SG-2026-1038. |
| Test data | Banner dossier `SG-2026-1038` (id 3), 2 conditions. |
| Steps | 1. Read the banner above the table (flag icon, bold reference, due date). 2. Click `applicant-applications.link.view-conditions`. |
| Expected result | Step 1: the banner reads "SG-2026-1038 approved with conditions — upload the required proof by <sla deadline, e.g. 2026-11-22> to keep the decision." Step 2: URL `/applicant-application-detail?id=3` and the page shows the same reference with headings "Your connection is approved with conditions" and "Conditions to keep your approval". |
| Priority | P1 |

### E2E-APPS-03 — Opening a dossier from the list
| Field | Content |
|---|---|
| ID | E2E-APPS-03 |
| Title | A row opens the dossier detail for that reference |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-applications`. |
| Test data | Desktop: the `Open` link on the `SG-2026-1042` row. Mobile (≤ 767 px, 390×844): `applicant-applications.link.sg-2026-1042-approved-sonnenweg-14-10115`. |
| Steps | 1. Click the row action for `SG-2026-1042`. 2. On the detail page read the reference line and the status badge. 3. Click `applicant-application-detail.link.back-to-my-applications`. |
| Expected result | Step 2: URL `/applicant-application-detail?id=2`; line "REF SG-2026-1042 · SUBMITTED … · DECIDED …"; badge `APPROVED`; H1 "Rooftop solar 9.8 kWp — Sonnenweg 14, Berlin". Step 3 returns to the list with all 10 rows. |
| Priority | P1 |

### E2E-APPS-04 — Empty state for an applicant with no dossiers
| Field | Content |
|---|---|
| ID | E2E-APPS-04 |
| Title | An applicant with no dossiers sees the empty state with a start action |
| Role | applicant (an account with zero dossiers) |
| Preconditions | A signed-in applicant whose `GET /api/applications` returns `total: 0`. The seed creates none: all six applicants own dossiers and the app has no sign-up endpoint, so this state is reachable only by deleting that user's rows or by seeding a new applicant. Seeded behaviour otherwise unchanged. |
| Test data | Any applicant username with 0 dossiers (e.g. a temporarily emptied `s.dupont`). |
| Steps | 1. Sign in as that applicant. 2. Open `/applicant-applications`. 3. Click `applicant-applications.link.i-want-to-create-my-first-application`. |
| Expected result | Step 2: `EmptyState` card titled "No applications yet" with the 10-minute explainer and the CTA "I want to create my first application" (`…link.i-want-to-create-my-first-application`); no table, no conditions banner. Step 3 navigates to `/applicant-application-form`. |
| Priority | P2 |

### E2E-APPS-05 — List error state offers a retry
| Field | Content |
|---|---|
| ID | E2E-APPS-05 |
| Title | A failed list fetch shows the error panel with a retry |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Signed in as `anna.schmidt`; simulate the API being unavailable (stop the API, or block `**/api/applications` in the browser devtools' request blocking). |
| Test data | Blocked URL `GET /api/applications`. |
| Steps | 1. Open `/applicant-applications` with the request blocked. 2. Read the panel. 3. Unblock the request and click "Try loading again". |
| Expected result | Step 2: panel "We could not load this view" / "Failed to fetch" with `ERR NETWORK · RETRY SAFE` and a "Try loading again" button; the shell, H1 and the "I want to start a new application" CTA stay usable. Step 3: the 10 rows render. |
| Priority | P2 |

### E2E-APPS-06 — Mobile card layout, row ids and sign-out
| Field | Content |
|---|---|
| ID | E2E-APPS-06 |
| Title | Narrow viewport shows the card list with stable row ids and a working sign-out |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; viewport 390 × 844 (mobile). |
| Test data | Row ids `…link.sg-2026-1042-approved-sonnenweg-14-10115`, `…link.sg-2026-1038-conditional-lagerhalle-ost`, `…link.sg-2026-1031-submitted-gartenstr-7-9-6-k`, `…link.sg-2026-1024-rejected-mauerpark-3-15-2-k`. |
| Steps | 1. Open `/applicant-applications`. 2. Confirm the desktop table is hidden and the card list is visible. 3. Click the `SG-2026-1042` card. 4. Return to the list and click `applicant-applications.link.sign-out`. |
| Expected result | Step 2: 10 cards, each with reference, badge, address · kWp, decision label and "Submitted …". Step 3: opens `?id=2`. Step 4: signs out and navigates to `/sign-in`; the stored token is cleared (reloading a guarded URL redirects to `/sign-in`). |
| Priority | P3 |

---

## 4. New application — `/applicant-application-form`

Screen ids: form `applicant-application-form.form.grid-connection-application`
(error variant `…form.grid-connection-application-with-errors`),
`…select.country`, `…input.grid-operator`, `…input.full-name`, `…input.email`,
`…input.installation-address`, `…input.postcode`, `…input.city`,
`…input.peak-capacity-kwp`, `…input.inverter-capacity-kva`, `…input.roof-site-area-m`,
`…input.planned-commissioning-iso`, `…input.surplus-feed-in-12-4-kwp`, `…input.full-feed-in`,
`…input.self-consumption-only`,
`…input.i-consent-to-solargrid-eu-processing-my`,
`…button.i-want-to-submit-my-grid-connection-appl`, `…link.save-draft`,
`…link.back-to-my-applications`. Document rows are file inputs labelled by their required document.

Baseline form values after load: country `Germany (DE)`, grid operator `Stromnetz Berlin`,
full name `Anna Schmidt`, email `anna.schmidt@example.eu`, peak `9.6`, inverter `8.0`,
roof area `48`, commissioning = today + 30 days, feed-in `Surplus feed-in`, consent unticked,
0 of 4 documents.

### E2E-FORM-01 — Required-field validation on an empty submit
| Field | Content |
|---|---|
| ID | E2E-FORM-01 |
| Title | An incomplete form is refused with per-field errors, never submitted |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-application-form`. |
| Test data | Address, postcode and city left empty; consent unticked; no documents uploaded; peak `200`. |
| Steps | 1. Clear `input.installation-address`, `input.postcode`, `input.city`. 2. Set `input.peak-capacity-kwp` to `200`. 3. Leave the four document rows without files and consent unticked. 4. Click `button.i-want-to-submit-my-grid-connection-appl`. |
| Expected result | No navigation and no `POST /api/applications`. A banner (`role="alert"`) reads "Application could not be submitted — 7 fields need attention." and the per-field alerts read: "Enter the installation address.", "Enter the postcode.", "Enter the city.", "Enter 0.5 – 135.0 kWp. 200 kWp is outside the residential rooftop range.", "Choose a date after today (…)", "Attach every required document for Germany: Proof of ownership, Site plan, Inverter datasheet, Operator notification (DE-02).", "Consent is required — tick the box so we may legally review your application." The sidebar checklist shows "0 of 4 complete" and every document marked "— missing, blocks submit". |
| Priority | P1 |

### E2E-FORM-02 — Email and field-length validation
| Field | Content |
|---|---|
| ID | E2E-FORM-02 |
| Title | Malformed email and too-short fields are refused with field errors |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-application-form`. |
| Test data | email `anna` (no `@`/`.`), postcode `10` (2 chars), all other fields valid, documents uploaded, consent ticked. |
| Steps | 1. Fill address `Musterstraße 14`, city `Berlin`. 2. Set `input.email` to `anna` and `input.postcode` to `10`. 3. Upload a PDF to all 4 document rows and tick consent. 4. Submit. 5. Repeat with email `anna.schmidt@example.eu` and postcode `10115` (control run, expect success). |
| Expected result | Step 4: banner "Application could not be submitted — 2 fields need attention." with "Enter a valid email, e.g. anna.schmidt@example.eu." and "Enter the postcode." — no request is sent. The API contract gives the same verdict for direct calls: `422` with `fields.postcode = "String should have at least 3 characters"` / `fields.email = "value is not a valid email address…"`. Step 5 submits and lands on the new dossier's detail page. |
| Priority | P2 |

### E2E-FORM-03 — Peak-capacity range validation
| Field | Content |
|---|---|
| ID | E2E-FORM-03 |
| Title | Capacity outside 0.5 – 135.0 kWp is refused |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in; form otherwise complete (address, postcode, city, 4 documents, consent). |
| Test data | peak `200` and then `0.1`; inverter `8.0`. |
| Steps | 1. Set `input.peak-capacity-kwp` to `200` and submit. 2. Set it to `0.1` and submit. 3. Read the hint under the field. |
| Expected result | Both submits are refused in the browser with "Enter 0.5 – 135.0 kWp. <value> kWp is outside the residential rooftop range." Step 3 hint: "Allowed 0.5 – 135.0 kWp. Clean cases up to 10.8 kWp can auto-approve." Direct `POST /api/applications` with `peak_capacity_kwp: 200` returns `422 VALIDATION`. |
| Priority | P1 |

### E2E-FORM-04 — Commissioning-date validation
| Field | Content |
|---|---|
| ID | E2E-FORM-04 |
| Title | A commissioning date in the past is refused |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in; form otherwise complete. |
| Test data | `input.planned-commissioning-iso` = `2020-01-01`, then today's date, then today + 30 days. |
| Steps | 1. Set the date to `2020-01-01` and submit. 2. Set it to today's date (seed day) and submit. 3. Set it to today + 30 days and submit. |
| Expected result | Steps 1 and 2 refused with "Choose a date after today (<seed day>)." and the field marked `aria-invalid`. Step 3 passes validation and submits. The API behaves identically: `422` with `fields.planned_commissioning = "Choose a date after today (…)."` for past/today. |
| Priority | P1 |

### E2E-FORM-05 — Country switch re-renders the required-documents checklist
| Field | Content |
|---|---|
| ID | E2E-FORM-05 |
| Title | Changing country swaps the national rule and the document matrix without losing valid input |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in; `/applicant-application-form`; keep `9.6 / 8.0 / 48` and the typed address. |
| Test data | Country `Germany (DE)` → `Spain (ES)` → `France (FR)` → `Netherlands (NL)`; expected operators `Stromnetz Berlin`, `i-DE Redes Eléctricas`, `Enedis ARA`, `Stedin`. |
| Steps | 1. Note the checklist ("Required documents · Germany", 4 rows: Proof of ownership, Site plan, Inverter datasheet, Operator notification (DE-02)). 2. Select `Spain (ES)` in `select.country`. 3. Read the checklist and `input.grid-operator`. 4. Select `France (FR)` and then `Netherlands (NL)`, reading the checklist each time. 5. Return to `Germany (DE)` and check the address/capacity values. |
| Expected result | Each switch replaces the national rule and the 4-row checklist from `requiredDocuments()`: DE → `…(DE-02)`, ES → `Ridge setback plan (ES-01)`, FR → `Consuel attestation (FR-01)`, NL → `Voltage-rise study (NL-01)`; the grid operator field updates to the values above; the header reads "Required documents · <country>", the counter resets to "0 of 4 complete" (no files survive a switch) and the address/capacity inputs keep their values. `GET /api/meta` supplies the same matrix. |
| Priority | P1 |

### E2E-FORM-06 — Submission without GDPR consent is refused
| Field | Content |
|---|---|
| ID | E2E-FORM-06 |
| Title | Consent is mandatory and blocks the submission |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in; form complete with all 4 documents uploaded and a valid future date. |
| Test data | `input.i-consent-to-solargrid-eu-processing-my` unticked. |
| Steps | 1. Fill address `Musterstraße 14`, postcode `10115`, city `Berlin`, peak `9.8`, inverter `8.0`. 2. Upload a PDF for each required document. 3. Leave consent unticked and submit. 4. Tick consent and submit. |
| Expected result | Step 3: banner "Application could not be submitted — 1 field needs attention." with "Consent is required — tick the box so we may legally review your application."; no request sent; the consent section border turns error-coloured. Step 4: the application is created (`POST /api/applications` → `201`) and the consent timestamp is stored. A direct API call with `consent: false` returns `422` with `fields.consent`. |
| Priority | P1 |

### E2E-FORM-07 — Clean ≤ 10.8 kWp submission auto-approves with the AI attribution
| Field | Content |
|---|---|
| ID | E2E-FORM-07 |
| Title | The hero path: a clean 9.8 kWp dossier is approved by the AI agent |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-application-form`. |
| Test data | Country DE, address `Musterstraße 14`, postcode `10115`, city `Berlin`, peak `9.8`, inverter `8.0`, roof area `48`, commissioning today + 30 days, 4 PDFs uploaded, consent ticked. |
| Steps | 1. Fill the values above. 2. Upload a PDF into each of the 4 document rows; confirm the badge reads "4 of 4 ready" and the sidebar "4 of 4 complete / 100%". 3. Tick the consent box. 4. Click `button.i-want-to-submit-my-grid-connection-appl`. 5. On the detail page read the badges and the status block. |
| Expected result | Step 5: URL `/applicant-application-detail?id=<new id>`; badge `APPROVED`; the attribution line reads exactly **"Approved – decided by AI agent"**; the decision block reads "Your connection is approved" / "Approved – decided by AI agent on <seed day>."; the timeline shows "Submitted by anna.schmidt", "AI rule run · draft: approved", "Decision: approved — ai". `POST /api/applications` returns `201` with `status: "APPROVED"`, `decided_by: "ai"`, `ai.recommendation: "APPROVED"`; `GET /api/applications` for Anna now includes the dossier and `decision_label.title = "Approved – decided by AI agent"`. |
| Priority | P1 |

### E2E-FORM-08 — 12.4 kWp submission stays SUBMITTED with a drafted recommendation
| Field | Content |
|---|---|
| ID | E2E-FORM-08 |
| Title | Above the ceiling the AI only drafts; a human must decide |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in; form opened fresh (state from E2E-FORM-07 must not be reused). |
| Test data | Country DE, address `Musterstraße 14`, postcode `10115`, city `Berlin`, peak `12.4`, inverter `10.0`, roof area `58`, commissioning today + 30 days, 4 PDFs, consent ticked. |
| Steps | 1. Fill the values above and upload all 4 PDFs. 2. Tick consent and submit. 3. On the detail page read the status badge, the attribution line and the timeline. 4. As `admin`, open the same dossier from the queue and read the AI draft panel. |
| Expected result | Step 3: badge `SUBMITTED` ("In review"), attribution "Grid staff · Awaiting a decision", decision block "Your application is in review"; timeline shows the AI rule run as a draft only, e.g. "AI rule run · draft: approved with conditions — 0 blocking · 0 review · deterministic". Step 4: the AI panel recommends "Approve with conditions" with the EU-01 note "12.40 kWp is under the 30.0 kWp study-free peak, but above the 10.8 kWp automatic-approval ceiling; export may be capped at 8.68 kVA." and the condition "Export capped at 8.68 kVA (70% of peak) between 11:00 and 15:00…". API: `201` with `status: "SUBMITTED"`, `decided_by: null`, `ai.recommendation: "APPROVED_WITH_CONDITIONS"`. |
| Priority | P1 |

### E2E-FORM-09 — Blocking 33 kWp submission stays SUBMITTED — the AI never rejects
| Field | Content |
|---|---|
| ID | E2E-FORM-09 |
| Title | A blocking rule produces a drafted refusal recommendation, not a rejection |
| Role | applicant → admin |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; form opened fresh. |
| Test data | Country DE, peak `33.0`, inverter `30.0`, roof area `260`, address `Grenzweg 1`, postcode `10115`, city `Berlin`, 4 PDFs, consent ticked, commissioning today + 30 days. |
| Steps | 1. Fill and submit as above. 2. As `anna.schmidt`, read the new dossier's status. 3. As `admin`, open the dossier, read the EU-01 result row and the AI draft headline. |
| Expected result | Step 2: badge `SUBMITTED` — **not** `REJECTED`; attribution "Grid staff · Awaiting a decision". Step 3: rule row `EU-01 — Peak power without grid study · FAIL`, severity `BLOCKING`, "33.00 kWp exceeds the 30.0 kWp study-free peak; a DSO study is required.", legal ref `EU 2016/631 Art. 13 — not legally verified`; the AI draft reads "Recommended: Reject" with the summary "Draft recommendation: do not connect yet. 1 blocking rule remain open, so this dossier needs a human decision."…" and the caption "Draft only — the admin decides." API: `201`, `status: "SUBMITTED"`, `decided_by: null`, `ai.recommendation: "REJECTED"`. |
| Priority | P1 |

### E2E-FORM-10 — Save draft returns to My applications
| Field | Content |
|---|---|
| ID | E2E-FORM-10 |
| Title | Leaving the form with "Save draft" returns to the list without submitting |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in; `/applicant-application-form`; note the current count on My applications (10). |
| Test data | No submission; arbitrary typed address. |
| Steps | 1. Type `Testweg 1` in `input.installation-address`. 2. Click `applicant-application-form.link.save-draft`. 3. Reopen `/applicant-applications`. |
| Expected result | Step 2 navigates to `/applicant-applications` and no `POST /api/applications` is sent. Step 3 still shows 10 applications (the count is unchanged) and no new reference exists. Note: no draft is persisted server-side — the label is a navigation-only affordance (see D-10). |
| Priority | P3 |


---

## 5. Application detail — `/applicant-application-detail`

The applicant dossier view is opened as `/applicant-application-detail?id=<dossier id>`.
Screen ids: `applicant-application-detail.link.back-to-my-applications`,
`…link.i-want-to-see-all-my-applications`, `…button.download-decision-letter-pdf`,
`…link.i-want-to-see-how-to-book-the-meter`, `…button.i-want-to-upload-proof-for-a-condition`,
`…link.start-a-corrected-application`, `…link.i-want-to-correct-and-resubmit`,
`…link.i-want-to-start-a-new-application`, `…link.privacy-notice`,
`…button.i-want-to-review-the-approval-example` (error state). The applicant payload
deliberately contains **no** `ai`, `ai.recommendation`, rule results or severity tiers (PD-5).

### E2E-DETAIL-01 — Status, attribution and timeline for an auto-approved dossier
| Field | Content |
|---|---|
| ID | E2E-DETAIL-01 |
| Title | Anna's clean dossier shows the AI attribution and its audit steps |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; SG-2026-1042 (id 2) is APPROVED by the AI. |
| Test data | `/applicant-application-detail?id=2`, 9.8 kWp / 8.0 kVA, Berlin. |
| Steps | 1. Open the URL. 2. Read the reference line, H1 and badge row. 3. Read the "Your connection is approved" card. 4. Read the "What happens next" list. |
| Expected result | Step 2: "REF SG-2026-1042 · SUBMITTED <date> · DECIDED <date>"; H1 "Rooftop solar 9.8 kWp — Sonnenweg 14, Berlin"; badges `APPROVED` and "AI agent · Approved – decided by AI agent". Step 3: heading "Your connection is approved", sub-line "Approved – decided by AI agent on <decided date>.", Capacity `9.8 kWp / 8 kVA`, Site `10115 Berlin`, SLA deadline `submitted + 14 d`. Step 4: "Submitted by anna.schmidt", "AI rule run · draft: approved", "Decision: approved — ai" — no rule results or severities anywhere. |
| Priority | P1 |

### E2E-DETAIL-02 — Applicant view hides AI internals (UI and API)
| Field | Content |
|---|---|
| ID | E2E-DETAIL-02 |
| Title | No recommendation, rule result or severity is exposed to the applicant |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; dossiers in every state available (id 2 approved, 3 conditional, 4 submitted, 5 rejected). |
| Test data | Anna's token; `GET /api/applications`, `GET /api/applications/{2,3,4,5}`. |
| Steps | 1. Open each of the four dossiers. 2. Search the rendered text for `EU-01`, `DE-02`, `FR-01`, `ES-01`, `NL-01`, `BLOCKING`, `REVIEW`, `CONDITION`, `WARNING`, "Recommended:", "confidence". 3. Inspect the JSON from `GET /api/applications/2` with Anna's token. |
| Expected result | No rule code used as a *result* appears (the static shell spine "RULESET EU-01 · DE-02 · FR-01 · ES-01 · NL-01" and the footer note are chrome, not results), no severity tier, no "Recommended:", no confidence value. The JSON has no `ai` key and none of `ai.results`, `ai.severity`, `ai.confidence`; only `decided_by_ai` and the plain-language `decision_label` are present. The admin equivalent (`GET /api/applications/2` with the admin token) *does* include `ai` with `results`. |
| Priority | P1 |

### E2E-DETAIL-03 — Conditions are listed for an approved-with-conditions dossier
| Field | Content |
|---|---|
| ID | E2E-DETAIL-03 |
| Title | Conditions from the reviewer are shown to the applicant, item by item |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; SG-2026-1038 (id 3) is APPROVED_WITH_CONDITIONS with 2 conditions. |
| Test data | Conditions text: "1. File the inverter grid certificate (EN 50549).\n2. Cap export at 19.60 kVA until the feeder study lands." |
| Steps | 1. Open `/applicant-application-detail?id=3`. 2. Read the decision card and the "Action required" band. 3. Read the numbered condition rows. 4. Click `applicant-application-detail.button.i-want-to-upload-proof-for-a-condition`. |
| Expected result | Step 2: heading "Your connection is approved with conditions"; band "Action required before <sla deadline>". Step 3: both conditions as numbered rows with `DUE <sla deadline>` and the "Not legally verified." note. Step 4: navigates to `/applicant-applications` (the current upload affordance). The API payload for id 3 (applicant token) contains `conditions_text` with both lines. |
| Priority | P1 |

### E2E-DETAIL-04 — Rejection reason and the fix list
| Field | Content |
|---|---|
| ID | E2E-DETAIL-04 |
| Title | A rejected dossier explains why and what to fix |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; SG-2026-1024 (id 5) is REJECTED by `admin`. |
| Test data | Reason: "The inverter exceeds the per-phase limit at connection point M-1042 (rule DE-02) and the roof plan shows 18 m² of shading that was not declared…". |
| Steps | 1. Open `/applicant-application-detail?id=5`. 2. Read the decision card. 3. Read the "Reason from your reviewer" blockquote. 4. Read "What to fix before you resubmit". |
| Expected result | Step 2: badge `REJECTED`, heading "This application was not approved", sub-line "Decided by the grid review team on <date>." Step 3: the reason quoted verbatim with footer "— admin · <date>". Step 4: the decision rationale ("Blocking rule stands: no compliant certificate on file.") and the CTA `applicant-application-detail.link.start-a-corrected-application`. `GET /api/applications/5` also returns `rejection_reason` and `decided_by_ai: false`. |
| Priority | P1 |

### E2E-DETAIL-05 — Decision-letter PDF download
| Field | Content |
|---|---|
| ID | E2E-DETAIL-05 |
| Title | The applicant can download the decision letter |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-application-detail?id=2`. |
| Test data | `applicant-application-detail.button.download-decision-letter-pdf`. |
| Steps | 1. Click the button. 2. Observe the browser (download / new tab / no reaction) and the network panel. |
| Expected result | A PDF decision letter is produced (download or opened document) containing the reference, the status, the decision date and the "not legally verified" disclaimer. **Current build:** the click produces no navigation, no download and no network call, and there is no decision-letter endpoint — `GET /api/applications/2/decision-letter` and `GET /api/admin/applications/2/decision-letter` both return `404`. Recorded as **D-1**. |
| Priority | P1 |

### E2E-DETAIL-06 — Correct-and-resubmit path
| Field | Content |
|---|---|
| ID | E2E-DETAIL-06 |
| Title | A rejected applicant can start a corrected application from the reason |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; `/applicant-application-detail?id=5`. |
| Test data | Ground truth: corrected capacity 12.5 kWp, corrected documents. |
| Steps | 1. Click `applicant-application-detail.link.start-a-corrected-application`. 2. Inspect the form. 3. Repeat from the footer link `applicant-application-detail.link.i-want-to-correct-and-resubmit`. 4. Submit a corrected dossier (peak `12.5`, inverter `11.5`, 4 PDFs, consent, future date). |
| Expected result | Steps 1 and 3 open `/applicant-application-form`. Step 2: the form opens **blank** — the rejected dossier's address and capacity are not carried over (recorded as **D-6**; the case documents the shipped behaviour). Step 4 creates a new dossier (a new `SG-2026-xxxx` reference appears in My applications) while SG-2026-1024 stays `REJECTED`; the new dossier is `SUBMITTED` with a drafted recommendation. |
| Priority | P2 |

### E2E-DETAIL-07 — Required-documents matrix on a completed dossier
| Field | Content |
|---|---|
| ID | E2E-DETAIL-07 |
| Title | The dossier lists the documents that were required for its country |
| Role | applicant (`anna.schmidt`) and admin |
| Preconditions | Fresh seed; SG-2026-1024 (DE) intentionally lacks "Operator notification (DE-02)"; SG-2026-1042 (DE) has all 4. |
| Test data | `requiredDocuments("DE")` = Proof of ownership, Site plan, Inverter datasheet, Operator notification (DE-02). |
| Steps | 1. As Anna open id 5 and read the "Documents" row of "What you applied for". 2. As `admin` open `/admin-application-detail?id=5` and read the Evidence list and its warning. 3. Compare with id 2 (complete dossier). |
| Expected result | Step 1: the applicant row lists exactly the files on file (Grundbuchauszug.pdf, Lageplan_12kWp.pdf, Inverter_Datasheet.pdf) — the applicant view shows no "missing" warning. Step 2: the admin Evidence block lists the same 3 files and shows "Missing: Operator notification (DE-02)" plus the rule row `[DOC] Missing Operator notification (DE-02); grid compliance cannot be cleared without it.` (severity `BLOCKING`). Step 3: id 2 lists 4 files and no missing warning. |
| Priority | P2 |

### E2E-DETAIL-08 — In-review dossier and the no-id fallback
| Field | Content |
|---|---|
| ID | E2E-DETAIL-08 |
| Title | SUBMITTED dossiers read as in review; a bare URL opens a sensible dossier |
| Role | applicant (`anna.schmidt`) |
| Preconditions | Fresh seed; signed in as `anna.schmidt`; SG-2026-1031 (id 4) is SUBMITTED. |
| Test data | `/applicant-application-detail?id=4`, then `/applicant-application-detail` without an id. |
| Steps | 1. Open id 4. 2. Read the badge, attribution and decision heading. 3. Open the URL without `?id=`. |
| Expected result | Step 2: badge `SUBMITTED`; attribution "Grid staff · Awaiting a decision"; heading "Your application is in review"; sub-line "In review against the current rule set — deadline <sla deadline>." Step 3: the page opens Anna's conditional dossier SG-2026-1038 (id 3) — the most telling file — instead of an empty screen; H1 "Rooftop solar 28 kWp — Lagerhalle Ost, Berlin". |
| Priority | P2 |

---

## 6. Review queue — `/admin-dashboard`

Screen ids: `admin-dashboard.button.map`, `…button.list`, `…button.back-to-map`,
`…input.search-applications`, `…button.apply`, `…button.oldest-sla-first`,
status pills `…button.all-42`, `…button.submitted-18`, `…button.approved-11`,
`…button.with-conditions-7`, `…button.rejected-6`, `…button.6-overdue` (pill ids embed the
current count, so they change with the dataset),
`…button.prev`, `…button.next`, `…button.export-csv`, `…link.open`,
`…link.i-want-to-open-the-top-file`, `…link.i-want-to-triage-overdue-first`,
`…button.i-want-to-see-the-full-list`, `…button.i-want-to-reload-the-queue`,
`…button.use-cached-copy`, `…button.i-want-to-retry-the-live-map`,
`…button.i-want-to-work-from-the-list`, `…link.rules`, `…link.sign-out`,
`…link.review-queue`, `…link.open-review`, `…link.rules-settings`, `…link.solargrid-eu`.

Status pills and the `{n} overdue` pill filter in place while the Map view is active: the
markers, the "Grid map — N dossiers" counter and the Overdue card follow the selection, the view
stays Map and no `/api/admin/applications` list request fires. Apply, "Oldest SLA first", the
full-list link, the triage shortcut and "Back to map" stay list/map switches. A filter matching
nothing keeps the map canvas mounted with no pins and overlays `…status.no-dossier-matches`
("No dossier matches this filter").

### E2E-QUEUE-01 — Per-state counts in the header and the filter pills
| Field | Content |
|---|---|
| ID | E2E-QUEUE-01 |
| Title | The queue header and the status pills report the seeded counts |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-dashboard`. |
| Test data | ALL 42 · SUBMITTED 18 · APPROVED 11 · APPROVED_WITH_CONDITIONS 7 · REJECTED 6 · OVERDUE 6. |
| Steps | 1. Read the H1. 2. Read each status pill. 3. Read the Overdue card headline. 4. Compare with `GET /api/admin/queue → counts`. |
| Expected result | Step 1: "Review queue: 42 applications, 6 overdue". Step 2: pills "All · 42", "Submitted · 18", "Approved · 11", "With conditions · 7", "Rejected · 6", plus the red "6 overdue" pill. Step 3: "6 files past the 14-day SLA" with "Oldest: SG-2026-0915 from anna.schmidt waits 22 days in Munich. Clear these before new submissions." Step 4: identical numbers. |
| Priority | P1 |

### E2E-QUEUE-02 — Search by reference, applicant and town
| Field | Content |
|---|---|
| ID | E2E-QUEUE-02 |
| Title | Search narrows the queue by reference, applicant or town |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-dashboard`; Map view active. |
| Test data | `SG-2026-1042` (expects 1), `lucas.martin` (expects 7), `Berlin` (expects the Berlin dossiers), `zzzz-no-match` (expects 0). |
| Steps | 1. Type `SG-2026-1042` in `input.search-applications` and click `button.apply`. 2. Change the term to `lucas.martin`, click `button.apply`. 3. Change to `Berlin`, apply. 4. Change to `zzzz-no-match`, apply. 5. Clear the field and apply. |
| Expected result | Step 1: the List view opens with header "1 files — sorted by oldest SLA" and one row `SG-2026-1042 · 2026-11-14 · anna.schmidt · Berlin · DE · 9.8 kWp`. Step 2: 7 rows, all `lucas.martin`. Step 3: only Berlin rows. Step 4: the table shows "No application matches these filters." Step 5: back to 42 files. `GET /api/admin/applications?q=lucas.martin` returns `total: 7`. |
| Priority | P1 |

### E2E-QUEUE-03 — Oldest-SLA-first sort
| Field | Content |
|---|---|
| ID | E2E-QUEUE-03 |
| Title | "Oldest SLA first" surfaces the oldest submissions first |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; List view. |
| Test data | First page in ascending `submitted_at`: SG-2026-1024 (35 d), SG-2026-0920 (33 d), SG-2026-0860 (30 d), SG-2026-0890 (28 d), SG-2026-0878 (26 d), SG-2026-0871 (25 d), SG-2026-0883 (24 d), SG-2026-1038 (22 d). |
| Steps | 1. Click `admin-dashboard.button.oldest-sla-first`. 2. Read the table header and the first 8 reference cells. 3. Click the `Reference ⇅` column header and observe the re-sort. |
| Expected result | Step 1: header "42 files — sorted by oldest SLA"; the first 8 rows are exactly the references above in that order (server-side `sort=sla&dir=asc&page_size=8`). Step 3: header switches to sorted by `reference` with the direction toggling on repeat clicks, and the list is re-fetched. |
| Priority | P1 |

### E2E-QUEUE-04 — Map view: status-coloured clusters and legend
| Field | Content |
|---|---|
| ID | E2E-QUEUE-04 |
| Title | The map clusters 42 dossiers and colours them by state |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-dashboard`; Map view selected (`button.map` pressed). Tiles load from `tile.openstreetmap.org`. |
| Test data | 42 markers across DE/FR/ES/NL; legend tokens Submitted (chart-1), Approved (success), With conditions (accent), Rejected (error). |
| Steps | 1. Read the map card heading. 2. Read the legend. 3. Count the clusters at EU zoom (roughly 10 clusters) and click the cluster over Germany. 4. Zoom further into Berlin. |
| Expected result | Step 1: "Grid map — 42 dossiers" with the "live feed" chip. Step 2: the legend lists all four states plus "Cluster — zoom to split". Step 3: clusters split into individual coloured markers as you zoom. The map pans to fit all markers on load. Clusters/markers are Leaflet cluster objects (`.marker-cluster` / `.marker-pin`), not `data-testid`s. |
| Priority | P1 |

### E2E-QUEUE-05 — Map ⇄ list toggle
| Field | Content |
|---|---|
| ID | E2E-QUEUE-05 |
| Title | The view toggle switches between map, list and back |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-dashboard`. |
| Test data | View control `button.map` / `button.list`, plus `button.back-to-map`. |
| Steps | 1. Note that Map is active. 2. Click `button.list`. 3. Click `button.back-to-map`. 4. From the offline canvas, click `button.i-want-to-work-from-the-list`. |
| Expected result | Step 2: the list table appears, Map loses the pressed state; the map is hidden but still loaded. Step 3: the map returns with its clusters. Step 4: the list view opens from the cached-copy view. Filters and search survive the toggle. |
| Priority | P2 |

### E2E-QUEUE-06 — Open a dossier from a map popup
| Field | Content |
|---|---|
| ID | E2E-QUEUE-06 |
| Title | A marker popup links straight to the dossier |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; Map view. |
| Test data | Reference and kWp shown in the popup, e.g. `SG-2026-1015 · r.fernandez · Valencia · 16 kWp`. |
| Steps | 1. Click a cluster to split it. 2. Click an individual marker. 3. Read the popup. 4. Click "Open dossier →". |
| Expected result | Step 3: the popup shows the reference, "applicant · city · kWp" and the "Open dossier →" link. Step 4: navigates to `/admin-application-detail?id=<that dossier>` and the dossier H1 matches the reference/city from the popup (e.g. SG-2026-1015 → id 34, "SG-2026-1015 — … Valencia"). |
| Priority | P1 |

### E2E-QUEUE-07 — Tile-server failure falls back to canvas markers
| Field | Content |
|---|---|
| ID | E2E-QUEUE-07 |
| Title | Offline tiles never produce an error state |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; block `https://tile.openstreetmap.org/**` (devtools request blocking or a network sandbox). |
| Test data | Blocked host `tile.openstreetmap.org`. |
| Steps | 1. Open `/admin-dashboard` with tiles blocked. 2. Wait for tile errors. 3. Read the status line and the map background. |
| Expected result | After three failed tiles the status line "Tile server unreachable — markers are drawn on a plain background." appears; the map keeps rendering status-coloured markers on the plain surface; no error page. Clerk note: this is the *live-map* degradation; the separate cached-copy view is E2E-QUEUE-08. Evidence: `.sdlc/evidence/dev-map-06-tiles-fallback.png`. |
| Priority | P2 |

### E2E-QUEUE-08 — Offline / cached-copy state
| Field | Content |
|---|---|
| ID | E2E-QUEUE-08 |
| Title | A failed queue fetch offers the cached canvas and the queue stays triageable |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; the queue request fails (stop the API or block `**/api/admin/queue`). |
| Test data | Blocked URL `GET /api/admin/queue`. |
| Steps | 1. Open `/admin-dashboard` with the request blocked. 2. Read the map card. 3. Click `admin-dashboard.button.use-cached-copy`. 4. Read the cached view and the zone chart. 5. Click `button.i-want-to-retry-the-live-map` after unblocking the request. |
| Expected result | Step 2: "The review queue did not load", the error message, and the two actions `button.i-want-to-reload-the-queue` and `button.use-cached-copy`. Step 3–4: heading "Grid map — offline canvas" with the "cached" chip, the warning "Map tiles are offline — showing the cached canvas. Positions are approximate. The queue stays fully usable.", a schematic SVG by country zone, "CACHED 0 RECORDS · ACTIONS QUEUE AND SYNC LATER" and the buttons "I want to retry the live map" / "I want to work from the list". Header counts read 0 because no queue payload arrived. Step 5: returns to the live map (re-fetches). Evidence: `.sdlc/evidence/dev-offline-cached.png`. |
| Priority | P2 |

### E2E-QUEUE-09 — Server-side pagination with a status filter
| Field | Content |
|---|---|
| ID | E2E-QUEUE-09 |
| Title | Filter + pagination returns the correct server-side page |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; List view. |
| Test data | Filter `Submitted · 18`, page size 8 → 3 pages: 1–8, 9–16, 17–18. |
| Steps | 1. Click `admin-dashboard.button.submitted-18`. 2. Read the list header and the "SHOWING …" line. 3. Click `button.next`. 4. Click `button.next` again. 5. Click `button.prev`. 6. Apply the `Rejected · 6` filter. |
| Expected result | Step 1: List view opens with header "18 files · submitted — sorted by oldest SLA" and 8 rows. Step 2: "SHOWING 1–8 OF 18 · PAGE 1 OF 3", Prev disabled. Step 3: "SHOWING 9–16 OF 18 · PAGE 2 OF 3". Step 4: "SHOWING 17–18 OF 18 · PAGE 3 OF 3", Next disabled. Step 5: back to page 2. Step 6: "6 files · rejected — sorted by oldest SLA", one page, 6 rows (SG-2026-1024, -0890, -0871, -0955, -0890, -1022 in date order). The API calls carry `page`/`page_size`/`status`/`sort`/`dir`. |
| Priority | P1 |

### E2E-QUEUE-10 — CSV export of the current page
| Field | Content |
|---|---|
| ID | E2E-QUEUE-10 |
| Title | Export CSV downloads the rows currently displayed |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; List view; `Submitted · 18` filter applied, page 1. |
| Test data | expected filename `solargrid-queue.csv`; 8 data rows + header. |
| Steps | 1. Click `admin-dashboard.button.export-csv`. 2. Open the downloaded file. |
| Expected result | Step 1 downloads `solargrid-queue.csv`. Step 2: header `reference,applicant,city,country,status,kwp,submitted,sla_deadline` and exactly 8 data rows matching the visible page (client-side export of `list.items`, not the whole 42). |
| Priority | P2 |

### E2E-QUEUE-11 — Top-file deep link and the overdue triage shortcut
| Field | Content |
|---|---|
| ID | E2E-QUEUE-11 |
| Title | "Open the top file" and "Triage overdue first" land where they promise |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-dashboard`; Map view. |
| Test data | Next-in-queue first row `SG-2026-0915` (id 13); overdue set of 6. |
| Steps | 1. Read the "Next in queue" list. 2. Click `admin-dashboard.link.i-want-to-open-the-top-file`. 3. Go back to `/admin-dashboard` and click `admin-dashboard.link.i-want-to-triage-overdue-first`. 4. Read the resulting list. |
| Expected result | Step 1: three rows starting with SG-2026-0915 · Munich · 29.7 kWp (anna.schmidt, seed date). Step 2: opens `/admin-application-detail?id=13` with H1 "SG-2026-0915 — Apartment block roof, Munich". Step 3–4: List view, header "6 files — sorted by oldest SLA", 6 rows, every row carrying the red OVERDUE badge: SG-2026-0915, -0897, -0988, -0934, -1847, -0995. |
| Priority | P1 |

---

## 7. Dossier review — `/admin-application-detail`

Opened as `/admin-application-detail?id=<dossier id>`; without `?id=` it falls back to the
hero dossier SG-2026-1847. Screen ids: `…link.back-to-review-queue`,
`…link.return-to-review-queue`, `…button.re-run-rules`, `…button.re-run-draft`,
`…button.copy-rationale`, `…link.preview-applicant-view`,
`…form.outcome-approve-all-rules-satisfied-no-c`, `…input.approveall-rules-satisfied-no-conditions`,
`…input.approve-with-conditionsmatches-ai-draft`,
`…input.rejectblocking-rule-stands-explain-why`, `…input.conditions-visible-to-applicant`,
`…input.decision-rationale`, `…button.i-want-to-record-approve-with-conditions`,
`…button.approve`, `…button.reject`, `…button.i-want-to-revise-this-decision`,
`…button.download-decision-letter-pdf`, `…link.open-full-ledger-7-events`,
`…link.rules-settings`, `…button.i-want-to-retry-loading-the-dossier` (error state).
The "*Re-run draft*" and "*Re-run rules*" buttons both call `POST …/rerun`.

### E2E-DOSSIER-01 — Dossier header and the rule-evaluation panel
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-01 |
| Title | The reviewer sees the dossier facts and every rule result with citations |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; SG-2026-1847 (id 1, 12.4 kWp, FR, SUBMITTED, overdue). |
| Test data | 2 rules on a FR dossier: EU-01 (CONDITION, PASS WITH LIMIT, 12.40 kWp vs limit 30.0), FR-01 (WARNING, PASS NOTE, 38 kg/m² vs 45). |
| Steps | 1. Open `/admin-application-detail?id=1`. 2. Read the H1 and the meta line. 3. Read the "Application dossier" block and the Evidence list. 4. Read the "Rule evaluation" rows. |
| Expected result | Step 2: "SG-2026-1847 — Single-family rooftop, south 32°, Lyon", "Applicant lucas.martin · Submitted <date> · Lyon, FR · 14 rue des Artisans", badges `SUBMITTED`, `OVERDUE · 2 days`, `12.4 kWp / 10 kVA / 58 m²`. Step 3: consent date, site, system, commissioning 2026-12-20, grid operator Enedis ARA, 4 evidence files with "View" links. Step 4: header "Rule evaluation · 2 rules · engine v2.4"; EU-01 row severity `CONDITION` outcome `PASS WITH LIMIT` with "…12.40 kWp is under the 30.0 kWp study-free peak, but above the 10.8 kWp automatic-approval ceiling; export may be capped at 8.68 kVA." and "Legal ref: EU 2016/631 Art. 13 — **not legally verified**."; FR-01 row severity `WARNING` outcome `PASS, NOTE` with "Declared roof load 38 kg/m² fits the 45 kg/m² reserve." measured/limit line under each row. |
| Priority | P1 |

### E2E-DOSSIER-02 — AI draft panel and the streamed explanation
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-02 |
| Title | The deterministic draft is streamed but never changes the verdict |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=1`. |
| Test data | Draft `APPROVED_WITH_CONDITIONS`, condition "Export capped at 8.68 kVA (70% of peak) between 11:00 and 15:00…"; engine v2.4, conf 0.95. |
| Steps | 1. Read the "AI draft decision" panel header and body. 2. Watch the text finish streaming (one line per rule). 3. Read the caption under the body. 4. Compare the recommendation before and after the stream completes; check the badge in the header does not change. |
| Expected result | Step 1: chip "deterministic · temp 0", "engine v2.4 · conf 0.95", "Recommended: Approve with conditions", summary starting "SG-2026-1847: Draft recommendation: approve with conditions. …". Step 2: rule lines stream in via `GET /api/admin/applications/1/explanation` (SSE, closed by `[DONE]`). Step 3: "Draft only — the admin decides. Citations are not legally verified." Step 4: recommendation and `SUBMITTED` status unchanged by the stream; the explanation never writes back. |
| Priority | P1 |

### E2E-DOSSIER-03 — Re-run rules writes an audit entry
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-03 |
| Title | Re-running the rule check recomputes and logs it |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=1`; rule set at v14. |
| Test data | Expected audit line "Re-ran the AI rule check" with `APPROVED_WITH_CONDITIONS → APPROVED_WITH_CONDITIONS under the saved rule set · 0 blocking · 0 review`. |
| Steps | 1. Count the "Audit timeline" entries. 2. Click `admin-application-detail.button.re-run-rules`. 3. Read the new top timeline entry and the rule-panel timestamp. 4. Repeat with `button.re-run-draft`. |
| Expected result | Step 2–3: a new entry "Re-ran the AI rule check" with the before → after detail and actor `admin` at the top of the timeline; the rule panel timestamp and the AI panel `ran_at` refresh. Step 4 adds a second re-run entry. `POST /api/admin/applications/1/rerun` returns `200` with a refreshed `events` array and an unchanged or new `ai.recommendation`. |
| Priority | P1 |

### E2E-DOSSIER-04 — Re-run draft
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-04 |
| Title | "Re-run draft" refreshes the recommendation with the current rule set |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=9` (SG-2026-1014, 22 kWp, SUBMITTED) with the default rule set. |
| Test data | 22 kWp vs EU-01 limit 30 → draft `APPROVED_WITH_CONDITIONS`. |
| Steps | 1. Read the AI draft recommendation. 2. Click `admin-application-detail.button.re-run-draft`. 3. Read the refreshed recommendation and the new audit entry. |
| Expected result | Step 1: "Recommended: Approve with conditions" with the EU-01 export-cap condition. Step 3: recommendation unchanged under v14, a "Re-ran the AI rule check" entry added, and the EU-01 measured value still 22.00 kWp. |
| Priority | P2 |

### E2E-DOSSIER-05 — Copy rationale
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-05 |
| Title | Copy rationale puts the recommendation and summary on the clipboard |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=1`; clipboard permission granted. |
| Test data | Clipboard content `<recommendation>: <summary>`. |
| Steps | 1. Click `admin-application-detail.button.copy-rationale`. 2. Read the button label. 3. Paste into a text field. |
| Expected result | Step 2: the label changes to "Copied". Step 3: the clipboard holds `APPROVED_WITH_CONDITIONS: <ai.summary>` — the frozen deterministic summary, not the streamed text. If the clipboard API is denied, nothing is thrown and the comment is skipped. |
| Priority | P3 |

### E2E-DOSSIER-06 — Preview the applicant view
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-06 |
| Title | An admin can preview a dossier through the applicant's eyes |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=2` (already decided → decision card shown). |
| Test data | Decision card action `admin-application-detail.link.preview-applicant-view`. |
| Steps | 1. Move to the decided dossier (id 2) and click `link.preview-applicant-view`. 2. Observe the opened tab. |
| Expected result | A new tab opens on `/applicant-application-detail?id=2` rendering the **applicant** view (no rule results, no AI draft, attribution "Approved – decided by AI agent"). **Current build:** the popup opens but the admin route guard immediately bounces it back to `/admin-dashboard`, because an admin may not open applicant routes. Recorded as **D-2** (observed; screenshot `.sdlc/evidence/dev-preview-applicant-view.png`). |
| Priority | P2 |

### E2E-DOSSIER-07 — Approve a dossier
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-07 |
| Title | Approving a submission records the decision and locks the form |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=4` (SG-2026-1031, SUBMITTED). |
| Test data | Outcome `Approve`, rationale "All applicable rules satisfied on review; documents complete." |
| Steps | 1. Read the badge and the "Record decision" panel. 2. Click `admin-application-detail.button.approve`. 3. Read the resulting decision card. 4. As `anna.schmidt`, open `/applicant-application-detail?id=4`. |
| Expected result | Step 2–3: the decision form is replaced by "Decision recorded — Approve", "SG-2026-1031 · decided by admin on <date>", the rationale, and "Return to review queue" / "Preview applicant view" / "I want to revise this decision". Step 4: badge `APPROVED`, attribution "Grid staff · Reviewed by admin" (not the AI attribution). `POST …/decision` returned `200` with `status: "APPROVED"`, `decided_by: "admin"`. |
| Priority | P1 |

### E2E-DOSSIER-08 — Approve with conditions, visible to the applicant
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-08 |
| Title | Conditions entered by the reviewer reach the applicant verbatim |
| Role | admin → applicant |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=4` (SUBMITTED, 9.6 kWp DE). |
| Test data | Outcome `APPROVED_WITH_CONDITIONS`; conditions `1. File the inverter grid certificate (EN 50549).` / `2. Cap export at 8.00 kVA until the feeder study lands.`; rationale "Export cap keeps the feeder inside limits." |
| Steps | 1. Select `input.approve-with-conditionsmatches-ai-draft`. 2. Replace the conditions textarea `input.conditions-visible-to-applicant` with the two lines above. 3. Type the rationale into `input.decision-rationale`. 4. Click `button.i-want-to-record-approve-with-conditions`. 5. As `anna.schmidt` open the dossier. |
| Expected result | Step 4: "Decision recorded — Approve with conditions" with both conditions rendered in the card. Step 5: heading "Your connection is approved with conditions"; the "Conditions to keep your approval" list shows "1 · File the inverter grid certificate (EN 50549). DUE <sla deadline>" and "2 · Cap export at 8.00 kVA until the feeder study lands. DUE <sla deadline>". API: `200`, `status: "APPROVED_WITH_CONDITIONS"`, `conditions_text` equal to the two lines. |
| Priority | P1 |

### E2E-DOSSIER-09 — Reject with a mandatory rationale
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-09 |
| Title | Rejection requires a reason and the reason reaches the applicant |
| Role | admin → applicant |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=9` (SG-2026-1014, 22 kWp, SUBMITTED). |
| Test data | Outcome `Reject`; rejection reason "Blocking rule stands; see rule evaluation."; rationale "Blocking rule confirmed after review." |
| Steps | 1. Select `input.rejectblocking-rule-stands-explain-why` to show the rejection textarea. 2. Submit with the rejection reason empty. 3. Fill the reason with the text above and the rationale, then click `button.i-want-to-record-approve-with-conditions` (the primary action, labelled "I want to record reject"). 4. As the applicant open the dossier. |
| Expected result | Step 2: refused with a `422 VALIDATION` "A rejection reason is required." and no status change. Step 3: `200`, badge `REJECTED`, decision card "Decision recorded — Reject", the rejection text in the card. Step 4: "This application was not approved" with the reason quoted. Note the quick `button.reject` action bypasses the typed reason and substitutes "Blocking rule stands; see rule evaluation." — recorded as **D-3**. |
| Priority | P1 |

### E2E-DOSSIER-10 — Every decision writes the audit/ledger entry
| Field | Content |
|---|---|
| ID | E2E-DOSSIER-10 |
| Title | Decisions append to the audit timeline and the ledger link counts them |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-application-detail?id=4` (SUBMITTED, audit has 2 entries). |
| Test data | Expected entries after a decision: "Decision: approved — admin" (rationale, `<date> · admin`) and, when it differs from the draft, "Admin overrode the AI draft". |
| Steps | 1. Record an approve-with-conditions decision as in E2E-DOSSIER-08. 2. Read the top of "Audit timeline". 3. Read the ledger link label. 4. Call `GET /api/admin/applications/4` and inspect `events`. |
| Expected result | Step 2: newest entry first, `Decision: approve with conditions — admin` with the rationale and `· admin`; because the draft for this dossier is `APPROVED_WITH_CONDITIONS` and the decision matches, no override entry is written. Steps 3–4: the ledger link reads "Open full ledger (N events)" with N including the new event, and the API `events` array ends with the decision (kind `decision`). For an override (draft `APPROVED_WITH_CONDITIONS` → decision `REJECTED`), an extra `override` event "Admin overrode the AI draft …" is appended. |
| Priority | P1 |

---

## 8. Rules settings — `/admin-rules-settings`

Screen ids: `admin-rules-settings.input.eu-01-threshold`, `…input.de-02-threshold`,
`…input.fr-01-threshold`, `…input.es-01-threshold`, `…input.nl-01-threshold`,
`…input.enable-eu-01`, `…input.enable-de-02`, `…input.enable-fr-01`, `…input.enable-es-01`,
`…input.enable-nl-01`, `…button.i-want-to-preview-the-impact`,
`…button.i-want-to-run-the-simulation-now`, `…link.i-want-to-save-the-rule-set`,
`…link.i-want-to-save-this-draft`, `…button.discard-simulation`,
`…button.i-want-to-reset-to-eu-defaults`, `…link.view-all-18-affected`,
`…link.review-dashboard`, `…link.back-to-review-dashboard`, `…link.application review`
(`…link.application-review`), `…link.sign-out-admin`, `…link.skip-to-rule-editor`,
`…link.review-dashboard-3`, `…link.solargrid-eu-regulation-review-workspace`.
Rule codes are lowercase in the ids (`eu-01`, `de-02`, …).

### E2E-RULES-01 — Read the rule set with defaults and severities
| Field | Content |
|---|---|
| ID | E2E-RULES-01 |
| Title | The editor lists all five rules with thresholds, severities and defaults |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-rules-settings`; rule set at v14. |
| Test data | EU-01 30 kWp BLOCKING (All countries), DE-02 0.95 cos phi REVIEW (DE), FR-01 45 kg/m² WARNING (FR), ES-01 0.8 m REVIEW (ES), NL-01 3 % BLOCKING (NL). |
| Steps | 1. Read the H1 and the sub-line. 2. Read each table row (rule, threshold, severity, applies to, enabled). 3. Read the disclaimer and the footer. |
| Expected result | Step 1: "Rules settings" and "5 active rules · rule set v14 · 42 applications in scope. Edit a threshold, preview the impact, then save or reset to the EU default set." Step 2: the five rows as above, every threshold input enabled (`…input.<code>-threshold`), every `…input.enable-<code>` checked, severity badges `BLOCKING`/`REVIEW`/`WARNING`, "All countries" for EU-01, the default note "Default 30 kWp" etc. Step 3: "Rule citations are not legally verified and are not legal advice." and "admin · rule set v14". `GET /api/admin/rules` returns the same `rules`, `meta.version = 14`, `applications_in_scope = 42`. |
| Priority | P1 |

### E2E-RULES-02 — Edit a threshold and preview the impact
| Field | Content |
|---|---|
| ID | E2E-RULES-02 |
| Title | Lowering EU-01 to 25 kWp simulates two dossiers moving to blocking |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; `/admin-rules-settings`; v14 rules. |
| Test data | EU-01 30 → 25 kWp; dossiers above 25 kWp: SG-2026-1038 (28.0, APPROVED_WITH_CONDITIONS) and SG-2026-0915 (29.7, currently SUBMITTED → its *draft* is APPROVED_WITH_CONDITIONS). |
| Steps | 1. Set `input.eu-01-threshold` to `25`. 2. Read the idle simulation card headline. 3. Click `button.i-want-to-preview-the-impact`. 4. Read the simulation header, the counters and the change table. |
| Expected result | Step 2: "Draft changed EU-01 → 25.0 kWp — preview who is affected" and "draft: EU-01 25.0 kWp"; the row's default note gains "· edited". Step 3–4: "Simulation complete — 2 of 42 would change outcome", "0 would move to manual review, 2 would be blocked", "2 new BLOCKING / 0 new REVIEW / 40 unchanged"; the table lists SG-2026-1038 (28.0 kWp, current APPROVED_WITH_CONDITIONS → simulated REJECTED, change `▲ EU-01`) and SG-2026-0915 (29.7 kWp, same transition), with the caption "Auto-approved cases keep "Approved – decided by AI agent"." API: `POST /api/admin/rules/simulate` with the draft returns `changed: 2, total: 42, new_blocking: 2`. |
| Priority | P1 |

### E2E-RULES-03 — Enable/disable a rule and preview
| Field | Content |
|---|---|
| ID | E2E-RULES-03 |
| Title | Disabling a rule changes who is blocked |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; v14 rules. |
| Test data | Untick `input.enable-nl-01` (NL-01 3 % BLOCKING); affected dossier SG-2026-0871 (25.3 kWp, NL, voltage rise 4.1 %, currently REJECTED). |
| Steps | 1. Untick `…input.enable-nl-01`. 2. Click `button.i-want-to-preview-the-impact`. 3. Read the counters and table. 4. Tick it back and re-run the preview. |
| Expected result | Step 3: "Simulation complete — 1 of 42 would change outcome"; SG-2026-0871 shows current REJECTED → simulated APPROVED_WITH_CONDITIONS (the EU-01 condition then governs). Step 4: back to "0 of 42 would change outcome" with "No application would change under this draft." Nothing is persisted until save. |
| Priority | P2 |

### E2E-RULES-04 — Save the draft rule set
| Field | Content |
|---|---|
| ID | E2E-RULES-04 |
| Title | Saving bumps the rule-set version and keeps the values |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; v14 rules; simulation from E2E-RULES-02 on screen. |
| Test data | EU-01 25 kWp; expected version 15 (`updated_by: admin`, `updated_at` = today). |
| Steps | 1. Set `input.eu-01-threshold` to `25` and preview. 2. Click `admin-rules-settings.link.i-want-to-save-this-draft`. 3. Read the status banner and the footer. 4. Reload the page. 5. Inspect `GET /api/admin/rules`. |
| Expected result | Step 3: banner "Rule set v15 saved — re-run the AI check on an affected dossier to see the flip."; footer "admin · rule set v15". Step 4: the threshold still reads 25 and the simulation is cleared. Step 5: meta `version: 15`, `updated_by: "admin"`, EU-01 `threshold: 25.0`; other rules unchanged. |
| Priority | P1 |

### E2E-RULES-05 — Re-run an affected dossier after a rule change
| Field | Content |
|---|---|
| ID | E2E-RULES-05 |
| Title | A saved rule change flips a dossier's recommendation on re-run |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; **first** save EU-01 at 25 kWp (E2E-RULES-04). SG-2026-0915 (id 13) is SUBMITTED with draft APPROVED_WITH_CONDITIONS. |
| Test data | EU-01 25 kWp; dossier SG-2026-0915, 29.7 kWp. |
| Steps | 1. Open `/admin-application-detail?id=13`. 2. Click `button.re-run-rules`. 3. Read the EU-01 result row and the AI draft recommendation. 4. Read the new audit entry. 5. Reset rules (E2E-RULES-07) and re-run again. |
| Expected result | Step 3: EU-01 now reads `FAIL` / `BLOCKING` "29.70 kWp exceeds the 25.0 kWp study-free peak; a DSO study is required."; the AI draft recommends "Reject" with the "do not connect yet" summary; the dossier **stays** `SUBMITTED` (the AI still never rejects). Step 4: "Re-ran the AI rule check — APPROVED_WITH_CONDITIONS → REJECTED under the saved rule set · 1 blocking". Step 5 after reset: the draft returns to APPROVED_WITH_CONDITIONS. |
| Priority | P1 |

### E2E-RULES-06 — Discard the simulation without saving
| Field | Content |
|---|---|
| ID | E2E-RULES-06 |
| Title | Discarding a simulation leaves the saved rule set untouched |
| Role | admin |
| Preconditions | Fresh seed; signed in as `admin`; v14 rules; simulation from E2E-RULES-02 on screen (EU-01 at 25). |
| Test data | Draft EU-01 25 kWp, not to be saved. |
| Steps | 1. Click `admin-rules-settings.button.discard-simulation`. 2. Confirm the simulation card is replaced. 3. Check the threshold input value. 4. Reload the page and re-read `GET /api/admin/rules`. |
| Expected result | Step 2: the simulation section disappears and the idle card returns ("Draft changed EU-01 → 25.0 kWp — preview who is affected"). Step 3: the editor keeps the unsaved 25 (a client-side draft) until save or reload. Step 4: after reload EU-01 is back to 30 and version is still 14 — nothing was persisted. |
| Priority | P2 |

### E2E-RULES-07 — Reset to the EU defaults
| Field | Content |
|---|---|
| ID | E2E-RULES-07 |
| Title | Reset restores the certified default set |
| Role | admin |
| Preconditions | Signed in as `admin`; some rules modified (e.g. EU-01 25 kWp and/or NL-01 disabled, saved). |
| Test data | Defaults EU-01 30, DE-02 0.95, FR-01 45, ES-01 0.8, NL-01 3.0, all enabled; expected version increment (v15 → v16). |
| Steps | 1. Modify and save EU-01 25 and disable NL-01. 2. Click `button.i-want-to-reset-to-eu-defaults`. 3. Read the status banner, every threshold input and every enabled checkbox. 4. Reload the page. |
| Expected result | Step 3: banner "Reset to the EU + DE/FR/ES/NL default set (v16)."; EU-01 back to 30 kWp, NL-01 re-enabled, every default note without "· edited"; footer "admin · rule set v16". Step 4: values persist across the reload. `POST /api/admin/rules/reset` returns the five defaults with `enabled: true` in every row. |
| Priority | P1 |

---

## Traceability

Each case is mapped to at least one PRD acceptance criterion (PRD-001), NFR, product decision
(PD) or upstream artifact. IDs are copied from PRD-001 / HLD-001 / PB-001.

| Case | Proves |
|---|---|
| E2E-SIGNIN-01 | AC-1.1 (sign in with valid credentials → own applications) |
| E2E-SIGNIN-02 | AC-1.1, PD-5 (role-appropriate landing) |
| E2E-SIGNIN-03 | AC-1.2 (authentication error without disclosing the field), NFR-1 |
| E2E-SIGNIN-04 | AC-1.1, PB-001#Target Users (demo logins) |
| E2E-SIGNIN-05 | PB-001#Scope (demo-only auth), NFR-3 |
| E2E-SIGNIN-06 | AC-1.2, NFR-1 |
| E2E-ACCESS-01 | AC-1.3, NFR-1 |
| E2E-ACCESS-02 | AC-1.3, NFR-1 |
| E2E-ACCESS-03 | AC-1.3, PD-5, NFR-1 |
| E2E-ACCESS-04 | AC-1.3, PD-5, NFR-1 |
| E2E-ACCESS-05 | NFR-1 (100 % of unauthenticated requests → 401) |
| E2E-ACCESS-06 | AC-1.3, NFR-1 (server re-checks the role) |
| E2E-ACCESS-07 | AC-3.4, NFR-1 (foreign resource → 403) |
| E2E-ACCESS-08 | AC-3.4, NFR-1, PB-001#Compliance & Risk (uploads private) |
| E2E-APPS-01 | AC-3.4, AC-3.3 (own dossiers only), NFR-1 |
| E2E-APPS-02 | AC-3.1, AC-5.1 (conditions surface to the applicant) |
| E2E-APPS-03 | UC-3 / AC-3.1 (open a dossier from the list) |
| E2E-APPS-04 | AC-9.1 (empty applicant list) |
| E2E-APPS-05 | AC-9.2 (failed fetch → error + retry), NFR-3 |
| E2E-APPS-06 | NFR-3 (responsive at 375 px), AC-1.1 |
| E2E-FORM-01 | AC-2.3 (per-field validation), AC-9.2 |
| E2E-FORM-02 | AC-2.3 |
| E2E-FORM-03 | AC-2.3, PB-001#Technical Context (kWp units) |
| E2E-FORM-04 | AC-2.3 |
| E2E-FORM-05 | AC-2.2 (per-country fields + `requiredDocuments()`), PD-4 |
| E2E-FORM-06 | AC-2.4 (consent required), PB-001#Compliance & Risk |
| E2E-FORM-07 | AC-2.1, AC-6.2, AC-3.1, PD-1 (auto-approve only clean ≤ 10.8 kWp) |
| E2E-FORM-08 | AC-6.1, PD-1, PD-2 (draft for above-ceiling case, human decides) |
| E2E-FORM-09 | AC-6.1, PD-1 (the AI never auto-rejects), AC-6.4 (legal refs marked) |
| E2E-FORM-10 | UC-2 / AC-2.1 (form flow) |
| E2E-DETAIL-01 | AC-3.1 (exact attribution "Approved – decided by AI agent") |
| E2E-DETAIL-02 | AC-3.3, PD-5 (applicant never sees AI internals) |
| E2E-DETAIL-03 | AC-5.1 (conditions visible to the applicant) |
| E2E-DETAIL-04 | AC-3.2 (rejection reason) |
| E2E-DETAIL-05 | AC-3.1 (decision letter) — **deviation D-1** |
| E2E-DETAIL-06 | AC-3.2, UC-2 (reapply), PB-001#Target Users |
| E2E-DETAIL-07 | PD-4 (`requiredDocuments()` matrix), AC-6.4 |
| E2E-DETAIL-08 | AC-3.1, PD-3 (state labels) |
| E2E-QUEUE-01 | AC-4.1, PD-3, AC-8.1 (overdue count) |
| E2E-QUEUE-02 | AC-4.4 (sort/filter), NFR-4 |
| E2E-QUEUE-03 | AC-4.4, AC-8.1 (oldest SLA first) |
| E2E-QUEUE-04 | AC-4.1 (clustered, status-coloured map), PB-001#Success Criteria |
| E2E-QUEUE-05 | AC-4.4 (list view), NFR-3 |
| E2E-QUEUE-06 | AC-4.2 (open from a map popup) |
| E2E-QUEUE-07 | AC-4.3 (tile failure → canvas fallback), NFR-2 |
| E2E-QUEUE-08 | NFR-2 (offline degradation), AC-9.2 |
| E2E-QUEUE-09 | AC-4.4 (server-side sort/pagination) |
| E2E-QUEUE-10 | AC-4.4 (list view export), NFR-4 |
| E2E-QUEUE-11 | AC-4.4, AC-8.1 (overdue triage), AC-4.2 (deep link) |
| E2E-DOSSIER-01 | AC-6.1, AC-6.4 (citations marked "not legally verified"), PD-4 |
| E2E-DOSSIER-02 | AC-6.3 (streamed explanation cannot change the outcome), PD-2 |
| E2E-DOSSIER-03 | AC-7.2 (re-run recorded), AC-5.1 (audit timeline) |
| E2E-DOSSIER-04 | AC-7.2, PD-2 |
| E2E-DOSSIER-05 | AC-6.1 (rationale copy), PD-2 |
| E2E-DOSSIER-06 | PD-5 (role-appropriate transparency) — **deviation D-2** |
| E2E-DOSSIER-07 | AC-5.1 (decision persisted + visible to applicant), PD-3 |
| E2E-DOSSIER-08 | AC-5.1 (approve with conditions → applicant sees them) |
| E2E-DOSSIER-09 | AC-5.2 (reject with a reason), AC-3.2 |
| E2E-DOSSIER-10 | AC-5.1, AC-5.3 (override logged), PD-3 (audit timeline) |
| E2E-RULES-01 | AC-7.1, PD-4 (severity tiers), AC-6.4 |
| E2E-RULES-02 | AC-7.1 (edit + simulate), NFR-4 |
| E2E-RULES-03 | AC-7.1, PD-4 |
| E2E-RULES-04 | AC-7.1 (save), PB-001#Success Criteria (editing EU-01 → 25) |
| E2E-RULES-05 | AC-7.2 (re-run flips the result), PD-1 (still no auto-rejection) |
| E2E-RULES-06 | AC-7.1 (simulation is preview-only) |
| E2E-RULES-07 | AC-7.3 (reset to defaults) |

---

## Known deviations

The cases above are written against the **approved** behaviour. These are the places where the
current build does not satisfy them. Nothing here was fixed — application source is out of scope
for this work item (acceptance criterion 10). Evidence lives in `.sdlc/evidence/` and is not
committed.

| ID | Case(s) | Expected | Observed | Evidence |
|---|---|---|---|---|
| D-1 | E2E-DETAIL-05 | Clicking "Download decision letter (PDF)" produces a PDF decision letter | Nothing happens: no navigation, no download, no request. No decision-letter endpoint exists — `GET /api/applications/2/decision-letter` and `GET /api/admin/applications/2/decision-letter` both return `404 NOT_FOUND`. The buttons on both the applicant page (`applicant-application-detail.button.download-decision-letter-pdf`) and the admin decision card (`admin-application-detail.button.download-decision-letter-pdf`) are inert. | `.sdlc/evidence/deviations-api.json` (`decision_letter_endpoint`, `admin_decision_letter_endpoint`) |
| D-2 | E2E-DOSSIER-06 | "Preview applicant view" shows the dossier as the applicant sees it | The popup opens `/applicant-application-detail?id=2` but the admin session is bounced by the applicant route guard to `/admin-dashboard`; the preview never shows the applicant view. | `.sdlc/evidence/dev-preview-applicant-view.png` |
| D-3 | E2E-DOSSIER-09 | A rejection cannot be recorded without a reason | The quick `admin-application-detail.button.reject` action posts a default reason ("Blocking rule stands; see rule evaluation.") even when the reviewer typed none; only the API enforces the mandatory reason for an explicitly empty `rejection_reason`. The typed-reason path works as specified. | `.sdlc/evidence/deviations-api.json` (`reject_without_typed_reason` → `200`), `.sdlc/evidence/dev-reject-without-rationale.png` |
| D-4 | E2E-SIGNIN-03, E2E-SIGNIN-06 | Each `data-testid` appears once on a screen | In the sign-in **error** state six ids are duplicated: the live error form and the `DormantState id="error"` block both render `sign-in.form.username-password-those-details-did-not`, `sign-in.input.username-2`, `sign-in.input.password-2`, `sign-in.button.try-signing-in-again`, `sign-in.button.clear-and-retype`, `sign-in.link.continue-as-admin-instead`. Playwright will need `:visible`/`.first()` or scoping (which is why the design ids stay, per AGENTS.md). The default sign-in state has no duplicates. | (measured in the running app; not screenshotted — selector counts only) |
| D-5 | E2E-DOSSIER-09 | Each `data-testid` appears once on a screen | On the dossier review page two ids are duplicated: `admin-application-detail.link.back-to-review-queue-2` (shown twice, also inside the error `DormantState`) and `admin-application-detail.input.rejectblocking-rule-stands-explain-why` (radio + textarea) whenever `Reject` is selected. | (measured in the running app) |
| D-6 | E2E-DETAIL-06 | "Start a corrected application" carries the rejected dossier's data into the form | It opens a blank `/applicant-application-form` — address, capacity and documents are not pre-filled. The case documents the shipped behaviour as a deviation from the "correct and resubmit" expectation. | (measured in the running app) |
| D-7 | E2E-QUEUE-08 | The cached-copy view keeps the queue triageable offline | It renders with **0** records and an empty zone chart because the queue payload never loaded; the copy is only useful when a previous payload is still in memory (the view is reachable only after the fetch error, and then the counts, overdue list and chart are empty). | `.sdlc/evidence/dev-offline-cached.png` |
| D-8 | E2E-QUEUE-04, E2E-APPS-06 | Steps can reference `data-testid`s | The Leaflet map markers, clusters and popups carry no `data-testid`s (they are Leaflet DOM), and the desktop applicant table rows carry no `data-testid`s (only the mobile cards do). Those cases use the visible reference/label and standard Leaflet classes; only the four demo references have design-stamped row ids. | (measured in the running app) |
| D-9 | E2E-APPS-01, E2E-APPS-03 | Every list row has a stable selector | Same as D-8 for the desktop table: only the `Open` link and the reference text identify a row; row `data-testid`s exist only in the mobile card layout (`…link.<reference>-<status>`). | (measured in the running app) |
| D-10 | E2E-FORM-10 | "Save draft" preserves work | The action only navigates back to My applications; no draft is stored server-side, and re-opening the form loses the typed values. | (measured in the running app) |
| D-11 | E2E-APPS-04 | The empty applicant list is reachable in the demo | All six seeded applicants own dossiers and there is no sign-up endpoint, so the empty state cannot be reached on a freshly seeded app without deleting rows or adding a user. The case is written-only for that reason. | (seed inspection: 42 dossiers over 6 applicants) |
| D-12 | E2E-QUEUE-04, E2E-QUEUE-07 | — | Marker/cluster counts depend on OSM tile availability and zoom animation; the *presence* of clusters and the plain-background fallback are deterministic, exact counts are not. | `.sdlc/evidence/dev-map-06-tiles-fallback.png` |

### Execution notes

Executed against a freshly seeded app (`python -m src.seed`, seed day 2026-11-30) with the API
on `:8000` and Vite on `:5173`, driven by a manual-equivalent browser session:

- **Executed (all pass except where a deviation is named):** E2E-SIGNIN-01…06,
  E2E-ACCESS-01…08, E2E-APPS-01, -02, -03, -05, -06, E2E-FORM-01…10, E2E-DETAIL-01…04,
  -06…08, E2E-QUEUE-01…07, -09…11, E2E-DOSSIER-01…05, -07…10, E2E-RULES-01…07.
- **Written-only (not executed, reason):** E2E-APPS-04 (state unreachable on a fresh seed —
  D-11), E2E-DETAIL-05 (no PDF is produced — D-1), E2E-DOSSIER-06 (guard bounces the preview —
  D-2), E2E-QUEUE-08 (executed to confirm the *erroneous* cached view; the documented
  expectation is not met — D-7).
- Data-mutating cases were followed by `python -m src.seed` before the next case group, and the
  dataset was restored to the freshly seeded state (42 dossiers, rule set v14) after the run.
- Backend suite (`/tmp/venv/bin/pytest`, 45 tests) stays green; no application source file was
  modified by this work item.
