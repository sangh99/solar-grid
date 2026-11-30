import { chromium } from "playwright";

const base = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on("pageerror", () => {});
await page.goto(`${base}/sign-in`, { waitUntil: "networkidle" });
const probe = await page.evaluate(() => {
  const before = window.L;
  const desc = Object.getOwnPropertyDescriptor(window, "L");
  let assignErr = null;
  try { window.L = { marker: 1 }; } catch (e) { assignErr = String(e); }
  const after = window.L;
  // restore nothing
  return {
    descriptor: desc && { writable: desc.writable, configurable: desc.configurable, enumerable: desc.enumerable, hasValue: "value" in desc },
    assignErr,
    assignmentStuck: after !== before,
    afterType: typeof after,
  };
});
console.log(JSON.stringify(probe, null, 2));
await browser.close();
