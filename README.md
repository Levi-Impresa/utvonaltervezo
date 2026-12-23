# Debreceni útvonaltervező

Kérdőívhez készült oldal: a kitöltő legfeljebb három útvonalat ad meg, beküldi, és kap egy kódot, amit a kérdőívbe másol.

- `index.html`: a kitöltők oldala; `osszesito.html`: a beküldött útvonalak, kulccsal
- `szerver/Kod.gs`: mentés Google Táblázatba, beállítás: `szerver/BEALLITAS.md`
- Helyi próba: `node teszt/proba-szerver.mjs`, majd http://localhost:8124
- Tesztek: `node --test teszt/halozat.test.mjs teszt/szerver.test.mjs`
- Úthálózat frissítése: `node eszkozok/adat-epites.mjs <mappa az Overpass-adatokkal>`

Térképadatok: © OpenStreetMap közreműködői, ODbL. Térképmegjelenítő: Leaflet (BSD-2).
