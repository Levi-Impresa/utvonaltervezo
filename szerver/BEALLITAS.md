# Beállítás

## 1. Google Táblázat és mentés
1. Hozz létre egy új, üres Google Táblázatot a saját fiókodban.
2. Bővítmények → Apps Script. Töröld, ami ott van, és másold be a `Kod.gs` teljes tartalmát, majd mentsd.
3. Fent válaszd ki a `beallitas` függvényt, és kattints a Futtatás gombra. A Google engedélyt kér, mert a program a táblázatodba ír.
4. A naplóban megjelenik az összesítő oldal kulcsa. Írd fel, és csak annak add oda, aki láthatja az útvonalakat.
5. Bevezetés (vagy Telepítés) → Új → Webalkalmazás. Végrehajtás: „Én”. Hozzáférés: „Bárki”.
6. Másold ki a kapott, `/exec` végű címet a `js/beallitas.js` fájlba, a két idézőjel közé.

Ha később változik a `Kod.gs`: Telepítés → Telepítések kezelése → szerkesztés → Új verzió. Így a cím ugyanaz marad.

## 2. Az oldal közzététele (GitHub Pages)
Töltsd fel a mappát egy GitHub-tárolóba, majd Settings → Pages → Deploy from a branch → `main`. A kulcsot soha ne tedd a fájlok közé.

## 3. A kérdőív
Cseréld le a „Térképen bejelölöm” linket az új oldal címére. Előtte küldj be egy próbaútvonalat, és nézd meg, megjelent-e a táblázatban.

## Összesítő
Az oldal címe után írd oda: `osszesito.html`, és add meg a kulcsot. Ha a kulcs illetéktelenhez került, futtasd az `ujKulcs` függvényt.

## Adatvédelem
A táblázatba az indulás és a cél címe is bekerül, ez akár valakinek az otthona is lehet. Csak annak oszd meg, akinek tényleg látnia kell, és a kérdőívben írd meg a kitöltőknek, mire használjátok.
