import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, CircleCheck, CircleX, Loader2, Send, FolderUp } from "lucide-react";
import { api, ApiError } from "../api/client";
import type { CountryMeta, Meta } from "../api/types";
import { useAuth } from "../kit/auth";
import { ApplicantShell, BackLink, Breadcrumb } from "../kit/shell";
import { useAsync } from "../kit/async";
import { DormantButton, DormantInput, DormantLink, DormantState } from "../kit/dormant";

interface FormState {
  country: string;
  full_name: string;
  email: string;
  address: string;
  postcode: string;
  city: string;
  peak_capacity_kwp: string;
  inverter_capacity_kva: string;
  roof_area_m2: string;
  planned_commissioning: string;
  feed_in_mode: "surplus" | "full" | "self";
  consent: boolean;
}

const FUTURE_DATE = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

export default function ApplicantFormPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const metaState = useAsync(() => api.meta(), []);
  const [form, setForm] = useState<FormState>({
    country: "DE",
    full_name: user?.name ?? "",
    email: user?.email ?? "",
    address: "",
    postcode: "",
    city: "",
    peak_capacity_kwp: "9.6",
    inverter_capacity_kva: "8.0",
    roof_area_m2: "48",
    planned_commissioning: FUTURE_DATE,
    feed_in_mode: "surplus",
    consent: false,
  });
  const [files, setFiles] = useState<Record<string, File>>({});
  const [fields, setFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const meta: Meta | null = metaState.data;
  const country: CountryMeta | undefined = meta?.countries.find((c) => c.code === form.country);

  useEffect(() => {
    if (meta && !meta.countries.some((c) => c.code === form.country)) {
      setForm((f) => ({ ...f, country: meta.countries[0].code }));
    }
  }, [meta, form.country]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFields((prev) => { const next = { ...prev }; delete next[key as string]; return next; });
  };

  const ready = useMemo(() => {
    if (!country) return 0;
    return country.documents.filter((label) => files[label]).length;
  }, [country, files]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problems: Record<string, string> = {};
    const kwp = Number(form.peak_capacity_kwp);
    const kva = Number(form.inverter_capacity_kva);
    if (!form.email.includes("@") || !form.email.includes(".")) problems.email = "Enter a valid email, e.g. anna.schmidt@example.eu.";
    if (!form.address.trim()) problems.address = "Enter the installation address.";
    if (!form.postcode.trim()) problems.postcode = "Enter the postcode.";
    if (!form.city.trim()) problems.city = "Enter the city.";
    if (!Number.isFinite(kwp) || kwp < 0.5 || kwp > 135) problems.peak_capacity_kwp = `Enter 0.5 – 135.0 kWp. ${form.peak_capacity_kwp} kWp is outside the residential rooftop range.`;
    if (!Number.isFinite(kva) || kva < 0.5 || kva > 200) problems.inverter_capacity_kva = "Enter 0.5 – 200.0 kVA for the inverter.";
    if (!form.planned_commissioning || form.planned_commissioning <= (meta?.today ?? "")) {
      problems.planned_commissioning = `Choose a date after today (${meta?.today ?? "today"}).`;
    }
    if (country) {
      const missing = country.documents.filter((label) => !files[label]);
      if (missing.length) problems.documents = `Attach every required document for ${country.name}: ${missing.join(", ")}.`;
    }
    if (!form.consent) problems.consent = "Consent is required — tick the box so we may legally review your application.";
    setFields(problems);
    if (Object.keys(problems).length) {
      setBanner(`Application could not be submitted — ${Object.keys(problems).length} field${Object.keys(problems).length === 1 ? "" : "s"} need attention.`);
      return;
    }
    setBanner(null);
    setBusy(true);
    try {
      const labels = country?.documents ?? [];
      const created = await api.submitApplication({
        ...form,
        peak_capacity_kwp: kwp,
        inverter_capacity_kva: kva,
        roof_area_m2: Number(form.roof_area_m2) || 0,
        grid_operator: country?.grid_operator,
        documents: labels.map((label) => ({
          label, filename: files[label]?.name ?? `${label}.pdf`,
          size_kb: files[label] ? Math.max(1, Math.round(files[label].size / 1024)) : 120,
        })),
      });
      for (const label of labels) {
        const file = files[label];
        if (file) await api.uploadDocument(created.id, label, file).catch(() => undefined);
      }
      navigate(`/applicant-application-detail?id=${created.id}`);
    } catch (err) {
      const apiErr = err as ApiError;
      setFields(apiErr.fields ?? {});
      setBanner(apiErr.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ApplicantShell spineRight={`REF SG-NEW · SLA 14 DAYS · ${meta?.today ?? ""}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb crumbs={[
          { label: "My applications", to: "/applicant-applications", testId: "applicant-application-form.link.my-applications-crumb" },
          { label: "New application" },
        ]} />
        <BackLink to="/applicant-applications" testId="applicant-application-form.link.back-to-my-applications">
          Back to my applications
        </BackLink>
      </div>

      <div className="mb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">New grid-connection application</h1>
        <p className="mt-1.5 max-w-[70ch] text-sm text-muted-foreground">
          Country controls the rules that apply and the documents you must attach. Values are checked against{" "}
          <span className="font-mono">EU-01</span> and the national rule before the AI pre-check runs.
        </p>
      </div>

      {banner && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-error/30 bg-error/5 px-5 py-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <div className="text-sm">
            <p className="font-semibold text-error">{banner}</p>
            <p className="mt-1 text-muted-foreground">{Object.values(fields).join(" ")}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
        <form aria-label="Grid-connection application" onSubmit={submit} noValidate
          data-testid="applicant-application-form.form.grid-connection-application"
          className="flex flex-col gap-6">

          <section aria-labelledby="sec-a" className="rounded-xl border border-border bg-surface shadow-sm">
            <div className="border-b border-border px-5 py-4 sm:px-6">
              <h2 className="font-display text-lg font-semibold" id="sec-a">Applicant and site</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Country controls which rules and documents apply.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
              <Field label="Country" required error={fields.country}>
                <select id="d-country" data-testid="applicant-application-form.select.country"
                  value={form.country} onChange={(e) => set("country", e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base">
                  {(meta?.countries ?? []).map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
                </select>
                <p className="text-xs text-muted-foreground">Rules EU-01 + {form.country}-02 · grid operator auto-detected: <span className="font-medium text-foreground">{country?.grid_operator}</span></p>
              </Field>
              <Field label="Grid operator">
                <input readOnly data-testid="applicant-application-form.input.grid-operator"
                  value={country?.grid_operator ?? ""}
                  className="rounded-lg border border-border bg-surface-alt px-3 py-2 text-base text-muted-foreground" />
              </Field>
              <Field label="Full name" required error={fields.full_name}>
                <input autoComplete="name" data-testid="applicant-application-form.input.full-name"
                  value={form.full_name} onChange={(e) => set("full_name", e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-2 text-base" />
              </Field>
              <Field label="Email" required error={fields.email}>
                <input type="email" autoComplete="email" data-testid="applicant-application-form.input.email"
                  value={form.email} onChange={(e) => set("email", e.target.value)}
                  aria-invalid={Boolean(fields.email)}
                  className={`rounded-lg border bg-surface px-3 py-2 text-base ${fields.email ? "border-error" : "border-border"}`} />
              </Field>
              <Field label="Installation address" required error={fields.address}>
                <input autoComplete="street-address" data-testid="applicant-application-form.input.installation-address"
                  value={form.address} onChange={(e) => set("address", e.target.value)}
                  placeholder="e.g. Musterstraße 14"
                  className={`rounded-lg border bg-surface px-3 py-2 text-base ${fields.address ? "border-error" : "border-border"}`} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Postcode" required error={fields.postcode}>
                  <input inputMode="numeric" data-testid="applicant-application-form.input.postcode"
                    value={form.postcode} onChange={(e) => set("postcode", e.target.value)}
                    className="rounded-lg border border-border bg-surface px-3 py-2 font-mono text-base" />
                </Field>
                <Field label="City" required error={fields.city}>
                  <input data-testid="applicant-application-form.input.city"
                    value={form.city} onChange={(e) => set("city", e.target.value)}
                    className="rounded-lg border border-border bg-surface px-3 py-2 text-base" />
                </Field>
              </div>
            </div>
          </section>

          <section aria-labelledby="sec-b" className="rounded-xl border border-border bg-surface shadow-sm">
            <div className="border-b border-border px-5 py-4 sm:px-6">
              <h2 className="font-display text-lg font-semibold" id="sec-b">System details</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Technical values are checked against EU-01 and the national rule.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
              <Field label="Peak capacity (kWp)" required error={fields.peak_capacity_kwp}
                hint={meta ? `Allowed 0.5 – 135.0 kWp. Clean cases up to ${meta.auto_approve_max_kwp} kWp can auto-approve.` : undefined}>
                <input inputMode="decimal" data-testid="applicant-application-form.input.peak-capacity-kwp"
                  value={form.peak_capacity_kwp} onChange={(e) => set("peak_capacity_kwp", e.target.value)}
                  aria-invalid={Boolean(fields.peak_capacity_kwp)}
                  className={`rounded-lg border bg-surface px-3 py-2 font-mono text-base ${fields.peak_capacity_kwp ? "border-error" : "border-border"}`} />
              </Field>
              <Field label="Inverter capacity (kVA)" required error={fields.inverter_capacity_kva}>
                <input inputMode="decimal" data-testid="applicant-application-form.input.inverter-capacity-kva"
                  value={form.inverter_capacity_kva} onChange={(e) => set("inverter_capacity_kva", e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-2 font-mono text-base" />
              </Field>
              <Field label="Roof / site area (m²)">
                <input inputMode="numeric" data-testid="applicant-application-form.input.roof-site-area-m"
                  value={form.roof_area_m2} onChange={(e) => set("roof_area_m2", e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-2 font-mono text-base" />
              </Field>
              <Field label="Planned commissioning (ISO)" required error={fields.planned_commissioning}
                hint="Format 2026-12-15 · must be after today.">
                <input type="date" data-testid="applicant-application-form.input.planned-commissioning-iso"
                  value={form.planned_commissioning} onChange={(e) => set("planned_commissioning", e.target.value)}
                  aria-invalid={Boolean(fields.planned_commissioning)}
                  className={`rounded-lg border bg-surface px-3 py-2 font-mono text-base ${fields.planned_commissioning ? "border-error" : "border-border"}`} />
              </Field>
              <fieldset className="sm:col-span-2">
                <legend className="text-sm font-medium">Feed-in arrangement</legend>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:gap-3">
                  {([
                    ["surplus", "Surplus feed-in", "applicant-application-form.input.surplus-feed-in-12-4-kwp"],
                    ["full", "Full feed-in", "applicant-application-form.input.full-feed-in"],
                    ["self", "Self-consumption only", "applicant-application-form.input.self-consumption-only"],
                  ] as const).map(([value, label, testid]) => (
                    <label key={value} className={`flex flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm ${form.feed_in_mode === value ? "border-primary bg-primary/5 font-medium" : "border-border"}`}>
                      <input type="radio" name="feed" checked={form.feed_in_mode === value}
                        onChange={() => set("feed_in_mode", value)}
                        data-testid={testid}
                        className="h-4 w-4 accent-[#0C3B39]" />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </section>

          <section aria-labelledby="sec-c" className={`rounded-xl border bg-surface shadow-sm ${fields.documents ? "border-error/40" : "border-border"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-display text-lg font-semibold" id="sec-c">Documents for {country?.name ?? "—"}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">PDF only · max 10 MB each · {country?.documents.length ?? 0} required.</p>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${ready === (country?.documents.length ?? 0) ? "bg-success/10 text-success" : "bg-error/10 text-error"}`}>
                {ready} of {country?.documents.length ?? 0} ready
              </span>
            </div>
            <ul className="divide-y divide-border px-5 sm:px-6">
              {(country?.documents ?? []).map((label) => {
                const file = files[label];
                return (
                  <li key={label} className="flex items-center gap-3 py-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${file ? "bg-success/10 text-success" : "bg-error/10 text-error"}`}>
                      {file ? <CircleCheck className="h-5 w-5" /> : <CircleX className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{label}</p>
                      <p className="text-xs text-muted-foreground">{file ? `${file.name} · ${Math.max(1, Math.round(file.size / 1024))} KB` : "Still missing — blocks submit."}</p>
                    </div>
                    <label className="cursor-pointer rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold text-secondary-foreground">
                      {file ? "Replace" : "Upload PDF"}
                      <input type="file" accept="application/pdf" className="sr-only"
                        onChange={(e) => {
                          const chosen = e.target.files?.[0];
                          if (!chosen) return;
                          setFiles((prev) => ({ ...prev, [label]: chosen }));
                          setFields((prev) => { const next = { ...prev }; delete next.documents; return next; });
                        }} />
                    </label>
                  </li>
                );
              })}
            </ul>
            {fields.documents && <p role="alert" className="px-5 pb-4 text-sm text-error sm:px-6">{fields.documents}</p>}
          </section>

          <section aria-labelledby="sec-d" className={`rounded-xl border bg-surface shadow-sm ${fields.consent ? "border-error/40" : "border-border"}`}>
            <div className="px-5 py-5 sm:px-6">
              <h2 className="font-display text-lg font-semibold" id="sec-d">Consent and submit</h2>
              <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-alt px-4 py-3">
                <input type="checkbox" checked={form.consent} data-testid="applicant-application-form.input.i-consent-to-solargrid-eu-processing-my"
                  onChange={(e) => { set("consent", e.target.checked); }}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#0C3B39]" />
                <span className="text-sm">
                  <span className="font-medium">I consent to SolarGrid EU processing my data to review my grid-connection application.</span>{" "}
                  <span className="text-muted-foreground">Required by GDPR Art. 6(1)(a). You can withdraw consent in My applications.</span>
                </span>
              </label>
              {fields.consent && <p role="alert" className="mt-1.5 text-sm text-error">{fields.consent}</p>}
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button type="submit" disabled={busy} data-testid="applicant-application-form.button.i-want-to-submit-my-grid-connection-appl"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 sm:w-auto">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {busy ? "Submitting…" : "I want to submit my grid-connection application"}
                </button>
                <Link to="/applicant-applications" data-testid="applicant-application-form.link.save-draft"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground">
                  Save draft
                </Link>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Submitting starts the AI pre-check against the current rule set. Clean cases up to {meta?.auto_approve_max_kwp ?? 10.8} kWp are approved automatically.</p>
            </div>
          </section>
        </form>

        <aside aria-label="Live checklist" className="flex flex-col gap-4 lg:sticky lg:top-6">
          <div className={`rounded-xl border bg-surface shadow-sm ${fields.documents ? "border-error/40" : "border-border"}`}>
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-display text-base font-semibold">Required documents · {country?.name ?? "—"}</h2>
              <p className="mt-0.5 font-mono text-xs text-muted-foreground">EU-01 + {form.country}-02 · updated live</p>
            </div>
            <div className="px-5 py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">{ready} of {country?.documents.length ?? 0} complete</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {country?.documents.length ? Math.round((ready / country.documents.length) * 100) : 0}%
                </span>
              </div>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100}
                aria-valuenow={country?.documents.length ? Math.round((ready / country.documents.length) * 100) : 0}
                className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-accent"
                  style={{ width: `${country?.documents.length ? (ready / country.documents.length) * 100 : 0}%` }} />
              </div>
              <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                {(country?.documents ?? []).map((label) => (
                  <li key={label} className={`flex items-start gap-2 ${files[label] ? "" : "text-error"}`}>
                    {files[label]
                      ? <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      : <CircleX className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span>{label}{files[label] ? "" : " — missing, blocks submit"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-primary px-5 py-4 text-primary-foreground shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
              <FolderUp className="h-4 w-4" />What happens next
            </h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm opacity-90">
              <li>AI rule check runs against EU-01 and {form.country}-02.</li>
              <li>A reviewer decides within 14 days.</li>
              <li>You are notified in My applications.</li>
            </ol>
          </div>
          <p className="px-1 text-xs text-muted-foreground">
            Switching country replaces {form.country}-02 with that country's rule and its required documents.
          </p>
        </aside>
      </div>
      <DormantState id="error">
        <form data-testid="applicant-application-form.form.grid-connection-application-with-errors">
          <DormantButton id="applicant-application-form.button.review-and-resubmit" />
          <DormantLink id="applicant-application-form.link.save-draft-and-exit" />
          <DormantInput as="select" id="applicant-application-form.select.country-2" />
          <DormantInput id="applicant-application-form.input.full-name-2" />
          <DormantInput id="applicant-application-form.input.email-2" />
          <DormantInput id="applicant-application-form.input.installation-address-2" />
          <DormantInput id="applicant-application-form.input.postcode-2" />
          <DormantInput id="applicant-application-form.input.city-2" />
          <DormantInput id="applicant-application-form.input.peak-capacity-kwp-2" />
          <DormantInput id="applicant-application-form.input.inverter-capacity-kva-2" />
          <DormantInput id="applicant-application-form.input.planned-commissioning-iso-2" />
          <DormantInput id="applicant-application-form.input.roof-site-area-m-2" />
          <DormantInput id="applicant-application-form.input.i-consent-to-solargrid-eu-processing-my-2" />
          <DormantButton id="applicant-application-form.button.i-want-to-fix-and-resubmit-my-applicatio" />
          <DormantLink id="applicant-application-form.link.save-draft-2" />
          <DormantButton id="applicant-application-form.button.retry-upload-check" />
        </form>
      </DormantState>
      <DormantState id="loading">
        <DormantButton id="applicant-application-form.button.submitting" />
        <DormantButton id="applicant-application-form.button.save-draft" />
      </DormantState>
      <DormantState id="nav">
        <DormantLink id="applicant-application-form.link.solargrid-eu-grid-connection-dossier" />
        <DormantLink id="applicant-application-form.link.new-application" />
        <DormantLink id="applicant-application-form.link.track-status" />
        <DormantLink id="applicant-application-form.link.sign-out" />
        <DormantLink id="applicant-application-form.link.my-applications" />
      </DormantState>
    </ApplicantShell>
  );
}

function Field({ label, required, error, hint, children }: {
  label: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-foreground">
        {label} {required && <span className="text-error">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </div>
  );
}
