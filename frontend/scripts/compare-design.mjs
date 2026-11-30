#!/usr/bin/env node
/**
 * Screenshot every design page's route so the team can compare implementation
 * against the approved HTML. Usage: npm run compare-design -- --all
 * Requires a running preview (PLAYWRIGHT_BASE_URL, default http://localhost:4173).
 */
const PAGE_MAP = [
  { id: "sign-in", route: "/sign-in", role: null },
  { id: "applicant-applications", route: "/applicant-applications", role: "anna.schmidt" },
  { id: "applicant-application-form", route: "/applicant-application-form", role: "anna.schmidt" },
  { id: "applicant-application-detail", route: "/applicant-application-detail", role: "anna.schmidt" },
  { id: "admin-dashboard", route: "/admin-dashboard", role: "admin" },
  { id: "admin-application-detail", route: "/admin-application-detail", role: "admin" },
  { id: "admin-rules-settings", route: "/admin-rules-settings", role: "admin" },
];

const base = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:4173";
const outDir = process.env.SHOT_DIR || ".sdlc/evidence";

async function main() {
  const all = process.argv.includes("--all");
  const selected = all ? PAGE_MAP : PAGE_MAP.filter((p) => process.argv.includes(p.id));
  let chromium;
  try { ({ chromium } = await import("playwright")); }
  catch { console.error("playwright is not installed; skipping comparison run"); process.exit(0); }

  const fs = await import("node:fs/promises");
  await fs.mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });

  for (const [index, entry] of selected.entries()) {
    if (entry.role) {
      const res = await page.request.post(`${base}/api/auth/login`, {
        data: { username: entry.role, password: "solargrid-demo" },
      });
      const { token } = await res.json();
      await page.goto(`${base}/sign-in`);
      await page.evaluate((t) => localStorage.setItem("solargrid.token", t), token);
    } else {
      await page.goto(`${base}/sign-in`);
      await page.evaluate(() => localStorage.removeItem("solargrid.token"));
    }
    await page.goto(`${base}${entry.route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const file = `${outDir}/${String(index + 1).padStart(2, "0")}-${entry.id}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(`captured ${entry.id} -> ${file}`);
  }
  await browser.close();
}

main().catch((err) => { console.error(err); process.exit(1); });
