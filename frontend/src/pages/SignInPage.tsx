import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CircleUserRound, Fingerprint, RotateCcw, ShieldHalf } from "lucide-react";
import { useAuth, homeFor } from "../kit/auth";
import { ApiError } from "../api/client";
import { Brand } from "../kit/shell";
import { DormantButton, DormantInput, DormantState } from "../kit/dormant";

const DEMO_PASSWORD = "solargrid-demo";

export default function SignInPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await login(username, password);
      navigate(homeFor(next));
    } catch (err) {
      setError(err as ApiError);
    } finally {
      setBusy(false);
    }
  };

  const quick = async (who: string) => {
    setBusy(true);
    setError(null);
    try {
      const next = await login(who, DEMO_PASSWORD);
      navigate(homeFor(next));
    } catch (err) {
      setError(err as ApiError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      <div className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <p className="truncate font-mono text-xs tracking-wide">GRID-BASELINE · EU-01 DE-02 FR-01 ES-01 NL-01</p>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden font-mono text-xs sm:inline">SLA 14D · 2026-11-14</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 px-2 py-0.5 font-mono text-[11px] font-semibold">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-current" />LEDGER LIVE
            </span>
          </div>
        </div>
      </div>

      <header className="border-t border-white/10 bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Brand subtitle="Review workspace · Dossier 2026" />
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium sm:inline-flex">
              Official instrument
            </span>
            <a href="#signin-card" data-testid="sign-in.link.help"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-2 text-sm font-semibold hover:bg-white/10">
              Help
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:py-10">
          <section aria-labelledby="dossier-title" className="overflow-hidden rounded-xl bg-primary text-primary-foreground shadow-sm">
            <div className="p-6 sm:p-8">
              <p className="font-mono text-xs uppercase tracking-widest text-primary-foreground/70">Permit desk · Cool daylight</p>
              <h1 className="dossier-rise mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl" id="dossier-title">
                Grid-connection review, in dossier order.
              </h1>
              <p className="mt-3 max-w-[62ch] text-base leading-relaxed text-primary-foreground/85">
                Sign in to file a rooftop application or to review the queue. Applicants see only their
                own dossiers; reviewers see every pending file with its rule trace.
              </p>
              <ul className="mt-6 space-y-0 divide-y divide-white/10 border-y border-white/10">
                {[
                  ["One file, full trace", "Every decision cites its rule code and measurement — kWp, kVA, m², ISO dates."],
                  ["Role-separated by design", "anna.schmidt and lucas.martin open applicant desks; admin opens the review queue."],
                  ["Audit-ready sessions", "Nothing is decided silently — the audit timeline keeps every run and override."],
                ].map(([title, body]) => (
                  <li key={title} className="flex items-start gap-3 py-3">
                    <ShieldHalf aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="text-sm text-primary-foreground/75">{body}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-primary-foreground/75">
                <span>SUBMITTED · 18</span><span>OVERDUE · 6</span><span>not legally verified</span>
              </div>
            </div>
          </section>

          <section aria-labelledby="signin-heading" className="flex items-start lg:items-center" id="signin-card">
            <div className="w-full rounded-xl border border-border bg-surface shadow-sm">
              <div className="border-b border-border px-6 pb-4 pt-6 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold tracking-tight" id="signin-heading">Sign in</h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-warning">
                    Demo access
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">Use your demo account to open your workspace. You are routed by role.</p>
              </div>

              {!error ? (
                <div className="px-6 py-6 sm:px-8">
                  <form onSubmit={submit} className="flex flex-col gap-4" noValidate
                    data-testid="sign-in.form.username-applicants-anna-schmidt-or-luca">
                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-medium" htmlFor="username">Username <span aria-hidden="true" className="text-error">*</span></label>
                      <input id="username" name="username" autoComplete="username" value={username}
                        onChange={(e) => setUsername(e.target.value)} placeholder="e.g. anna.schmidt"
                        data-testid="sign-in.input.username"
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base focus-visible:ring-2 focus-visible:ring-primary" />
                      <p className="text-xs text-muted-foreground">Applicants: anna.schmidt or lucas.martin · Reviewers: admin</p>
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium" htmlFor="password">Password <span aria-hidden="true" className="text-error">*</span></label>
                        <span className="font-mono text-xs text-muted-foreground">demo: {DEMO_PASSWORD}</span>
                      </div>
                      <input id="password" name="password" type="password" autoComplete="current-password"
                        value={password} onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter demo password" data-testid="sign-in.input.password"
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base focus-visible:ring-2 focus-visible:ring-primary" />
                      <p className="text-xs text-muted-foreground">Case-sensitive. Never share your password by email.</p>
                    </div>
                    <button type="submit" disabled={busy} data-testid="sign-in.button.sign-in-to-my-workspace"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                      Sign in to my workspace<ArrowRight className="h-4 w-4" />
                    </button>
                    <div aria-hidden="true" className="flex items-center gap-3">
                      <span className="h-px flex-1 bg-border" />
                      <span className="font-mono text-xs text-muted-foreground">OR CONTINUE AS</span>
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button type="button" onClick={() => quick("anna.schmidt")} disabled={busy}
                        data-testid="sign-in.link.anna-applicant"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground hover:bg-secondary/80">
                        <CircleUserRound className="h-4 w-4" />Anna · applicant
                      </button>
                      <button type="button" onClick={() => quick("admin")} disabled={busy}
                        data-testid="sign-in.link.admin-review"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground hover:bg-secondary/80">
                        <ShieldHalf className="h-4 w-4" />Admin · review
                      </button>
                    </div>
                    <button type="button" disabled data-testid="sign-in.button.sign-in-with-eid-unavailable-in-demo"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-muted-foreground disabled:opacity-60">
                      <Fingerprint className="h-4 w-4" />Sign in with eID — unavailable in demo
                    </button>
                    <p className="rounded-lg bg-surface-alt px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">Demo ledger:</span>{" "}
                      <span className="font-mono">anna.schmidt</span> and <span className="font-mono">lucas.martin</span> open{" "}
                      <span className="font-medium">My applications</span>; <span className="font-mono">admin</span> opens the{" "}
                      <span className="font-medium">Review dashboard</span>. Invalid entries stay on this screen with a single retry hint.
                    </p>
                  </form>
                </div>
              ) : (
                <div className="px-6 py-6 sm:px-8">
                  <div role="alert" className="flex items-start gap-3 rounded-xl border border-error/30 bg-error/10 px-4 py-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
                    <div>
                      <p className="text-sm font-semibold">Sign-in failed — username and password did not match.</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">Check for typos and try again. Passwords are case-sensitive. For your security we cannot say which field was wrong.</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">REF AUTH-401</p>
                    </div>
                  </div>
                  <form onSubmit={submit} className="mt-4 flex flex-col gap-4" noValidate
                    data-testid="sign-in.form.username-password-those-details-did-not">
                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-medium" htmlFor="username-err">Username <span aria-hidden="true" className="text-error">*</span></label>
                      <input id="username-err" value={username} onChange={(e) => setUsername(e.target.value)}
                        aria-invalid="true" data-testid="sign-in.input.username-2"
                        className="w-full rounded-lg border border-error bg-surface px-3 py-2.5 text-base" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-medium" htmlFor="password-err">Password <span aria-hidden="true" className="text-error">*</span></label>
                      <input id="password-err" type="password" value={password}
                        onChange={(e) => setPassword(e.target.value)} aria-invalid="true"
                        data-testid="sign-in.input.password-2"
                        className="w-full rounded-lg border border-error bg-surface px-3 py-2.5 text-base" />
                      <p role="alert" className="text-sm text-error">Those details did not match our demo ledger. Re-enter both fields and try signing in again.</p>
                    </div>
                    <button type="submit" disabled={busy} data-testid="sign-in.button.try-signing-in-again"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                      <RotateCcw className="h-4 w-4" />Try signing in again
                    </button>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button type="button" data-testid="sign-in.button.clear-and-retype"
                        onClick={() => { setError(null); setUsername(""); setPassword(""); }}
                        className="inline-flex flex-1 items-center justify-center rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
                        Clear and retype
                      </button>
                      <button type="button" data-testid="sign-in.link.continue-as-admin-instead"
                        onClick={() => quick("admin")}
                        className="inline-flex flex-1 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold underline">
                        Continue as admin instead
                      </button>
                    </div>
                  </form>
                </div>
              )}

              <DormantState id="error">
                <form data-testid="sign-in.form.username-password-those-details-did-not">
                  <DormantInput id="sign-in.input.username-2" />
                  <DormantInput id="sign-in.input.password-2" />
                  <DormantButton id="sign-in.button.try-signing-in-again">Try signing in again</DormantButton>
                  <DormantButton id="sign-in.button.clear-and-retype">Clear and retype</DormantButton>
                  <DormantButton id="sign-in.link.continue-as-admin-instead">Continue as admin instead</DormantButton>
                </form>
              </DormantState>
              <div className="border-t border-border px-6 py-4 sm:px-8">
                <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                  <p>Protected workspace · role-routed access</p>
                  <p className="font-mono">UC-1 · AC-1.1 / AC-1.2 / AC-1.3</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>SolarGrid EU · Grid-connection review · All rule citations are <span className="font-medium text-foreground">not legally verified</span>.</p>
          <p className="font-mono">REF SG-EU-2026-11-14 · NFR-3</p>
        </div>
      </footer>
      <Link to="/sign-in" className="sr-only">Sign in</Link>
    </div>
  );
}
