import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { halozat } from '../js/halozat.js';
const D = JSON.parse(fs.readFileSync(new URL('../adat/halo.json', import.meta.url)));
const H = halozat(D);
let mag = 7; const vel = () => (mag = (mag * 16807) % 2147483647) / 2147483647;
const P = () => H.legkozelebb(47.49 + vel() * 0.09, 21.56 + vel() * 0.13);

test('minden útvonal folytonos, szabályos, a két végpontot köti össze', () => {
  for (let k = 0; k < 120; k++) {
    const a = P(), b = P(), r = H.szakasz(a, b); assert.ok(r, 'nincs útvonal');
    assert.deepEqual([r[0][0], r[0][2], r.at(-1)[0], r.at(-1)[3]], [a.e, a.f, b.e, b.f]);
    for (let i = 0; i < r.length; i++) {
      const [e, ir, h0, h1] = r[i]; assert.ok(ir ? h0 >= h1 : h0 <= h1, 'rossz irányú darab'); assert.ok(!(ir && H.E[e].egy), 'egyirányúval szemben');
      if (!i) continue; const s = r[i - 1][0] * 2 + r[i - 1][1], t = e * 2 + ir, ind = ir ? H.E[e].v : H.E[e].u;
      assert.equal(H.vege(s), ind, 'szakadás'); assert.ok(!H.tiltott.has(s * 1e6 + t), 'tiltott kanyar');
    }
  }
});
test('a javaslatok különböznek, növekvő hosszúak, többnyire öt van', () => {
  let ot = 0; for (let k = 0; k < 40; k++) { const j = H.javaslatok(P(), P()); assert.ok(j.length >= 1 && j.length <= 5); if (j.length === 5) ot++; assert.equal(new Set(j.map((x) => H.kulcs(x.r))).size, j.length); for (let i = 1; i < j.length; i++) assert.ok(j[i].m >= j[i - 1].m); }
  console.log('öt javaslat:', ot, '/ 40'); assert.ok(ot >= 30);
});
test('szerkesztéskor a kiválasztott útvonal megmarad', () => {
  let jo = 0, n = 0, sok = 0, lassu = 0; for (let k = 0; k < 30; k++) { const a = P(), b = P(); for (const o of H.javaslatok(a, b)) { const t = performance.now(), p = H.tartopontok(o.r, a, b); lassu = Math.max(lassu, performance.now() - t); n++; sok = Math.max(sok, p.length); const r = H.atmenve([a, ...p, b]); if (r && H.kulcs(H.egybe(r)) === H.kulcs(o.r)) jo++; } }
  console.log(`megmaradt: ${jo}/${n}, legtöbb pont: ${sok}, leglassabb: ${Math.round(lassu)} ms`); assert.ok(jo / n > 0.97);
});
test('ugyanazon az úton belül is működik', () => { const i = H.E.findIndex((e) => !e.egy && e.l > 200), a = H.pont(i, 50), b = H.pont(i, 150); assert.ok(Math.abs(H.adatok(H.szakasz(b, a)).m - 100) < 1); });
