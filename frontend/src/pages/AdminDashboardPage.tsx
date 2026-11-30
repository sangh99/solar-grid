import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import L, { clusteringBound, markerClusterGroup } from "../lib/leaflet-cluster";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import {
  AlarmClock, ArrowDownWideNarrow, ChevronLeft, ChevronRight, Download, Filter,
  List, MapIcon, RefreshCw, Search, SlidersHorizontal, WifiOff,
} from "lucide-react";
import { api } from "../api/client";
import type { AdminRow, Marker, Paged } from "../api/types";
import { useAsync } from "../kit/async";
import { formatCapacity, formatDate, formatNumber, stateBadge } from "../kit/format";
import { AdminShell } from "../kit/shell";
import { SlaBadge, StatusBadge } from "../kit/ui";
import { DormantButton, DormantState } from "../kit/dormant";
import { ErrorBoundary, MapErrorCard } from "../kit/error-boundary";

type View = "map" | "list" | "offline";

const STATUS_FILTERS: { key: string; label: string; icon: string; dot: string; testid: string }[] = [
  { key: "ALL", label: "All", icon: "■", dot: "", testid: "all" },
  { key: "SUBMITTED", label: "Submitted", icon: "◷", dot: "bg-chart-1", testid: "submitted" },
  { key: "APPROVED", label: "Approved", icon: "✓", dot: "bg-success", testid: "approved" },
  { key: "APPROVED_WITH_CONDITIONS", label: "With conditions", icon: "≡", dot: "bg-chart-3", testid: "with-conditions" },
  { key: "REJECTED", label: "Rejected", icon: "✕", dot: "bg-error", testid: "rejected" },
];

