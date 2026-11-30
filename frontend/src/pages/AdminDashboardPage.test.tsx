import { describe, expect, it, vi, beforeAll, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../kit/auth";
import { ErrorBoundary, MapErrorCard } from "../kit/error-boundary";
import { api } from "../api/client";
import L, { clusterConstructor, clusteringBound } from "../lib/leaflet-cluster";
import { pinGlobalLeaflet } from "../lib/leaflet";

/**
 * The real `leaflet` and `leaflet.markercluster` packages run here; only the API client is
 * stubbed. Mocking the plugin is exactly what let the production break
 * (`TypeError: L.MarkerClusterGroup is not a constructor`) through the suite.
 */
const { marker, row } = vi.hoisted(() => ({
  marker: { id: 1, reference: "SG-2026-1001", lat: 52.5, lng: 13.4, city: "Berlin",
    country: "DE", status: "SUBMITTED", color: "chart-1", kwp: 9.8, applicant: "Anna Schmidt" },
  row: { id: 1, reference: "SG-2026-1001", applicant: "Anna Schmidt", applicant_initials: "AS",
    city: "Berlin", country: "DE", status: "SUBMITTED", peak_capacity_kwp: 9.8,
    submitted_at: "2026-11-14",
    sla: { deadline: "2026-11-28", days_used: 18, days_left: 0, overdue: true, overdue_days: 4 } },
}));

vi.mock("../api/client", async () => {
  const actual = await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    api: {
      ...actual.api,
      me: vi.fn().mockResolvedValue({ id: 1, username: "admin", name: "Grid Admin",
        email: "admin@solargrid.eu", role: "admin", initials: "GA" }),
      queue: vi.fn().mockResolvedValue({
        counts: { ALL: 1, SUBMITTED: 1, OVERDUE: 1 }, total: 1, sla_days: 14,
        markers: [marker], overdue: [row], next_in_queue: [row], legend: [],
      }),
      adminList: vi.fn().mockResolvedValue({ items: [row], total: 1, page: 1, page_size: 8,
        pages: 1, sort: "sla", dir: "asc", counts: { ALL: 1 } }),
    },
  };
});

const renderDashboard = async () => {
  const AdminDashboardPage = (await import("./AdminDashboardPage")).default;
  render(
    <MemoryRouter initialEntries={["/admin-dashboard"]}>
      <AuthProvider><AdminDashboardPage /></AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByText(/Review queue: 1 applications/);
};

/** jsdom has no layout: give Leaflet's container a size once, for the whole file. */
beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 800, height: 400, top: 0, left: 0, bottom: 400, right: 800, x: 0, y: 0,
    toJSON: () => ({}),
  } as DOMRect);
});

beforeEach(() => {
  localStorage.setItem("solargrid.token", "test-token");
  pinGlobalLeaflet();
});

