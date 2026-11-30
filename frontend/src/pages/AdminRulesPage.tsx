import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, Play, RotateCcw, Save, X } from "lucide-react";
import { api, ApiError } from "../api/client";
import type { Rule, Simulation } from "../api/types";
import { AsyncView, useAsync } from "../kit/async";
import { formatNumber } from "../kit/format";
import { AdminShell, BackLink, Breadcrumb } from "../kit/shell";
import { SeverityBadge, StatusBadge } from "../kit/ui";
import { DormantButton, DormantLink, DormantState } from "../kit/dormant";

export default function AdminRulesPage() {
  const state = useAsync(() => api.rules(), []);

  return (
    <AdminShell navActive="rules" subtitle="Regulation review workspace">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Breadcrumb crumbs={[
            { label: "Review queue", to: "/admin-dashboard", testId: "admin-rules-settings.link.review-dashboard-3" },
            { label: "Rules settings" },
          ]} />
          <BackLink to="/admin-dashboard" testId="admin-rules-settings.link.back-to-review-queue">
            Back to review queue
          </BackLink>
        </div>
        <AsyncView state={state} loading={<div className="mt-4 skeleton h-72 rounded-xl" />}>
          {(data) => <Editor initial={data.rules} meta={data.meta} disclaimer={data.disclaimer} />}
        </AsyncView>
      </div>
    </AdminShell>
  );
}

