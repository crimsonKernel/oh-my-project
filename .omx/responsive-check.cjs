const { chromium } = require('playwright');
const sizes = [
  { name: 'default-1240x760', width: 1240, height: 760 },
  { name: 'tablet-860x640', width: 860, height: 640 },
  { name: 'minimum-640x480', width: 640, height: 480 },
  { name: 'short-760x500', width: 760, height: 500 }
];
const pages = ['overview', 'desire', 'pain', 'evidence', 'actions', 'agents', 'terminal', 'history', 'diagnostics', 'settings'];
(async () => {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  for (const size of sizes) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:1420', { waitUntil: 'networkidle' });
    for (const p of pages) {
      await page.evaluate((target) => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const found = buttons.find((b) => (b.textContent || '').trim().toLowerCase() === target.toLowerCase());
        found?.click();
      }, p === 'settings' ? 'Diagnostics' : p.charAt(0).toUpperCase() + p.slice(1));
      await page.waitForTimeout(80);
      const m = await page.evaluate(() => {
        const root = document.documentElement;
        const body = document.body;
        const app = document.querySelector('.desktop-app');
        const main = document.querySelector('.desktop-main-scroll');
        const workspace = document.querySelector('.product-workspace');
        const active = document.querySelector('.dashboard-grid,.analysis-console,.ops-console,.primary-console,.task-console,.desktop-empty-state');
        const rect = (el) => el ? (() => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }; })() : null;
        const overflowing = Array.from(document.querySelectorAll('body *')).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
        }).slice(0, 8).map((el) => ({ tag: el.tagName, cls: el.className, text: (el.textContent || '').trim().slice(0, 50), right: Math.round(el.getBoundingClientRect().right), left: Math.round(el.getBoundingClientRect().left) }));
        return {
          viewport: { w: window.innerWidth, h: window.innerHeight },
          rootScroll: { w: root.scrollWidth, h: root.scrollHeight, cw: root.clientWidth, ch: root.clientHeight },
          bodyScroll: { w: body.scrollWidth, h: body.scrollHeight, cw: body.clientWidth, ch: body.clientHeight },
          app: rect(app), main: rect(main), workspace: rect(workspace), active: rect(active),
          horizontalOverflow: Math.max(root.scrollWidth - root.clientWidth, body.scrollWidth - body.clientWidth),
          verticalRootOverflow: Math.max(root.scrollHeight - root.clientHeight, body.scrollHeight - body.clientHeight),
          overflowing
        };
      });
      results.push({ size: size.name, page: p, ...m });
    }
    await page.screenshot({ path: `output/responsive/${size.name}.png`, fullPage: false });
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(results, null, 2));
})();
