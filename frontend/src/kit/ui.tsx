import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  AlarmClock, CircleCheck, CircleX, ClipboardList, Eye, FileCheck2, FileClock, FileCog,
  Info, OctagonAlert,
} from "lucide-react";
import { severityBadge, stateBadge } from "./format";

export function StatusBadge({ status }: { status: string }) {
  const badge = stateBadge[status];
  if (!badge) return null;
  const Icon = iconFor(badge.icon);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${badge.bg} ${badge.text}`}>
      <Icon aria-hidden className="h-3.5 w-3.5" />{badge.label}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const badge = severityBadge[severity];
  if (!badge) return null;
  const Icon = iconFor(badge.icon);
  return (
    <span className={`inline-flex items-center gap-1 self-start rounded-full px-2 py-0.5 text-xs font-semibold ${badge.bg} ${badge.text}`}>
      <Icon aria-hidden className="h-3.5 w-3.5" />{severity}
    </span>
  );
}

export function SlaBadge({ overdue, daysLeft }: { overdue: boolean; daysLeft: number }) {
  if (overdue) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-error px-2 py-0.5 text-xs font-semibold text-error-foreground">
        <AlarmClock aria-hidden="true" className="h-3.5 w-3.5" />OVERDUE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-alt px-2 py-0.5 font-mono text-xs text-muted-foreground">
      {daysLeft} d left
    </span>
  );
}

const ICONS: Record<string, LucideIcon> = {
  "file-clock": FileClock, "circle-check": CircleCheck, "circle-x": CircleX,
  "file-check-2": FileCheck2, "octagon-alert": OctagonAlert, eye: Eye,
  "file-cog": FileCog, info: Info, "alarm-clock": AlarmClock, "clipboard-list": ClipboardList,
};

export function iconFor(name: string) {
  return ICONS[name] ?? ClipboardList;
}

export function EmptyState({ title, body, action }: {
  title: string; body: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-6 py-16 text-center shadow-sm">
      <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
        <ClipboardList className="h-8 w-8 text-primary" />
      </span>
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

export function Section({ title, aside, children, id }: {
  title: ReactNode; aside?: ReactNode; children: ReactNode; id?: string;
}) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="font-display text-lg font-semibold" id={id}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
