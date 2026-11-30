import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../kit/auth";
import ApplicantDetailPage from "./ApplicantDetailPage";
import ApplicantFormPage from "./ApplicantFormPage";
import AdminRulesPage from "./AdminRulesPage";
import AdminDetailPage from "./AdminDetailPage";

const { application } = vi.hoisted(() => ({
  application: {
    id: 7, reference: "SG-2026-1021", status: "APPROVED_WITH_CONDITIONS", country: "DE",
    city: "Berlin", address: "Sonnenweg 14", postcode: "10115", installation_type: "Rooftop · residential",
    peak_capacity_kwp: 9.8, inverter_capacity_kva: 8, roof_area_m2: 48,
    planned_commissioning: "2026-12-15", submitted_at: "2026-11-14", decided_at: "2026-11-20",
    decided_by: "admin", decided_by_ai: false, consent_at: "2026-11-14T09:00:00",
    submitted_by: "anna.schmidt", submitted_by_name: "Anna Schmidt",
    conditions_text: "Confirm inverter cos phi reserve.", rejection_reason: null, decision_rationale: null,
    sla: { deadline: "2026-11-28", days_used: 16, days_left: 0, overdue: false, overdue_days: 0 },
    documents: [], events: [], ai: null,
    decision_label: { title: "Approved with conditions", sub: "Rule citations not legally verified" },
  },
}));

vi.mock("../api/client", async () => {
  const actual = await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    tokenStore: { get: () => "test-token", set: () => undefined, clear: () => undefined },
    api: {
      ...actual.api,
      me: vi.fn().mockResolvedValue({ id: 1, username: "anna.schmidt", name: "Anna Schmidt",
        email: "anna.schmidt@example.eu", role: "applicant", initials: "AS" }),
      myApplications: vi.fn().mockResolvedValue({ items: [application], counts: {}, total: 1 }),
      application: vi.fn().mockResolvedValue(application),
      meta: vi.fn().mockResolvedValue({ today: "2026-11-30", countries: [], document_kinds: [] }),
      adminList: vi.fn().mockResolvedValue({ items: [application], total: 1, page: 1, page_size: 8,
        pages: 1, sort: "sla", dir: "asc", counts: { ALL: 1 } }),
      explanationUrl: () => "/api/explanation/7",
      rules: vi.fn().mockResolvedValue({
        rules: [], disclaimer: "not legally verified", meta: { version: 3, applications_in_scope: 42 },
      }),
    },
  };
});

const renderAt = (ui: React.ReactNode, path: string) =>
  render(<MemoryRouter initialEntries={[path]}><AuthProvider>{ui}</AuthProvider></MemoryRouter>);

describe("breadcrumb trails", () => {
  beforeEach(() => localStorage.setItem("solargrid.token", "test-token"));

  it("applicant application detail: My applications / Application <reference>", async () => {
    renderAt(<ApplicantDetailPage />, "/applicant-application-detail?id=7");
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(await screen.findByText("Application SG-2026-1021")).toHaveAttribute("aria-current", "page");
    expect(nav).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "My applications" })[0])
      .toHaveAttribute("href", "/applicant-applications");
    expect(screen.getAllByRole("link", { name: /back to my applications/i })[0])
      .toHaveAttribute("href", "/applicant-applications");
  });

  it("new application form: My applications / New application", async () => {
    renderAt(<ApplicantFormPage />, "/applicant-application-form");
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav.querySelectorAll("ol > li")).toHaveLength(2);
    expect(nav.querySelector("[aria-current='page']")).toHaveTextContent("New application");
    expect(await screen.findByRole("link", { name: /back to my applications/i }))
      .toHaveAttribute("href", "/applicant-applications");
  });

  it("admin application review: Review queue / Application <reference>", async () => {
    renderAt(<AdminDetailPage />, "/admin-application-detail?id=7");
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(await screen.findByText("Application SG-2026-1021")).toHaveAttribute("aria-current", "page");
    expect(nav).toBeInTheDocument();
    expect(screen.getByTestId("admin-application-detail.link.back-to-review-queue"))
      .toHaveAttribute("href", "/admin-dashboard");
  });

  it("rules settings: Review queue / Rules settings, same trail as before the migration", async () => {
    renderAt(<AdminRulesPage />, "/admin-rules-settings");
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav.querySelectorAll("ol > li")).toHaveLength(2);
    expect(screen.getByTestId("admin-rules-settings.link.review-dashboard-3"))
      .toHaveAttribute("href", "/admin-dashboard");
    expect(nav.querySelector("[aria-current='page']")).toHaveTextContent("Rules settings");
    expect(screen.getByTestId("admin-rules-settings.link.back-to-review-queue"))
      .toHaveAttribute("href", "/admin-dashboard");
  });

  it("rules settings: header actions read as commands, not 'I want to' sentences", async () => {
    renderAt(<AdminRulesPage />, "/admin-rules-settings");
    expect(await screen.findByTestId("admin-rules-settings.button.i-want-to-reset-to-eu-defaults"))
      .toHaveTextContent(/^Reset to EU defaults$/);
    expect(screen.getByTestId("admin-rules-settings.link.i-want-to-save-the-rule-set"))
      .toHaveTextContent(/^Save the rule set$/);
    for (const id of ["admin-rules-settings.button.i-want-to-reset-to-eu-defaults",
      "admin-rules-settings.link.i-want-to-save-the-rule-set"]) {
      expect(screen.getByTestId(id)).not.toHaveTextContent(/I want to/);
    }
  });
});
