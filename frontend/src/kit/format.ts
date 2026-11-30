/** Formatting helpers shared by every page (ISO dates, kWp/kVA/m², money). */
export function formatDate(value?: string | null): string {
  if (!value) return "—";
  return value.slice(0, 10);
}

export function formatDatetime(value?: string | null): string {
  if (!value) return "—";
  return `${value.slice(0, 10)} ${value.slice(11, 16)}`;
}

export function formatNumber(value: number, digits = 2): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatCapacity(kwp: number | null | undefined, kva?: number | null): string {
  const peak = kwp == null ? "—" : `${formatNumber(kwp, kwp % 1 === 0 ? 0 : 1)} kWp`;
  if (kva == null) return peak;
  return `${peak} / ${formatNumber(kva, kva % 1 === 0 ? 0 : 1)} kVA`;
}

export function formatArea(value: number | null | undefined): string {
  if (value == null || value === 0) return "—";
  return `${formatNumber(value, 0)} m²`;
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

export function pluralize(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export const stateLabel: Record<string, string> = {
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  APPROVED_WITH_CONDITIONS: "Conditions",
  REJECTED: "Rejected",
};

export const stateBadge: Record<string, { bg: string; text: string; icon: string; label: string }> = {
  SUBMITTED: { bg: "bg-chart-1/10", text: "text-chart-1", icon: "file-clock", label: "SUBMITTED" },
  APPROVED: { bg: "bg-success/10", text: "text-success", icon: "circle-check", label: "APPROVED" },
  APPROVED_WITH_CONDITIONS: {
    bg: "bg-accent/15", text: "text-warning", icon: "file-check-2", label: "CONDITIONAL",
  },
  REJECTED: { bg: "bg-error/10", text: "text-error", icon: "circle-x", label: "REJECTED" },
};

export const severityBadge: Record<string, { bg: string; text: string; icon: string }> = {
  BLOCKING: { bg: "bg-error/10", text: "text-error", icon: "octagon-alert" },
  REVIEW: { bg: "bg-warning/10", text: "text-warning", icon: "eye" },
  CONDITION: { bg: "bg-accent/15", text: "text-warning", icon: "file-cog" },
  WARNING: { bg: "bg-info/10", text: "text-info", icon: "info" },
};
