// Cím- és utcakereső. Teljesen a böngészőben fut, a beírt cím nem kerül ki sehova.
export const egyszeru = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,]/g, ' ').replace(/\bu\b/g, 'utca').replace(/\s+/g, ' ').trim();
export function kereso(C, H) {
  const utcak = new Map(C.utcak); for (const u of H.utcanevek) if (!utcak.has(u)) utcak.set(u, []);
  const L = [...utcak].map(([nev, szamok]) => ({ nev, szamok, k: egyszeru(nev) })), helyek = C.helyek.map(([nev, a, b]) => ({ nev, a, b, k: egyszeru(nev) }));
  const pt = (D, a, b) => [D.lat0 + a / D.s, D.lon0 + b / D.s];
  const rang = (k, q) => (k.startsWith(q) ? 0 : k.includes(' ' + q) ? 1 : k.includes(q) ? 2 : 9);
  return (szoveg, D) => {
    const q = egyszeru(szoveg); if (q.length < 2) return [];
    const m = q.match(/^(.*\D)\s+(\d+\s?[a-z/-]?.*)$/), nevresz = m ? m[1].trim() : q, szam = m ? m[2].replace(/\s/g, '') : '';
    const u = L.map((x) => ({ x, r: rang(x.k, nevresz) })).filter((y) => y.r < 9).sort((a, b) => a.r - b.r || b.x.szamok.length - a.x.szamok.length || a.x.nev.localeCompare(b.x.nev, 'hu'));
    const ki = [];
    if (szam) for (const { x } of u.slice(0, 4)) for (const [h, a, b] of x.szamok.filter(([h]) => egyszeru(h).replace(/\s/g, '').startsWith(szam)).sort((p, r) => p[0].length - r[0].length || p[0].localeCompare(r[0], 'hu', { numeric: true })).slice(0, 4)) ki.push({ nev: `${x.nev} ${h}.`.replace('..', '.'), utca: x.nev.split(',')[0], hely: pt(D, a, b) });
    const uL = u.map(({ x, r }) => ({ nev: x.nev, utca: x.nev, r, hely: x.szamok.length ? pt(D, ...x.szamok[x.szamok.length >> 1].slice(1)) : null }));
    const hL = helyek.map((x) => ({ nev: x.nev, r: rang(x.k, q) + 0.5, hely: pt(D, x.a, x.b) })).filter((x) => x.r < 9);
    if (!ki.length || !szam) ki.push(...[...uL, ...hL].sort((a, b) => a.r - b.r));
    const volt = new Set(); return ki.filter((x) => !volt.has(x.nev) && volt.add(x.nev)).slice(0, 5);
  };
}
