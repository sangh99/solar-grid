import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../kit/auth";
import { ErrorBoundary, MapErrorCard } from "../kit/error-boundary";
import { api } from "../api/client";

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

// Fake Leaflet SDK: only the calls the map panel makes. `markerClusterGroup` is added by
// the tests, mirroring a bundle where the plugin did (or did not) register.
const { fakeL, layerGroup, clusterGroup } = vi.hoisted(() => {
  const layerGroup = vi.fn(() => ({ addLayer: vi.fn() }));
  const clusterGroup = vi.fn(() => ({ addLayer: vi.fn() }));
  const map: Record<string, unknown> = {};
  map.setView = () => map;
  map.addLayer = vi.fn();
  map.removeLayer = vi.fn();
  map.on = vi.fn();
  map.off = vi.fn();
  map.fitBounds = vi.fn();
  map.remove = vi.fn();
  const fakeL = {
    map: () => map,
    tileLayer: () => ({ on: () => undefined, addTo: () => undefined }),
    divIcon: () => ({}),
    marker: () => ({ bindPopup: () => undefined }),
    layerGroup,
    latLngBounds: () => ({}),
  };
  return { fakeL, layerGroup, clusterGroup };
});

vi.mock("leaflet", () => ({ default: fakeL }));
vi.mock("leaflet.markercluster", () => ({}));

const withPlugin = () => { (fakeL as Record<string, unknown>).markerClusterGroup = clusterGroup; };
const withoutPlugin = () => { delete (fakeL as Record<string, unknown>).markerClusterGroup; };

const renderDashboard = async () => {
  const AdminDashboardPage = (await import("./AdminDashboardPage")).default;
  render(
    <MemoryRouter initialEntries={["/admin-dashboard"]}>
      <AuthProvider><AdminDashboardPage /></AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByText(/Review queue: 1 applications/);
};

beforeEach(() => {
  localStorage.setItem("solargrid.token", "test-token");
  layerGroup.mockClear();
  clusterGroup.mockClear();
  withPlugin();
});

describe("AdminDashboardPage map view", () => {
  it("renders clustered pins through the plugin when it registered", async () => {
    await renderDashboard();
    await vi.waitFor(() => expect(clusterGroup).toHaveBeenCalled());
    expect(screen.getByLabelText("Clustered map of applications")).toBeInTheDocument();
    expect(screen.getByText(/Grid map — 1 dossiers/)).toBeInTheDocument();
  });

  it("falls back to an unclustered layer group and warns once when the plugin is absent", async () => {
    withoutPlugin();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await renderDashboard();
    await vi.waitFor(() => expect(layerGroup).toHaveBeenCalled());
    expect(screen.queryByText(/The map could not be drawn/)).not.toBeInTheDocument();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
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
