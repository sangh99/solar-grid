import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ApplicantApplicationsPage from "./ApplicantApplicationsPage";
import { AuthProvider } from "../kit/auth";

const { summary } = vi.hoisted(() => ({ summary: () => ({
  id: 1, reference: "SG-2026-1042", status: "APPROVED", country: "DE", city: "Berlin",
  address: "Sonnenweg 14", postcode: "10115", installation_type: "Rooftop · residential",
  peak_capacity_kwp: 9.8, inverter_capacity_kva: 8, roof_area_m2: 48,
  planned_commissioning: "2026-12-15", submitted_at: "2026-11-14", decided_at: "2026-11-20",
  decided_by: "ai", decided_by_ai: true, consent_at: "2026-11-14T09:00:00",
  submitted_by: "anna.schmidt", submitted_by_name: "Anna Schmidt",
  conditions_text: null, rejection_reason: null, decision_rationale: null,
  sla: { deadline: "2026-11-28", days_used: 16, days_left: 0, overdue: false, overdue_days: 0 },
  documents: [], events: [],
  decision_label: { title: "Approved – decided by AI agent", sub: "Rule citations not legally verified" },
}) }));

vi.mock("../api/client", async () => {
  const actual = await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    api: {
      ...actual.api,
      me: vi.fn().mockResolvedValue({ id: 1, username: "anna.schmidt", name: "Anna Schmidt",
        email: "anna.schmidt@example.eu", role: "applicant", initials: "AS" }),
      myApplications: vi.fn().mockResolvedValue({
        items: [summary()], counts: { SUBMITTED: 0, APPROVED: 1, APPROVED_WITH_CONDITIONS: 0, REJECTED: 0 },
        total: 1, applicant: { username: "anna.schmidt", name: "Anna Schmidt" },
      }),
    },
  };
});

describe("ApplicantApplicationsPage", () => {
  beforeEach(() => localStorage.setItem("solargrid.token", "test-token"));

  it("shows the AI attribution and never exposes AI internals", async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <ApplicantApplicationsPage />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect((await screen.findAllByText("SG-2026-1042")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Approved – decided by AI agent/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/BLOCKING/)).not.toBeInTheDocument();
    expect(screen.queryByText(/recommendation/i)).not.toBeInTheDocument();
  });
});
