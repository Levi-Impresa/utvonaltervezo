// OpenStreetMap-letöltésből (Overpass JSON) elkészíti az oldal két adatfájlját.
// Használat: node eszkozok/adat-epites.mjs <mappa, benne roads.json restr.json addr.json poi.json>
import fs from 'node:fs';
import path from 'node:path';
const be = (n) => JSON.parse(fs.readFileSync(path.join(process.argv[2], n + '.json'), 'utf8'));
const ki = path.join(import.meta.dirname, '..', 'adat');
const LAT0 = 47.4, LON0 = 21.4, S = 1e5;
const pt = (g) => [Math.round((g.lat - LAT0) * S), Math.round((g.lon - LON0) * S)];
const KX = 1.11320 * Math.cos((47.53 * Math.PI) / 180), KY = 1.11320; // méter / egység
const tav = (a, b) => Math.hypot((a[1] - b[1]) * KX, (a[0] - b[0]) * KY);

const OSZT = { motorway: 0, trunk: 0, primary: 0, secondary: 1, tertiary: 1, residential: 2, unclassified: 2, living_street: 2, road: 2, pedestrian: 3, busway: 3 };
const roads = be('roads'), restr = be('restr').elements;
const nevek = [''], nevIdx = new Map([['', 0]]);
const nev = (n) => { if (!nevIdx.has(n)) { nevIdx.set(n, nevek.length); nevek.push(n); } return nevIdx.get(n); };

