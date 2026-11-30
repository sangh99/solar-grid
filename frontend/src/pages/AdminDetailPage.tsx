import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, Check, CircleCheck, CircleX, Copy, Download, Eye, FileText, Gavel, History,
  Loader2, PenLine, RotateCcw, Scale, ScrollText, ShieldCheck, Sparkles, TriangleAlert,
} from "lucide-react";
import { api, ApiError, tokenStore } from "../api/client";
import type { ApplicationSummary, RuleResult } from "../api/types";
import { AsyncView, useAsync } from "../kit/async";
import { formatCapacity, formatDate, formatArea } from "../kit/format";
import { AdminShell, BackLink, Breadcrumb } from "../kit/shell";
import { SeverityBadge, SlaBadge } from "../kit/ui";
import { DormantButton, DormantLink, DormantState } from "../kit/dormant";

type App = ApplicationSummary;

export default function AdminDetailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const requested = Number(params.get("id"));
  const hero = useAsync(() => api.adminList({ q: "SG-2026-1847", page_size: 1 }), []);
  const [fallbackId, setFallbackId] = useState<number | null>(null);
  useEffect(() => {
    // No id in the URL: open the hero dossier from the demo script.
    if (!requested && hero.data?.items[0]) setFallbackId(hero.data.items[0].id);
  }, [requested, hero.data]);
  const id = requested || fallbackId;
  const state = useAsync(() => (id ? api.application(id) : Promise.resolve(null)), [id]);

  return (
    <AdminShell navActive="detail">
      <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <Breadcrumb crumbs={[
            { label: "Review queue", to: "/admin-dashboard", testId: "admin-application-detail.link.review-queue-crumb" },
            { label: state.data ? `Application ${state.data.reference}` : "Application" },
          ]} />
          <BackLink to="/admin-dashboard" testId="admin-application-detail.link.back-to-review-queue">
            Back to review queue
          </BackLink>
        </div>
        {!id ? (
          <div className="mt-4"><div className="skeleton h-40 rounded-xl" /></div>
        ) : (
          <AsyncView state={state} loading={<div className="mt-4 skeleton h-64 rounded-xl" />}>
            {(app) => app ? <Dossier app={app} onReload={state.reload} onBack={() => navigate("/admin-dashboard")} /> : null}
          </AsyncView>
        )}
      </div>
    </AdminShell>
  );
}

