import { Link } from "react-router-dom";
import { ChevronRight, Plus } from "lucide-react";
import { api } from "../api/client";
import type { ApplicationSummary } from "../api/types";
import { AsyncView, useAsync } from "../kit/async";
import { useAuth } from "../kit/auth";
import { formatCapacity, formatDate, formatNumber } from "../kit/format";
import { ApplicantShell } from "../kit/shell";
import { EmptyState, StatusBadge } from "../kit/ui";
import { DormantButton, DormantLink, DormantState } from "../kit/dormant";

export default function ApplicantApplicationsPage() {
  const { user } = useAuth();
  const state = useAsync(() => api.myApplications(), []);

  return (
    <ApplicantShell spineRight={`REF SG-2026 · SLA 14 DAYS · ${formatDate(new Date().toISOString())}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[70ch]">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">My applications</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Your grid-connection requests as <span className="font-mono text-[13px] text-foreground">{user?.username}</span> — capacities in kWp/kVA, dates in ISO format.
          </p>
        </div>
        <Link to="/applicant-application-form" data-testid="applicant-applications.link.i-want-to-start-a-new-application"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto">
          <Plus className="h-4 w-4" />I want to start a new application
        </Link>
      </div>

      <div className="mt-6">
        <AsyncView state={state}>
          {(data) => data.items.length === 0 ? (
            <EmptyState
              title="No applications yet"
              body={<>You have not submitted a grid-connection request. A complete request takes about 10 minutes: address, roof details, capacity in kWp/kVA, and your consent.</>}
              action={
                <Link to="/applicant-application-form" data-testid="applicant-applications.link.i-want-to-create-my-first-application"
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
                  <Plus className="h-4 w-4" />I want to create my first application
                </Link>
              }
            />
          ) : <Populated data={data} />}
        </AsyncView>
      </div>
    </ApplicantShell>
  );
}

// Row ids come verbatim from the approved design (the four demo dossiers).
const DESIGN_ROW_IDS: Record<string, string> = {
  "SG-2026-1042": "applicant-applications.link.sg-2026-1042-approved-sonnenweg-14-10115",
  "SG-2026-1038": "applicant-applications.link.sg-2026-1038-conditional-lagerhalle-ost",
  "SG-2026-1031": "applicant-applications.link.sg-2026-1031-submitted-gartenstr-7-9-6-k",
  "SG-2026-1024": "applicant-applications.link.sg-2026-1024-rejected-mauerpark-3-15-2-k",
};

function rowTestId(app: ApplicationSummary): string {
  return DESIGN_ROW_IDS[app.reference]
    ?? `applicant-applications.link.${app.reference.toLowerCase()}-${app.status.toLowerCase()}`;
}

function Populated({ data }: { data: Awaited<ReturnType<typeof api.myApplications>> }) {
  const conditional = data.items.find((a) => a.status === "APPROVED_WITH_CONDITIONS");
  const counts = data.counts;
  const summary = `${data.total} request${data.total === 1 ? "" : "s"} · ${counts.APPROVED ?? 0} approved · ${counts.APPROVED_WITH_CONDITIONS ?? 0} conditional · ${counts.SUBMITTED ?? 0} in review · ${counts.REJECTED ?? 0} rejected`;

  return (
    <div className="flex flex-col gap-4">
      {conditional && (
        <div className="flex flex-col gap-2 rounded-xl border border-accent/40 bg-accent/15 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm">
            <span className="mt-0.5 shrink-0 text-warning">⚑</span>
            <span><strong className="font-semibold">{conditional.reference} approved with conditions</strong> — upload the required proof by <span className="font-mono text-[13px]">{(conditional.conditions_text || "").match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? conditional.sla.deadline}</span> to keep the decision.</span>
          </p>
          <Link to={`/applicant-application-detail?id=${conditional.id}`} data-testid="applicant-applications.link.view-conditions"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold underline">
            View conditions<ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <p role="note" className="text-xs text-muted-foreground">{summary}. Select a row to open its dossier.</p>

      <section aria-label="Applications table" className="hidden overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3 font-semibold" scope="col">Reference</th>
              <th className="px-4 py-3 font-semibold" scope="col">Installation</th>
              <th className="px-4 py-3 font-semibold" scope="col">Capacity</th>
              <th className="px-4 py-3 font-semibold" scope="col">Submitted</th>
              <th className="px-4 py-3 font-semibold" scope="col">Status</th>
              <th className="px-4 py-3 font-semibold" scope="col">Decision</th>
              <th className="px-4 py-3" scope="col"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.items.map((app) => (
              <tr key={app.id} className="border-b border-border hover:bg-surface-alt">
                <td className="px-4 py-3 font-mono text-[13px] font-semibold">{app.reference}</td>
                <td className="px-4 py-3">
                  <span className="block font-medium">{app.address}, {app.postcode} {app.city}</span>
                  <span className="block text-xs text-muted-foreground">{app.installation_type}</span>
                </td>
                <td className="px-4 py-3 font-mono text-[13px]">{formatCapacity(app.peak_capacity_kwp, app.inverter_capacity_kva)}</td>
                <td className="px-4 py-3 font-mono text-[13px]">{formatDate(app.submitted_at)}</td>
                <td className="px-4 py-3"><StatusBadge status={app.status} /></td>
                <td className="px-4 py-3">
                  <span className="block text-[13px] font-medium">{app.decision_label?.title}</span>
                  <span className="block text-xs text-muted-foreground">{app.decision_label?.sub}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/applicant-application-detail?id=${app.id}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline">
                    Open<ChevronRight className="h-4 w-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-label="Applications list" className="flex flex-col gap-3 md:hidden">
        {data.items.map((app) => (
          <Link key={app.id} to={`/applicant-application-detail?id=${app.id}`}
            data-testid={rowTestId(app)}
            className="block rounded-xl border border-border bg-surface p-4 shadow-sm">
            <span className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold">{app.reference}</span>
              <StatusBadge status={app.status} />
            </span>
            <span className="mt-1 block text-sm font-medium">{app.address} · {formatNumber(app.peak_capacity_kwp, 1)} kWp</span>
            <span className="mt-1 block text-[13px]">{app.decision_label?.title}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Submitted {formatDate(app.submitted_at)}</span>
          </Link>
        ))}
      </section>

      <DormantState id="empty">
        <DormantLink id="applicant-applications.link.i-want-to-create-my-first-application" />
      </DormantState>
      <DormantState id="loading">
        <DormantButton id="applicant-applications.button.i-want-to-try-loading-again" />
      </DormantState>
      <DormantState id="mobile-nav">
        <DormantLink id="applicant-applications.link.skip-to-applications" />
        <DormantLink id="applicant-applications.link.back-to-sign-in" />
        <DormantLink id="applicant-applications.link.applications" />
        <DormantLink id="applicant-applications.link.new" />
        <DormantLink id="applicant-applications.link.sign-out-2" />
      </DormantState>
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>All rule citations are shown with their source and are not legally verified.</p>
        <p className="font-mono text-[11px]">EU-01 ELIGIBILITY · DE-02 GRID CAPACITY</p>
      </div>
    </div>
  );
}
