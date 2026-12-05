# Dart Browser Tools

Free developer tools that run entirely in your browser, live at **[dartbrowser.com](https://dartbrowser.com)**.

JSON, Base64, JWT, UUID, hashing, regex, cron, network calculators and about 80 more. Everything runs on your device: text you paste and files you drop are processed by your own browser and never uploaded. There is no account, no analytics and no requests to other servers, and once you have visited the site the tools keep working offline (a service worker caches them, and the site can be installed as an app).

The full Dart Browser, a Chromium browser with a local-first AI agent and hardware-bound cryptography, arrives in Q1 2027. See [dartbrowser.com/browser.html](https://dartbrowser.com/browser.html).

## Based on IT-Tools

Dart Browser Tools is a modified version of [IT-Tools](https://github.com/CorentinTh/it-tools) by [Corentin Thomasset](https://github.com/CorentinTh), used and redistributed under the terms of the GNU General Public License v3.0. Thank you, Corentin.

This repository is the complete corresponding source for what is served at dartbrowser.com. It is released under the same licence; see [LICENSE](./LICENSE).

### Changes from upstream

Modified by Dart Browser, December 2026. Imported from IT-Tools `2024.10.22-7ca5933`.

- Rebranded as Dart Browser Tools: name, mark, icons, page titles, PWA manifest and social cards.
- Restyled in the Dart Browser "Daylight" design system: paper ground, ink type, one indigo accent, Lora, Inter Tight and DM Mono, self-hosted as Latin subsets under the SIL Open Font License (`src/assets/fonts/`), so no font requests leave the site.
- New home page: search across every tool, popular picks, category filters, and a statement of how the tools handle data.
- Tool pages show their category and that they run on the device; the About page moved to `/about-tools` so it does not collide with dartbrowser.com's `/about`.
- Removed the "Buy me a coffee" button and the upstream X / GitHub links; links now point at this repository.
- The service worker only answers the app's own routes offline, so it can share an origin with the rest of dartbrowser.com.
- Built assets go to `tools-assets/` so they sit beside the website's own `assets/` folder.
- A few sample values (QR code, URL parser, OTP issuer) now use Dart Browser names.

## Develop

```sh
pnpm install
pnpm dev          # http://localhost:5173
pnpm build        # production build in dist/
```

The `Build Dart Browser Tools` workflow in `.github/workflows/build.yml` builds every push to `main` and publishes the result to the `dist` branch. That branch is what gets merged into the dartbrowser.com deploy.

### Add a tool

```sh
pnpm run script:create:tool my-tool-name
```

This creates the tool's folder in `src/tools/`; add the import to `src/tools/index.ts` in the right category.

## Licence

GNU General Public License v3.0. Original work copyright Corentin Thomasset; modifications copyright 2026 Dart Browser.
