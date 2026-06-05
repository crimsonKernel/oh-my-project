const http = require('http');
const port = Number(process.argv[2]);
function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}
async function delay(ms){ return new Promise(r => setTimeout(r, ms)); }
async function cdpCall(ws, id, method, params = {}) {
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`timeout ${method}`)), 5000);
    function onMessage(ev) {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) {
        clearTimeout(timeout);
        ws.removeEventListener('message', onMessage);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    }
    ws.addEventListener('message', onMessage);
  });
}
(async () => {
  const pages = await getJson('/json/list');
  const page = pages.find(p => p.type === 'page') || pages[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 1;
  const viewports = [[390,844],[640,480],[860,640],[1366,768]];
  const results = [];
  for (const [width,height] of viewports) {
    await cdpCall(ws, id++, 'Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdpCall(ws, id++, 'Page.navigate', { url: 'http://127.0.0.1:5173' });
    await delay(1400);
    const expr = `(() => {
      const box = s => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return {selector:s, left:Math.round(r.left), right:Math.round(r.right), width:Math.round(r.width), scrollWidth:el.scrollWidth, clientWidth:el.clientWidth, overflowX:getComputedStyle(el).overflowX, overflowY:getComputedStyle(el).overflowY}; };
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        doc: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight },
        body: { scrollWidth: document.body.scrollWidth, clientWidth: document.body.clientWidth, scrollHeight: document.body.scrollHeight, clientHeight: document.body.clientHeight },
        rootWide: document.documentElement.scrollWidth > window.innerWidth || document.body.scrollWidth > window.innerWidth,
        rootLong: document.documentElement.scrollHeight > window.innerHeight || document.body.scrollHeight > window.innerHeight,
        boxes: ['.desktop-app','.product-workspace','.desktop-topbar','.desktop-main-scroll','.desktop-document','.desktop-plain-help','.desktop-action-row'].map(box).filter(Boolean)
      };
    })()`;
    const evalResult = await cdpCall(ws, id++, 'Runtime.evaluate', { expression: expr, returnByValue: true });
    results.push(evalResult.result.value);
  }
  ws.close();
  console.log(JSON.stringify(results, null, 2));
})().catch(err => { console.error(err); process.exit(1); });
