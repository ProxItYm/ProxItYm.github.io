# 3cUE Browser — website

**Live site:** <https://proxitym.github.io/>

The download page for **3cUE Browser 1.7.0** — a private, dark-white desktop browser
built on Chromium with ad/tracker blocking, safety shields, built-in 3cUE Search,
unpacked extensions and a fully animated interface.

![3cUE](assets/lockup.png)

## Downloads

The installers are attached to the [v1.7.0 release](https://github.com/ProxItYm/3cue-browser-site/releases/tag/v1.7.0)
because GitHub blocks files over 100 MB in a repository:

| Build | File | Size |
|---|---|---|
| Windows installer | `3cUE-Browser-Setup-1.7.0.exe` | 116.7 MB |
| Portable | `3cUE-Browser-1.7.0-portable.exe` | 106.2 MB |

SHA-256 checksums are on the site and in `downloads/SHA256SUMS.txt`.

## What is on the site

- Intro cutscene (once per session; `?intro=0` skips it)
- Hero with browser mock, constellation canvas, aurora, animated stats
- Feature grid, shields, 3cUE Search, safety, extensions and privacy sections
- Auto-playing five-scene cutscene with play/pause and progress
- Download cards with real file sizes, requirements and checksums
- Install steps, changelog 1.0.0 → 1.7.0, keyboard shortcuts, FAQ, footer
- Responsive layout, reduced-motion support, 3D tilt, scroll reveals and progress bar

## Preview locally

```
python -m http.server 8099
```

Open <http://localhost:8099>.

## Deploy

GitHub Pages serves the `main` branch root. Any push to `main` republishes the site.
No build step, no dependencies.

To use another host, upload the repository contents as-is — all internal links are
relative, and the only absolute URLs are the release download links.

## Updating for a new release

1. Create a GitHub release (for example `v1.4.0`) and upload the new setup + portable
   binaries with URL-safe names.
2. Update the release URL version segment in `index.html` (search for
   `releases/download`).
3. Update version text, sizes and checksums in `index.html`.
4. Refresh `downloads/SHA256SUMS.txt`.
5. Add a changelog entry and push.

## Default browser

Settings → Default browser → Choose in Windows registers 3cUE for http, https and
HTML files and opens Windows Default apps. Links passed by other applications open in a
tab; the app appears as “3cUE Browser” in the Windows list.

## Importing from another browser

Open the import page from the toolbar button, the menu, or by visiting `3cue://import`.
It scans Chrome, Edge, Brave, Vivaldi, Chromium, Opera, Yandex, Arc and Firefox, shows
what is available per profile, and copies the categories you pick. Passwords are
re-encrypted with Windows DPAPI; nothing is uploaded anywhere.

## 3cUE AI

Press **Ctrl+Shift+A**, click the sparkle in the toolbar, or pick “3cUE AI” from the menu.
The panel streams an answer, can read the page you are on, and remembers the thread until
you start a new chat. Every search answers instantly from the results, then the model refines the answer as it streams. Repeat questions come from a ten-minute cache. Settings → 3cUE AI accepts any OpenAI-compatible key for unlimited speed.

## 3cUE Web (any device)

`/app/` is the web build: instant answers, private search, shortlist, themes. It is a PWA —
open it on an iPad in Safari and use Share → Add to Home Screen. The desktop browser stays a
Windows app; this is the part that travels.

## Notes

- `prefers-reduced-motion` disables the intro, auto-playing cutscene, starfields and
  reveal animations.
- The profile for the browser itself lives at `%APPDATA%\3cUE`, not in this repo.
- Chromium is a Google project; 3cUE is an independent project.
