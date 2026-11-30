import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CircleCheck, CircleX, Download, LayoutList, Plus, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import { AsyncView, useAsync } from "../kit/async";
import { formatCapacity, formatDate } from "../kit/format";
import { ApplicantShell, BackLink, Breadcrumb } from "../kit/shell";
import { StatusBadge } from "../kit/ui";
import { DormantButton, DormantLink, DormantState } from "../kit/dormant";

export default function ApplicantDetailPage() {
  const [params] = useSearchParams();
  const requested = Number(params.get("id"));
  const list = useAsync(() => (requested ? Promise.resolve(null) : api.myApplications()), [requested]);
  const [fallbackId, setFallbackId] = useState<number | null>(null);
  useEffect(() => {
    // No id in the URL: show the most telling dossier (a conditional decision).
    const items = list.data?.items ?? [];
    if (requested || !items.length) return;
    setFallbackId((items.find((a) => a.status === "APPROVED_WITH_CONDITIONS") ?? items[0]).id);
  }, [requested, list.data]);
  const id = requested || fallbackId;
  const state = useAsync(() => (id ? api.application(id) : Promise.resolve(null)), [id]);

  return (
    <ApplicantShell spineRight="RULE-SOURCED · not legally verified">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb crumbs={[
          { label: "My applications", to: "/applicant-applications", testId: "applicant-application-detail.link.my-applications-crumb" },
          { label: state.data ? `Application ${state.data.reference}` : "Application" },
        ]} />
        <BackLink to="/applicant-applications" testId="applicant-application-detail.link.back-to-my-applications">
          Back to My applications
        </BackLink>
      </div>
      {!id ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
          Open an application from <Link className="underline" to="/applicant-applications">My applications</Link>.
        </div>
      ) : (
        <AsyncView state={state} loading={<div className="skeleton h-64 rounded-xl" />}>
          {(app) => app ? <Decision app={app} /> : null}
        </AsyncView>
      )}
    </ApplicantShell>
  );
}

type App = Awaited<ReturnType<typeof api.application>>;

