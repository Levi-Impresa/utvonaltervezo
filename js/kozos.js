export const SZINEK = ['#1b4db1', '#b93f0b', '#0b6b5b', '#8b2c83', '#765800'];
export const JARMUVEK = ['Autó', 'Tömegközlekedés', 'Kerékpár, roller', 'Gyalog'];
export const GYAKORISAG = ['Napi', 'Heti', 'Változó'];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const km = (m) => (m / 1000).toFixed(1).replace('.', ',') + ' km';
export const utcasor = (L) => L.map((n) => esc(n).replace(/ /g, '\u00a0')).join('\u00a0→ ') || 'Kis utcákon';
export function terkep(id) {
  const t = L.map(id, { zoomControl: false, zoomSnap: 0.25, minZoom: 11, maxZoom: 19, maxBounds: [[47.3, 21.2], [47.78, 22.05]] }).setView([47.5316, 21.6273], 13);
  L.control.zoom({ position: 'topright', zoomInTitle: 'Nagyítás', zoomOutTitle: 'Kicsinyítés' }).addTo(t); t.attributionControl.setPrefix('');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> közreműködői' }).addTo(t);
  new ResizeObserver(() => t.invalidateSize({ pan: false })).observe(document.getElementById(id));
  return t;
}
// Google „encoded polyline” – rövid szöveg a táblázatba
export function kodol(P) { let x = 0, y = 0, s = ''; const f = (v) => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } s += String.fromCharCode(v + 63); }; for (const [a, b] of P) { const i = Math.round(a * 1e5), j = Math.round(b * 1e5); f(i - x); f(j - y); x = i; y = j; } return s; }
export function dekodol(s) { let i = 0, x = 0, y = 0; const P = [], f = () => { let r = 0, k = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { x += f(); y += f(); P.push([x / 1e5, y / 1e5]); } return P; }
export async function kuld(url, adat) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), 30000);
  try { const r = await fetch(url, { method: 'POST', body: JSON.stringify(adat), signal: a.signal }); return await r.json(); } finally { clearTimeout(t); } // sima szöveges kérés, így nem kell CORS-előkérés
}
