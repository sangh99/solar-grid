import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { TriangleAlert } from "lucide-react";
import { useAuth } from "./auth";

/**
 * Catches render faults so one broken panel cannot blank a whole screen.
 * `fallback` receives the error and a reset that re-mounts the children.
 */
export class ErrorBoundary extends Component<{
  fallback: (error: Error, reset: () => void) => ReactNode;
  children: ReactNode;
}, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[error-boundary]", error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    return this.state.error ? this.props.fallback(this.state.error, this.reset) : this.props.children;
  }
}

/** Inline card for the map panel: the rest of the dashboard stays usable. */
export function MapErrorCard({ message, onWorkFromList }: { message: string; onWorkFromList: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-error/30 bg-surface-alt p-6 text-center">
      <p className="font-semibold">The map could not be drawn</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <p className="mt-1 text-sm text-muted-foreground">The queue is intact — the list view has every file.</p>
      <button type="button" onClick={onWorkFromList}
        data-testid="admin-dashboard.button.i-want-to-work-from-the-list"
        className="mt-3 inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
        I want to work from the list
      </button>
    </div>
  );
}

/** Route-level fallback: the page faulted, the app stays navigable. */
export function PageErrorCard({ message }: { message: string }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const listRoute = user?.role === "admin" ? "/admin-dashboard" : "/applicant-applications";
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-4">
      <div role="alert" className="w-full rounded-xl border border-error/30 bg-surface p-6 text-center shadow-sm">
        <TriangleAlert aria-hidden className="mx-auto h-6 w-6 text-error" />
        <h1 className="mt-2 font-display text-xl font-bold">This screen stopped responding</h1>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => navigate(0)}
            className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold">
            Reload the screen
          </button>
          <button type="button"
            onClick={() => navigate(listRoute, { state: { view: "list" } })}
            data-testid="admin-dashboard.button.i-want-to-work-from-the-list"
            className="rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-secondary-foreground">
            I want to work from the list
          </button>
        </div>
        <p className="mt-4 font-mono text-xs text-muted-foreground">
          <Link to="/sign-in" className="underline">Sign in again</Link>
        </p>
      </div>
    </div>
  );
}
