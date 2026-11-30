import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Keyboard, LogOut, Menu, SlidersHorizontal, SunMedium, X, Zap } from "lucide-react";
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
    <span className="flex min-w-0 items-center gap-3">
      <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <SunMedium className="h-5 w-5" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-base font-bold tracking-tight">SolarGrid EU</span>
        <span className="block truncate font-mono text-[11px] uppercase tracking-widest opacity-70">{subtitle}</span>
      </span>
    </span>
  );
}

export function SkipLink() {
  return (
    <a href="#main" data-testid="shell.link.skip-to-content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-lg">
      Skip to content
    </a>
  );
}

export interface Crumb { label: string; to?: string; testId?: string }

/** Shared breadcrumb: ordered trail, final crumb marks the current page. */
export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${index}`} className="inline-flex items-center gap-x-1">
              {index > 0 && <span aria-hidden="true">/</span>}
              {last || !crumb.to ? (
                <span aria-current="page" className="text-foreground">{crumb.label}</span>
              ) : (
                <Link to={crumb.to} data-testid={crumb.testId}
                  className="rounded underline hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary">
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Labelled way back to the parent surface; 44px tall at every breakpoint. */
export function BackLink({ to, testId, children }: { to: string; testId?: string; children: ReactNode }) {
  return (
    <Link to={to} data-testid={testId}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary">
      <ArrowLeft aria-hidden="true" className="h-4 w-4" />{children}
    </Link>
  );
}

interface NavItem { to: string; label: string; testId: string; also?: string[] }

/** True when the route is the destination or one of its sub-screens. */
const isCurrent = (pathname: string, item: NavItem) =>
  pathname === item.to || (item.also ?? []).includes(pathname);

const navItemClass = (active: boolean) =>
  `inline-flex min-h-[44px] min-w-[44px] items-center rounded-lg px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary ${
    active
      ? "bg-primary-foreground/15 font-semibold text-primary-foreground"
      : "font-medium text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground"
  }`;

/** Inline nav above the breakpoint, explicit menu below it; both keep every destination. */
function PrimaryNav({ label, items, inlineFrom }: {
  label: string; items: NavItem[]; inlineFrom: "sm" | "md";
}) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const inline = inlineFrom === "sm" ? "hidden sm:flex" : "hidden md:flex";
  const compact = inlineFrom === "sm" ? "sm:hidden" : "md:hidden";

  return (
    <>
      <nav aria-label={label} className={`items-center gap-1 ${inline}`}>
        {items.map((item) => (
          <Link key={item.to} to={item.to} data-testid={item.testId}
            aria-current={isCurrent(pathname, item) ? "page" : undefined}
            className={navItemClass(isCurrent(pathname, item))}>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className={compact}>
        <button type="button" aria-expanded={open} aria-controls="primary-menu"
          data-testid={`${label.toLowerCase()}.button.menu`}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary-foreground">
          {open ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}Menu
        </button>
        {open && (
          <ul id="primary-menu" className="absolute right-4 top-full z-30 mt-2 w-60 rounded-lg border border-primary-foreground/15 bg-primary p-2 text-sm shadow-lg">
            {items.map((item) => (
              <li key={item.to}>
                <Link to={item.to} data-testid={`${item.testId}-menu`}
                  aria-current={isCurrent(pathname, item) ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 focus-visible:ring-2 focus-visible:ring-primary-foreground ${
                    isCurrent(pathname, item)
                      ? "bg-primary-foreground/15 font-semibold text-primary-foreground"
                      : "text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground"
                  }`}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

const APPLICANT_NAV: NavItem[] = [
  { to: "/applicant-applications", label: "My applications", testId: "applicant-applications.link.my-applications",
    also: ["/applicant-application-detail"] },
  { to: "/applicant-application-form", label: "New application", testId: "applicant-applications.link.new-application" },
];

const ADMIN_NAV: NavItem[] = [
  { to: "/admin-dashboard", label: "Review queue", testId: "admin-dashboard.link.review-queue" },
  { to: "/admin-application-detail", label: "Open review", testId: "admin-dashboard.link.open-review" },
  { to: "/admin-rules-settings", label: "Rules settings", testId: "admin-dashboard.link.rules-settings" },
];

