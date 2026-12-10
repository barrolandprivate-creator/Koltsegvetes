# Költségvetés app – telepítés (V1)

Kb. 30 perc, számítógépről a legkényelmesebb. Négy fájlra lesz szükséged:

- `Koltsegvetes_adatok.xlsx` – az átköltöztetett adatok (Anci mentéséből, 5 506 tétel, egyenlegek forintra egyeznek)
- `Code.gs` – a szinkron háttér (Apps Script)
- `koltsegvetes-app-v1.0.0.zip` – maga az app (GitHub Pages-re)
- ez az útmutató

## 1. Google Sheet (a magán Gmail-fiókodban)

1. drive.google.com → **Új → Fájlfeltöltés** → `Koltsegvetes_adatok.xlsx`.
2. Nyisd meg, majd **Fájl → Mentés Google-táblázatként**. Nevezd el: *Költségvetés*. Az xlsx-et utána törölheted.
3. Fülek: Szamlak, Kategoriak, Tetelek, Ismetlodo, Info. Ezeket ne nevezd át, és az oszlopok sorrendjén se változtass.

## 2. Apps Script (szinkron háttér)

1. A táblázatban: **Bővítmények → Apps Script**.
2. Töröld a szerkesztőben lévő mintakódot, és másold be a `Code.gs` teljes tartalmát. Mentés (💾).
3. Vissza a táblázathoz, és frissítsd az oldalt. Megjelenik a **Költségvetés** menü.
4. **Költségvetés → Beállítás**. A Google engedélyt kér: válaszd a fiókodat, majd *Speciális → Ugrás a(z) … projektre*, és *Engedélyezés*. A saját scriptedről van szó, ezért írja, hogy „nem ellenőrzött”.
5. A felugró ablak megmutatja a **kulcsot**. Másold ki, és tartsd jelszóként. Később is előhívható: *Költségvetés → Kulcs megjelenítése*.
6. Apps Script szerkesztő: **Telepítés → Új telepítés → (fogaskerék) Webes alkalmazás**
   - Végrehajtás mint: **Én**
   - Hozzáférés: **Bárki**
   - **Telepítés**, majd másold ki a webes alkalmazás URL-jét (`https://script.google.com/macros/s/…/exec`).

A „Bárki” beállítás azt jelenti, hogy Google-belépés nélkül is elérhető a cím. Adatot viszont csak az kap, aki ismeri a kulcsot.

## 3. Az app feltöltése (GitHub Pages)

1. github.com → **New repository**. Név: `koltsegvetes`, láthatóság: **Public** (az ingyenes Pages ezt kéri; a kódban nincs se adat, se kulcs).
2. A repóban: **Add file → Upload files**. Csomagold ki a zipet, és húzd be a fájlokat (index.html, app.js, styles.css, sw.js, manifest.webmanifest, 3 db png, README.md). **Commit**.
3. **Settings → Pages** → Source: *Deploy from a branch*, Branch: `main`, mappa: `/ (root)` → **Save**.
4. 1–2 perc múlva elérhető: `https://<felhasználóneved>.github.io/koltsegvetes/`

## 4. Telefonok

**iPhone (Roland):**

1. Safariban nyisd meg a GitHub Pages linket.
2. **Megosztás → Főképernyőhöz adás**.
3. Nyisd meg az appot a **kezdőképernyő ikonjáról** (ne Safariból: a kettő külön tárhelyet használ).
4. Írd be a **Címet** (az /exec URL) és a **Kulcsot**, majd **Mentés és szinkron**. Az első szinkron 10–30 másodperc.

**Android (Anci):**

1. A te appodban: **Beállítások → Beállító link másolása**, és küldd el Ancinak (pl. Messengeren).
2. Anci Chrome-ban nyissa meg a GitHub Pages linket → menü (⋮) → **Alkalmazás telepítése**.
3. Az appban a **Cím** mezőbe illessze be a kapott linket (a kulcs mező maradhat üres) → **Mentés és szinkron**.

## Jó tudni

- **Párhuzamos próbaidő:** amíg tesztelitek, a Fast Budget menjen tovább. Az ismétlődő tételek (előfizetések, oktatás stb.) az új appban is rögzülnek, mert a táblázat reggel 5-kor automatikusan felveszi őket.
- **Éles átállás napján:** küldj friss mentést Anci telefonjáról. Új xlsx-et készítek, amellyel lecseréled a táblázat lapjait, utána mindkét telefonon: Beállítások → *Minden adat újratöltése a táblázatból*.
- **Új verzió:** a GitHub repóban kicseréled a fájlokat, és a telefonok a következő (legkésőbb második) indításkor frissülnek.
- **Kulcscsere** (ha kiszivárgott): *Költségvetés → Új kulcs*, majd mindkét telefonon újra be kell írni.
- **Kézi javítás a táblázatban** is működik. A telefonok a következő szinkronnál megkapják, de az id, a modositva és a szinkron oszlophoz ne nyúlj.
- **Árfolyam:** az Info lapon a Google középárfolyama (GOOGLEFINANCE) frissül. Az app ezt használja a devizás zsebeknél.
