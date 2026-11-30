import { chromium } from "playwright";
const b = await chromium.launch(); const p = await b.newPage();
p.on("pageerror", (e) => console.log("pageerror:", e.message));
await p.goto("file:///workspace/frontend/scripts/pin2.html"); await p.waitForTimeout(400);
console.log(await p.evaluate(() => ({ mode: window.__mode, decl: window.__decl, strictDecl: window.__strictDecl,
  after: window.__after, same: window.L === window.__real })));
await b.close();