/** Selected state owns bg-primary; unselected keeps a neutral surface + the status dot. */
const CHIP_SELECTED = "border border-primary bg-primary text-primary-foreground";
const CHIP_IDLE = "border border-border bg-surface text-foreground hover:bg-surface-alt";

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // The error-boundary fallback links here with state { view: "list" }.
  const [view, setView] = useState<View>(
    () => (location.state as { view?: View } | null)?.view ?? "map");
  const [status, setStatus] = useState("ALL");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("sla");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [list, setList] = useState<Paged<AdminRow> | null>(null);
  const [listBusy, setListBusy] = useState(false);

  // Same status/overdue filters drive the markers, so the map and the list always agree.
  // Search stays a list affordance: typing it does not refetch the map.
  const queue = useAsync(
    () => api.queue({ status, overdue: overdueOnly }), [status, overdueOnly]);

  useEffect(() => {
    if (view !== "list") return;
    setListBusy(true);
    api.adminList({ status, q, overdue: overdueOnly, sort, dir, page, page_size: 8 })
      .then(setList)
      .catch(() => undefined)
      .finally(() => setListBusy(false));
  }, [view, status, q, sort, dir, page, overdueOnly]);

  const counts = queue.data?.counts ?? list?.counts ?? {};
  const total = counts.ALL ?? 0;
  const overdue = counts.OVERDUE ?? 0;

  // Filtering stays in place on the map: it narrows the markers, not the view.
  const applyFilter = (key: string) => {
    setStatus(key);
    setOverdueOnly(key === "OVERDUE");
    setPage(1);
    if (view !== "map") setView("list");
  };
  const markers = queue.data?.markers ?? [];

  return (
    <AdminShell navActive="queue">
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6">
        <header className="border-b border-border">
          <div className="flex flex-col gap-3 pb-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-[72ch]">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Review queue: {total} applications, {overdue} overdue
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Triage by status and grid zone. Open a file to see the AI rule check, the deterministic draft
                and the audit timeline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Queue view" className="inline-flex rounded-lg border border-border bg-surface-alt p-1">
                <button type="button" onClick={() => setView("map")} aria-pressed={view === "map"}
                  data-testid="admin-dashboard.button.map"
                  className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm ${view === "map" ? "bg-surface font-semibold shadow-sm ring-1 ring-border" : "font-medium text-muted-foreground"}`}>
                  <MapIcon className="h-4 w-4" /> Map
                </button>
                <button type="button" onClick={() => setView("list")} aria-pressed={view === "list"}
                  data-testid="admin-dashboard.button.list"
                  className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm ${view === "list" ? "bg-surface font-semibold shadow-sm ring-1 ring-border" : "font-medium text-muted-foreground"}`}>
                  <List className="h-4 w-4" /> List
                </button>
              </div>
              <Link to="/admin-rules-settings" data-testid="admin-dashboard.link.rules"
                className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
                <SlidersHorizontal className="h-4 w-4" /> Rules
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input type="search" aria-label="Search applications" value={q}
                  onChange={(e) => { setQ(e.target.value); setPage(1); }}
                  data-testid="admin-dashboard.input.search-applications"
                  placeholder="Search reference, applicant or town — e.g. SG-2026-1042"
                  className="w-full rounded-lg border border-border bg-surface-alt py-2.5 pl-9 pr-3 text-base" />
              </div>
              <div className="flex items-center gap-2">
                <button type="button" data-testid="admin-dashboard.button.oldest-sla-first"
                  onClick={() => { setSort("sla"); setDir("asc"); setPage(1); setView("list"); }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-medium">
                  <ArrowDownWideNarrow className="h-4 w-4" /> Oldest SLA first
                </button>
                <button type="button" data-testid="admin-dashboard.button.apply"
                  onClick={() => { setView("list"); setPage(1); }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                  <Filter className="h-4 w-4" /> Apply
                </button>
              </div>
            </div>
            <div aria-label="Status filters" className="flex flex-wrap items-center gap-2">
              {STATUS_FILTERS.map((f) => {
                const selected = status === f.key && !overdueOnly;
                return (
                  <button key={f.key} type="button" onClick={() => applyFilter(f.key)}
                    aria-pressed={selected}
                    data-testid={`admin-dashboard.button.${f.testid}-${counts[f.key] ?? 0}`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${selected ? CHIP_SELECTED : CHIP_IDLE}`}>
                    {f.dot
                      ? <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${f.dot}`} />
                      : <span aria-hidden="true">{f.icon}</span>} {f.label} · {counts[f.key] ?? 0}
                  </button>
                );
              })}
              <button type="button" data-testid={`admin-dashboard.button.${overdue}-overdue`}
                onClick={() => applyFilter("OVERDUE")}
                aria-pressed={overdueOnly}
                className={`inline-flex items-center gap-1.5 rounded-full bg-error px-3 py-1.5 text-xs font-semibold text-error-foreground ${overdueOnly ? "ring-2 ring-primary ring-offset-2 ring-offset-surface" : ""}`}>
                <AlarmClock className="h-3.5 w-3.5" /> {overdue} overdue
              </button>
            </div>
          </div>
        </header>

        <main className="py-4">
          {/* ---- MAP ---- */}
          <div className={view === "map" ? "flex flex-col gap-4" : "hidden"}>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <section aria-label="Application map" className="rounded-xl border border-border bg-surface shadow-sm xl:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
                  <h2 className="font-display text-lg font-semibold">Grid map — {queue.data?.total ?? 0} dossiers</h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-alt px-2 py-0.5 font-mono text-xs">
                    <RefreshCw className="h-3.5 w-3.5 text-success" /> live feed
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  {queue.error ? (
                    <div className="rounded-xl border border-error/30 bg-surface-alt p-6 text-center">
                      <p className="font-semibold">The review queue did not load</p>
                      <p className="mt-1 text-sm text-muted-foreground">{queue.error.message}</p>
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <button type="button" onClick={queue.reload} data-testid="admin-dashboard.button.i-want-to-reload-the-queue"
                          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                          I want to reload the queue
                        </button>
                        <button type="button" onClick={() => setView("offline")} data-testid="admin-dashboard.button.use-cached-copy"
                          className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
                          <WifiOff className="h-4 w-4" /> Use cached copy
                        </button>
                      </div>
                    </div>
                  ) : queue.loading ? (
                    <div className="skeleton h-72 rounded-xl" aria-label="Loading map" />
                  ) : (
                    <div className="relative">
                      <ErrorBoundary
                        fallback={(error) => (
                          <MapErrorCard message={error.message} onWorkFromList={() => setView("list")} />
                        )}>
                        <MapCanvas markers={markers} onOpen={(id) => navigate(`/admin-application-detail?id=${id}`)} />
                      </ErrorBoundary>
                      {/* empty filter keeps the (pin-less) map; the notice makes it readable */}
                      {markers.length === 0 && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                          <div role="status" data-testid="admin-dashboard.status.no-dossier-matches"
                            className="max-w-sm rounded-xl border border-border bg-surface/95 px-5 py-4 text-center shadow-sm">
                            <p className="font-semibold">No dossier matches this filter</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Pick another status or go back to All to see every dossier again.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div aria-label="Map legend" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3 text-xs font-medium">
                    {[["chart-1", "Submitted"], ["success", "Approved"], ["accent", "With conditions"], ["error", "Rejected"]].map(([token, label]) => (
                      <span key={label} className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cssColor(token) }} /> {label}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-chart-5 font-mono text-[10px] font-bold text-white">●</span>
                      Cluster — zoom to split
                    </span>
                  </div>
                </div>
              </section>

              <div className="flex flex-col gap-4">
                <section aria-label="Overdue attention" className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                  <span className="inline-flex items-center gap-1 rounded-full bg-error px-2 py-0.5 text-xs font-semibold text-error-foreground">
                    <AlarmClock className="h-3.5 w-3.5" /> OVERDUE
                  </span>
                  <h2 className="mt-2 font-display text-xl font-bold">
                    {overdue} files past the {queue.data?.sla_days ?? 14}-day SLA
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {(queue.data?.overdue ?? []).length
                      ? `Oldest: ${queue.data!.overdue[0].reference} from ${queue.data!.overdue[0].applicant} waits ${queue.data!.overdue[0].sla.days_used} days in ${queue.data!.overdue[0].city}. Clear these before new submissions.`
                      : "No file has breached its review deadline."}
                  </p>
                  <div className="mt-3 space-y-2 font-mono text-xs">
                    {(queue.data?.overdue ?? []).slice(0, 3).map((row) => (
                      <div key={row.id} className="flex justify-between rounded-lg bg-surface-alt px-3 py-2">
                        <span>{row.reference} · {row.sla.days_used}d</span>
                        <span className="font-semibold text-error">+{row.sla.overdue_days}d over</span>
                      </div>
                    ))}
                  </div>
                  <button type="button"
                    onClick={() => { setOverdueOnly(true); setStatus("ALL"); setView("list"); }}
                    data-testid="admin-dashboard.link.i-want-to-triage-overdue-first"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground">
                    I want to triage overdue first <ChevronRight className="h-4 w-4" />
                  </button>
                </section>

                <section aria-label="Next in queue" className="rounded-xl border border-border bg-surface shadow-sm">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <h2 className="font-display text-base font-semibold">Next in queue</h2>
                    <button type="button" onClick={() => setView("list")} data-testid="admin-dashboard.button.i-want-to-see-the-full-list"
                      className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                      I want to see the full list <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  <ul className="divide-y divide-border">
                    {(queue.data?.next_in_queue ?? []).map((row) => (
                      <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                          {row.applicant_initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{row.reference} · {row.city} rooftop {formatNumber(row.peak_capacity_kwp, 1)} kWp</p>
                          <p className="font-mono text-xs text-muted-foreground">{row.applicant} · {formatDate(row.submitted_at)}</p>
                        </div>
                        <StatusBadge status={row.status} />
                      </li>
                    ))}
                  </ul>
                  <div className="px-4 py-3">
                    <button type="button"
                      onClick={() => navigate(`/admin-application-detail?id=${queue.data?.next_in_queue?.[0]?.id ?? ""}`)}
                      data-testid="admin-dashboard.link.i-want-to-open-the-top-file"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
                      I want to open the top file <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>

          {/* ---- LIST ---- */}
          <div className={view === "list" ? "flex flex-col gap-4" : "hidden"}>
            <section aria-label="Review queue table" className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
                <h2 className="font-display text-lg font-semibold">
                  {list?.total ?? total} files{status !== "ALL" ? ` · ${status.toLowerCase().replace(/_/g, " ")}` : ""} — sorted by {sort === "sla" ? "oldest SLA" : sort}
                </h2>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setView("map")} data-testid="admin-dashboard.button.back-to-map"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium">
                    <MapIcon className="h-4 w-4" /> Back to map
                  </button>
                  <button type="button" data-testid="admin-dashboard.button.export-csv"
                    onClick={() => exportCsv(list?.items ?? [])}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium">
                    <Download className="h-4 w-4" /> Export CSV
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 sm:px-5" scope="col">
                        <button type="button" onClick={() => toggleSort("reference")} className="font-semibold hover:text-foreground">Reference ⇅</button>
                      </th>
                      <th className="px-4 py-3" scope="col">Applicant / Site</th>
                      <th className="px-4 py-3" scope="col">
                        <button type="button" onClick={() => toggleSort("status")} className="font-semibold hover:text-foreground">Status ⇅</button>
                      </th>
                      <th className="px-4 py-3 text-right font-mono" scope="col">
                        <button type="button" onClick={() => toggleSort("capacity")} className="font-semibold hover:text-foreground">Capacity ⇅</button>
                      </th>
                      <th className="px-4 py-3" scope="col">
                        <button type="button" onClick={() => toggleSort("sla")} className="font-semibold hover:text-foreground">SLA ⇅</button>
                      </th>
                      <th className="px-4 py-3 text-right" scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(list?.items ?? []).map((row) => (
                      <tr key={row.id} className="border-b border-border hover:bg-surface-alt">
                        <td className="px-4 py-3 font-mono text-xs font-semibold sm:px-5">
                          {row.reference}<br /><span className="font-normal text-muted-foreground">{row.submitted_at}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold">{row.applicant}</span><br />
                          <span className="text-muted-foreground">{row.city} · {row.country}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <StatusBadge status={row.status} />
                            {row.sla.overdue && <SlaBadge overdue daysLeft={row.sla.days_left} />}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">{formatCapacity(row.peak_capacity_kwp)}</td>
                        <td className={`px-4 py-3 font-mono text-xs ${row.sla.overdue ? "font-semibold text-error" : "text-muted-foreground"}`}>
                          {row.sla.days_used}d · {row.sla.overdue ? `+${row.sla.overdue_days} over` : `${row.sla.days_left} left`}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link to={`/admin-application-detail?id=${row.id}`} data-testid="admin-dashboard.link.open"
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">
                            {["APPROVED", "REJECTED", "APPROVED_WITH_CONDITIONS"].includes(row.status) ? "View" : "Open"}
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {!listBusy && (list?.items ?? []).length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">No application matches these filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-col gap-2 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="font-mono text-xs text-muted-foreground">
                  SHOWING {list?.items.length ? (list.page - 1) * list.page_size + 1 : 0}–{(list?.page ?? 1) * (list?.page_size ?? 8) > (list?.total ?? 0) ? list?.total ?? 0 : (list?.page ?? 1) * (list?.page_size ?? 8)} OF {list?.total ?? 0} · PAGE {list?.page ?? 1} OF {list?.pages ?? 1}
                </p>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={(list?.page ?? 1) <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
                    data-testid="admin-dashboard.button.prev"
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium disabled:opacity-50">
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <span className="font-mono text-xs">{list?.page ?? 1} / {list?.pages ?? 1}</span>
                  <button type="button" disabled={(list?.page ?? 1) >= (list?.pages ?? 1)}
                    onClick={() => setPage((p) => p + 1)} data-testid="admin-dashboard.button.next"
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ---- MAP OFFLINE (canvas fallback) ---- */}
          <div className={view === "offline" ? "flex flex-col gap-4" : "hidden"}>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <section aria-label="Offline map fallback" className="rounded-xl border border-border bg-surface shadow-sm xl:col-span-2">
                <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
                  <h2 className="font-display text-lg font-semibold">Grid map — offline canvas</h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning">
                    <WifiOff className="h-3.5 w-3.5" />cached
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <div role="alert" className="flex items-start gap-3 rounded-xl bg-warning/10 p-4 text-sm">
                    <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                    <div>
                      <p className="font-semibold">Map tiles are offline — showing the cached canvas.</p>
                      <p className="mt-0.5 text-muted-foreground">Positions are approximate. The queue stays fully usable.</p>
                    </div>
                  </div>
                  <OfflineCanvas markers={markers} counts={counts} onOpen={(id) => navigate(`/admin-application-detail?id=${id}`)} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setView("map")} data-testid="admin-dashboard.button.i-want-to-retry-the-live-map"
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                      <RefreshCw className="h-4 w-4" /> I want to retry the live map
                    </button>
                    <button type="button" onClick={() => setView("list")} data-testid="admin-dashboard.button.i-want-to-work-from-the-list"
                      className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
                      <List className="h-4 w-4" /> I want to work from the list
                    </button>
                  </div>
                </div>
              </section>
              <section aria-label="Queue while offline" className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                <span className="inline-flex items-center gap-1 rounded-full bg-error px-2 py-0.5 text-xs font-semibold text-error-foreground">
                  <AlarmClock className="h-3.5 w-3.5" /> {overdue} OVERDUE
                </span>
                <h2 className="mt-2 font-display text-lg font-bold">Queue stays triageable offline</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {(queue.data?.overdue ?? []).slice(0, 3).map((row) => (
                    <li key={row.id} className="flex justify-between gap-2 rounded-lg bg-surface-alt px-3 py-2">
                      <span className="font-mono text-xs font-semibold">{row.reference} · {formatCapacity(row.peak_capacity_kwp)}</span>
                      <button type="button" onClick={() => navigate(`/admin-application-detail?id=${row.id}`)}
                        className="font-semibold text-primary underline">Open</button>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 font-mono text-xs text-muted-foreground">CACHED {total} RECORDS · ACTIONS QUEUE AND SYNC LATER</p>
              </section>
            </div>
          </div>

          <DormantState id="loading">
            <DormantButton id="admin-dashboard.link.i-want-to-sign-out">I want to sign out</DormantButton>
            <DormantButton id="admin-dashboard.button.i-want-to-reload-the-queue">I want to reload the queue</DormantButton>
            <DormantButton id="admin-dashboard.button.use-cached-copy">Use cached copy</DormantButton>
          </DormantState>
          <p className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <span className="font-mono">SOLARGRID EU · REVIEW DOSSIER · UC-4 / UC-8 · NFR-2</span>
            <span>Municipal reviewer session · decisions are logged with rule citations</span>
          </p>
        </main>
      </div>
    </AdminShell>
  );

  function toggleSort(key: string) {
    if (sort === key) setDir(dir === "asc" ? "desc" : "asc");
    else { setSort(key); setDir("asc"); }
    setPage(1);
  }
}

function exportCsv(rows: AdminRow[]) {
  const header = ["reference", "applicant", "city", "country", "status", "kwp", "submitted", "sla_deadline"];
  const lines = [header.join(",")].concat(rows.map((r) => [
    r.reference, r.applicant, r.city, r.country, r.status, r.peak_capacity_kwp,
    r.submitted_at, r.sla.deadline,
  ].join(",")));
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "solargrid-queue.csv";
  a.click();
  URL.revokeObjectURL(url);
}

const DEFAULT_CENTER: L.LatLngTuple = [50.2, 6.2];
const DEFAULT_ZOOM = 5;

/** Coordinates fit for the viewport: no NaN/Infinity and never the (0,0) origin. */
export function mappableMarkers(markers: Marker[]): Marker[] {
  return markers.filter((m) =>
    Number.isFinite(m.lat) && Number.isFinite(m.lng) && !(m.lat === 0 && m.lng === 0));
}

function MapCanvas({ markers, onOpen }: { markers: Marker[]; onOpen: (id: number) => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const map = L.map(ref.current, { scrollWheelZoom: false })
      .setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    mapRef.current = map;
    const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap", maxZoom: 18,
    });
    let failures = 0;
    layer.on("tileerror", () => { failures += 1; if (failures >= 3) setTilesFailed(true); });
    layer.addTo(map);
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const group = markerLayerGroup();
    markers.forEach((m) => {
      const icon = L.divIcon({
        className: "",
        html: `<span class="marker-pin" style="display:block;background:${cssColor(m.color)}"></span>`,
        iconSize: [18, 18],
      });
      const marker = L.marker([m.lat, m.lng], { icon, title: m.reference });
      marker.bindPopup(
        `<div style="font-family:var(--font-sans);min-width:170px">` +
        `<p style="font-weight:700;margin:0">${m.reference}</p>` +
        `<p style="margin:2px 0;font-size:12px;color:#4a6560">${m.applicant} · ${m.city} · ${m.kwp} kWp</p>` +
        `<a href="#" data-open="${m.id}" style="color:#0c3b39;font-weight:700;font-size:12px">Open dossier →</a></div>`);
      group.addLayer(marker);
    });
    map.addLayer(group);
    const onPopupOpen = (e: L.PopupEvent) => {
      const link = (e.popup.getElement() as HTMLElement | null)?.querySelector("[data-open]");
      link?.addEventListener("click", (ev) => {
        ev.preventDefault();
        onOpen(Number((link as HTMLElement).getAttribute("data-open")));
      });
    };
    map.on("popupopen", onPopupOpen);
    // only placeable markers: non-finite and (0,0) points would frame half the globe
    const usable = mappableMarkers(markers);
    if (usable.length) {
      map.fitBounds(L.latLngBounds(usable.map((m) => [m.lat, m.lng] as [number, number])),
        { padding: [24, 24] });
    } else {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    }
    return () => { map.off("popupopen", onPopupOpen); map.removeLayer(group); };
  }, [markers, onOpen]);

  return (
    <div>
      {tilesFailed && (
        <p role="status" className="mb-2 rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">
          Tile server unreachable — markers are drawn on a plain background.
        </p>
      )}
      <div ref={ref} aria-label="Clustered map of applications" role="application"
        className={`h-72 w-full overflow-hidden rounded-xl border border-border sm:h-96 ${tilesFailed ? "bg-surface-alt" : ""}`} />
    </div>
  );
}

let clusterWarningLogged = false;

/**
 * Clustered layer when the plugin registered on this Leaflet, plain layer group otherwise.
 * `markerClusterGroup()` itself falls back, so this only warns — never throws, never blanks.
 */
export function markerLayerGroup(instance: typeof L = L): L.LayerGroup {
  const options = { showCoverageOnHover: false, maxClusterRadius: 40 };
  if (!clusteringBound(instance) && !clusterWarningLogged) {
    clusterWarningLogged = true;
    console.warn("Marker clustering is unavailable — rendering unclustered pins.");
  }
  return markerClusterGroup(options, instance);
}

function cssColor(token: string): string {
  const map: Record<string, string> = {
    "chart-1": "#1f63a8", success: "#177a49", accent: "#e8890c", error: "#be2a2a",
  };
  return map[token] ?? "#0c3b39";
}

function OfflineCanvas({ markers, counts, onOpen }: {
  markers: Marker[]; counts: Record<string, number>; onOpen: (id: number) => void;
}) {
  const zones = useMemo(() => {
    const groups: Record<string, Marker[]> = {};
    markers.forEach((m) => { (groups[m.country] ||= []).push(m); });
    return groups;
  }, [markers]);
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface-alt">
      <svg viewBox="0 0 640 300" role="img" aria-label="Cached schematic grid of applications by zone" className="h-auto w-full">
        <rect width="640" height="300" fill="rgb(243 247 245)" />
        <g stroke="rgb(12 59 57 / 0.12)">
          <line x1="0" x2="640" y1="75" y2="75" /><line x1="0" x2="640" y1="150" y2="150" />
          <line x1="0" x2="640" y1="225" y2="225" />
          <line x1="320" x2="320" y1="0" y2="300" />
        </g>
        {Object.entries(zones).map(([country, list], index) => {
          const x = index % 2 === 0 ? 24 : 344;
          const y = index < 2 ? 30 : 170;
          return (
            <g key={country}>
              <text x={x} y={y} fill="rgb(74 101 96)" fontFamily="IBM Plex Mono, monospace" fontSize="11">
                ZONE {country} · {list.length}
              </text>
              {list.slice(0, 5).map((m, i) => (
                <g key={m.id} onClick={() => onOpen(m.id)} style={{ cursor: "pointer" }}>
                  <rect x={x + i * 44} y={y + 12} width="38" height="14" rx="7"
                    fill={cssColor(m.color)} opacity="0.85" />
                  <text x={x + i * 44} y={y + 46} fill="rgb(16 42 40)" fontFamily="IBM Plex Mono, monospace" fontSize="9">
                    {m.reference.slice(-4)}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
        <text x="24" y="292" fill="rgb(74 101 96)" fontFamily="IBM Plex Mono, monospace" fontSize="10">
          ALL {counts.ALL ?? 0} · SUBMITTED {counts.SUBMITTED ?? 0} · OVERDUE {counts.OVERDUE ?? 0}
        </text>
      </svg>
    </div>
  );
}

export { stateBadge };
