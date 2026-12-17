# Cotl

Single-file offline launcher for a Cult of the Lamb static build, run with Massive Monster's written permission (non-commercial, research and community exploration).

## Layout

- `Platform/Zero/` launcher source: Config, Motion, Errors, Backend, Archive, Saves, Runtime, Frontend, Launcher.html, plus the Publish and Bundle tools.
- `Platform/SDK/` node tests for Backend, Archive and Bundle.
- `Platform/Releases/<YY>/<M>/<N>/` one folder per release, changed files only, with a `Signed.json`.
- `Platform/Dist/` built launcher, gitignored.
- `Latest.json` signed manifest the launcher fetches.
- `Docs/` documentation.

## Releases

Version 26.12.11 lives in `Platform/Releases/26/12/11/`.

## Shipping

1. Add the release folder.
2. `node Platform/Zero/Publish.js` signs it (key from `ZEROKEY` or `~/.zero/Signing.json`) and writes `Latest.json`.
3. `node Platform/Zero/Bundle.js` builds `Platform/Dist/Launcher.html`.
4. Push to `main`; the launcher reads `Latest.json` from `main` through the mirrors.

The private signing key is never committed.

## Launcher rules

- Mirrors are untrusted transports; only the ECDSA signature and SHA-256 hashes are trusted.
- No rollbacks; a failed update falls back to the saved release.
- The canvas id must stay `canvas` (the runtime looks it up by that name).
- Music always on, no option.

## Commands

- `node --test Platform/SDK/Backend.js Platform/SDK/Archive.js Platform/SDK/Bundle.js`
- `node Platform/Zero/Bundle.js`

## Mirrors and caching

- The launcher resolves `main` to its commit through the GitHub API, then reads every file at that commit from the mirrors (Fastly first), so cached copies of `main` cannot serve an old version. If the lookup fails it falls back to `main`.
- After each push run `node Platform/Zero/Purge.js` to clear jsDelivr's copies of `Latest.json` and `Launcher.html`.
- `Launcher.html` at the repo root is the built launcher, rewritten by `Bundle.js`; Chalant Zero pulls it.

## Log viewer

Press the backtick key, or tap the corner text three times, to open a live view of every engine line with timestamps, heap size and thread counters. `Copy log` puts the last 3000 lines on the clipboard. Add `#log` to the address to open it at start.
