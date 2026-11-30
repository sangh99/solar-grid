import { chromium } from "playwright";
const b = await chromium.launch(); const p = await b.newPage();
p.on("pageerror", (e) => console.log("pageerror:", e.message));
await p.goto("file:///workspace/frontend/scripts/pin3.html"); await p.waitForTimeout(300);
// now simulate the preview inspector: dynamically appended CLASSIC script declaring function L
const r = await p.evaluate(() => new Promise((res) => {
  const s = document.createElement("script");
  s.textContent = 'function L(t){ return "impostor:" + t; } window.__decl = typeof L; window.__same = window.L === window.__real;';
  s.onload = () => res({ decl: window.__decl, same: window.__same, after: String(window.L), isReal: window.L === window.__real, type: typeof window.L });
  document.head.appendChild(s);
}));
console.log(r);
await b.close();
