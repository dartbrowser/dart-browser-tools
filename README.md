# Dart Browser Tools

**670+ free tools for images, PDFs, data, code, files and media — and every one of them runs in your browser.**
Files you drop and text you paste are processed on your device and never uploaded. No account, no tracking, and it keeps working offline.

Live at **[dartbrowser.com/tools](https://dartbrowser.com/tools/)** · made by the team behind [DartBox](https://dartbrowser.com/), disposable computers for AI agents, and [Dart Browser](https://dartbrowser.com/browser.html) (full release Q1 2027).

| Category | Tools | Examples |
| --- | ---: | --- |
| Images | 103 | compress, resize, convert (JPG/PNG/WebP/AVIF/GIF), crop, remove background, mockups, favicons, memes |
| Utilities | 97 | calculators, unit converters, timers, QR codes and barcodes |
| Developer | 96 | JSON/YAML/XML formatters, encoders, JWT, regex, cron, hex viewer, Prettier |
| Text | 81 | word counter, case converter, diff, Markdown, cleaners, fancy text |
| PDF | 60 | merge, split, compress, organise, sign, edit, redact, protect/unlock, PDF ↔ images, Word/PowerPoint to PDF |
| Media | 53 | audio trimmer, MP3/WAV converter, normalise, video trim/crop/compress, video to GIF, screen/webcam/voice recorders, tuner, metronome |
| Data | 43 | CSV/JSON studios, converters, validators, mock data, charts |
| Design | 38 | colour, gradients, shadows, type scales, SVG and CSS generators |
| Security | 29 | passwords, hashes, AES/RSA keys, encryption, metadata scrubbing |
| Business | 27 | invoices, receipts, quotes, margins, loans |
| Social | 22 | post sizes, captions, threads, hashtags |
| Files | 21 | unzip, zip, tar.gz, checksums, file inspector, batch rename, split/join |
| Career | 4 | résumé and cover-letter helpers |

## How it works

- A static site: plain HTML, CSS and JavaScript. No framework, no server code, no runtime dependencies from a CDN.
- `app/core.js` is the app shell (sidebar, `Ctrl K` search, “Drop anything”, recent and favourite tools, dark mode, offline mode, and the same header menus and footer as the rest of dartbrowser.com) plus a small engine that renders most tools from a declaration (text, form, units, image, files, generator and reference tools).
- Each `app/tools/<area>.js` file declares a group of tools and is loaded only when one of its tools is opened.
- Heavy lifting uses browser features — Canvas, Web Crypto, Web Audio, MediaRecorder, File System Access — and a few bundled open-source libraries (see [Third-party software](#third-party-software)).
- A service worker caches the app for offline use. Opening `dist/index.html` straight from disk also works (hash URLs).
- Categories are split into sub-groups (for example PDF → “Merge, split & organise”, “Convert”, “Protect & unlock”). The rules live in `GROUPS` in `build.mjs`.
- Every tool page gets a “how to use” section and an FAQ; the site also has About, FAQ, Open source, Security, Privacy, Terms and Contact pages (`app/pages.js`).

## Build and run

Requirements: Node.js 18 or newer. There are no npm dependencies to install.

```sh
npm run build     # syntax-checks every module, then writes the site to dist/
npm run serve     # serves dist/ on http://localhost:8080 (needs Python 3)
```

`dist/` is ready to deploy on any static host. On Netlify, drag the folder (or a zip of it) onto Netlify Drop; `_redirects` and `_headers` are generated for you.

Build options (environment variables):

| Variable | Default | Purpose |
| --- | --- | --- |
| `OUT` | `dist` | Output folder |
| `SITE_SRC` | — | Folder with the Dart Browser marketing site to merge in. Its `index.html` becomes the home page (DartBox), and the tools move to `/tools/` (all tools at `/tools/all/`). Without it, the tools keep `/` and links to the marketing pages point to dartbrowser.com |
| `VENDOR` | `vendor` | Bundled libraries, fonts and `lucide-icons.json` (the Lucide icon set) |
| `LUCIDE` | — | Optional path to a Lucide `icons/` folder; `node build.mjs --bundle-icons` regenerates `vendor/lucide-icons.json` from it |

## Adding a tool

Tools are declared in `app/tools/<area>.js`:

```js
DT.module('text', 'text', function (T, u, ui) {
  T('reverse-text', 'Reverse Text', 'Reverse the characters of any text', {
    type: 'text',                      // text | gen | form | units | image | files | ref | custom
    opts: ['words|Reverse word order instead|c|0'],
    fn: function (s, o) { return o.words ? s.split(/\s+/).reverse().join(' ') : [...s].reverse().join(''); }
  });
});
```

Options use a compact `key|Label|type|default|extra|condition` format (types include `t` text, `n` number, `r` range, `c` checkbox, `s` select, `g` segmented, `col` colour, `f` file, `pw` password). The build validates every option, picks an icon, and writes the catalog, icon subset, a pre-rendered page per tool (title, description, canonical URL, JSON-LD), the sitemap and the service worker.

## Tests

The `tests/` folder has headless-Chrome checks (Python + [Playwright](https://playwright.dev/python/)):

```sh
python3 tests/make_fixtures.py                         # sample PDFs, images, audio, video, archives (needs Pillow, reportlab, python-docx, python-pptx, qpdf, ffmpeg)
BASE=http://localhost:8080 python3 tests/test_tools.py   # opens every tool and runs its sample
BASE=http://localhost:8080 python3 tests/test_files.py   # uploads real files to file-based tools
BASE=http://localhost:8080 python3 tests/test_custom.py  # drives editors, recorders and generators
```

Set `CHROME=/path/to/chrome` to use an installed Chrome (needed for H.264 video).

## Repository layout

| Path | What it is |
| --- | --- |
| `app/core.js`, `app/app.css` | App shell, router, search and the shared tool engine; styles |
| `app/tools/*.js` | Tool implementations, one file per area |
| `app/pages.js` | About, FAQ, open source, security, privacy, terms and contact pages, plus the per-tool “how to use” and FAQ text (shared by the app and the pre-rendered pages) |
| `build.mjs` | Static build: catalog, icons, pages, redirects, sitemap, service worker |
| `sw.template.js`, `README.template.md` | Templates for the generated service worker and deploy README |
| `public/` | Favicons, social image and robots.txt for standalone builds |
| `vendor/` | Bundled third-party libraries, fonts and icons, each with its licence |
| `scripts/` | Syntax check and a helper that escapes invisible Unicode characters |
| `tests/` | Headless browser tests and the fixture generator |

## Licence

Dart Browser Tools is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License, version 3** ([`LICENSE`](LICENSE)).

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

The name “Dart Browser” and the Dart logo are trademarks of Dart Browser and are not licensed under the GPL. If you publish a modified version, please use your own name and logo.

## Third-party software

These libraries are included unmodified in `vendor/`, each under its own licence (texts in `vendor/LICENSE.*.txt`):

| Library | Used for | Licence |
| --- | --- | --- |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | creating and editing PDFs | MIT |
| [PDF.js](https://github.com/mozilla/pdf.js) | rendering and reading PDFs | Apache-2.0 |
| [JSZip](https://github.com/Stuk/jszip) | ZIP files, DOCX/PPTX parsing | MIT (dual MIT/GPL-3.0) |
| [jsQR](https://github.com/cozmo/jsQR) | reading QR codes | Apache-2.0 |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | making QR codes | MIT |
| [JsBarcode](https://github.com/lindell/JsBarcode) | barcodes | MIT |
| [js-yaml](https://github.com/nodeca/js-yaml) | YAML | MIT |
| [Papa Parse](https://github.com/mholt/PapaParse) | CSV | MIT |
| [bcrypt.js](https://github.com/dcodeIO/bcrypt.js) | bcrypt hashes | BSD-3-Clause |
| [marked](https://github.com/markedjs/marked) | Markdown | MIT |
| [gifenc](https://github.com/mattdesl/gifenc) | GIF encoding | MIT |
| [docx](https://github.com/dolanmiu/docx) | Word documents | MIT |
| [Prettier](https://github.com/prettier/prettier) | code formatting | MIT |
| [lamejs](https://github.com/zhuker/lamejs) | MP3 encoding | LGPL-3.0 |
| [Lucide](https://github.com/lucide-icons/lucide) | icons | ISC |
| Inter Tight, Lora, DM Mono | fonts | SIL OFL 1.1 |
| [BIP-0039 English word list](https://github.com/bitcoin/bips) | passphrase generator | BSD-2-Clause |
