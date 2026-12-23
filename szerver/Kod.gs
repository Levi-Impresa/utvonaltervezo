/**
 * Beküldött útvonalak mentése ebbe a Google Táblázatba.
 * Beállítás lépésről lépésre: BEALLITAS.md
 * A program csak ezt az egy táblázatot érheti el:
 * @OnlyCurrentDoc
 */
var LAP = 'Útvonalak';
var FEJLEC = ['Időpont', 'Kód', 'Sorszám', 'Mivel', 'Rendszeresség', 'Hossz (km)', 'Indulás', 'Cél', 'Fő utcák', 'Utcák sorban', 'Indulás koordináta', 'Cél koordináta', 'Vonal', 'Kérés'];
var JARMUVEK = ['Autó', 'Tömegközlekedés', 'Kerékpár, roller', 'Gyalog'];
var GYAKORISAG = ['Napi', 'Heti', 'Változó'];

/** Egyszer kell lefuttatni a szerkesztőből. Létrehozza a lapot és a megtekintő kulcsot. */
function beallitas() {
  var lap = lapotNyit_(true), t = PropertiesService.getScriptProperties();
  if (!t.getProperty('KULCS')) t.setProperty('KULCS', veletlen_(20));
  Logger.log('Kész. A „' + lap.getName() + '” lap létrejött.');
  Logger.log('Az összesítő oldal kulcsa: ' + t.getProperty('KULCS'));
}
/** Új kulcsot készít; a régi azonnal érvényét veszti. */
function ujKulcs() { PropertiesService.getScriptProperties().setProperty('KULCS', veletlen_(20)); beallitas(); }

function doGet() { return valasz_({ ok: true }); }

function doPost(e) {
  try {
    var s = e && e.postData && e.postData.contents;
    if (!s || s.length > 200000) return valasz_({ hiba: 'Hibás kérés.' });
    var k = JSON.parse(s);
    if (k.muvelet === 'bekuld') return valasz_(bekuld_(k));
    if (k.muvelet === 'lista') return valasz_(lista_(k));
    return valasz_({ hiba: 'Ismeretlen kérés.' });
  } catch (err) {
    console.error(err);
    return valasz_({ hiba: 'A szerver most nem tudta feldolgozni a kérést. Próbálja újra.' });
  }
}

function bekuld_(k) {
  if (!/^[0-9a-f]{24}$/.test(k.keres || '')) return { hiba: 'Hibás kérés.' };
  if (!Array.isArray(k.utak) || k.utak.length < 1 || k.utak.length > 3 || !k.utak.every(jo_)) return { hiba: 'Hibás útvonaladatok.' };
  var gyors = CacheService.getScriptCache(), perc = 'p' + Math.floor(Date.now() / 60000), db = Number(gyors.get(perc) || 0);
  if (db >= 90) return { hiba: 'Most nagyon sokan küldenek be útvonalat. Próbálja újra egy perc múlva.' };
  gyors.put(perc, String(db + 1), 120);

  var zar = LockService.getScriptLock(); zar.waitLock(20000);
  try {
    var lap = lapotNyit_(true), n = lap.getLastRow();
    var volt = n > 1 ? lap.getRange(2, 1, n - 1, FEJLEC.length).getValues() : [];
    // ugyanaz a beküldés kétszer (pl. megszakadt válasz után): ugyanazt a kódot adjuk vissza
    for (var i = volt.length - 1; i >= 0; i--) if (volt[i][13] === k.keres) return { kod: volt[i][1] };
    var foglalt = {}; volt.forEach(function (r) { foglalt[r[1]] = true; });
    var kod; do { kod = 'DU-' + veletlen_(6); } while (foglalt[kod]);
    var most = new Date();
    var sorok = k.utak.map(function (u, j) {
      return [most, kod, j + 1, u.jarmu, u.gyakorisag, Math.round(u.meter / 10) / 100, szoveg_(u.indulas.nev), szoveg_(u.cel.nev), szoveg_(u.foUtcak.join(' → ')), szoveg_(u.utcak.join(' → ')), koord_(u.indulas), koord_(u.cel), szoveg_(u.vonal), k.keres];
    });
    var hova = lap.getRange(n + 1, 1, sorok.length, FEJLEC.length);
    hova.setNumberFormats(sorok.map(function () { return ['yyyy-mm-dd hh:mm', '@', '0', '@', '@', '0.00', '@', '@', '@', '@', '@', '@', '@', '@']; }));
    hova.setValues(sorok); SpreadsheetApp.flush();
    return { kod: kod };
  } finally { zar.releaseLock(); }
}

function lista_(k) {
  var kulcs = PropertiesService.getScriptProperties().getProperty('KULCS');
  if (!kulcs || String(k.kulcs || '').trim() !== kulcs) return { hiba: 'Hibás kulcs.' };
  var lap = lapotNyit_(false), n = lap ? lap.getLastRow() : 0;
  var L = n > 1 ? lap.getRange(2, 1, n - 1, FEJLEC.length).getValues() : [];
  return { utak: L.filter(function (r) { return r[1] && r[12]; }).map(function (r) {
    return { ido: r[0] instanceof Date ? r[0].toISOString() : String(r[0]), kod: r[1], sorszam: r[2], jarmu: r[3], gyakorisag: r[4], km: r[5], indulas: vissza_(r[6]), cel: vissza_(r[7]), foUtcak: vissza_(r[8]), utcak: vissza_(r[9]), vonal: vissza_(r[12]) };
  }) };
}

function jo_(u) {
  var sz = function (s, h) { return typeof s === 'string' && s.length <= h; }, p = function (q) { return q && sz(q.nev, 200) && q.lat > 47 && q.lat < 48 && q.lng > 21 && q.lng < 22.3; };
  var L = function (a, h) { return Array.isArray(a) && a.length <= h && a.every(function (x) { return sz(x, 120); }); };
  return !!u && JARMUVEK.indexOf(u.jarmu) >= 0 && GYAKORISAG.indexOf(u.gyakorisag) >= 0 && u.meter > 0 && u.meter < 200000 && p(u.indulas) && p(u.cel) && L(u.foUtcak, 3) && L(u.utcak, 60) && sz(u.vonal, 40000) && u.vonal.length > 1 && /^[?-~]+$/.test(u.vonal);
}
function lapotNyit_(letrehoz) {
  var t = SpreadsheetApp.getActiveSpreadsheet(), l = t.getSheetByName(LAP);
  if (!l && letrehoz) { l = t.insertSheet(LAP); l.appendRow(FEJLEC); l.setFrozenRows(1); l.getRange(1, 1, 1, FEJLEC.length).setFontWeight('bold'); }
  return l;
}
/** A táblázat ne értelmezze képletnek azt, amit a látogató küld. */
function szoveg_(s) { return /^[=+\-@'\t\r]/.test(s) ? '\u200b' + s : s; }
function vissza_(s) { return String(s).replace(/^\u200b/, ''); }
function koord_(p) { return Number(p.lat).toFixed(5) + ', ' + Number(p.lng).toFixed(5); }
function veletlen_(n) { var abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', s = '', h = ''; while (s.length < n) { h = Utilities.getUuid().replace(/-/g, ''); for (var i = 0; i < 12 && s.length < n; i += 2) { var b = parseInt(h.substr(i, 2), 16); if (b < 248) s += abc[b % 31]; } } return s; }
function valasz_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
