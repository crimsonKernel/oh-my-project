const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const outDir = path.resolve('.omx/responsive');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const viewports = [
    { name: 'after-clamp-390x844', width: 390, height: 844 },
    { name: 'after-clamp-430x844', width: 430, height: 844 },
    { name: 'after-clamp-640x480', width: 640, height: 480 },
    { name: 'after-clamp-860x640', width: 860, height: 640 },
    { name: 'after-clamp-1366x768', width: 1366, height: 768 },
  ];
  const results = [];
  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('http://127.0.0.1:5173', { waitUntil: 'networkidle', timeout: 30000 });
    await page.screenshot({ path: path.join(outDir, `${vp.name}.png`), fullPage: false });
    const metrics = await page.evaluate(() => {
      const selectors = ['html','body','#root','.desktop-app','.product-workspace','.desktop-topbar','.desktop-main','.desktop-main-scroll','.desktop-document','.desktop-empty-state','.desktop-plain-help','.desktop-action-row'];
      const boxes = selectors.map(selector => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { selector, left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, overflowX: getComputedStyle(el).overflowX, overflowY: getComputedStyle(el).overflowY };
      }).filter(Boolean);
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        documentElement: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight },
        body: { scrollWidth: document.body.scrollWidth, clientWidth: document.body.clientWidth, scrollHeight: document.body.scrollHeight, clientHeight: document.body.clientHeight },
        rootHasLongScroll: document.documentElement.scrollHeight > window.innerHeight || document.body.scrollHeight > window.innerHeight,
        rootHasWideScroll: document.documentElement.scrollWidth > window.innerWidth || document.body.scrollWidth > window.innerWidth,
        boxes,
      };
    });
    results.push({ ...vp, errors, metrics });
    await page.close();
  }
  await browser.close();
  const report = path.join(outDir, 'after-clamp-metrics.json');
  fs.writeFileSync(report, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results.map(r => ({ name: r.name, rootWide: r.metrics.rootHasWideScroll, rootLong: r.metrics.rootHasLongScroll, docW: r.metrics.documentElement.scrollWidth, bodyW: r.metrics.body.scrollWidth, viewportW: r.metrics.viewport.width, errors: r.errors.length })), null, 2));
})();
