// Úthálózat: legközelebbi út, útvonalszámítás, 5 eltérő javaslat, tartópontok.
// Irányított él: 2*i az él rajzolási iránya, 2*i+1 a visszairány.
// Pont: { e: él, f: méter az él elejétől, lat, lng }
const SZORZO = [1, 1.12, 1.45, 6]; // főút, gyűjtőút, kis utca, korlátozott (sétáló-, busz-, célforgalmi)
const KERESZTEZODES = 12; // méterben kifejezett időveszteség csomópontonként

export function halozat(D) {
  const KY = 111320, KX = KY * Math.cos((47.53 * Math.PI) / 180);
  const E = D.elek.map(([u, v, n, o, egy, c]) => {
    const p = []; for (let i = 0; i < c.length; i += 2) p.push([D.lat0 + c[i] / D.s, D.lon0 + c[i + 1] / D.s]);
    const h = [0]; for (let i = 1; i < p.length; i++) h.push(h[i - 1] + Math.hypot((p[i][0] - p[i - 1][0]) * KY, (p[i][1] - p[i - 1][1]) * KX));
    return { u, v, nev: D.nevek[n], o, egy, p, h, l: h.at(-1) };
  });
  const kifele = Array.from({ length: D.csomopontok }, () => []);
  E.forEach((e, i) => { kifele[e.u].push(2 * i); if (!e.egy) kifele[e.v].push(2 * i + 1); });
  const tiltott = new Set(D.tilt.map(([a, b]) => a * 1e6 + b));
  const vege = (s) => (s & 1 ? E[s >> 1].u : E[s >> 1].v);
  const kovetkezo = Array.from({ length: E.length * 2 }, (_, s) => {
    if (s & 1 && E[s >> 1].egy) return [];
    const L = kifele[vege(s)].filter((t) => !tiltott.has(s * 1e6 + t)), elore = L.filter((t) => t >> 1 !== s >> 1);
    return elore.length ? elore : L; // megfordulni csak zsákutca végén lehet
  });

  function holVan(e, f) { const { p, h } = E[e]; let i = 1; while (i < h.length - 1 && h[i] < f) i++; const t = (f - h[i - 1]) / (h[i] - h[i - 1] || 1); return { lat: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, lng: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t }; }
  function pont(e, f) { return { e, f, ...holVan(e, f) }; }

  // Legközelebbi út; ha megadunk utcanevet és van a közelben, azt választja
  function legkozelebb(lat, lng, nev) {
    let b = Infinity, be = 0, bf = 0;
    for (let i = 0; i < E.length; i++) {
      const { p, h } = E[i], bunt = nev && E[i].nev !== nev ? 150 : 0;
      for (let j = 1; j < p.length; j++) {
        const ax = (p[j - 1][1] - lng) * KX, ay = (p[j - 1][0] - lat) * KY, dx = (p[j][1] - p[j - 1][1]) * KX, dy = (p[j][0] - p[j - 1][0]) * KY;
        const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + t * dx, ay + t * dy) + bunt;
        if (d < b) { b = d; be = i; bf = h[j - 1] + (h[j] - h[j - 1]) * t; }
      }
    }
    return { ...pont(be, bf), tav: b };
  }

  const D0 = new Float64Array(E.length * 2), elozo = new Int32Array(E.length * 2), kesz = new Uint8Array(E.length * 2); let vegIrany = 0;
  // Dijkstra irányított éleken (így a kanyarodási tilalmak is pontosak)
  function keres(p, q, bunt) {
    D0.fill(Infinity); elozo.fill(-1); kesz.fill(0);
    const sz = (i) => SZORZO[E[i].o] * (bunt?.get(i) ?? 1); let vegso = Infinity, vegElozo = -2; const K = [];
    const be = (d, s) => { K.push([d, s]); let i = K.length - 1; while (i) { const j = (i - 1) >> 1; if (K[j][0] <= K[i][0]) break; [K[i], K[j]] = [K[j], K[i]]; i = j; } };
    const ki = () => { const r = K[0], l = K.pop(); if (K.length) { K[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= K.length) break; if (c + 1 < K.length && K[c + 1][0] < K[c][0]) c++; if (K[i][0] <= K[c][0]) break; [K[i], K[c]] = [K[c], K[i]]; i = c; } } return r; };
    const pe = E[p.e];
    for (const ir of pe.egy ? [0] : [0, 1]) {
      const s = 2 * p.e + ir, d = (ir ? p.f : pe.l - p.f) * sz(p.e);
      if (q.e === p.e && (ir ? q.f <= p.f : q.f >= p.f)) { vegso = Math.abs(q.f - p.f) * sz(p.e); vegElozo = -1; }
      D0[s] = d; be(d, s);
    }
    const qe = E[q.e];
    while (K.length) {
      const [d, s] = ki(); if (d >= vegso) break; if (kesz[s]) continue; kesz[s] = 1;
      for (const t of kovetkezo[s]) {
        const i = t >> 1;
        if (i === q.e) { const c = d + KERESZTEZODES + (t & 1 ? qe.l - q.f : q.f) * sz(i); if (c < vegso) { vegso = c; vegElozo = s; vegIrany = t & 1; } }
        const c = d + KERESZTEZODES + E[i].l * sz(i); if (c < D0[t]) { D0[t] = c; elozo[t] = s; be(c, t); }
      }
    }
    return vegElozo;
  }
  // Szakasz: [él, irány, honnan (m), hová (m)]
  function szakasz(p, q, bunt) {
    const v = keres(p, q, bunt); if (v === -2) return null;
    if (v === -1) return [[p.e, q.f >= p.f ? 0 : 1, p.f, q.f]];
    const L = []; for (let s = v; s !== -1; s = elozo[s]) L.push(s); L.reverse();
    const ki = L.map((s, k) => { const i = s >> 1, ir = s & 1; return [i, ir, k ? (ir ? E[i].l : 0) : p.f, ir ? 0 : E[i].l]; });
    const ir = vegIrany;
    ki.push([q.e, ir, ir ? E[q.e].l : 0, q.f]);
    return ki;
  }
  function atmenve(pontok, bunt) { const L = []; for (let i = 1; i < pontok.length; i++) { const s = szakasz(pontok[i - 1], pontok[i], bunt); if (!s) return null; L.push(s); } return L; }

  function vonal(r) {
    const L = []; for (const [i, , a, b] of r) { const { p, h } = E[i], lo = Math.min(a, b), hi = Math.max(a, b), k = [Object.values(holVan(i, lo))]; for (let j = 0; j < p.length; j++) if (h[j] > lo + 0.5 && h[j] < hi - 0.5) k.push(p[j]); k.push(Object.values(holVan(i, hi))); if (a > b) k.reverse(); L.push(...(L.length ? k.slice(1) : k)); }
    return L;
  }
  function adatok(r) {
    let m = 0; const utcak = []; for (const [i, , a, b] of r) { const d = Math.abs(a - b); m += d; const n = E[i].nev; if (!n) continue; if (utcak.at(-1)?.nev === n) utcak.at(-1).m += d; else utcak.push({ nev: n, m: d }); }
    const ossz = {}; for (const u of utcak) ossz[u.nev] = (ossz[u.nev] || 0) + u.m;
    const top = Object.keys(ossz).sort((a, b) => ossz[b] - ossz[a]).slice(0, 3), fo = []; for (const u of utcak) if (top.includes(u.nev) && !fo.includes(u.nev)) fo.push(u.nev);
    return { r, m, utcak, fo, vonal: vonal(r) };
  }
  // Legfeljebb 5, egymástól érdemben eltérő útvonal
  function javaslatok(a, b) {
    const bunt = new Map(), ki = []; let legjobb = 0;
    for (let k = 0; k < 20 && ki.length < 5; k++) {
      const r = szakasz(a, b, bunt); if (!r) break; const x = adatok(r); legjobb ||= x.m;
      const S = new Set(r.map((s) => s[0])); for (const i of S) bunt.set(i, (bunt.get(i) ?? 1) * 1.35);
      if (x.m > legjobb * 1.7 + 300) continue;
      if (ki.every((o) => { let c = 0; for (const s of o.r) if (S.has(s[0])) c += Math.abs(s[2] - s[3]); return c / Math.min(o.m, x.m) < 0.72; })) ki.push(x);
    }
    return ki.sort((p, q) => p.m - q.m);
  }
  const kulcs = (r) => r.map((s) => s[0] * 2 + s[1]).join();
  const egybe = (L) => { const k = []; for (const s of L.flat()) { const u = k.at(-1); if (u && u[0] === s[0] && u[1] === s[1]) u[3] = s[3]; else k.push([...s]); } return k; };
  // Annyi köztes pont, amennyi a választott útvonalat szerkesztéskor pontosan megtartja
  function tartopontok(r, a, b) {
    const S = r.map((s) => s[0] * 2 + s[1]), n = S.length, kozep = (j) => pont(r[j][0], (r[j][2] + r[j][3]) / 2);
    const meddig = (p, k) => { const v = keres(p, b); let j = k; while (j + 1 < n - 1 && kesz[S[j + 1]] && elozo[S[j + 1]] === S[j]) j++; return j >= n - 2 && (v === S[n - 2] || n - 1 === k) ? n : j; };
    const ki = []; let k = 0, p = a;
    for (let g = 0; g < 12; g++) {
      let j = meddig(p, k); if (j >= n) break; j = Math.min(Math.max(j - 1, k + 1), n - 2); if (j <= k) break; // az utolsó elért él vége más úton is olcsó lehet, ezért eggyel előtte
      const cel = meddig(kozep(j), j);
      for (const t of [0.5, 0.75]) { const c = Math.round(k + (j - k) * t); if (c > k && c < j && meddig(kozep(c), c) >= cel) { j = c; break; } }
      p = kozep(j); k = j; ki.push(p);
    }
    const jo = atmenve([a, ...ki, b]); if (jo && kulcs(egybe(jo)) === kulcs(r)) return ki;
    // tartalék: ott teszünk még egy pontot, ahol az útvonal először elválik
    const P = ki.map((p) => [r.findIndex((x) => x[0] === p.e), p]);
    for (let g = 0; g < 10; g++) {
      const t = atmenve([a, ...P.map((x) => x[1]), b]); if (!t) break; const E1 = egybe(t).map((x) => x[0] * 2 + x[1]); let i = 0; while (i < n && E1[i] === S[i]) i++;
      if (i >= n && E1.length === n) return P.map((x) => x[1]);
      const kov = P.map((x) => x[0]).filter((x) => x >= i).concat(n)[0]; let j = Math.min(n - 2, (i + kov) >> 1); while (j > 0 && P.some((x) => x[0] === j)) j--; if (j < 1) break;
      P.push([j, kozep(j)]); P.sort((x, y) => x[0] - y[0]);
    }
    return P.length <= 8 ? P.map((x) => x[1]) : ki;
  }
  function pontNeve(p) {
    const e = E[p.e]; if (e.nev) return e.nev;
    for (const n of [e.u, e.v]) for (const s of kifele[n]) if (E[s >> 1].nev) return E[s >> 1].nev + ' közelében';
    return 'Névtelen utca';
  }
  // Azonos nevű utca több településen is van: a Debrecen központjához legközelebbit vesszük
  function utcaKozepe(nev) {
    const L = []; E.forEach((e, i) => { if (e.nev === nev) L.push(pont(i, e.l / 2)); }); if (!L.length) return null;
    const tav = (p, a, b) => Math.hypot((p.lat - a) * 111.2, (p.lng - b) * 75.1), k = L.reduce((x, y) => (tav(y, 47.5316, 21.6273) < tav(x, 47.5316, 21.6273) ? y : x));
    const M = L.filter((p) => tav(p, k.lat, k.lng) < 3), la = M.reduce((s, p) => s + p.lat, 0) / M.length, lo = M.reduce((s, p) => s + p.lng, 0) / M.length;
    return M.reduce((x, y) => (tav(y, la, lo) < tav(x, la, lo) ? y : x));
  }
  return { E, legkozelebb, szakasz, atmenve, egybe, adatok, javaslatok, tartopontok, pontNeve, utcaKozepe, pont, kulcs, tiltott, vege, utcanevek: [...new Set(E.map((e) => e.nev).filter(Boolean))] };
}
