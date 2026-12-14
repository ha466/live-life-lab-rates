# Live Life Lab Rates

A mobile-first rate list for **Live Life Health Care Lab, Udumalpet**. Search 122 tests
and 7 health packages, add what you need, keep a running total, and share the list. It is
also an installable PWA that works offline, so it can be packaged for Android without
installing the Android SDK.

The project is plain HTML, CSS and JavaScript — no build step, no server, no accounts.

## Run it locally

From this folder:

```powershell
python -m http.server 8080
```

Open <http://localhost:8080>. A local server is needed for the service worker; opening
`index.html` directly still runs the app, but not offline caching.

## What is in the app

- **Search** across test names, categories and common synonyms (`sugar` finds glucose,
  `kidney` finds creatinine and urea, `cbc` finds the haemogram).
- **Filters** by category and sort by name or price.
- **Health packages** open a sheet with every included group and parameter.
- **Your list** persists on the phone (localStorage) and totals the listed rates.
- **Share** the list as text through WhatsApp, Messages, email, or copy it.
- **Offline** after the first visit; a service worker caches the shell and fonts.
- **Install** prompt on Android Chrome; standalone display, portrait, theme colour.
- **Light and dark** themes; system default with an override.

## Deploy

Any static host with HTTPS works: Netlify, Vercel, Cloudflare Pages, GitHub Pages.
Upload the contents of this folder (not the `shots` or `.chrome` folders).

No environment variables, rewrites or server routes are required.

## Package it as an Android app (no Android SDK)

The app is already a PWA. The reliable no-SDK route is the cloud build:

1. Deploy the folder to an HTTPS URL.
2. Open <https://www.pwabuilder.com>, enter the URL, and choose **Android**.
3. PWABuilder generates a **Trusted Web Activity** package (APK/AAB) in the cloud.
   It also gives you an `assetlinks.json` file.
4. Put that file at `https://your-domain/.well-known/assetlinks.json`, then install the
   generated package.

The TWA runs the same app in a full-screen Chrome shell: same code, same offline cache,
no URL bar. Updates to the website reach the installed app without a new APK.

**Bubblewrap** can build locally, but it downloads Android SDK build tools and needs a
JDK; use it only if you later want a fully local pipeline. Electron is desktop-only and
does not produce Android APKs. Capacitor also needs the Android SDK.

### Before publishing the APK

- Confirm the final HTTPS URL and make sure `start_url` and `scope` in
  `manifest.webmanifest` resolve correctly (they are relative, so they do).
- Add the lab's phone number and WhatsApp number if you want "Call the lab" and
  "Send list to the lab" actions. They are deliberately not invented here.
- Add the full street address if you want a directions action; only the town is used now.
- Generate a new share card and screenshots from the current design if the copy changes.

## Editing the data

`data.js` is generated from the original price-list export by
`scripts/extract-data.mjs`. It contains:

- `tests`: 122 entries with `id`, `name`, `cat`, `code`, `price`, optional `note`, `kw`.
- `packages`: 7 entries with `groups` (what is inside) and a `fasting` flag where the
  lab's own list states it.

Edit `data.js` directly for small corrections, or update the source export and rerun:

```powershell
node scripts/extract-data.mjs
```

Then bump `VERSION` in `sw.js` so installed copies fetch the new data.

Prices are the lab's list, not estimates. Do not change a rate without the lab's word.

## Files

```
index.html              app shell, home, results, sheets
styles.css              tokens, layout, components, dark theme, motion
data.js                 tests and packages (generated)
app.js                  search, filters, selection, sheets, share, theme
manifest.webmanifest    install metadata, shortcuts, screenshots
sw.js                   offline cache
assets/fonts/           Anek Tamil (Latin + Tamil), IBM Plex Mono (400/500)
icons/                  app icon, screenshots, share card, render sources
scripts/extract-data.mjs
```

## Design notes

One system: warm paper, deep lab green, hairline rules; Anek Tamil for the interface and
IBM Plex Mono for rates and labels. The list is built like a printed rate card rather
than a stack of generic cards. Tariff numbers use Indian digit grouping
(`₹1,999`, `₹3,999`), and the app uses the phone's safe areas, 44px targets, focus rings
and reduced-motion settings.

The rates and package contents come from the supplied export. The lab's name, town and
the count of tests/packages are the only claims made.