export function ApplicantShell({ children, spineRight }: { children: ReactNode; spineRight?: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate("/sign-in"); };
  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <SkipLink />
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/applicant-applications" data-testid="applicant-applications.link.brand"
            className="rounded-lg focus-visible:ring-2 focus-visible:ring-primary-foreground">
            <Brand subtitle="Applicant dossier" />
          </Link>
          <div className="relative ml-auto flex items-center gap-1 sm:gap-3">
            <PrimaryNav label="Applicant" items={APPLICANT_NAV} inlineFrom="sm" />
            <span className="hidden items-center gap-2 sm:flex">
              <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15 font-display text-xs font-bold">
                {user?.initials}
              </span>
              <span className="font-mono text-xs text-primary-foreground/85">{user?.username}</span>
            </span>
            <button type="button" onClick={signOut} data-testid="applicant-applications.link.sign-out"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm text-primary-foreground/85 hover:bg-white/10 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary-foreground">
              <LogOut aria-hidden="true" className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        <DossierSpine left="RULESET EU-01 · DE-02 · FR-01 · ES-01 · NL-01" right={spineRight} />
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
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

export function AdminShell({ children, subtitle = "Regulation review workspace" }: {
  children: ReactNode; subtitle?: string;
  /** Kept so existing pages can keep passing it; the active item follows the route. */
  navActive?: "queue" | "detail" | "rules";
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate("/sign-in"); };
  const [helpOpen, setHelpOpen] = useState(false);
  const helpClose = useRef<HTMLButtonElement>(null);
  const pathname = useLocation().pathname;

  // g-prefixed navigation shortcuts, inert while typing and with modifier keys held.
  useEffect(() => {
    let pending = false;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable
        || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (event.key === "Escape") { setHelpOpen(false); pending = false; return; }
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (pending) {
        pending = false;
        if (key === "q") navigate("/admin-dashboard");
        else if (key === "r") navigate("/admin-rules-settings");
        return;
      }
      if (key === "g") { pending = true; return; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  useEffect(() => { if (helpOpen) helpClose.current?.focus(); }, [helpOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <SkipLink />
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/admin-dashboard" data-testid="admin-dashboard.link.solargrid-eu"
            className="rounded-lg focus-visible:ring-2 focus-visible:ring-primary-foreground">
            <Brand subtitle={subtitle} />
          </Link>
          <div className="relative ml-auto flex items-center gap-1 sm:gap-2">
            <PrimaryNav label="Admin" items={ADMIN_NAV} inlineFrom="md" />
            <span className="hidden items-center gap-1.5 rounded-full bg-primary-foreground/10 px-2.5 py-1 text-xs font-medium sm:inline-flex">
              <Zap aria-hidden="true" className="h-3.5 w-3.5" />signed in as {user?.username}
            </span>
            <div className="relative">
              <button type="button" onClick={() => setHelpOpen((open) => !open)}
                aria-expanded={helpOpen} aria-haspopup="dialog" aria-label="Keyboard shortcuts"
                data-testid="admin-shell.button.keyboard-shortcuts"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary-foreground">
                <Keyboard aria-hidden="true" className="h-4 w-4" />
              </button>
              {helpOpen && (
                <div role="dialog" aria-label="Keyboard shortcuts" aria-modal="false"
                  data-testid="admin-shell.dialog.keyboard-shortcuts"
                  className="absolute right-0 top-full z-40 mt-2 w-72 rounded-lg border border-primary-foreground/15 bg-primary p-4 text-sm shadow-lg">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-semibold">Keyboard shortcuts</p>
                    <button ref={helpClose} type="button" onClick={() => setHelpOpen(false)}
                      aria-label="Close keyboard shortcuts"
                      className="-mr-1 -mt-1 inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-primary-foreground/10 focus-visible:ring-2 focus-visible:ring-primary-foreground">
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                  <dl className="mt-2 space-y-1.5 text-primary-foreground/85">
                    <div className="flex items-center justify-between gap-3">
                      <dt>Review queue</dt>
                      <dd className="font-mono text-xs">g then q</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>Rules settings</dt>
                      <dd className="font-mono text-xs">g then r</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>Dismiss menu or this help</dt>
                      <dd className="font-mono text-xs">Escape</dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-xs text-primary-foreground/70">Inactive while you type in a field.</p>
                </div>
              )}
            </div>
            <Link to="/admin-rules-settings" aria-label="Rules settings"
              data-testid="admin-dashboard.link.rules-settings-2"
              aria-current={pathname === "/admin-rules-settings" ? "page" : undefined}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary-foreground md:hidden">
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
            </Link>
            <button type="button" onClick={signOut} aria-label="Sign out"
              data-testid="admin-dashboard.link.sign-out"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-primary-foreground">
              <LogOut aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
        <DossierSpine
          left="EU-01 · DE-02 · FR-01 · ES-01 · NL-01"
          right={`ISO ${formatDate(new Date().toISOString())}`}
        />
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>SolarGrid EU · Review workspace · Rule citations are <span className="font-semibold">not legally verified</span>. The admin decision is the legal act.</p>
          <p className="font-mono tabular-nums">deterministic runs · audit immutable</p>
        </div>
      </footer>
    </div>
  );
}
