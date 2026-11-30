import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../api/client";

export interface AsyncState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
}

/** useQuery equivalent: loading / error / data with a retry affordance. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    loader()
      .then((value) => { if (mounted.current) setData(value); })
      .catch((err) => {
        if (mounted.current) {
          setError(err instanceof ApiError ? err
            : new ApiError(0, "NETWORK", err?.message ?? "The service did not respond."));
        }
      })
      .finally(() => { if (mounted.current) setLoading(false); });
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload };
}

/** AsyncView: render-prop that owns the loading/error/empty branches. */
export function AsyncView<T>({ state, children, loading }: {
  state: AsyncState<T>;
  loading?: React.ReactNode;
  children: (data: T, reload: () => void) => React.ReactNode;
}) {
  if (state.loading) return <>{loading ?? <Skeleton lines={4} />}</>;
  if (state.error) return <ErrorPanel error={state.error} onRetry={state.reload} />;
  if (state.data === null) return null;
  return <>{children(state.data, state.reload)}</>;
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-sm">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-4 rounded" style={{ width: `${90 - i * 12}%` }} />
      ))}
    </div>
  );
}

export function ErrorPanel({ error, onRetry, title }: {
  error: ApiError; onRetry: () => void; title?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-error/30 bg-surface p-8 text-center shadow-sm">
      <p className="font-display text-lg font-bold">{title ?? "We could not load this view"}</p>
      <p className="max-w-[60ch] text-sm text-muted-foreground">{error.message}</p>
      <p className="font-mono text-xs text-muted-foreground">ERR {error.code} · RETRY SAFE</p>
      <button type="button" onClick={onRetry}
        className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
        Try loading again
      </button>
    </div>
  );
}