function Dossier({ app, onReload, onBack }: { app: App; onReload: () => void; onBack: () => void }) {
  const ai = app.ai;
  const [outcome, setOutcome] = useState(
    ai?.recommendation === "REJECTED" ? "APPROVED_WITH_CONDITIONS" : ai?.recommendation ?? "APPROVED_WITH_CONDITIONS");
  const [conditions, setConditions] = useState((app.conditions_text || ai?.conditions?.join("\n") || "").trim());
  const [rationale, setRationale] = useState("");
  const [rejection, setRejection] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stream, setStream] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setStream("");
    const token = tokenStore.get();
    const controller = new AbortController();
    fetch(api.explanationUrl(app.id), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            const line = part.replace(/^data: /, "").trim();
            if (!line || line === "[DONE]") continue;
            try { setStream((prev) => prev + JSON.parse(line).delta + "\n\n"); } catch { /* ignore malformed chunk */ }
          }
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [app.id]);

  const decide = async (next: string) => {
    setBusy(true);
    setError(null);
    try {
      await api.decide(app.id, {
        outcome: next,
        conditions,
        rationale: rationale || defaultRationale(next),
        rejection_reason: next === "REJECTED" ? rejection || "Blocking rule stands; see rule evaluation." : "",
      });
      onReload();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const rerun = async () => {
    setBusy(true);
    try { await api.rerun(app.id); onReload(); } finally { setBusy(false); }
  };

  const decided = app.status !== "SUBMITTED";

  return (
    <div className="mt-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
            {app.reference} — {app.installation_type}, {app.city}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Applicant <span className="font-semibold text-foreground">{app.applicant?.username}</span> · Submitted{" "}
            <span className="font-mono">{formatDate(app.submitted_at)}</span> · {app.city}, {app.country} · {app.address}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${app.status === "SUBMITTED" ? "bg-chart-1/10 text-chart-1" : app.status === "REJECTED" ? "bg-error/10 text-error" : "bg-success/10 text-success"}`}>
            {app.status}
          </span>
          {app.sla.overdue
            ? <span className="inline-flex items-center gap-1 rounded-full bg-error px-2 py-0.5 text-xs font-semibold text-error-foreground">OVERDUE · {app.sla.overdue_days} days</span>
            : <SlaBadge overdue={false} daysLeft={app.sla.days_left} />}
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-mono text-xs text-secondary-foreground">
            {formatCapacity(app.peak_capacity_kwp, app.inverter_capacity_kva)} / {formatArea(app.roof_area_m2)}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="dossier-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold" id="dossier-h">
                <FileText className="h-5 w-5 text-muted-foreground" />Application dossier
              </h2>
              <span className="font-mono text-xs text-muted-foreground">REF {app.reference}</span>
            </div>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 px-4 py-4 text-sm sm:grid-cols-2 sm:px-5">
              <div><dt className="text-muted-foreground">Applicant</dt><dd className="font-semibold">{app.applicant?.username}<span className="block text-xs font-normal text-muted-foreground">Consent recorded {formatDate(app.consent_at)}</span></dd></div>
              <div><dt className="text-muted-foreground">Site</dt><dd className="font-semibold">{app.address}, {app.postcode} {app.city}</dd></div>
              <div><dt className="text-muted-foreground">System</dt><dd className="font-mono font-medium">{formatCapacity(app.peak_capacity_kwp, app.inverter_capacity_kva)} · {formatArea(app.roof_area_m2)}</dd></div>
              <div><dt className="text-muted-foreground">Commissioning</dt><dd className="font-mono">{app.planned_commissioning}</dd></div>
              <div><dt className="text-muted-foreground">Submitted</dt><dd className="font-mono">{app.submitted_at}</dd></div>
              <div><dt className="text-muted-foreground">Grid operator</dt><dd className="font-medium">{app.grid_operator || app.country}</dd></div>
            </dl>
            <div className="px-4 pb-5 sm:px-5">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence ({app.documents.length} files)</h3>
              <ul className="divide-y divide-border border-t border-border">
                {app.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-3 px-3 py-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1 truncate text-sm font-medium">{doc.filename} <span className="font-normal text-muted-foreground">· {doc.size_kb} KB · {doc.label}</span></span>
                    <a href={`/api/applications/${app.id}/documents/${doc.id}`} className="text-sm font-semibold text-chart-1 hover:underline">View</a>
                  </li>
                ))}
              </ul>
              {(app.missing_documents ?? []).length > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-error">
                  <TriangleAlert className="h-3.5 w-3.5" />Missing: {(app.missing_documents ?? []).join(", ")}
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="rules-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold" id="rules-h">
                Rule evaluation <span className="font-sans text-sm font-normal text-muted-foreground">· {ai?.results.length ?? 0} rules · {ai?.engine}</span>
              </h2>
              <span className="font-mono text-xs text-muted-foreground">{ai?.ran_at}</span>
            </div>
            <ul className="divide-y divide-border">
              {(ai?.results ?? []).map((r: RuleResult) => (
                <li key={r.code} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:px-5">
                  <SeverityBadge severity={r.severity} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm"><span className="font-mono font-semibold">{r.code}</span> <span className="font-semibold">— {r.name}</span> <span className="text-muted-foreground">· {r.outcome}</span></p>
                    <p className="mt-1 text-sm">{r.message}</p>
                    <p className="mt-1.5 text-xs italic text-muted-foreground">Legal ref: {r.legal_ref} — <span className="font-semibold">not legally verified</span>.</p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">measured: {r.measured} · {r.threshold_note}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-alt px-4 py-3 sm:px-5">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Scale className="h-3.5 w-3.5" />Rule citations assist review only — always <span className="font-semibold">not legally verified</span>.
              </p>
              <button type="button" onClick={rerun} disabled={busy} data-testid="admin-application-detail.button.re-run-rules"
                className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-chart-1 hover:underline disabled:opacity-50">
                <RotateCcw className="h-4 w-4" />Re-run rules
              </button>
            </div>
          </section>

          <section aria-labelledby="ai-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold" id="ai-h">
                <Sparkles className="h-5 w-5 text-muted-foreground" />AI draft decision
                <span className="rounded-full bg-secondary px-2 py-0.5 font-sans text-xs font-semibold text-secondary-foreground">deterministic · temp 0</span>
              </h2>
              <span className="font-mono text-xs text-muted-foreground">{ai?.engine} · conf {ai?.confidence}</span>
            </div>
            <div className="px-4 py-4 sm:px-5">
              <div className="rounded-lg bg-surface-alt p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Check className="h-4 w-4 text-warning" />Recommended: {labelOf(ai?.recommendation)}
                </p>
                <div className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                  {stream || ai?.summary}
                </div>
                {(ai?.conditions ?? []).length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                    {ai!.conditions.map((c, i) => <li key={i}>Condition {i + 1} — {c}</li>)}
                  </ul>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">Draft only — the admin decides. Citations are <span className="font-semibold">not legally verified</span>.</p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={rerun} disabled={busy} data-testid="admin-application-detail.button.re-run-draft"
                    className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground">
                    <RotateCcw className="h-4 w-4" />Re-run draft
                  </button>
                  <button type="button" data-testid="admin-application-detail.button.copy-rationale"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${ai?.recommendation}: ${ai?.summary}`).catch(() => undefined);
                      setCopied(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold">
                    <Copy className="h-4 w-4" />{copied ? "Copied" : "Copy rationale"}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {decided ? (
            <section className="rounded-xl border border-success/40 bg-success/10 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground"><CircleCheck className="h-6 w-6" /></span>
                <div>
                  <p className="font-display text-lg font-semibold">Decision recorded — {labelOf(app.status)}</p>
                  <p className="text-sm text-muted-foreground">{app.reference} · decided by <span className="font-semibold text-foreground">{app.decided_by}</span> on <span className="font-mono">{formatDate(app.decided_at)}</span>{app.override_of_ai ? " · overrides the AI draft" : ""}</p>
                </div>
              </div>
              {app.conditions_text && <p className="mt-3 whitespace-pre-line rounded-lg bg-surface p-3 text-sm">{app.conditions_text}</p>}
              {app.rejection_reason && <p className="mt-3 rounded-lg bg-surface p-3 text-sm">{app.rejection_reason}</p>}
              {app.decision_rationale && <p className="mt-2 text-sm text-muted-foreground">Rationale: {app.decision_rationale}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={onBack} data-testid="admin-application-detail.link.return-to-review-queue"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
                  <ArrowLeft className="h-4 w-4" />Return to review queue
                </button>
                <button type="button" data-testid="admin-application-detail.link.preview-applicant-view"
                  onClick={() => window.open(`/applicant-application-detail?id=${app.id}`, "_blank")}
                  className="inline-flex items-center gap-2 rounded-lg bg-secondary px-5 py-2.5 text-sm font-semibold text-secondary-foreground">
                  <Eye className="h-4 w-4" />Preview applicant view
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" data-testid="admin-application-detail.button.i-want-to-revise-this-decision"
                  className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground">
                  <PenLine className="h-4 w-4" />I want to revise this decision
                </button>
                <button type="button" data-testid="admin-application-detail.button.download-decision-letter-pdf"
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold">
                  <Download className="h-4 w-4" />Download decision letter (PDF)
                </button>
              </div>
            </section>
          ) : (
            <section aria-labelledby="dec-h" className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold" id="dec-h">
                <Gavel className="h-5 w-5 text-muted-foreground" />Record decision
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Your decision overrides the AI draft and is written to the audit log.</p>
              {error && <p role="alert" className="mt-2 rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
              <form className="mt-4 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); decide(outcome); }}
                data-testid="admin-application-detail.form.outcome-approve-all-rules-satisfied-no-c">
                <fieldset>
                  <legend className="text-sm font-medium">Outcome <span className="text-error">*</span></legend>
                  <div className="mt-2 grid grid-cols-1 gap-2">
                    {([
                      ["APPROVED", "Approve", "All rules satisfied, no conditions.", "admin-application-detail.input.approveall-rules-satisfied-no-conditions"],
                      ["APPROVED_WITH_CONDITIONS", "Approve with conditions", "Keep the draft conditions and edit them below.", "admin-application-detail.input.approve-with-conditionsmatches-ai-draft"],
                      ["REJECTED", "Reject", "Blocking rule stands; explain why.", "admin-application-detail.input.rejectblocking-rule-stands-explain-why"],
                    ] as const).map(([value, label, hint, testid]) => (
                      <label key={value} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 ${outcome === value ? "border-primary bg-surface-alt ring-1 ring-primary" : "border-border"}`}>
                        <input type="radio" name="outcome" value={value} checked={outcome === value}
                          onChange={() => setOutcome(value)} data-testid={testid} className="mt-1 accent-[#0C3B39]" />
                        <span className="text-sm"><span className="flex items-center gap-1.5 font-semibold">{label}</span><span className="text-muted-foreground">{hint}</span></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                {outcome === "REJECTED" ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-medium" htmlFor="rejection">Rejection reason (visible to applicant)</label>
                    <textarea id="rejection" rows={3} value={rejection} onChange={(e) => setRejection(e.target.value)}
                      data-testid="admin-application-detail.input.rejectblocking-rule-stands-explain-why"
                      placeholder="Explain which blocking rule stands…"
                      className="rounded-lg border border-border bg-surface px-3 py-2 text-sm" />
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-medium" htmlFor="cond">Conditions (visible to applicant)</label>
                    <textarea id="cond" rows={3} value={conditions} onChange={(e) => setConditions(e.target.value)}
                      data-testid="admin-application-detail.input.conditions-visible-to-applicant"
                      className="rounded-lg border border-border bg-surface px-3 py-2 text-sm" />
                    <p className="text-xs text-muted-foreground">Carried over from the AI draft — edit freely.</p>
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium" htmlFor="rationale">Decision rationale <span className="text-error">*</span></label>
                  <textarea id="rationale" rows={3} value={rationale} onChange={(e) => setRationale(e.target.value)}
                    data-testid="admin-application-detail.input.decision-rationale"
                    placeholder="I want to explain why this decision is correct…"
                    className="rounded-lg border border-border bg-surface px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <button type="submit" disabled={busy} data-testid="admin-application-detail.button.i-want-to-record-approve-with-conditions"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    I want to record {labelOf(outcome).toLowerCase()}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" disabled={busy} data-testid="admin-application-detail.button.approve"
                      onClick={() => decide("APPROVED")}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
                      <CircleCheck className="h-4 w-4" />Approve
                    </button>
                    <button type="button" disabled={busy} data-testid="admin-application-detail.button.reject"
                      onClick={() => decide("REJECTED")}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-error px-4 py-2.5 text-sm font-semibold text-error-foreground">
                      <CircleX className="h-4 w-4" />Reject
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}

          <section aria-labelledby="audit-h" className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold" id="audit-h">
              <History className="h-5 w-5 text-muted-foreground" />Audit timeline
            </h2>
            <ol className="mt-4 space-y-5 border-l border-border">
              {app.events.slice().reverse().map((event, index) => (
                <li key={`${event.kind}-${event.at}-${index}`} className="relative ml-4">
                  <span className={`absolute -left-[25px] top-0 flex h-4 w-4 items-center justify-center rounded-full border ${event.kind === "decision" ? "border-success bg-success" : "border-border bg-secondary"}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${event.kind === "decision" ? "bg-success-foreground" : "bg-muted-foreground"}`} />
                  </span>
                  <p className="text-sm font-semibold">{event.title}</p>
                  {event.detail && <p className="text-sm text-muted-foreground">{event.detail}</p>}
                  <p className="font-mono text-xs text-muted-foreground">{event.at} · {event.actor}</p>
                </li>
              ))}
            </ol>
            <Link to="/admin-dashboard" data-testid="admin-application-detail.link.open-full-ledger-7-events"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chart-1 hover:underline">
              <ScrollText className="h-4 w-4" />Open full ledger ({app.events.length} events)
            </Link>
          </section>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <Link to="/admin-dashboard" data-testid="admin-application-detail.link.back-to-review-queue-2" className="underline">Back to review queue</Link>
            <Link to="/admin-rules-settings" data-testid="admin-application-detail.link.rules-settings" className="underline">Rules settings</Link>
            <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" />immutable ledger</span>
          </div>
        </div>
      </div>
      <DormantState id="nav">
        <DormantLink id="admin-application-detail.link.solargrid-eu-regulation-review-workspace" />
        <DormantLink id="admin-application-detail.link.review-queue" />
        <DormantLink id="admin-application-detail.link.map" />
        <DormantLink id="admin-application-detail.link.return-to-review-queue" />
        <DormantLink id="admin-application-detail.link.preview-applicant-view" />
        <DormantButton id="admin-application-detail.button.i-want-to-revise-this-decision" />
        <DormantButton id="admin-application-detail.button.download-decision-letter-pdf" />
      </DormantState>
      <DormantState id="error">
        <DormantButton id="admin-application-detail.button.i-want-to-retry-loading-the-dossier" />
        <DormantLink id="admin-application-detail.link.back-to-review-queue-2" />
      </DormantState>
    </div>
  );
}

function labelOf(state?: string | null): string {
  switch (state) {
    case "APPROVED": return "Approve";
    case "APPROVED_WITH_CONDITIONS": return "Approve with conditions";
    case "REJECTED": return "Reject";
    case "SUBMITTED": return "In review";
    default: return state ?? "—";
  }
}

function defaultRationale(next: string): string {
  if (next === "APPROVED") return "All applicable rules satisfied on review; documents complete.";
  if (next === "REJECTED") return "Blocking rule confirmed after review; applicant may resubmit with corrected documents.";
  return "No blocking rule fails; conditions keep the connection inside the rule limits.";
}