function Decision({ app }: { app: App }) {
  const approved = app.status === "APPROVED";
  const conditional = app.status === "APPROVED_WITH_CONDITIONS";
  const rejected = app.status === "REJECTED";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs font-medium tracking-wide text-muted-foreground">
            REF {app.reference} · SUBMITTED {formatDate(app.submitted_at)}{app.decided_at ? ` · DECIDED ${formatDate(app.decided_at)}` : ""}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl" style={{ maxWidth: "28ch" }}>
            Rooftop solar {app.peak_capacity_kwp} kWp — {app.address}, {app.city}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={app.status} />
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              {app.decided_by_ai ? "AI agent" : "Grid staff"} · {app.decided_by_ai
                ? "Approved – decided by AI agent" : app.decided_by ? `Reviewed by ${app.decided_by}` : "Awaiting a decision"}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col lg:items-stretch">
          <Link to="/applicant-applications" data-testid="applicant-application-detail.link.i-want-to-see-all-my-applications"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
            <LayoutList className="h-4 w-4" />I want to see all my applications
          </Link>
          <button type="button" data-testid="applicant-application-detail.button.download-decision-letter-pdf"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground">
            <Download className="h-4 w-4" />Download decision letter (PDF)
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <section aria-labelledby="decision-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className={`flex items-start gap-3 border-b border-border px-5 py-4 sm:px-6 ${rejected ? "bg-error/10" : "bg-success/10"}`}>
              <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${rejected ? "bg-error text-error-foreground" : "bg-success text-success-foreground"}`}>
                {rejected ? <CircleX className="h-5 w-5" /> : <CircleCheck className="h-5 w-5" />}
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold" id="decision-h">
                  {rejected ? "This application was not approved" : conditional ? "Your connection is approved with conditions" : approved ? "Your connection is approved" : "Your application is in review"}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {app.decided_at
                    ? `${app.decided_by_ai ? "Approved – decided by AI agent" : "Decided by the grid review team"} on ${formatDate(app.decided_at)}.`
                    : `In review against the current rule set — deadline ${app.sla.deadline}.`}
                </p>
              </div>
            </div>
            <div className="px-5 py-4 sm:px-6">
              <dl className="grid gap-4 sm:grid-cols-3">
                <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Capacity</dt><dd className="mt-1 font-mono text-base font-semibold">{formatCapacity(app.peak_capacity_kwp, app.inverter_capacity_kva)}</dd></div>
                <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Site</dt><dd className="mt-1 text-base font-semibold">{app.postcode} {app.city}</dd></div>
                <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">SLA deadline</dt><dd className="mt-1 font-mono text-base font-semibold">{app.sla.deadline}</dd></div>
              </dl>
              <p className="mt-4 rounded-lg bg-surface-alt px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                Plain-language summary — rule citations are not legally verified. The decision letter is the binding document.
              </p>
              {rejected && app.rejection_reason && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">Reason from your reviewer</h3>
                  <blockquote className="mt-2 rounded-lg bg-surface-alt px-4 py-3 text-sm leading-relaxed">
                    “{app.rejection_reason}”
                    <footer className="mt-2 text-xs text-muted-foreground">— {app.decided_by} · {formatDate(app.decided_at)}</footer>
                  </blockquote>
                </div>
              )}
            </div>
          </section>

          {conditional && app.conditions_text && (
            <>
              <section aria-label="Action required" className="rounded-xl border border-accent/40 bg-accent/10 px-5 py-4 sm:px-6">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-5 w-5 shrink-0 text-warning">⚑</span>
                  <div>
                    <h2 className="text-sm font-semibold">Action required before <span className="font-mono">{app.sla.deadline}</span></h2>
                    <p className="mt-1 text-sm text-muted-foreground">Complete each condition and upload the proof. Without it your approval lapses.</p>
                    <Link to="/applicant-applications" data-testid="applicant-application-detail.link.i-want-to-see-how-to-book-the-meter"
                      className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-warning underline">
                      I want to see how to book the meter
                    </Link>
                  </div>
                </div>
              </section>
              <section aria-labelledby="cond-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
                <div className="border-b border-border px-5 py-4 sm:px-6">
                  <h2 className="font-display text-lg font-semibold" id="cond-h">Conditions to keep your approval</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">Complete each item and upload proof here. Your installer can do this for you.</p>
                </div>
                <ol className="divide-y divide-border">
                  {app.conditions_text.split("\n").filter(Boolean).map((line, index) => (
                    <li key={index} className="flex gap-4 px-5 py-4 sm:px-6">
                      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold">{line.replace(/^\d+\.\s*/, "")}</h3>
                          <span className="font-mono text-xs text-muted-foreground">DUE {app.sla.deadline}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">Not legally verified.</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="border-t border-border px-5 py-4 sm:px-6">
                  <Link to="/applicant-applications" data-testid="applicant-application-detail.button.i-want-to-upload-proof-for-a-condition"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground">
                    I want to upload proof for a condition
                  </Link>
                </div>
              </section>
            </>
          )}

          {rejected && (
            <section aria-labelledby="fix-h" className="rounded-xl border border-border bg-surface shadow-sm">
              <div className="border-b border-border px-5 py-4 sm:px-6">
                <h2 className="font-display text-lg font-semibold" id="fix-h">What to fix before you resubmit</h2>
              </div>
              <div className="px-5 py-4 sm:px-6">
                <p className="text-sm text-muted-foreground">{app.decision_rationale}</p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Link to="/applicant-application-form" data-testid="applicant-application-detail.link.start-a-corrected-application"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
                    Start a corrected application
                  </Link>
                </div>
              </div>
            </section>
          )}

          <section aria-labelledby="inst-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="border-b border-border px-5 py-4 sm:px-6">
              <h2 className="font-display text-lg font-semibold" id="inst-h">What you applied for</h2>
            </div>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Installation details</caption>
              <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-5 py-3 font-medium sm:px-6" scope="col">Item</th><th className="px-5 py-3 font-medium sm:px-6" scope="col">Detail</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr><td className="px-5 py-3 text-muted-foreground sm:px-6">Address</td><td className="px-5 py-3 font-medium sm:px-6">{app.address}, {app.postcode} {app.city}</td></tr>
                <tr><td className="px-5 py-3 text-muted-foreground sm:px-6">System</td><td className="px-5 py-3 font-medium sm:px-6">{formatCapacity(app.peak_capacity_kwp, app.inverter_capacity_kva)} · {app.roof_area_m2} m²</td></tr>
                <tr><td className="px-5 py-3 text-muted-foreground sm:px-6">Applicant</td><td className="px-5 py-3 font-medium sm:px-6">{app.submitted_by_name} ({app.submitted_by})</td></tr>
                <tr><td className="px-5 py-3 text-muted-foreground sm:px-6">Documents</td><td className="px-5 py-3 sm:px-6">
                  <span className="inline-flex flex-wrap gap-2">
                    {app.documents.map((doc) => (
                      <span key={doc.id} className="inline-flex items-center gap-1 rounded-full bg-surface-alt px-2 py-0.5 text-xs font-medium">{doc.filename}</span>
                    ))}
                  </span>
                </td></tr>
              </tbody>
            </table>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="next-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="border-b border-border px-5 py-4"><h2 className="font-display text-base font-semibold" id="next-h">What happens next</h2></div>
            <ol className="flex flex-col gap-4 px-5 py-4">
              {app.events.filter((e) => e.kind !== "document_uploaded").slice(-3).map((event) => (
                <li key={`${event.kind}-${event.at}`} className="flex gap-3">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><CircleCheck className="h-4 w-4" /></span>
                  <p className="text-sm"><strong className="font-semibold">{event.title}</strong> <span className="text-muted-foreground">— <span className="font-mono">{formatDate(event.at)}</span>.</span></p>
                </li>
              ))}
              {app.events.length === 0 && <li className="text-sm text-muted-foreground">Nothing logged yet.</li>}
            </ol>
            <div className="border-t border-border px-5 py-4">
              <Link to="/applicant-application-form" data-testid="applicant-application-detail.link.i-want-to-start-a-new-application"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold">
                <Plus className="h-4 w-4" />I want to start a new application
              </Link>
            </div>
          </section>
          <section aria-labelledby="help-h" className="rounded-xl border border-border bg-surface shadow-sm">
            <div className="px-5 py-4">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold" id="help-h">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />Questions about the decision?
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Write to <span className="font-medium text-foreground">netzanschluss@solargrid.eu</span> and quote <span className="font-mono">{app.reference}</span>.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                I consent to SolarGrid EU processing my data to review my grid-connection application.{" "}
                <a className="font-medium underline" data-testid="applicant-application-detail.link.privacy-notice" href="#privacy">Privacy notice</a>
              </p>
            </div>
          </section>
        </aside>
      </div>
      <DormantState id="error">
        <DormantButton id="applicant-application-detail.button.i-want-to-try-loading-again" />
        <DormantLink id="applicant-application-detail.link.back-to-my-applications-3" />
        <DormantLink id="applicant-application-detail.link.start-a-corrected-application" />
        <DormantButton id="applicant-application-detail.button.i-want-to-review-the-approval-example" />
      </DormantState>
      <DormantState id="nav">
        <DormantLink id="applicant-application-detail.link.solargrid-eu-applicant-dossier" />
        <DormantLink id="applicant-application-detail.link.my-applications" />
        <DormantLink id="applicant-application-detail.link.new-application" />
        <DormantLink id="applicant-application-detail.link.sign-out" />
        <DormantLink id="applicant-application-detail.link.new-application-2" />
        <DormantLink id="applicant-application-detail.link.my-applications-2" />
      </DormantState>
      <div className="mt-4 flex flex-wrap gap-3 text-xs">
        <Link to="/applicant-applications" data-testid="applicant-application-detail.link.my-applications-2" className="underline">My applications</Link>
        <Link to="/applicant-application-form" data-testid="applicant-application-detail.link.new-application" className="underline">New application</Link>
        <Link to="/applicant-application-form" data-testid="applicant-application-detail.link.i-want-to-correct-and-resubmit" className="underline">I want to correct and resubmit</Link>
        <Link to="/applicant-applications" data-testid="applicant-application-detail.link.back-to-my-applications-2" className="underline">Back to my applications</Link>
        {rejected && <button type="button" data-testid="applicant-application-detail.button.i-want-to-review-the-approval-example" className="underline">I want to review the approval example</button>}
      </div>
    </div>
  );
}