function Editor({ initial, meta, disclaimer }: {
  initial: Rule[]; meta: Awaited<ReturnType<typeof api.rules>>["meta"]; disclaimer: string;
}) {
  const [rules, setRules] = useState<Rule[]>(initial);
  const [saved, setSaved] = useState<Rule[]>(initial);
  const [version, setVersion] = useState(meta.version);
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setRules(initial); setSaved(initial); }, [initial]);

  const dirty = JSON.stringify(rules) !== JSON.stringify(saved);
  const changed = rules.filter((r, i) => r.threshold !== saved[i].threshold || r.enabled !== saved[i].enabled);

  const update = (code: string, patch: Partial<Rule>) => {
    setRules((prev) => prev.map((r) => (r.code === code ? { ...r, ...patch } : r)));
    setSimulation(null);
  };

  const simulate = async () => {
    setBusy(true); setError(null);
    try { setSimulation(await api.simulate(rules)); }
    catch (err) { setError((err as ApiError).message); }
    finally { setBusy(false); }
  };

  const save = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api.saveRules(rules);
      setSaved(res.rules); setRules(res.rules); setVersion(res.meta.version);
      setMessage(`Rule set v${res.meta.version} saved — re-run the AI check on an affected dossier to see the flip.`);
    } catch (err) { setError((err as ApiError).message); }
    finally { setBusy(false); }
  };

  const reset = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api.resetRules();
      setSaved(res.rules); setRules(res.rules); setVersion(res.meta.version);
      setSimulation(null);
      setMessage(`Reset to the EU + DE/FR/ES/NL default set (v${res.meta.version}).`);
    } catch (err) { setError((err as ApiError).message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[70ch]">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Rules settings</h1>
          <p className="mt-2 text-base text-muted-foreground">
            {rules.length} active rules · rule set v{version} · {meta.applications_in_scope} applications in scope.
            Edit a threshold, preview the impact, then save or reset to the EU default set.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0 sm:items-center">
          <button type="button" onClick={reset} disabled={busy} data-testid="admin-rules-settings.button.i-want-to-reset-to-eu-defaults"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border px-6 py-3 text-sm font-semibold whitespace-nowrap sm:w-auto">
            <RotateCcw className="h-4 w-4" />Reset to EU defaults
          </button>
          <button type="button" onClick={save} disabled={busy} data-testid="admin-rules-settings.link.i-want-to-save-the-rule-set"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground whitespace-nowrap disabled:opacity-50 sm:w-auto">
            <Save className="h-4 w-4" />Save the rule set
          </button>
        </div>
      </div>

      {message && <p role="status" className="mt-4 rounded-lg bg-success/10 px-4 py-2.5 text-sm text-success">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-error/10 px-4 py-2.5 text-sm text-error">{error}</p>}

      <section aria-labelledby="rules-h" className="mt-6 overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-xl font-semibold" id="rules-h">EU + DE / FR / ES / NL rule set</h2>
            <p className="mt-1 text-sm text-muted-foreground">All thresholds use case-file units. Monospace values are measured data.</p>
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            {disclaimer}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 sm:px-6" scope="col">Rule</th>
                <th className="px-4 py-3" scope="col">Threshold</th>
                <th className="px-4 py-3" scope="col">Severity</th>
                <th className="px-4 py-3" scope="col">Applies to</th>
                <th className="px-4 py-3" scope="col">Enabled</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.code} className="border-b border-border hover:bg-surface-alt">
                  <td className="px-4 py-4 sm:px-6">
                    <p className="font-mono text-sm font-semibold">{rule.code}</p>
                    <p className="mt-0.5 font-semibold">{rule.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{rule.description}</p>
                  </td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex items-center gap-1 rounded-lg border bg-surface px-2 py-1 ${rule.threshold !== rule.default_threshold ? "border-primary ring-1 ring-primary/30" : "border-border"}`}>
                      <input type="number" value={rule.threshold} min={rule.min} max={rule.max} step="0.01"
                        aria-label={`${rule.code} threshold in ${rule.unit}`}
                        data-testid={`admin-rules-settings.input.${rule.code.toLowerCase()}-threshold`}
                        onChange={(e) => update(rule.code, { threshold: Number(e.target.value) })}
                        className="w-20 bg-transparent px-1 py-1 font-mono text-base tabular-nums" />
                      <span className="pr-1 text-sm text-muted-foreground">{rule.unit}</span>
                    </span>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Default {formatNumber(rule.default_threshold, rule.default_threshold % 1 === 0 ? 0 : 2)} {rule.unit}{rule.threshold !== rule.default_threshold ? " · edited" : ""}
                    </p>
                  </td>
                  <td className="px-4 py-4"><SeverityBadge severity={rule.severity} /></td>
                  <td className="px-4 py-4 text-sm">{rule.countries.length > 3 ? "All countries" : rule.countries.join(", ")}</td>
                  <td className="px-4 py-4">
                    <input type="checkbox" checked={rule.enabled} aria-label={`Enable ${rule.code}`}
                      data-testid={`admin-rules-settings.input.enable-${rule.code.toLowerCase()}`}
                      onChange={(e) => update(rule.code, { enabled: e.target.checked })}
                      className="h-5 w-5 accent-[#0C3B39]" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-border bg-surface-alt/60 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <button type="button" onClick={simulate} disabled={busy} data-testid="admin-rules-settings.button.i-want-to-preview-the-impact"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground whitespace-nowrap disabled:opacity-50 sm:w-auto">
            <FlaskConical className="h-4 w-4" />I want to preview the impact
          </button>
          <p className="text-sm text-muted-foreground">
            Simulation re-checks {meta.applications_in_scope} applications. {dirty ? "Nothing is saved yet." : "No unsaved edits."}
          </p>
        </div>
      </section>

      {!simulation ? (
        <section aria-labelledby="sim-idle-h" className="mt-6 rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center shadow-sm">
          <span aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <FlaskConical className="h-6 w-6" />
          </span>
          <h2 className="mx-auto mt-4 max-w-[46ch] font-display text-xl font-semibold" id="sim-idle-h">
            {changed.length
              ? `Draft changed ${changed.map((c) => `${c.code} → ${formatNumber(c.threshold, 1)} ${c.unit}`).join(", ")} — preview who is affected`
              : "No simulation yet — adjust a threshold and preview who is affected"}
          </h2>
          <p className="mx-auto mt-2 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
            Choose “I want to preview the impact” to re-check every application against the draft rule set before saving.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
            <button type="button" onClick={simulate} disabled={busy} data-testid="admin-rules-settings.button.i-want-to-run-the-simulation-now"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground sm:w-auto">
              <Play className="h-4 w-4" />I want to run the simulation now
            </button>
            <Link to="/admin-dashboard" data-testid="admin-rules-settings.link.back-to-review-dashboard"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold sm:w-auto">
              Back to review dashboard
            </Link>
          </div>
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            draft: {changed.length ? changed.map((c) => `${c.code} ${formatNumber(c.threshold, 1)} ${c.unit}`).join(" · ") : "unchanged"}
          </p>
        </section>
      ) : (
        <section aria-labelledby="sim-h" aria-live="polite" className="mt-6 overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          <div className="bg-accent/15 px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <FlaskConical className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-semibold" id="sim-h">
                  Simulation complete — {simulation.changed} of {simulation.total} would change outcome
                </h2>
                <p className="mt-1 text-sm">
                  {simulation.new_review} would move to manual review, {simulation.new_blocking} would be blocked.
                  Simulation only — nothing saved. Results are <span className="font-semibold">not legally verified</span>.
                </p>
              </div>
              <p className="shrink-0 font-mono text-xs">{simulation.run_at}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1">◷ {simulation.new_review} new REVIEW</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1">⚠ {simulation.new_blocking} new BLOCKING</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1">✓ {simulation.unchanged} unchanged</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">Applications whose AI result would change under the draft</caption>
              <thead>
                <tr className="text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 sm:px-6" scope="col">Application</th>
                  <th className="px-4 py-3" scope="col">Peak</th>
                  <th className="px-4 py-3" scope="col">Current</th>
                  <th className="px-4 py-3" scope="col">Simulated</th>
                  <th className="px-4 py-3" scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {simulation.changes.map((change) => (
                  <tr key={change.id} className="border-b border-border hover:bg-surface-alt">
                    <td className="px-4 py-3 sm:px-6">
                      <Link to={`/admin-application-detail?id=${change.id}`}
                        data-testid={`admin-rules-settings.link.${change.reference.toLowerCase()}`}
                        className="font-mono font-semibold text-primary underline">{change.reference}</Link>
                      <span className="block text-xs text-muted-foreground">{change.applicant} · {change.city} · {change.submitted_at}</span>
                    </td>
                    <td className="px-4 py-3 font-mono">{formatNumber(change.peak_capacity_kwp, 1)} kWp</td>
                    <td className="px-4 py-3"><StatusBadge status={change.current} /></td>
                    <td className="px-4 py-3"><StatusBadge status={change.simulated} /></td>
                    <td className={`px-4 py-3 font-semibold ${change.severity === "BLOCKING" ? "text-error" : change.severity === "REVIEW" ? "text-warning" : "text-muted-foreground"}`}>
                      ▲ {change.rule}
                    </td>
                  </tr>
                ))}
                {simulation.changes.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">No application would change under this draft.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:px-6">
            <button type="button" onClick={save} disabled={busy} data-testid="admin-rules-settings.link.i-want-to-save-this-draft"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground sm:w-auto">
              <Save className="h-4 w-4" />I want to save this draft
            </button>
            <button type="button" onClick={() => setSimulation(null)} data-testid="admin-rules-settings.button.discard-simulation"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground sm:w-auto">
              <X className="h-4 w-4" />Discard simulation
            </button>
            <p className="text-xs text-muted-foreground sm:ml-auto">
              Auto-approved cases keep “Approved – decided by AI agent”.{" "}
              <Link to="/admin-dashboard" data-testid="admin-rules-settings.link.view-all-18-affected" className="underline">
                View all {simulation.changed} affected
              </Link>
            </p>
          </div>
        </section>
      )}

      <footer className="mt-6 flex flex-col gap-2 border-t border-border pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>Rule changes are versioned. Reset restores the certified EU + DE/FR/ES/NL default set.</p>
        <p className="font-mono">admin · rule set v{version}</p>
      </footer>
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        <Link to="/admin-dashboard" data-testid="admin-rules-settings.link.review-dashboard" className="underline">Review dashboard</Link>
        <Link to="/admin-application-detail" data-testid="admin-rules-settings.link.application-review" className="underline">Application review</Link>
        <button type="button" onClick={() => window.location.assign("/sign-in")} data-testid="admin-rules-settings.link.sign-out-admin" className="underline">Sign out (admin)</button>
      </div>
      <a href="#rules-h" data-testid="admin-rules-settings.link.skip-to-rule-editor" className="sr-only focus:not-sr-only">Skip to rule editor</a>
      <DormantState id="simulated">
        <DormantLink id="admin-rules-settings.link.i-want-to-save-this-draft" />
        <DormantButton id="admin-rules-settings.button.discard-simulation" />
        <DormantLink id="admin-rules-settings.link.view-all-18-affected" />
      </DormantState>
      <DormantState id="sidebar">
        <DormantLink id="admin-rules-settings.link.rules-settings" />
        <DormantLink id="admin-rules-settings.link.review-dashboard-2" />
        <DormantLink id="admin-rules-settings.link.application-review-2" />
        <DormantLink id="admin-rules-settings.link.rules-settings-2" />
      </DormantState>
      <Link to="/admin-dashboard" data-testid="admin-rules-settings.link.solargrid-eu-regulation-review-workspace" className="sr-only">SolarGrid EU · Regulation review workspace</Link>
    </>
  );
}

