// Retakes the README screenshots and the tour video from the demo. Needs `make dev` and `make demo`.
//   cd apps/web && node --input-type=module - /tmp/tour < ../../docs/media/record.mjs
//   ffmpeg -i /tmp/tour/*.webm -vf "fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=5" ../../docs/media/tour.gif
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(path.resolve("package.json"))("@playwright/test");
const base = "http://localhost:3000";
const out = path.resolve("../../docs/media");
const size = { width: 1280, height: 800 };

const browser = await chromium.launch();
async function open(options) {
  const ctx = await browser.newContext({ viewport: size, ...options });
  await ctx.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style"); // hide the Next.js dev badge
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.append(s);
    }),
  );
  return [ctx, await ctx.newPage()];
}

async function screenshots() {
  const [ctx, p] = await open({ deviceScaleFactor: 2 });
  await p.goto(`${base}/demo`);
  await p.mouse.wheel(0, 500);
  await p.waitForTimeout(1000);
  await p.screenshot({ path: `${out}/dashboard.png` });
  await p.locator('ol a[href^="/demo/insights/"]').first().click();
  await p.waitForURL(/insights/);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/insight.png` });
  await p.goto(`${base}/demo/ask`);
  await p.screenshot({ path: `${out}/ask.png` });
  await ctx.close();
}

async function tour(dir) {
  const [ctx, p] = await open({ recordVideo: { dir, size } });
  await p.goto(`${base}/demo`);
  await p.waitForTimeout(1500);
  await p.mouse.wheel(0, 500);
  await p.waitForTimeout(2500);
  await p.locator('ol a[href^="/demo/insights/"]').first().click();
  await p.waitForURL(/insights/);
  await p.waitForTimeout(2500);
  await p.mouse.wheel(0, 400);
  await p.waitForTimeout(1800);
  await p.goto(`${base}/demo`);
  await p.getByRole("link", { name: /Trail Hoodie/ }).last().click();
  await p.waitForURL(/products/);
  await p.waitForTimeout(2200);
  await p.goto(`${base}/demo/ask`);
  await p.waitForTimeout(2500);
  await ctx.close();
}

await Promise.all([screenshots(), tour(process.argv[2])]);
await browser.close();