// 1. szakaszok csomópontról csomópontra
let el = []; const szom = new Map();
const kapcsol = (e) => { for (const n of [e.n[0], e.n.at(-1)]) { if (!szom.has(n)) szom.set(n, new Set()); szom.get(n).add(e); } };
for (const w of roads.elements) {
  const t = w.tags;
  if (['private', 'no', 'permit'].includes(t.access) || ['private', 'permit'].includes(t.motor_vehicle) || ['private', 'permit'].includes(t.vehicle)) continue;
  let o = OSZT[t.highway.replace('_link', '')] ?? 2;
  if (t.motor_vehicle === 'no' || t.vehicle === 'no') o = 3;
  const cel = [t.access, t.motor_vehicle, t.vehicle].includes('destination'); if (cel) o = Math.max(o, 3);
  let n = w.nodes.slice(), g = w.geometry.map(pt), egy = t.oneway === 'yes' || t.oneway === '1' || ['roundabout', 'circular'].includes(t.junction) || (t.highway === 'motorway' && t.oneway !== 'no') ? 1 : 0;
  if (t.oneway === '-1') { n.reverse(); g.reverse(); egy = 1; }
  for (let i = 1; i < n.length; i++) { const e = { n: [n[i - 1], n[i]], g: [g[i - 1], g[i]], nev: nev(t.name || ''), o, egy, w0: w.id, w1: w.id, l: tav(g[i - 1], g[i]) }; el.push(e); kapcsol(e); }
}
// 2. összevonás ott, ahol nincs elágazás (a kanyarodási szabályok csomópontjai megmaradnak)
const tilt = restr.filter((r) => r.tags.restriction && !r.tags['restriction:conditional']);
const via = new Set(tilt.flatMap((r) => r.members.filter((m) => m.role === 'via' && m.type === 'node').map((m) => m.ref)));
for (const [k, H] of szom) {
  if (H.size !== 2 || via.has(k)) continue;
  let [a, b] = [...H];
  if (a.nev !== b.nev || a.o !== b.o || a.egy !== b.egy) continue;
  const fordit = (e) => ({ ...e, n: [...e.n].reverse(), g: [...e.g].reverse(), w0: e.w1, w1: e.w0 });
  let A = a, B = b;
  if (a.egy) { if (a.n.at(-1) !== k) { A = b; B = a; } if (A.n.at(-1) !== k || B.n[0] !== k) continue; }
  else { if (A.n.at(-1) !== k) A = fordit(A); if (B.n[0] !== k) B = fordit(B); }
  if (A.n[0] === B.n.at(-1)) continue;
  const uj = { ...A, n: [...A.n, ...B.n.slice(1)], g: [...A.g, ...B.g.slice(1)], l: A.l + B.l, w0: A.w0, w1: B.w1 };
  a.halott = b.halott = true;
  for (const v of [uj.n[0], uj.n.at(-1)]) { const T = szom.get(v); T.delete(a); T.delete(b); T.add(uj); }
  szom.set(k, new Set()); el.push(uj);
}
el = el.filter((e) => !e.halott);
// 3. csak az a rész marad, ahonnan mindenhová el lehet jutni és vissza
const ki1 = new Map(), be1 = new Map(); const rak = (m, a, b) => (m.get(a) ?? m.set(a, []).get(a)).push(b);
for (const e of el) { const u = e.n[0], v = e.n.at(-1); rak(ki1, u, v); rak(be1, v, u); if (!e.egy) { rak(ki1, v, u); rak(be1, u, v); } }
const bejar = (m, s) => { const L = new Set([s]), q = [s]; while (q.length) for (const v of m.get(q.pop()) || []) if (!L.has(v)) { L.add(v); q.push(v); } return L; };
const kozep = pt({ lat: 47.5316, lon: 21.6273 }); let gy = null, d0 = 1e9;
for (const e of el) if (e.o < 2) { const d = tav(e.g[0], kozep); if (d < d0) { d0 = d; gy = e.n[0]; } }
const F = bejar(ki1, gy), V = bejar(be1, gy); const elotte = el.length;
el = el.filter((e) => [e.n[0], e.n.at(-1)].every((n) => F.has(n) && V.has(n)));
// 4. egyszerűsítés, kiírás
const rdp = (p, t) => { if (p.length < 3) return p; const a = p[0], b = p.at(-1); let m = 0, k = 0; const dx = (b[1] - a[1]) * KX, dy = (b[0] - a[0]) * KY, L = Math.hypot(dx, dy) || 1; for (let i = 1; i < p.length - 1; i++) { const x = (p[i][1] - a[1]) * KX, y = (p[i][0] - a[0]) * KY; const h = L > 1 ? Math.abs(dx * y - dy * x) / L : Math.hypot(x, y); if (h > m) { m = h; k = i; } } return m < t ? [a, b] : [...rdp(p.slice(0, k + 1), t).slice(0, -1), ...rdp(p.slice(k), t)]; };
const csp = new Map(); const id = (n) => { if (!csp.has(n)) csp.set(n, csp.size); return csp.get(n); };
el.forEach((e, i) => { e.i = i; });
const E = el.map((e) => [id(e.n[0]), id(e.n.at(-1)), e.nev, e.o, e.egy, rdp(e.g, 1.5).flat()]);
// 5. kanyarodási szabályok: [honnan irányított él, hová irányított él]
const T = []; let kihagyva = 0;
const veg = new Map(); for (const e of el) { rak(veg, e.n[0], [e, 0]); rak(veg, e.n.at(-1), [e, 1]); }
for (const r of tilt) {
  const v = r.members.find((m) => m.role === 'via'), f = r.members.find((m) => m.role === 'from'), t = r.members.find((m) => m.role === 'to');
  if (!v || v.type !== 'node' || !f || !t || !veg.has(v.ref)) { kihagyva++; continue; }
  const L = veg.get(v.ref);
  const jon = L.filter(([e, z]) => (z ? e.w1 : e.w0) === f.ref && (z || !e.egy)).map(([e, z]) => 2 * e.i + (z ? 0 : 1));
  const megy = L.filter(([e, z]) => !z || !e.egy).map(([e, z]) => ({ s: 2 * e.i + (z ? 1 : 0), w: z ? e.w1 : e.w0 }));
  const cel = megy.filter((m) => m.w === t.ref);
  if (!jon.length || !cel.length) { kihagyva++; continue; }
  const rossz = r.tags.restriction.startsWith('only_') ? megy.filter((m) => m.w !== t.ref) : r.tags.restriction === 'no_u_turn' && f.ref === t.ref ? [] : cel;
  for (const a of jon) for (const b of rossz) if (a >> 1 !== b.s >> 1) T.push([a, b.s]);
}
fs.writeFileSync(path.join(ki, 'halo.json'), JSON.stringify({ forras: '© OpenStreetMap közreműködői, ODbL', datum: roads.osm3s.timestamp_osm_base.slice(0, 10), lat0: LAT0, lon0: LON0, s: S, csomopontok: csp.size, nevek, elek: E, tilt: T }));
// 6. címek és helyek
const cim = new Map(); for (const a of be('addr').elements) { const c = a.center || a, t = a.tags; const varos = t['addr:city'] || 'Debrecen', k = t['addr:street'].trim() + (varos === 'Debrecen' ? '' : ', ' + varos); if (!c.lat) continue; const m = cim.get(k) ?? cim.set(k, new Map()).get(k); for (const h of t['addr:housenumber'].split(/[;,]/)) if (h.trim() && !m.has(h.trim())) m.set(h.trim(), pt(c)); }
const hely = new Map(); for (const p of be('poi').elements) { const c = p.center || p, n0 = p.tags.name.trim(), n = p.tags.railway !== 'station' ? n0 : n0 === 'Debrecen' ? 'Nagyállomás (Debrecen vasútállomás)' : n0 + ' vasútállomás'; if (c.lat && !hely.has(n)) hely.set(n, pt(c)); }
fs.writeFileSync(path.join(ki, 'cimek.json'), JSON.stringify({ utcak: [...cim].map(([u, m]) => [u, [...m].map(([h, p]) => [h, ...p])]), helyek: [...hely].map(([n, p]) => [n, ...p]) }));
console.log({ el: el.length, levalasztva: elotte - el.length, csomopont: csp.size, tiltas: T.length, kihagyva, utcak: cim.size, helyek: hely.size, haloKB: fs.statSync(path.join(ki, 'halo.json')).size >> 10, cimekKB: fs.statSync(path.join(ki, 'cimek.json')).size >> 10 });
