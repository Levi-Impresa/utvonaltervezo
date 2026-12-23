import { JARMUVEK, GYAKORISAG, esc, terkep, dekodol, kuld } from './kozos.js';
import { egyszeru } from './kereso.js';
import { SZERVER_URL } from './beallitas.js';
const $ = (id) => document.getElementById(id), T = terkep('terkep'), reteg = L.layerGroup().addTo(T), rajz = L.canvas({ padding: 0.3 });
let utak = [], valasztott = null, kulcs = '';
for (const [id, l] of [['f-jarmu', JARMUVEK], ['f-gyak', GYAKORISAG]]) { $(id).innerHTML = ['Mind', ...l].map((x) => `<option>${esc(x)}</option>`).join(''); $(id).onchange = () => mutat(true); }
$('f-kod').oninput = () => mutat();
const szurt = () => { const j = $('f-jarmu').value, g = $('f-gyak').value, q = egyszeru($('f-kod').value); return utak.filter((u) => (j === 'Mind' || u.jarmu === j) && (g === 'Mind' || u.gyakorisag === g) && (!q || egyszeru(`${u.kod} ${u.indulas} ${u.cel} ${u.utcak}`).includes(q))); };
const kmS = (k) => Number(k).toFixed(1).replace('.', ',') + ' km';
function mutat(igazit) {
  const L0 = szurt(), n = new Map(); if (!L0.includes(valasztott)) valasztott = null;
  $('osszeg').textContent = `${L0.length} útvonal, ${new Set(L0.map((u) => u.kod)).size} kitöltőtől`; $('ures').hidden = !!L0.length;
  $('sorok').innerHTML = L0.slice(0, 300).map((u) => `<tr><td><button type="button" data-i="${utak.indexOf(u)}" aria-pressed="${u === valasztott}">${esc(u.foUtcak).split(' → ').map((x) => x.replace(/ /g, '\u00a0')).join('\u00a0→ ') || 'Kis utcákon'}<small>${esc(u.kod)} · ${esc(u.gyakorisag)}</small></button></td><td>${esc(u.jarmu)}</td><td>${kmS(u.km)}</td></tr>`).join('');
  reteg.clearLayers();
  for (const u of L0) { const volt = new Set(); for (let i = 1; i < u.P.length; i++) { const a = u.P[i - 1].join(), b = u.P[i].join(), k = a < b ? a + '|' + b : b + '|' + a; if (a !== b && !volt.has(k)) { volt.add(k); const x = n.get(k); x ? x.n++ : n.set(k, { n: 1, v: [u.P[i - 1], u.P[i]] }); } } }
  const max = Math.max(1, ...[...n.values()].map((x) => x.n)), cs = new Map(); for (const x of n.values()) { const w = max === 1 ? 3 : Math.round(3 + 10 * Math.sqrt((x.n - 1) / (max - 1))); (cs.get(w) ?? cs.set(w, []).get(w)).push(x.v); }
  for (const [w, v] of [...cs].sort((a, b) => a[0] - b[0])) L.polyline(v, { renderer: rajz, color: '#1b4db1', weight: w, interactive: false }).addTo(reteg);
  if (valasztott) for (const [c, w] of [['#fff', 11], ['#b93f0b', 7]]) L.polyline(valasztott.P, { renderer: rajz, color: c, weight: w, interactive: false }).addTo(reteg);
  const P = valasztott ? valasztott.P : L0.flatMap((u) => u.P); if (igazit && P.length) T.fitBounds(P, { padding: [40, 40], maxZoom: 16 });
}
$('sorok').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const u = utak[b.dataset.i]; valasztott = valasztott === u ? null : u; mutat(true); $('sorok').querySelector(`[data-i="${b.dataset.i}"]`)?.focus(); };
async function olvas(k) {
  if (!SZERVER_URL) throw Error('A táblázat még nincs összekötve ezzel az oldallal.');
  let v; try { v = await kuld(SZERVER_URL, { muvelet: 'lista', kulcs: k }); } catch { throw Error('Nem sikerült elérni a táblázatot. Próbálja újra.'); }
  if (!v.utak) throw Error(v.hiba || 'Ismeretlen hiba.');
  utak = v.utak.map((u) => ({ ...u, P: dekodol(u.vonal) })).reverse(); kulcs = k;
}
$('belepes').onsubmit = async (e) => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Megnyitás…'; $('hiba').hidden = true; try { await olvas($('kulcs').value.trim()); $('kulcs').value = ''; $('belepes').hidden = true; $('nezet').hidden = false; mutat(true); } catch (h) { $('hiba').textContent = h.message; $('hiba').hidden = false; } b.disabled = false; b.textContent = 'Megnyitom'; };
$('frissit').onclick = async (e) => { const b = e.target; b.disabled = true; b.textContent = 'Frissítés…'; try { await olvas(kulcs); mutat(); b.textContent = 'Frissítve'; } catch { b.textContent = 'Nem sikerült'; } b.disabled = false; setTimeout(() => { b.textContent = 'Frissítem'; }, 2000); };
$('letolt').onclick = () => {
  const c = (x) => { let t = String(x ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const sor = [['Időpont', 'Kód', 'Sorszám', 'Mivel', 'Rendszeresség', 'Hossz (km)', 'Indulás', 'Cél', 'Utcák sorban'], ...szurt().map((u) => [new Date(u.ido).toLocaleString('hu-HU'), u.kod, u.sorszam, u.jarmu, u.gyakorisag, String(u.km).replace('.', ','), u.indulas, u.cel, u.utcak])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + sor.map((r) => r.map(c).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'utvonalak.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
