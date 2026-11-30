import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, SlidersHorizontal, SunMedium, Zap } from "lucide-react";
import { useAuth } from "./auth";
import { formatDate } from "./format";

/** Petrol shell strip: rule codes + SLA counters, shared by every screen. */
export function DossierSpine({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <div className="border-t border-primary-foreground/15">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 font-mono text-[11px] tracking-wide text-primary-foreground/75 sm:px-6 lg:px-8">
        <p className="truncate">{left}</p>
        {right && <p className="whitespace-nowrap tabular-nums">{right}</p>}
      </div>
    </div>
  );
}

export function Brand({ subtitle }: { subtitle: string }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <SunMedium className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-base font-bold tracking-tight">SolarGrid EU</span>
        <span className="block font-mono text-[11px] uppercase tracking-widest opacity-70">{subtitle}</span>
      </span>
    </span>
  );
}

export function ApplicantShell({ children, spineRight }: { children: ReactNode; spineRight?: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate("/sign-in"); };
  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/applicant-applications" data-testid="applicant-applications.link.brand"
            className="rounded-lg focus-visible:ring-2 focus-visible:ring-primary-foreground">
            <Brand subtitle="Applicant dossier" />
          </Link>
          <nav aria-label="Applicant" className="hidden items-center gap-1 text-sm sm:flex">
            <Link to="/applicant-applications" data-testid="applicant-applications.link.my-applications"
              className="rounded-lg px-3 py-2 font-medium text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground">
              My applications
            </Link>
            <Link to="/applicant-application-form" data-testid="applicant-applications.link.new-application"
              className="rounded-lg px-3 py-2 font-medium text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground">
              New application
            </Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-2 sm:flex">
              <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15 font-display text-xs font-bold">
                {user?.initials}
              </span>
              <span className="font-mono text-xs text-primary-foreground/85">{user?.username}</span>
            </span>
            <button type="button" onClick={signOut} data-testid="applicant-applications.link.sign-out"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground">
              <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        <DossierSpine left="RULESET EU-01 · DE-02 · FR-01 · ES-01 · NL-01" right={spineRight} />
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
      <ApplicantFooter />
    </div>
  );
}

export function ApplicantFooter({ right }: { right?: string }) {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>SolarGrid EU · Grid-connection review · All rule citations are <span className="font-medium text-foreground">not legally verified</span>.</p>
        <p className="font-mono tabular-nums">{right ?? `REF SG-EU-2026 · ${formatDate(new Date().toISOString())}`}</p>
      </div>
    </footer>
  );
}

export function AdminShell({ children, subtitle = "Regulation review workspace",
  navActive = "queue" }: {
  children: ReactNode; subtitle?: string;
  navActive?: "queue" | "detail" | "rules";
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate("/sign-in"); };
  const link = (active: boolean) => active
    ? "rounded-lg bg-primary-foreground/15 px-3 py-2 font-semibold text-primary-foreground"
    : "rounded-lg px-3 py-2 text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground";
  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/admin-dashboard" data-testid="admin-dashboard.link.solargrid-eu"
            className="rounded-lg focus-visible:ring-2 focus-visible:ring-primary-foreground">
            <Brand subtitle={subtitle} />
          </Link>
          <nav aria-label="Admin" className="ml-4 hidden items-center gap-1 text-sm md:flex">
            <Link to="/admin-dashboard" data-testid="admin-dashboard.link.review-queue" className={link(navActive === "queue")}>
              Review queue
            </Link>
            <Link to="/admin-application-detail" data-testid="admin-dashboard.link.open-review"
              className={link(navActive === "detail")}>
              Open review
            </Link>
            <Link to="/admin-rules-settings" data-testid="admin-dashboard.link.rules-settings"
              className={link(navActive === "rules")}>
              Rules settings
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-primary-foreground/10 px-2.5 py-1 text-xs font-medium sm:inline-flex">
              <Zap className="h-3.5 w-3.5" />signed in as {user?.username}
            </span>
            <Link to="/admin-rules-settings" aria-label="Rules settings"
              data-testid="admin-dashboard.link.rules-settings-2"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-primary-foreground/10 md:hidden">
              <SlidersHorizontal className="h-4 w-4" />
            </Link>
            <button type="button" onClick={signOut} aria-label="Sign out"
              data-testid="admin-dashboard.link.sign-out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-primary-foreground/10">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <DossierSpine
          left="EU-01 · DE-02 · FR-01 · ES-01 · NL-01"
          right={`ISO ${formatDate(new Date().toISOString())}`}
        />
      </header>
      {children}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>SolarGrid EU · Review workspace · Rule citations are <span className="font-semibold">not legally verified</span>. The admin decision is the legal act.</p>
          <p className="font-mono tabular-nums">deterministic runs · audit immutable</p>
        </div>
      </footer>
    </div>
  );
}
