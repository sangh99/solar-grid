import type {
  AdminRow, ApplicationSummary, Meta, Paged, Queue, Rule, RuleMeta, Simulation, User,
} from "./types";

const TOKEN_KEY = "solargrid.token";

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string>;
  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const res = await fetch(`/api${path}`, { ...init, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = data?.error ?? {};
    if (res.status === 401) tokenStore.clear();
    throw new ApiError(res.status, err.code ?? "HTTP",
      err.message ?? "Something went wrong.", err.fields ?? {});
  }
  return data as T;
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "" ) search.set(k, String(v));
  });
  const s = search.toString();
  return s ? `?${s}` : "";
};

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<User>("/auth/me"),
  meta: () => request<Meta>("/meta"),

  myApplications: () =>
    request<{ items: ApplicationSummary[]; counts: Record<string, number>; total: number }>(
      "/applications"),
  application: (id: number) => request<ApplicationSummary>(`/applications/${id}`),
  submitApplication: (body: unknown) =>
    request<ApplicationSummary>("/applications", { method: "POST", body: JSON.stringify(body) }),
  uploadDocument: (id: number, label: string, file: File) => {
    const form = new FormData();
    form.set("label", label);
    form.set("file", file);
    return request<{ id: number }>(`/applications/${id}/documents`,
      { method: "POST", body: form });
  },

  queue: (params: { status?: string; q?: string; overdue?: boolean } = {}) =>
    request<Queue>(`/admin/queue${qs(params)}`),
  adminList: (params: { status?: string; q?: string; overdue?: boolean; sort?: string;
    dir?: string; page?: number; page_size?: number }) =>
    request<Paged<AdminRow>>(`/admin/applications${qs(params)}`),
  decide: (id: number, body: { outcome: string; conditions?: string; rationale: string;
    rejection_reason?: string }) =>
    request<ApplicationSummary>(`/admin/applications/${id}/decision`,
      { method: "POST", body: JSON.stringify(body) }),
  rerun: (id: number) =>
    request<ApplicationSummary>(`/admin/applications/${id}/rerun`, { method: "POST" }),
  explanationUrl: (id: number) => `/api/admin/applications/${id}/explanation`,

  rules: () => request<{ rules: Rule[]; meta: RuleMeta; disclaimer: string;
    defaults: Record<string, number> }>("/admin/rules"),
  simulate: (rules: Rule[]) =>
    request<Simulation>("/admin/rules/simulate", {
      method: "POST",
      body: JSON.stringify({ rules: rules.map(({ code, threshold, enabled }) =>
        ({ code, threshold, enabled })) }),
    }),
  saveRules: (rules: Rule[]) =>
    request<{ rules: Rule[]; meta: RuleMeta }>("/admin/rules", {
      method: "PUT",
      body: JSON.stringify({ rules: rules.map(({ code, threshold, enabled }) =>
        ({ code, threshold, enabled })) }),
    }),
  resetRules: () =>
    request<{ rules: Rule[]; meta: RuleMeta }>("/admin/rules/reset", { method: "POST" }),
};
