import { halozat } from './halozat.js';
import { kereso } from './kereso.js';
import { SZINEK, JARMUVEK, GYAKORISAG, esc, km, utcasor, terkep, kodol, kuld } from './kozos.js';
import { SZERVER_URL } from './beallitas.js';

const $ = (id) => document.getElementById(id), MAX = 3, TAR = 'utvonalak-v1';
const T = terkep('terkep'), reteg = L.layerGroup().addTo(T);
let D, H, keres;
const URES = { a: null, b: null, vias: [], sel: 0, lap: 'terv' };
let s = { ...URES, multA: [], multE: [], akt: 'a', utak: [], szerk: null, jarmu: '', gyak: '', hiba: '', torolt: null, kod: '', keres: null, kuld: false };
let gepel = null, talal = [], huz = false;

/* ---------- útvonal ---------- */
let oK, oV = [], lK, lV; const pk = (p) => p.e + ':' + p.f.toFixed(1);
const javaslatok = () => { if (!s.a || !s.b) return []; const k = pk(s.a) + pk(s.b); if (k !== oK) { oK = k; oV = H.javaslatok(s.a, s.b); } return oV; };
function szerkesztett() { const P = [s.a, ...s.vias, s.b], k = P.map(pk).join(); if (k !== lK) { lK = k; const r = H.atmenve(P); lV = r && { ...H.adatok(H.egybe(r)), szakaszok: r }; } return lV; }
const utvonal = () => (!s.a || !s.b ? null : s.lap === 'szerk' || s.vias.length ? szerkesztett() : javaslatok()[s.sel] || null);

/* ---------- állapot, visszavonás ---------- */
const pill = () => ({ a: s.a, b: s.b, vias: s.vias, sel: s.sel, lap: s.lap });
const kovAkt = (x) => (!x.a ? 'a' : !x.b ? 'b' : null);
function valtoztat(p) { s = { ...s, multA: [...s.multA, pill()], multE: [], ...p }; gepel = null; s.akt = kovAkt(s); }
function lep(ir) { const A = ir < 0 ? s.multA : s.multE; if (!A.length) return; const t = ir < 0 ? A.at(-1) : A[0], me = pill(); s = { ...s, ...t, multA: ir < 0 ? s.multA.slice(0, -1) : [...s.multA, me], multE: ir < 0 ? [me, ...s.multE] : s.multE.slice(1) }; s.akt = kovAkt(s); gepel = null; }
function ment() { try { const { hiba, torolt, kuld, ...x } = s; sessionStorage.setItem(TAR, JSON.stringify({ d: D.datum, x })); } catch { /* privát mód */ } }
function betolt() { try { const m = JSON.parse(sessionStorage.getItem(TAR)); if (m?.d === D.datum) s = { ...s, ...m.x }; } catch { /* nincs mentés */ } }

function pontotAd(w, p, nev) { const q = { ...p, nev: nev || H.pontNeve(p) }; const x = { a: s.a, b: s.b, [w]: q }; if (x.a && x.b && pk(x.a) === pk(x.b)) { s.hiba = 'Az indulás és a cél ugyanaz a hely. Válasszon másikat.'; return rajzol(); } s.hiba = ''; valtoztat({ [w]: q, vias: [], sel: 0, lap: x.a && x.b ? 'valaszt' : 'terv' }); rajzol(); if (x.a && x.b) igazit(); else { T.invalidateSize({ pan: false }); T.setView([q.lat, q.lng], Math.max(T.getZoom(), 14), { animate: false }); } }
function melyikSzakasz(ll) { const r = szerkesztett(); if (!r) return 0; let b = 1e9, k = 0; const p = T.latLngToLayerPoint(ll); r.szakaszok.forEach((sz, i) => { const v = H.adatok(sz).vonal.map((x) => T.latLngToLayerPoint(x)); for (let j = 1; j < v.length; j++) { const d = L.LineUtil.pointToSegmentDistance(p, v[j - 1], v[j]); if (d < b) { b = d; k = i; } } }); return k; }
const snap = (ll) => { const p = H.legkozelebb(ll.lat, ll.lng); return { ...p, nev: H.pontNeve(p) }; };