describe("AdminDashboardPage map view", () => {
  it("draws the map with clustered pins through the real plugin", async () => {
    expect(clusteringBound()).toBe(true);
    const addLayer = vi.spyOn(clusterConstructor()!.prototype as L.LayerGroup, "addLayer");
    await renderDashboard();
    await waitFor(() => expect(addLayer).toHaveBeenCalled());
    expect(screen.getByLabelText("Clustered map of applications")).toBeInTheDocument();
    expect(screen.getByText(/Grid map — 1 dossiers/)).toBeInTheDocument();
    // the pin landed inside a MarkerClusterGroup, not a plain L.layerGroup
    const [cluster] = addLayer.mock.instances as unknown as L.FeatureGroup[];
    expect(cluster).toBeInstanceOf(clusterConstructor() as unknown as typeof L.FeatureGroup);
  });

  /**
   * The production incident: another classic script reassigns `globalThis.L` after the bundle
   * ran, the UMD plugin's factory then closes over a foreign object and the map throws
   * `TypeError: L.MarkerClusterGroup is not a constructor`.
   */
  it("keeps clustering bound when another script reassigns globalThis.L", async () => {
    const addLayer = vi.spyOn(clusterConstructor()!.prototype as L.LayerGroup, "addLayer");
    try { (globalThis as unknown as { L: unknown }).L = { Marker: class NotLeaflet {} }; }
    catch { /* pinned: strict code throws, sloppy code no-ops — either way nothing lands */ }

    await renderDashboard();
    await waitFor(() => expect(addLayer).toHaveBeenCalled());
    expect(screen.queryByText(/The map could not be drawn/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Clustered map of applications")).toBeInTheDocument();
  });

  it("falls back to an unclustered layer group and warns once when the plugin is unbound", async () => {
    // pre-fix this was the production crash: a plugin bound to a foreign Leaflet
    const foreign = {
      FeatureGroup: class ForeignFeatureGroup {},
      layerGroup: vi.fn(() => ({ plain: true })),
    } as unknown as typeof L;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { markerLayerGroup } = await import("./AdminDashboardPage");

    expect(markerLayerGroup(foreign)).toEqual({ plain: true });
    expect(markerLayerGroup(foreign)).toEqual({ plain: true });
    expect(foreign.layerGroup).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("Marker clustering is unavailable — rendering unclustered pins.");
  });
});

describe("AdminDashboardPage status filter chips", () => {
  it("keeps the All chip neutral when unselected and reserves bg-primary for the selection", async () => {
    await renderDashboard();
    const all = () => screen.getByTestId("admin-dashboard.button.all-1");
    const submitted = () => screen.getByTestId("admin-dashboard.button.submitted-1");
    // selected by default
    expect(all().className).toMatch(/bg-primary/);
    expect(all().className).toMatch(/text-primary-foreground/);

    fireEvent.click(submitted());
    await waitFor(() => expect(submitted().className).toMatch(/bg-primary/));
    expect(submitted().className).toMatch(/text-primary-foreground/);
    // unselected: no bg-primary, readable foreground text over the surface
    expect(all().className).not.toMatch(/bg-primary/);
    expect(all().className).toMatch(/bg-surface/);
    expect(all().className).toMatch(/text-foreground/);
    expect(all().className).toMatch(/border-border/);
  });

  it("filters in place and keeps the Map view active", async () => {
    await renderDashboard();
    expect(screen.getByTestId("admin-dashboard.button.map")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("admin-dashboard.button.submitted-1"));
    await waitFor(() => expect((api.queue as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[0])
      .toEqual({ status: "SUBMITTED", overdue: false }));
    expect(screen.getByTestId("admin-dashboard.button.map")).toHaveAttribute("aria-pressed", "true");
    expect(api.adminList).not.toHaveBeenCalled();
  });

  it("keeps the map on screen with a readable notice when nothing matches", async () => {
    const queue = api.queue as ReturnType<typeof vi.fn>;
    const full = await queue();
    queue.mockImplementation(async (params?: { status?: string }) => (
      params?.status === "REJECTED" ? { ...full, total: 0, markers: [], overdue: [] } : full));
    await renderDashboard();
    fireEvent.click(screen.getByTestId("admin-dashboard.button.rejected-0"));
    await waitFor(() => expect(screen.getByTestId("admin-dashboard.status.no-dossier-matches"))
      .toHaveTextContent("No dossier matches this filter"));
    // the map canvas stays mounted — no blank box, no unmount/refit churn
    expect(screen.getByLabelText("Clustered map of applications")).toBeInTheDocument();
    expect(screen.getByText(/Grid map — 0 dossiers/)).toBeInTheDocument();
  });
});

describe("ErrorBoundary", () => {
  it("shows the list fallback card and keeps the shell usable", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const Boom = () => { throw new Error("map exploded"); };
    render(
      <MemoryRouter initialEntries={["/admin-dashboard"]}>
        <AuthProvider>
          <ErrorBoundary fallback={(error) => (
            <MapErrorCard message={error.message} onWorkFromList={() => undefined} />
          )}>
            <Boom />
          </ErrorBoundary>
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("map exploded");
    expect(screen.getByTestId("admin-dashboard.button.i-want-to-work-from-the-list")).toBeInTheDocument();
  });

  it("recovers when a reset is clicked", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let explode = true;
    const Flaky = () => { if (explode) throw new Error("transient"); return <p>recovered</p>; };
    const Shell = () => (
      <ErrorBoundary fallback={(_error, reset) => (
        <button type="button" onClick={() => { explode = false; reset(); }}>reset</button>
      )}>
        <Flaky />
      </ErrorBoundary>
    );
    render(<Shell />);
    fireEvent.click(screen.getByRole("button", { name: "reset" }));
    expect(screen.getByText("recovered")).toBeInTheDocument();
  });
});
