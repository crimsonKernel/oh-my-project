const { test, expect } = require('@playwright/test');
const sizes = [
  { name: 'default-1240x760', width: 1240, height: 760 },
  { name: 'tablet-860x640', width: 860, height: 640 },
  { name: 'minimum-640x480', width: 640, height: 480 },
  { name: 'short-760x500', width: 760, height: 500 }
];

test.describe('responsive shell contract', () => {
  for (const size of sizes) {
    test(size.name, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto('http://127.0.0.1:1420', { waitUntil: 'networkidle' });
      await page.screenshot({ path: `output/responsive/${size.name}.png`, fullPage: false });
      const m = await page.evaluate(() => {
        const root = document.documentElement;
        const body = document.body;
        const app = document.querySelector('.desktop-app');
        const main = document.querySelector('.desktop-main-scroll');
        const active = document.querySelector('.dashboard-grid,.analysis-console,.ops-console,.primary-console,.task-console,.desktop-empty-state');
        const rect = (el) => el ? (() => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom) }; })() : null;
        const overflowing = Array.from(document.querySelectorAll('body *')).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
        }).slice(0, 6).map((el) => ({ tag: el.tagName, cls: String(el.className), text: (el.textContent || '').trim().slice(0, 40), right: Math.round(el.getBoundingClientRect().right), left: Math.round(el.getBoundingClientRect().left) }));
        return {
          vw: window.innerWidth, vh: window.innerHeight,
          rootScrollWidth: root.scrollWidth, rootClientWidth: root.clientWidth,
          rootScrollHeight: root.scrollHeight, rootClientHeight: root.clientHeight,
          bodyScrollWidth: body.scrollWidth, bodyClientWidth: body.clientWidth,
          bodyScrollHeight: body.scrollHeight, bodyClientHeight: body.clientHeight,
          app: rect(app), main: rect(main), active: rect(active), overflowing
        };
      });
      console.log(size.name, JSON.stringify(m));
      expect(Math.max(m.rootScrollWidth - m.rootClientWidth, m.bodyScrollWidth - m.bodyClientWidth)).toBeLessThanOrEqual(1);
      expect(Math.max(m.rootScrollHeight - m.rootClientHeight, m.bodyScrollHeight - m.bodyClientHeight)).toBeLessThanOrEqual(1);
      expect(m.active, 'active page region exists').toBeTruthy();
      expect(m.active.w).toBeGreaterThan(300);
      expect(m.active.h).toBeGreaterThan(300);
      expect(m.overflowing).toEqual([]);
    });
  }
});