/* ---------- térkép ---------- */
const jel = (szoveg, szin, o = {}) => L.divIcon({ className: '', iconSize: [o.m || 32, o.m || 32], html: `<div class="pont-jel ${o.o || ''}" style="width:${o.m || 32}px;height:${o.m || 32}px;${szin ? 'background:' + szin : ''}">${szoveg}</div>` });
function vonal(P, szin, w, kat) {
  const g = L.layerGroup().addTo(reteg); L.polyline(P, { color: '#fff', weight: w + 4, interactive: false, smoothFactor: 0.4 }).addTo(g); L.polyline(P, { color: szin, weight: w, interactive: false, smoothFactor: 0.4 }).addTo(g);
  if (kat) { const h = L.polyline(P, { color: '#000', opacity: 0, weight: 26 }).addTo(g); kat(h); } return g;
}
function huzhato(ll, ikon, ujra, vege, cim) {
  const m = L.marker(ll, { icon: ikon, draggable: true, title: cim, alt: cim, zIndexOffset: 500, keyboard: false }).addTo(reteg); let ker = 0, elotte;
  m.on('dragstart', () => { huz = true; elotte = pill(); });
  m.on('drag', () => { if (!ker) ker = requestAnimationFrame(() => { ker = 0; if (huz) { ujra(snap(m.getLatLng())); vonalFrissit(); } }); });
  m.on('dragend', () => { cancelAnimationFrame(ker); ker = 0; ujra(snap(m.getLatLng())); huz = false; vege(elotte); rajzol(); });
}
let elo = null;
function vonalFrissit() { const r = utvonal(); if (elo) reteg.removeLayer(elo); elo = r ? vonal(r.vonal, SZINEK[s.sel] || SZINEK[0], 7) : null; }
const lezar = (elotte) => { s.multA = [...s.multA, elotte]; s.multE = []; };
function terkepRajz() {
  reteg.clearLayers(); elo = null; T.getContainer().classList.toggle('jelol', s.lap === 'szerk' || (s.lap === 'terv' || s.lap === 'valaszt') && !!s.akt);
  if (s.lap === 'lista' || s.lap === 'kesz') { s.utak.forEach((u, i) => { vonal(u.vonal, SZINEK[i], 6); const k = u.vonal[u.vonal.length >> 1]; L.marker(k, { icon: jel(i + 1, SZINEK[i], { m: 28 }), interactive: false }).addTo(reteg); }); return; }
  const szin = SZINEK[s.sel] || SZINEK[0];
  if (s.lap === 'valaszt') {
    const J = javaslatok(); J.map((o, i) => [o, i]).sort((x, y) => (x[1] === s.sel) - (y[1] === s.sel)).forEach(([o, i]) => vonal(o.vonal, SZINEK[i], i === s.sel ? 7 : 4, (h) => h.on('click', (e) => { L.DomEvent.stop(e); s.sel = i; rajzol(); })));
    const hol = [s.a, s.b].map((p) => T.latLngToContainerPoint(p)); // a számok ne üljenek egymásra
    J.map((o, i) => [o, i]).sort((x, y) => (y[1] === s.sel) - (x[1] === s.sel)).forEach(([o, i]) => { let jo = null, jd = -1; for (const t of [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8, 0.15, 0.85]) { const ll = o.vonal[Math.round((o.vonal.length - 1) * t)], p = T.latLngToContainerPoint(ll), d = Math.min(...hol.map((q) => q.distanceTo(p))); if (d > jd) { jd = d; jo = [ll, p]; } if (d > 44) break; } if (jd < 32 && i !== s.sel) return; /* nem férne el: a színe akkor is mutatja */ hol.push(jo[1]); L.marker(jo[0], { icon: jel(i + 1, SZINEK[i], { m: i === s.sel ? 30 : 26 }), keyboard: false }).on('click', (e) => { L.DomEvent.stop(e); s.sel = i; rajzol(); }).addTo(reteg); });
  } else if (utvonal()) elo = vonal(utvonal().vonal, szin, 7, s.lap === 'szerk' ? (h) => vonalHuzas(h) : null);
  const moz = s.lap !== 'adat';
  for (const [w, betu] of [['a', 'A'], ['b', 'B']]) if (s[w]) { const ik = jel(betu, '', { o: (w === 'b' ? 'b ' : '') + (moz ? 'huzhato' : '') }); if (moz) huzhato(s[w], ik, (p) => { const m = s[w === 'a' ? 'b' : 'a']; if (!m || pk(m) !== pk(p)) { s[w] = p; if (s.lap !== 'szerk') { s.sel = 0; } } }, lezar, betu === 'A' ? 'Indulás' : 'Cél'); else L.marker(s[w], { icon: ik, interactive: false }).addTo(reteg); }
  if (s.lap === 'szerk') s.vias.forEach((v, i) => huzhato(v, jel(i + 1, szin, { m: 28, o: 'huzhato' }), (p) => { s.vias = s.vias.map((x, j) => (j === i ? p : x)); }, lezar, `${i + 1}. pont`));
}
// Az útvonal megfogása bárhol: új köztes pont, ami az ujjunkat követi
function vonalHuzas(h) {
  const el = h.getElement(); el.style.touchAction = 'none'; el.style.cursor = 'grab';
  L.DomEvent.on(el, 'pointerdown mousedown touchstart', L.DomEvent.stopPropagation);
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return; e.preventDefault(); const T0 = T.dragging.enabled(); T.dragging.disable(); const elotte = pill(), i = melyikSzakasz(T.mouseEventToLatLng(e)); let mozgott = false, ker = 0, ut = e;
    const tesz = (ev) => { const p = snap(T.mouseEventToLatLng(ev)), v = [...elotte.vias]; v.splice(i, 0, p); s.vias = v; };
    const mo = (ev) => { if (ev.pointerId !== e.pointerId) return; if (!mozgott && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return; if (!mozgott) { mozgott = true; huz = true; } ut = ev; if (!ker) ker = requestAnimationFrame(() => { ker = 0; if (!huz) return; tesz(ut); el.dataset.huz = 1; huzasRajz(); }); };
    const fel = (ev) => { if (ev.pointerId !== e.pointerId) return; for (const [n, f] of [['pointermove', mo], ['pointerup', fel], ['pointercancel', fel]]) removeEventListener(n, f); cancelAnimationFrame(ker); if (T0) T.dragging.enable(); huz = false; if (ev.type === 'pointercancel') { s.vias = elotte.vias; return rajzol(); } tesz(mozgott ? ev : e); lezar(elotte); lenyel(); rajzol(); };
    for (const [n, f] of [['pointermove', mo], ['pointerup', fel], ['pointercancel', fel]]) addEventListener(n, f);
  });
}
let kezben = null;
function huzasRajz() { const r = szerkesztett(); if (kezben) reteg.removeLayer(kezben); if (!r) return; kezben = vonal(r.vonal, SZINEK[s.sel] || SZINEK[0], 7); for (const v of s.vias) L.circleMarker(v, { radius: 9, color: '#fff', weight: 3, fillColor: SZINEK[s.sel], fillOpacity: 1, interactive: false }).addTo(kezben); if (elo) elo.eachLayer((l) => l.setStyle?.({ opacity: 0 })); }
T.on('zoomend', () => { if (H && !huz && s.lap === 'valaszt') terkepRajz(); }); // a számok helye a nagyítástól függ
let nemKatt = 0; const lenyel = () => { nemKatt = performance.now() + 350; };
T.on('click', (e) => {
  if (!H || performance.now() < nemKatt) return;
  if (s.lap === 'szerk') { const i = melyikSzakasz(e.latlng), v = [...s.vias]; v.splice(i, 0, snap(e.latlng)); if (v.length > 12) return; valtoztat({ vias: v }); rajzol(); }
  else if ((s.lap === 'terv' || s.lap === 'valaszt') && s.akt) { const p = snap(e.latlng); if (p.tav > 600) { s.hiba = 'Itt nincs út a közelben. Kattintson egy utcára.'; return rajzol(); } pontotAd(s.akt, p, p.nev); }
});
function igazit() { T.invalidateSize({ pan: false }); const P = s.lap === 'lista' || s.lap === 'kesz' ? s.utak.flatMap((u) => u.vonal) : s.lap === 'valaszt' ? javaslatok().flatMap((o) => o.vonal) : utvonal()?.vonal || []; if (P.length > 1) { const kicsi = T.getSize().y < 420; T.fitBounds(P, { paddingTopLeft: kicsi ? [26, 26] : [50, 50], paddingBottomRight: kicsi ? [64, 34] : [70, 50], maxZoom: 16, animate: false }); } }

