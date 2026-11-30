import { chromium } from "playwright";

const base = process.argv[2];
const blockInspector = process.argv.includes("--block-inspector");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const logs = [];
page.on("console", (m) => logs.push(`${m.type()}: ${m.text().slice(0, 180)}`));
page.on("pageerror", (e) => logs.push(`pageerror: ${e.message.slice(0, 180)}`));
if (blockInspector) await page.route("**/__atlas/inspector.js", (r) => r.abort());

await page.goto(`${base}/sign-in`, { waitUntil: "networkidle" });
const res = await page.request.post(`${base}/api/auth/login`, {
  data: { username: "admin", password: "solargrid-demo" },
});
const token = res.ok() ? (await res.json()).token : null;
if (token) await page.evaluate((t) => localStorage.setItem("solargrid.token", t), token);
await page.goto(`${base}/admin-dashboard`, { waitUntil: "networkidle" });
await page.waitForTimeout(2500);

const probe = await page.evaluate(() => {
  const L = window.L;
  const region = document.querySelector('[aria-label="Clustered map of applications"]');
  return {
    lIsLeaflet: !!(L && typeof L.map === "function"),
    factory: typeof (L && L.markerClusterGroup),
    ctor: typeof (L && L.MarkerClusterGroup),
    lSource: String(L).slice(0, 60),
    pins: document.querySelectorAll(".marker-pin, .marker-cluster").length,
    errorCard: !!document.querySelector('[data-testid="admin-dashboard.button.i-want-to-work-from-the-list"]'),
    regionLen: region ? region.innerHTML.length : -1,
  };
});
console.log(`blockInspector=${blockInspector}`, JSON.stringify(probe, null, 2));
console.log("--- console ---\n" + logs.slice(0, 5).join("\n"));
await browser.close();
