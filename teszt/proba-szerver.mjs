// Helyi próba: kiszolgálja az oldalt, és a valódi Kod.gs-t futtatja egy memóriában tárolt „táblázattal”.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto'; import { pathToFileURL } from 'node:url';
const GY = path.join(import.meta.dirname, '..'), TIP = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json' };
export function appsScript() {
  const lapok = {}, tul = {}, gy = {}; const lap = (n) => ({ sor: [], getName: () => n, getLastRow() { return this.sor.length; }, appendRow(r) { this.sor.push(r); }, setFrozenRows() {}, getRange(r, c, h) { const t = this; return { getValues: () => t.sor.slice(r - 1, r - 1 + h).map((x) => [...x]), setValues(v) { v.forEach((x, i) => { t.sor[r - 1 + i] = x; }); }, setNumberFormats() {}, setFontWeight() {} }; } });
  const tabla = { getSheetByName: (n) => lapok[n] || null, insertSheet: (n) => (lapok[n] = lap(n)) };
  const k = vm.createContext({ console, Date, SpreadsheetApp: { getActiveSpreadsheet: () => tabla, flush() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: (n) => tul[n] ?? null, setProperty: (n, v) => { tul[n] = v; } }) }, CacheService: { getScriptCache: () => ({ get: (n) => gy[n] ?? null, put: (n, v) => { gy[n] = v; } }) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Utilities: { getUuid: () => crypto.randomUUID() }, Logger: { log() {} }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: (s) => ({ s, setMimeType() { return this; } }) } });
  vm.runInContext(fs.readFileSync(path.join(GY, 'szerver', 'Kod.gs'), 'utf8'), k); k.beallitas(); tul.KULCS = 'PROBAKULCS';
  return { post: (s) => JSON.parse(k.doPost({ postData: { contents: s } }).s), lapok, gy };
}
export function indit(port) {
  const A = appsScript(); return http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (q.method === 'POST') { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(A.post(b))); }); return; }
    if (u === '/js/beallitas.js' && !process.env.ELES) { r.setHeader('content-type', 'text/javascript'); return r.end("export const SZERVER_URL='/exec';"); }
    const f = path.join(GY, u === '/' ? 'index.html' : u); if (!f.startsWith(GY) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', (TIP[f.split('.').pop()] || 'application/octet-stream') + '; charset=utf-8'); r.setHeader('cache-control', 'no-store'); r.end(fs.readFileSync(f));
  }).listen(port, '127.0.0.1');
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { const port = +process.env.PORT || 8124; indit(port); console.log('http://localhost:' + port + '  (összesítő: /osszesito.html, kulcs: PROBAKULCS)'); }
