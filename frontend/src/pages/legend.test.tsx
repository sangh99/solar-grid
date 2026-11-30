import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminDashboardPage from "./AdminDashboardPage";
import { AuthProvider } from "../kit/auth";

const queue = vi.hoisted(() => () => ({
  counts: { ALL: 2, SUBMITTED: 1, APPROVED: 1, APPROVED_WITH_CONDITIONS: 0, REJECTED: 0, OVERDUE: 0 },
  total: 2, markers: [], overdue: [], next_in_queue: [], sla_days: 14,
  legend: [],
}));

vi.mock("../api/client", async () => {
  const actual = await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    api: {
      ...actual.api,
      me: vi.fn().mockResolvedValue({ id: 1, username: "admin", name: "Grid Admin",
        email: "admin@solargrid.eu", role: "admin", initials: "GA" }),
      queue: vi.fn().mockResolvedValue(queue()),
      adminList: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 8, pages: 1, counts: {} }),
    },
  };
});

describe("AdminDashboardPage map legend", () => {
  beforeEach(() => localStorage.setItem("solargrid.token", "test-token"));

  it("gives each status swatch an inline colour, since Tailwind cannot emit bg-${token}", async () => {
    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>,
    );
    const legend = await waitFor(() => screen.getByLabelText("Map legend"));
    const swatches = Array.from(legend.querySelectorAll<HTMLElement>("span"))
      .filter((el) => el.className.includes("h-2.5"));
    expect(swatches).toHaveLength(4);
    expect(swatches.map((el) => el.style.backgroundColor)).toEqual([
      "rgb(31, 99, 168)", "rgb(23, 122, 73)", "rgb(232, 137, 12)", "rgb(190, 42, 42)",
    ]);
    expect(container.textContent).toContain("Cluster — zoom to split");
  });
});
