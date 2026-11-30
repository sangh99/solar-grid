import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AdminShell, ApplicantShell, BackLink, Breadcrumb } from "./shell";
import { AuthProvider } from "./auth";

vi.mock("../api/client", async () => {
  const actual = await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    tokenStore: { get: () => "test-token", set: () => undefined, clear: () => undefined },
    api: {
      ...actual.api,
      me: vi.fn().mockResolvedValue({ id: 1, username: "admin", name: "Grid Admin",
        email: "admin@solargrid.eu", role: "admin", initials: "GA" }),
    },
  };
});

const wrap = (ui: React.ReactNode, path = "/admin-dashboard") => (
  <MemoryRouter initialEntries={[path]}>
    <AuthProvider>
      <Routes>
        <Route path="/admin-dashboard" element={ui} />
        <Route path="/admin-application-detail" element={ui} />
        <Route path="/admin-rules-settings" element={ui} />
        <Route path="/applicant-applications" element={ui} />
        <Route path="/applicant-application-form" element={ui} />
        <Route path="/applicant-application-detail" element={ui} />
      </Routes>
    </AuthProvider>
  </MemoryRouter>
);

describe("shared wayfinding components", () => {
  beforeEach(() => localStorage.setItem("solargrid.token", "test-token"));

  it("renders an ordered trail whose final crumb is marked as the current page", () => {
    render(wrap(
      <Breadcrumb crumbs={[
        { label: "Review queue", to: "/admin-dashboard" },
        { label: "Application SG-2026-1847" },
      ]} />,
    ));
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav.querySelectorAll("ol > li")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Review queue" })).toHaveAttribute("href", "/admin-dashboard");
    expect(screen.getByText("Application SG-2026-1847")).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Review queue" })).not.toHaveAttribute("aria-current");
  });

  it("renders a labelled back affordance to the parent surface", () => {
    render(wrap(<BackLink to="/admin-dashboard">Back to review queue</BackLink>));
    expect(screen.getByRole("link", { name: /back to review queue/i })).toHaveAttribute("href", "/admin-dashboard");
  });
});

describe("AdminShell", () => {
  beforeEach(() => localStorage.setItem("solargrid.token", "test-token"));

  it("exposes a skip link first and a main landmark", () => {
    render(wrap(<AdminShell><p>content</p></AdminShell>));
    const main = document.querySelector("main#main");
    expect(main).not.toBeNull();
    const skip = screen.getByRole("link", { name: /skip to content/i });
    expect(skip).toHaveAttribute("href", "#main");
    // First focusable element on the page is the skip link.
    const focusables = Array.from(document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea"));
    expect(focusables[0]).toBe(skip);
  });

  it("marks the active destination with aria-current and keeps every destination reachable", () => {
    render(wrap(<AdminShell><p>content</p></AdminShell>));
    const reviewQueue = screen.getAllByRole("link", { name: "Review queue" });
    expect(reviewQueue.some((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    const rules = screen.getAllByRole("link", { name: "Rules settings" })[0];
    expect(rules).not.toHaveAttribute("aria-current");

    // Small-viewport menu affordance lists the same three destinations.
    const menu = screen.getByRole("button", { name: /menu/i });
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("admin-dashboard.link.review-queue-menu")).toBeInTheDocument();
    expect(screen.getByTestId("admin-dashboard.link.open-review-menu")).toBeInTheDocument();
    expect(screen.getByTestId("admin-dashboard.link.rules-settings-menu")).toBeInTheDocument();
  });

  it("closes the menu on Escape", () => {
    render(wrap(<AdminShell><p>content</p></AdminShell>));
    const menu = screen.getByRole("button", { name: /menu/i });
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  it("navigates on g then q / g then r and ignores typing in inputs", () => {
    render(wrap(<AdminShell><input aria-label="search" /><p>content</p></AdminShell>, "/admin-rules-settings"));
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "q" });
    expect(screen.getByText("content")).toBeInTheDocument();
    const queueLinks = screen.getAllByRole("link", { name: "Review queue" });
    expect(queueLinks.some((link) => link.getAttribute("aria-current") === "page")).toBe(true);

    // Typing g then r inside a text input must not navigate.
    const input = screen.getByLabelText("search");
    fireEvent.keyDown(input, { key: "g" });
    fireEvent.keyDown(input, { key: "r" });
    expect(screen.getAllByRole("link", { name: "Review queue" }).some(
      (link) => link.getAttribute("aria-current") === "page")).toBe(true);
  });

  it("documents the shortcuts in a keyboard-reachable help dialog", () => {
    render(wrap(<AdminShell><p>content</p></AdminShell>));
    const trigger = screen.getByRole("button", { name: /keyboard shortcuts/i });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: /keyboard shortcuts/i });
    expect(dialog).toHaveTextContent("g then q");
    expect(dialog).toHaveTextContent("g then r");
    expect(dialog).toHaveTextContent("Escape");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /keyboard shortcuts/i })).not.toBeInTheDocument();
  });
});

describe("ApplicantShell", () => {
  beforeEach(() => localStorage.setItem("solargrid.token", "test-token"));

  it("exposes the skip link first, a main landmark and every destination", () => {
    render(wrap(<ApplicantShell><p>content</p></ApplicantShell>, "/applicant-applications"));
    const skip = screen.getByRole("link", { name: /skip to content/i });
    expect(skip).toHaveAttribute("href", "#main");
    expect(document.querySelector("main#main")).not.toBeNull();
    const focusables = Array.from(document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea"));
    expect(focusables[0]).toBe(skip);

    expect(screen.getAllByRole("link", { name: "My applications" }).some(
      (link) => link.getAttribute("aria-current") === "page")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /menu/i }));
    expect(screen.getByTestId("applicant-applications.link.new-application-menu")).toHaveAttribute(
      "href", "/applicant-application-form");
  });
});