/* ---------- panel ---------- */
const X = '<svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
const FEJ = {
  terv: () => ['Merre szokott közlekedni?', s.utak.length ? `${s.utak.length + 1}. útvonal a legfeljebb ${MAX} közül.` : 'Legfeljebb három jellemző útvonalát adhatja meg.'], valaszt: () => ['Merre szokott közlekedni?', ''], szerk: () => ['Útvonal szerkesztése', ''], adat: () => ['Még két kérdés', ''],
  lista: () => [s.utak.length ? 'Az Ön útvonalai' : 'Nincs megadott útvonal', ''], kesz: () => ['Megkaptuk az útvonalait', ''],
};
const gomb = (L, k, f) => L.map((v) => `<button class="valaszto" type="button" data-t="${f}" data-v="${esc(v)}" aria-pressed="${k === v}">${esc(v)}</button>`).join('');
const hiba = () => (s.hiba ? `<p class="hiba" role="alert">${esc(s.hiba)}</p>` : '');
const LAP = {
  terv: () => hiba() + (s.utak.length ? '<button class="halk nagy" type="button" data-t="listara">Mégsem adok meg többet</button>' : ''),
  valaszt() { const J = javaslatok(); if (!J.length) return '<p class="hiba" role="alert">A két pont között nem találtunk útvonalat. Válasszon másik pontot.</p>';
    return `<h2>${J.length > 1 ? J.length + ' útvonal közül választhat' : 'Egy útvonalat találtunk'}</h2><div class="sorok">${J.map((o, i) => `<button class="sor" type="button" data-t="sel" data-v="${i}" aria-pressed="${i === s.sel}"><span class="jel" style="background:${SZINEK[i]}">${i + 1}</span><span class="utca">${utcasor(o.fo)}</span><span class="km">${km(o.m)}</span></button>`).join('')}</div><div class="lent">${hiba()}<div class="ket"><button class="halk" type="button" data-t="szerk">Szerkesztem</button><button class="fo" type="button" data-t="adat">Ezt választom</button></div></div>`; },
  szerk() { const r = utvonal(), sz = SZINEK[s.sel], sor = (j, n, st, d) => `<li><span class="jel ${d === 'b' ? 'negyzet' : ''}" style="${st}">${j}</span><span>${esc(n)}</span>${typeof d === 'number' ? `<button class="halk ikon" type="button" data-t="pontTorol" data-v="${d}" aria-label="${d + 1}. pont törlése">${X}</button>` : ''}</li>`;
    return `<div class="cimsor"><h2>Az útvonal pontjai</h2><span class="km">${r ? km(r.m) : ''}</span></div>${r ? '' : '<p class="hiba" role="alert">Így nem járható végig az útvonal. Vonja vissza vagy helyezze át az utolsó pontot.</p>'}<ol class="lista">${sor('A', s.a.nev, '')}${s.vias.map((v, i) => sor(i + 1, v.nev, 'background:' + sz, i)).join('')}${sor('B', s.b.nev, '', 'b')}</ol><div class="lent"><div class="ket"><button class="halk" type="button" data-t="masik">Másik útvonal</button><button class="fo" type="button" data-t="adat" ${r ? '' : 'disabled'}>Kész, ez jó</button></div></div>`; },
  adat() { const r = utvonal(); return `<p>${km(r.m)} · ${utcasor(r.fo)}</p><fieldset><legend>Mivel közlekedik erre?</legend><div class="ket">${gomb(JARMUVEK, s.jarmu, 'jarmu')}</div></fieldset><fieldset><legend>Milyen rendszeresen?</legend><div class="ket" style="grid-template-columns:repeat(3,minmax(0,1fr))">${gomb(GYAKORISAG, s.gyak, 'gyak')}</div></fieldset><div class="lent">${hiba()}<div class="ket"><button class="halk" type="button" data-t="javit">Még javítok rajta</button><button class="fo" type="button" data-t="utKesz">Útvonal kész</button></div></div>`; },
  lista() { const n = s.utak.length; return `${s.utak.map((u, i) => `<div class="kesz-ut"><div style="display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:12px;align-items:center"><span class="jel" style="background:${SZINEK[i]}">${i + 1}</span><span>${utcasor(u.fo)}<span class="reszlet" style="display:block">${esc(u.jarmu)} · ${esc(u.gyak)}</span></span><span class="km">${km(u.m)}</span></div><div class="ket"><button type="button" data-t="utSzerk" data-v="${i}" aria-label="${i + 1}. útvonal módosítása">Módosítom</button><button type="button" data-t="utTorol" data-v="${i}" aria-label="${i + 1}. útvonal törlése">Törlöm</button></div></div>`).join('')}${s.torolt ? '<div class="ertesit" role="status"><span>Útvonal törölve</span><button type="button" data-t="utVissza">Visszavonom</button></div>' : ''}<div class="lent">${hiba()}${n < MAX ? `<button class="${n ? 'halk' : 'fo'} nagy" type="button" data-t="ujUt" ${s.kuld ? 'disabled' : ''}>${n ? 'Még egy útvonalat megadok' : 'Útvonalat adok meg'}</button>` : ''}${n ? `<button class="fo nagy" type="button" data-t="bekuld" ${s.kuld ? 'disabled aria-busy="true"' : ''}>${s.kuld ? 'Beküldés…' : 'Beküldöm és kérem a kódot'}</button>` : ''}</div>`; },
  kesz: () => `<p>Már csak a kódot kell visszavinnie a kérdőívbe:</p><div class="kod" id="kod">${esc(s.kod)}</div><button class="fo nagy" type="button" data-t="masol">Kód másolása</button><ol class="lepes"><li><b>1</b><span>Másolja ki a kódot a fenti gombbal.</span></li><li><b>2</b><span>Térjen vissza a kérdőív lapjára.</span></li><li><b>3</b><span>Illessze be a „Honnan indul és hová tart az utazása?” kérdés alatti mezőbe.</span></li></ol>`,
};
function rajzol(csakPanel) {
  const terv = s.lap === 'terv' || s.lap === 'valaszt', [c, a] = FEJ[s.lap](); $('cim').textContent = c; $('alcim').textContent = a; $('tartalom').className = s.lap + (s.lap === 'terv' && !s.multA.length && !s.multE.length ? ' kezdo' : '');
  $('pontok').hidden = !terv; $('vonasok').hidden = !(terv || s.lap === 'szerk');
  for (const w of ['a', 'b']) { const i = $('be-' + w); if (gepel?.w !== w) i.value = s[w]?.nev || ''; i.classList.toggle('aktiv', s.akt === w); }
  const tl = $('talalatok'); tl.hidden = !(terv && gepel && gepel.t.trim().length > 1); if (!tl.hidden) tl.innerHTML = talal.length ? talal.map((t, i) => `<button class="talalat" type="button" data-t="talalat" data-v="${i}">${esc(t.nev)}</button>`).join('') : '<p>Nincs ilyen cím a térképen. Próbálja csak az utcanévvel, vagy kattintson a térképre.</p>';
  $('sugo').textContent = !tl.hidden ? '' : s.lap === 'szerk' ? 'Húzza az útvonalat egy másik utcára, vagy kattintson oda, ahol át szeretne menni.' : s.lap === 'terv' ? (s.akt === 'b' ? 'Most jelölje ki a célt a térképen, vagy írja be a címet.' : 'Kattintson a térképre, vagy írja be a címet.') : '';
  const [v, e, t] = $('vonasok').children; v.disabled = !s.multA.length; e.disabled = !s.multE.length; t.disabled = s.lap === 'szerk' ? !s.vias.length : !s.a && !s.b;
  const sz = $('szakasz'), h = LAP[s.lap](); if (sz.dataset.h !== h) { const f = document.activeElement?.dataset?.t, fv = document.activeElement?.dataset?.v, benne = sz.contains(document.activeElement); sz.innerHTML = h; sz.dataset.h = h; if (sz.dataset.lap !== s.lap) { sz.dataset.lap = s.lap; sz.style.animation = 'none'; void sz.offsetWidth; sz.style.animation = ''; $('panel').scrollTop = 0; } else if (benne && f) sz.querySelector(`[data-t="${f}"]${fv != null ? `[data-v="${CSS.escape(fv)}"]` : ''}`)?.focus({ preventScroll: true }); }
  if (!csakPanel) { kezben = null; terkepRajz(); } ment();
}
const lapra = (lap, p = {}) => { s = { ...s, hiba: '', ...p, lap }; gepel = null; rajzol(); igazit(); };
const tiszta = () => ({ ...URES, multA: [], multE: [], akt: 'a', szerk: null, jarmu: '', gyak: '' });

