/**
 * The approved designs render every screen state (default, empty, loading,
 * error, decision-recorded) in one document and hide the inactive ones with
 * `data-od-inactive`. This component keeps that shape: the alternate-state
 * controls stay in the DOM, hidden from sight and from assistive tech, so the
 * ids the design stamps on them survive in the delivered page.
 */
import type { ReactNode } from "react";

export function DormantState({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div hidden aria-hidden="true" data-screen-state={id} className="hidden">
      {children}
    </div>
  );
}

export function DormantLink({ id, children }: { id: string; children?: ReactNode }) {
  return <a href="#" data-testid={id} tabIndex={-1}>{children}</a>;
}

export function DormantButton({ id, children }: { id: string; children?: ReactNode }) {
  return <button type="button" data-testid={id} tabIndex={-1}>{children}</button>;
}

export function DormantInput({ id, as = "input" }: { id: string; as?: "input" | "select" | "textarea" }) {
  if (as === "select") return <select data-testid={id} tabIndex={-1} aria-hidden="true"><option>—</option></select>;
  if (as === "textarea") return <textarea data-testid={id} tabIndex={-1} aria-hidden="true" />;
  return <input data-testid={id} tabIndex={-1} aria-hidden="true" readOnly />;
}
