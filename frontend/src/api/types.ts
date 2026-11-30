export type Role = "applicant" | "admin";

export interface User {
  id: number;
  username: string;
  name: string;
  email: string;
  role: Role;
  initials: string;
}

export interface Sla {
  deadline: string;
  days_used: number;
  days_left: number;
  overdue: boolean;
  overdue_days: number;
}

export interface DocumentOut {
  id: number;
  label: string;
  filename: string;
  size_kb: number;
  content_type: string;
  uploaded_at: string;
}

export interface AuditEventOut {
  kind: string;
  title: string;
  detail: string;
  actor: string;
  at: string;
}

export interface RuleResult {
  code: string;
  name: string;
  severity: "BLOCKING" | "REVIEW" | "CONDITION" | "WARNING";
  outcome: string;
  message: string;
  legal_ref: string;
  measured: string;
  threshold_note: string;
}

export interface AiDraft {
  recommendation: string;
  confidence: number;
  blocking: number;
  review: number;
  conditions: string[];
  summary: string;
  engine: string;
  ran_at: string;
  disclaimer: string;
  results: RuleResult[];
}

export interface DecisionLabel {
  title: string;
  sub: string;
}

export interface ApplicationSummary {
  id: number;
  reference: string;
  status: string;
  country: string;
  city: string;
  address: string;
  postcode: string;
  installation_type: string;
  peak_capacity_kwp: number;
  inverter_capacity_kva: number;
  roof_area_m2: number;
  planned_commissioning: string;
  submitted_at: string;
  decided_at: string | null;
  decided_by: string | null;
  decided_by_ai: boolean;
  consent_at: string | null;
  submitted_by: string;
  submitted_by_name: string;
  conditions_text: string | null;
  rejection_reason: string | null;
  decision_rationale: string | null;
  sla: Sla;
  documents: DocumentOut[];
  events: AuditEventOut[];
  decision_label?: DecisionLabel;
  ai?: AiDraft | null;
  override_of_ai?: boolean;
  applicant?: { username: string; name: string; email: string };
  missing_documents?: string[];
  marker_color?: string;
  lat?: number;
  lng?: number;
  grid_operator?: string;
}

export interface AdminRow {
  id: number;
  reference: string;
  status: string;
  applicant: string;
  applicant_initials: string;
  applicant_name: string;
  city: string;
  country: string;
  installation_type: string;
  peak_capacity_kwp: number;
  inverter_capacity_kva: number;
  roof_area_m2: number;
  submitted_at: string;
  sla: Sla;
  marker_color: string;
  ai_recommendation: string | null;
}

export interface Marker {
  id: number;
  reference: string;
  lat: number;
  lng: number;
  city: string;
  country: string;
  status: string;
  color: string;
  kwp: number;
  applicant: string;
}

export interface Queue {
  counts: Record<string, number>;
  total: number;
  markers: Marker[];
  overdue: AdminRow[];
  next_in_queue: AdminRow[];
  sla_days: number;
  legend: { status: string; color: string }[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  sort: string;
  dir: string;
  counts: Record<string, number>;
}

export interface Rule {
  code: string;
  name: string;
  description: string;
  threshold: number;
  default_threshold: number;
  unit: string;
  severity: string;
  countries: string[];
  legal_ref: string;
  min: number;
  max: number;
  enabled: boolean;
}

export interface RuleMeta {
  version: number;
  updated_at: string | null;
  updated_by: string;
  applications_in_scope: number;
  overdue: number;
}

export interface SimulatedChange {
  id: number;
  reference: string;
  applicant: string;
  city: string;
  submitted_at: string;
  peak_capacity_kwp: number;
  current: string;
  simulated: string;
  severity: string | null;
  rule: string;
}

export interface Simulation {
  changes: SimulatedChange[];
  changed: number;
  total: number;
  new_review: number;
  new_blocking: number;
  unchanged: number;
  run_at: string;
}

export interface CountryMeta {
  code: string;
  name: string;
  documents: string[];
  grid_operator: string;
}

export interface Meta {
  auto_approve_max_kwp: number;
  disclaimer: string;
  sla_days: number;
  states: string[];
  countries: CountryMeta[];
  today: string;
  osm_tile_url: string;
}