const TESZ = {
  csere: () => { valtoztat({ a: s.b, b: s.a, vias: [], sel: 0 }); rajzol(); }, vissza: () => { lep(-1); rajzol(); }, elore: () => { lep(1); rajzol(); },
  torles: () => { s.lap === 'szerk' ? valtoztat({ vias: [] }) : valtoztat({ a: null, b: null, vias: [], sel: 0, lap: 'terv' }); s.hiba = ''; rajzol(); },
  talalat: (v) => { const t = talal[v], w = gepel.w; document.activeElement?.blur(); document.body.classList.remove('ir'); /* előbb nyíljon vissza a térkép */ pontotAd(w, t.hely ? H.legkozelebb(...t.hely, t.utca?.split(',')[0]) : H.utcaKozepe(t.utca), t.nev); },
  sel: (v) => { s.sel = +v; rajzol(); }, szerk: () => { const r = utvonal(); valtoztat({ lap: 'szerk', vias: H.tartopontok(r.r, s.a, s.b).map((p) => ({ ...p, nev: H.pontNeve(p) })) }); rajzol(); igazit(); },
  masik: () => { valtoztat({ lap: 'valaszt', vias: [], sel: 0 }); rajzol(); igazit(); }, pontTorol: (v) => { valtoztat({ vias: s.vias.filter((_, i) => i !== +v) }); rajzol(); },
  adat: () => lapra('adat', { elozo: s.lap }), javit: () => lapra(s.elozo === 'valaszt' && !s.vias.length ? 'valaszt' : 'szerk'),
  jarmu: (v) => { s.jarmu = v; s.hiba = ''; rajzol(true); }, gyak: (v) => { s.gyak = v; s.hiba = ''; rajzol(true); },
  utKesz() { if (!s.jarmu || !s.gyak) { s.hiba = !s.jarmu ? 'Válassza ki, mivel közlekedik erre.' : 'Válassza ki, milyen rendszeresen közlekedik erre.'; return rajzol(true); }
    const { m, fo, utcak, vonal } = utvonal(), u = { a: s.a, b: s.b, vias: s.vias, sel: s.sel, elozo: s.elozo, jarmu: s.jarmu, gyak: s.gyak, m, fo, utcak, vonal }, L2 = [...s.utak]; if (s.szerk != null) L2[s.szerk] = u; else L2.push(u); lapra('lista', { ...tiszta(), utak: L2, keres: null, torolt: null }); },
  ujUt: () => { lapra('terv', { ...tiszta(), torolt: null }); }, listara: () => lapra('lista', tiszta()),
  utSzerk: (v) => { const u = s.utak[v]; s = { ...s, ...tiszta(), a: u.a, b: u.b, vias: u.vias, sel: u.sel, jarmu: u.jarmu, gyak: u.gyak, elozo: u.elozo, szerk: +v, akt: null, torolt: null }; lapra(u.vias.length || u.elozo === 'szerk' ? 'szerk' : 'valaszt'); },
  utTorol: (v) => { s.torolt = { u: s.utak[v], i: +v }; s.utak = s.utak.filter((_, i) => i !== +v); s.keres = null; rajzol(); }, utVissza: () => { const L2 = [...s.utak]; L2.splice(s.torolt.i, 0, s.torolt.u); s.utak = L2; s.torolt = null; s.keres = null; rajzol(); },
  async bekuld() {
    if (s.kuld) return; if (!SZERVER_URL) { s.hiba = 'A beküldés még nincs beállítva ezen az oldalon.'; return rajzol(true); }
    s.kuld = true; s.hiba = ''; s.torolt = null; s.keres ||= Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); rajzol(true);
    const pont = (p) => ({ nev: p.nev, lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }); let v = null;
    try { v = await kuld(SZERVER_URL, { muvelet: 'bekuld', keres: s.keres, utak: s.utak.map((u) => ({ jarmu: u.jarmu, gyakorisag: u.gyak, meter: Math.round(u.m), indulas: pont(u.a), cel: pont(u.b), foUtcak: u.fo, utcak: u.utcak.filter((x) => x.m > 30).map((x) => x.nev).slice(0, 60), vonal: kodol(u.vonal) })) }); } catch { /* lent kezeljük */ }
    s.kuld = false; if (v?.kod) return lapra('kesz', { kod: v.kod }); s.hiba = v?.hiba || 'A beküldés nem sikerült. Ellenőrizze az internetkapcsolatot, és próbálja újra.'; rajzol(true);
  },
  async masol(_, b) { let ok = true; try { await navigator.clipboard.writeText(s.kod); } catch { const r = document.createRange(); r.selectNodeContents($('kod')); getSelection().removeAllRanges(); getSelection().addRange(r); ok = document.execCommand('copy'); } b.textContent = ok ? 'Kód kimásolva' : 'Jelölje ki és másolja kézzel'; setTimeout(() => { if (b.isConnected) b.textContent = 'Kód másolása'; }, 2500); },
};
$('panel').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b && !b.disabled) TESZ[b.dataset.t](b.dataset.v, b); });
for (const w of ['a', 'b']) {
  const i = $('be-' + w); i.addEventListener('focus', () => { document.body.classList.add('ir'); s.akt = w; i.select(); rajzol(true); T.getContainer().classList.add('jelol'); });
  i.addEventListener('blur', () => { document.body.classList.remove('ir'); setTimeout(() => { if (gepel?.w === w && !i.matches(':focus') && s[w]) { gepel = null; rajzol(true); } }, 250); });
  i.addEventListener('input', () => { gepel = { w, t: i.value }; s.akt = w; talal = keres(i.value, D); rajzol(true); });
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && gepel && talal.length) TESZ.talalat(0); if (e.key === 'Escape') { gepel = null; i.blur(); rajzol(true); } });
}
// Elfordításkor, átméretezéskor az útvonal maradjon a képben (a telefon billentyűzete ne számítson)
let szel = innerWidth, meretIdo; addEventListener('resize', () => { if (innerWidth === szel) return; szel = innerWidth; clearTimeout(meretIdo); meretIdo = setTimeout(() => { if (H && !huz) { T.invalidateSize({ pan: false }); igazit(); } }, 200); });

/* ---------- indulás ---------- */
try {
  const [d, c] = await Promise.all(['halo', 'cimek'].map(async (n) => { const r = await fetch(`adat/${n}.json`); if (!r.ok) throw Error(n); return r.json(); }));
  D = d; H = halozat(D); keres = kereso(c, H); betolt(); $('toltes').hidden = true; $('tartalom').hidden = false; rajzol(); igazit();
} catch (e) { console.error(e); $('toltes').innerHTML = '<p class="hiba">Az oldal nem töltődött be teljesen. Kérjük, frissítse.</p>'; }
