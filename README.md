# Live Life Lab Rates

A mobile-first rate list for **Live Life Health Care Lab, Udumalpet**. Switch between
**In-house** (122 lab tests and 7 health packages) and **Outsource** (672 partner-lab
tests with report times, sample, method, volume, and schedule), add what you need, keep a
running total, and share the list. 69 in-house rates have been revised to the lab's 2023
MRP and are tagged **MRP**. It is also an installable PWA that works offline, so it can
be packaged for Android without installing the Android SDK.

The project is plain HTML, CSS and JavaScript — no build step, no server, no accounts.

## Run it locally

From this folder:

```powershell
python -m http.server 8080
```

Open <http://localhost:8080>. A local server is needed for the service worker; opening
`index.html` directly still runs the app, but not offline caching.

## What is in the app

- **In-house & Outsource plans**: Switch between the lab's own 122 in-house tests (plus
  7 packages) and 672 outsource tests with report times, sample, method, volume, and schedule.
- **Search** across test names, categories, package contents, outsource details, and common
  synonyms (`sugar` finds glucose, `kidney` finds creatinine and urea, `cbc` finds the haemogram).
- **MRP tag** on the 69 tests repriced from the 2023 master list; the edit sheet shows the earlier rate.
- **Filters** by category and sort by name or price.
- **Health packages** open a sheet with every included group and parameter.
- **Your list** persists on the phone (localStorage) and totals the listed rates.
- **Update rates & data** in-app via the Rate Manager button in the top bar: add, edit, or delete
  tests and packages, edit lab contact details, import/export JSON or CSV, or reset to pre-set rates.
- **Share** the list as text through WhatsApp, Messages, email, or copy it.
- **Offline** after the first visit; a service worker caches the shell and fonts.
- **Install** prompt on Android Chrome; standalone display, portrait, theme colour.
- **Light and dark** themes; system default with an override.

## Deploy

Any static host with HTTPS works: Netlify, Vercel, Cloudflare Pages, GitHub Pages.
Upload the contents of this folder (not the `shots` or `.chrome` folders).

No environment variables, rewrites or server routes are required.

## Package as an Android APK & Desktop Electron App

This project supports both **offline Android APK builds via Capacitor** and **Windows Desktop builds via Electron**:

### Android APK (Capacitor + GitHub Actions or local SDK)

- **Cloud APK build (no local Android SDK needed):** Push to `main` (or trigger `.github/workflows/build-apk.yml`), then download the `live-life-lab-apk` artifact (`live-life-lab-debug.apk`).
- **Local APK build:** Install JDK 21 and the Android SDK (`JAVA_HOME` and `ANDROID_HOME`), then run:

```powershell
npm run build:apk
```

### Desktop App (Electron)

Run locally:

```powershell
npm run electron:start
```

Build a portable Windows `.exe` into `dist/`:

```powershell
npm run build:electron
```

### Hosted PWA -> TWA APK (optional)

1. Deploy the static files to an HTTPS URL.
2. Open <https://www.pwabuilder.com>, enter the URL, and choose **Android** to generate a TWA APK/AAB.

### Lab & contact details

Pre-set in `data.js` (`window.LAB_DATA.lab`) from the lab's printed list and flyers:
- Phones: `9751504558`, `9751744558`, `8190004558`
- Address: `14, Aarthi Complex, Near Punjab National Bank, Udumalpet`
- In-charge: `S. Satheesh Kumar, DMLD., DXT` (Home collection available)

## Editing the data

`data.js` is generated from the original price-list export by
`scripts/extract-data.mjs`, then hand-maintained to add the lab block and the
2023 revised rates. It contains:

- `tests`: 122 entries with `id`, `name`, `cat`, `code`, `price`, optional `note`, `kw`.
  Entries updated from the 2023 master price list also carry `oldPrice` and
  `ourRate: true`; their `price` is the 2023 MRP ("Our Lab Rate") and the app shows
  an **MRP** tag next to it. B2B/lab-cost rates from the PDF are never imported.
- `packages`: 7 entries with `groups` (what is inside) and a `fasting` flag where the
  lab's own list states it.

69 of the 122 tests were matched to the 2023 master list (Amendment 03, 27.01.2023)
and repriced to its MRP column. The remaining tests are not in that master list, so
their original rates are unchanged. Ambiguous or combined tests (for example
"Grams Stain & Acid Fast Stain") were deliberately left unmatched rather than guessed.

Edit `data.js` directly for small corrections. `scripts/extract-data.mjs` is a
one-off importer for the original HTML export; it rewrites `data.js` from that export
and does not know about the lab block or the 2023 rates, so do not rerun it unless you
intend to rebuild the whole file.

Then bump `VERSION` in `sw.js` so installed copies fetch the new data.

For the **Outsource** plan (`outsource.js`), edit `scripts/build-outsource.py` (which parses
`data/pricelist-2023.json`) and regenerate it:

```powershell
python scripts/build-outsource.py
```

Prices are the lab's list, not estimates. Do not change a rate without the lab's word.

## Files

```
index.html              app shell, home, results, sheets, rate manager
styles.css              tokens, layout, components, dark theme, motion
data.js                 pre-set in-house tests, packages, and lab info (window.LAB_DATA)
outsource.js            generated outsource tests with report times (window.OUTSOURCE_DATA)
data/pricelist-2023.json parsed 2023 master price list source rows
app.js                  search, filters, plans, selection, rate manager, import/export
manifest.webmanifest    install metadata, shortcuts, screenshots
sw.js                   offline cache
electron/main.js        Electron desktop wrapper
capacitor.config.json   Capacitor Android configuration
android/                Capacitor Android project
.github/workflows/      GitHub Actions Android APK builder
assets/fonts/           Anek Tamil (Latin + Tamil), IBM Plex Mono (400/500)
icons/                  app icon, screenshots, share card, render sources
scripts/                extract-data.mjs, build-outsource.py, prepare-web.mjs, build-apk.mjs
```

## Design notes

One system: warm paper, deep lab green, hairline rules; Anek Tamil for the interface and
IBM Plex Mono for rates and labels. The list is built like a printed rate card rather
than a stack of generic cards. Tariff numbers use Indian digit grouping
(`₹1,999`, `₹3,999`), and the app uses the phone's safe areas, 44px targets, focus rings
and reduced-motion settings.

The rates and package contents come from the supplied export. The lab's name, town and
the count of tests/packages are the only claims made.
