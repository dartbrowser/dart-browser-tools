# Dart Browser — Website v31 · DartBox, Dart Browser Tools (__N__ tools) and Dart Browser

Static site. Drop this folder (or the zip) on Netlify — no build step, no server
code, no environment variables.

## What changed in v31.6

The tools' terms describe Dart Browser by its office address, like the Dart Browser and DartBox
terms.

## What changed in v31.5

The DartBox card on the tools home promises a desktop only when an agent needs one: DartBox's
Ubuntu template has none by default, and a desktop version for agents that use the screen.

## What changed in v31.4

DartBox's second command: `curl -fsSL https://dartbrowser.com/dartbox/ubuntu.sh | bash` makes
an agent template from the newest Ubuntu, downloaded from Ubuntu's own servers. With a site
source, the build serves it from the DartBox repository through a rewrite in `_redirects`, like
the installer. The DartBox card on the tools home shows both commands, cut in the middle on
narrow screens so they still read differently.

## What changed in v31.3

**DartBox is the home page.** `/` is the DartBox page (it was `dartbox.html`, which now
redirects to `/`, as do `/dartbox` and `/dartbox/`). The tools moved to `/tools/`, and the
list of every tool to `/tools/all/` (`/all` redirects there); tool, category and info pages
keep their addresses. Menus and footers lead with DartBox, then the tools, then Dart
Browser, and the home page ends with Dart Browser Tools and Dart Browser. The service
worker no longer handles `/`, so the home page is never served from the tools' offline copy.

## What changed in v31.2

DartBox installs with one command (`curl -fsSL https://dartbrowser.com/dartbox/install.sh | bash`,
served from the DartBox repository through a rewrite in `_redirects`), and has its own privacy
notice (`dartbox-privacy.html`) and terms (`dartbox-terms.html`), linked from the footer's Trust
column. The DartBox menu and footer column now lead with Install.

## What changed in v31.1

**DartBox** joins the site: disposable computers for AI agents, open source
under Apache-2.0 (`dartbox.html`, with a build-from-source guide at
`dartbox-build.html`). The tools app's header has a DartBox menu, the sidebar a
DartBox card, the footer a DartBox column, and the home page a "More from Dart"
section after the popular tools: DartBox first, then Dart Browser, whose full
release is in Q1 2027. `/dartbox` and `/dartbox/build` redirect to the two pages.

## What changed in v31

The root of dartbrowser.com is now a new **Dart Browser Tools** app with
**__N__ tools** in 13 categories, laid out like a desktop app: a category
sidebar, `Ctrl K` search, a "Drop anything" box that suggests the right tool
for a file or pasted text, favourites, recent tools, dark mode and an offline
mode. Tool URLs from earlier versions of the site (e.g. `/json-prettify`) 301-redirect
to their new pages (see `_redirects`).

Every tool runs **in the visitor's browser**. Files are read with the File API
and processed with Canvas, Web Crypto, Web Audio, MediaRecorder and a few
bundled open-source libraries. Nothing is uploaded and no third-party host is
contacted — fonts, icons and libraries are all served from this folder.

| Category | URL | Tools |
| --- | --- | --- |
__CATS__

## Layout

| Path | What it is |
| --- | --- |
| `/` (`index.html`) | DartBox, the home page |
| `/tools/` (`tools/index.html`) | Tools home (hero, Drop anything, popular, categories) |
| `/tools/all/` | All tools |
| `/tools/<slug>/` | One tool. Each page is pre-rendered with its own title, description, canonical URL and JSON-LD |
| `/<category>-tools/` | Category pages, e.g. `/pdf-tools/` |
| `/recent/`, `/favorites/`, `/settings/`, `/about-tools/` | App pages |
| `app/core.js` | App shell, router, search, and the shared tool engine (text, form, units, image, files, reference kinds) |
| `app/tools/*.js` | Tool implementations, one file per area, loaded only when a tool from it is opened |
| `app/catalog.js`, `app/icons.js` | Generated tool index and the Lucide icon subset |
| `app/vendor/` | Bundled libraries + licence texts (pdf-lib, PDF.js, JSZip, qrcode-generator, jsQR, JsBarcode, js-yaml, Papa Parse, bcrypt.js, marked, gifenc, docx, Prettier, lamejs) |
| `app/fonts/` | Inter Tight, Lora, DM Mono (SIL OFL), self-hosted |
| `sw.js` | Service worker: caches the app for offline use; ignores the marketing pages, home page included |
| `dartbox-build.html`, `dartbox-privacy.html`, `dartbox-terms.html` | DartBox: the build-from-source guide, privacy notice and terms |
| `browser.html` and the other `*.html` | The Dart Browser marketing site, unchanged except the footer link to the tools credits |

Built on their own (without `SITE_SRC`), the tools also work when `index.html` is opened
straight from disk (`file://`): they switch to hash URLs (`index.html#/tools/json-formatter/`).

## Source and licence

The tools app is free software under the GNU General Public License v3.0.
Source: https://github.com/dartbrowser/dart-browser-tools

## Good to know

- **Video tools** (trim, crop, compress, resize, rotate, speed, watermark, subtitles, merge, add music) re-encode with the browser's own `MediaRecorder`, so they run in real time — a 1-minute clip takes about a minute, and the tab should stay in front. Output is MP4 where the browser can record it (Chrome/Edge 126+, Safari) and WebM otherwise. Video to GIF, frame extraction, contact sheets and screenshots work by seeking and are much faster.
- **Audio tools** decode with Web Audio and save WAV (built in) or MP3 (lamejs, LGPL-3.0, shipped unmodified as `app/vendor/lame.min.js`).
- **PDF protection** writes standard AES-128 encryption. Unlock removes RC4/AES-128 passwords losslessly; AES-256 files are unlocked by re-rendering pages (text becomes images).
- **Redact PDF** flattens redacted pages to images so the hidden text is really gone; other pages are untouched.
- **Microphone, camera and screen** tools need `https://` (Netlify) or `localhost`; they don't work from `file://`.
- **Text to Speech** hides cloud voices by default, because those send text to the browser vendor.
- **HEIC to JPG** only works in browsers that can open HEIC (Safari).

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

The catalog, icons and pre-rendered pages are generated from these files by the
build script kept with the source (`build.mjs`); the zip already contains its
output, so deployment needs nothing but the folder.

Version __VERSION__.
