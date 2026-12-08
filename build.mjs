// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
// Build script for Dart Browser Tools: reads tool modules, writes catalog, icons, pages, Netlify config.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// Paths. Everything defaults to this repository; override with environment variables.
//   OUT       output folder (default ./dist)
//   SITE_SRC  optional folder with the Dart Browser marketing site to merge in
const B = path.dirname(fileURLToPath(import.meta.url));
const SRC_SITE = process.env.SITE_SRC ? path.resolve(process.env.SITE_SRC) : '';
const HAS_SITE = !!SRC_SITE && fs.existsSync(SRC_SITE);
const OUT = path.resolve(process.env.OUT || path.join(B, 'dist'));
const VENDOR = path.resolve(process.env.VENDOR || path.join(B, 'vendor'));
const LUCIDE = path.resolve(process.env.LUCIDE || path.join(VENDOR, 'lucide'));
const ORIGIN = 'https://dartbrowser.com';
const VERSION = '31.5';
// The tools' home page and the list of every tool. Merged into dartbrowser.com, whose home page
// is DartBox, the tools live under /tools/; on their own they keep the whole site.
const TOOLS_HOME = HAS_SITE ? '/tools/' : '/';
const ALL_TOOLS = HAS_SITE ? '/tools/all/' : '/tools/';
const SHELL_PAGE = TOOLS_HOME.slice(1) + 'index.html';
const TODAY = new Date().toISOString().slice(0, 10);

export const CATS = [
  { id: 'images', name: 'Images', path: 'image-tools', color: 'sky', icon: 'image', blurb: 'Compress, resize, convert, crop and retouch photos, plus filters, mockups, icons and backgrounds.' },
  { id: 'pdf', name: 'PDF', path: 'pdf-tools', color: 'rose', icon: 'file-text', blurb: 'Merge, split, compress, sign, protect and convert PDFs without uploading them anywhere.' },
  { id: 'data', name: 'Data', path: 'data-tools', color: 'mint', icon: 'table', blurb: 'CSV and JSON studios, converters, cleaners, validators and quick statistics.' },
  { id: 'developer', name: 'Developer', path: 'developer-tools', color: 'lav', icon: 'code-xml', blurb: 'Formatters, encoders, decoders, generators, network calculators and references.' },
  { id: 'text', name: 'Text', path: 'text-tools', color: 'butter', icon: 'type', blurb: 'Count, clean, convert, compare and style text, from Markdown to fancy Unicode.' },
  { id: 'design', name: 'Design', path: 'design-tools', color: 'peach', icon: 'palette', blurb: 'Colour, gradients, shadows, type scales, SVG and CSS generators.' },
  { id: 'career', name: 'Career', path: 'career-tools', color: 'teal', icon: 'briefcase', blurb: 'Résumés, cover letters and job-search helpers that never leave your device.' },
  { id: 'files', name: 'Files', path: 'file-tools', color: 'sand', icon: 'folder', blurb: 'Inspect, hash, zip, unzip, rename, compare and encrypt files.' },
  { id: 'utilities', name: 'Utilities', path: 'utility-tools', color: 'orange', icon: 'calculator', blurb: 'Calculators, converters, timers, QR codes, barcodes and everyday helpers.' },
  { id: 'business', name: 'Business', path: 'business-tools', color: 'indigo', icon: 'receipt', blurb: 'Invoices, receipts, quotes and the calculators that keep a small business honest.' },
  { id: 'social', name: 'Social', path: 'social-tools', color: 'pink', icon: 'share-2', blurb: 'Post images in the right size, caption and thread helpers, hashtag tools.' },
  { id: 'security', name: 'Security', path: 'security-tools', color: 'slate', icon: 'shield', blurb: 'Passwords, keys, hashes, encryption and metadata scrubbing, all offline.' },
  { id: 'media', name: 'Media', path: 'media-tools', color: 'violet', icon: 'clapperboard', blurb: 'Trim, convert and inspect audio and video; record your screen, camera or voice.' },
];

const CREDITS = [
  ['pdf-lib', 'create and modify PDFs', 'MIT'],
  ['PDF.js (Mozilla)', 'render and read PDFs', 'Apache-2.0'],
  ['JSZip', 'ZIP archives', 'MIT or GPL-3.0'],
  ['qrcode-generator (Kazuhiko Arase)', 'QR code encoding', 'MIT'],
  ['jsQR', 'QR code decoding', 'Apache-2.0'],
  ['JsBarcode', 'barcodes', 'MIT'],
  ['js-yaml', 'YAML parsing', 'MIT'],
  ['Papa Parse', 'CSV parsing', 'MIT'],
  ['bcrypt.js', 'bcrypt hashing', 'BSD-3-Clause'],
  ['marked', 'Markdown rendering', 'MIT'],
  ['gifenc', 'GIF encoding', 'MIT'],
  ['docx', 'Word document generation', 'MIT'],
  ['Prettier', 'code formatting', 'MIT'],
  ['lamejs (LAME MP3 encoder port)', 'MP3 encoding (unmodified, loaded as a separate file; source at github.com/zhuker/lamejs)', 'LGPL-3.0'],
  ['Lucide', 'icons', 'ISC'],
  ['BIP-39 English wordlist', 'passphrases', 'BSD-2-Clause'],
  ['Inter Tight, Lora, DM Mono', 'typefaces', 'SIL OFL 1.1'],
];

// ---------------------------------------------------------------- groups inside categories (first match wins)
const GROUPS = {
  images: [['Batch processing', /^batch-/], ['Icons & favicons', /favicon|-ico$|^png-to-ico|app-icon/], ['Compress & convert', /compress|convert|optimizer|^(jpg|png|webp|avif|bmp|gif|heic|svg)-to-|image-to-base64/], ['Resize, crop & rotate', /resize|crop|rotate|flip|transform|dimensions|rounded-corners|image-border|image-split/], ['Remove background', /remove-white|green-screen|remove-background|signature-extractor/], ['Edit & annotate', /photo-editor|redact|watermark|add-text|meme|caption/], ['Filters & effects', /grayscale|sepia|invert|blur|hue|sharpen|emboss|edge|posterize|threshold|solarize|gamma|duotone|colorize|vignette|grain|pixelate|halftone|sketch|oil-paint|brightness|color-blindness|filters|effects|ascii/], ['Mockups & screenshots', /screenshot|mockup|window-frame/], ['Combine & animate', /combine|stitch|contact-sheet|sprite|gif-/], ['Colours', /color-extractor|palette/], ['Generators', /gradient|pattern|placeholder|pixel-art|background-generator|noise-texture/], ['PDF & images', /pdf/], ['View, compare & metadata', /compare|viewer|metadata|webcam/]],
  pdf: [['Merge, split & organise', /merge|split|extract|delete-pages|reverse|odd-even|duplicate|rotate|interleave|organizer|reorder|studio|delete-blank/], ['Edit, sign & annotate', /editor|sign|annotate|redact|flatten|metadata-editor/], ['Stamp & number', /watermark|page-numbers|header-footer|add-date|bates/], ['Optimise & lay out', /compress|resize|margins|crop|n-up|booklet/], ['Convert', /pdf-to-|-to-pdf|latex|screenshot/], ['Protect & unlock', /protect|restrict|unlock|password|remove-metadata/], ['View & inspect', /./]],
  data: [['Convert formats', /yaml-json|toml|xml-to-json|json-to-(xml|csv|sql)|csv-to-(json|sql)|tsv|delimiter/], ['JSON', /^json-/], ['CSV', /^csv-/], ['Statistics', /statistic|deviation|percentile/], ['Mock data', /mock/]],
  developer: [['Encode & decode', /base64|base32|hex-(en|de)coder|binary-converter|ascii-converter|octal|unicode|code-point|rot13|morse|url-(en|de)coder|html-(entities|decode)|number-base/], ['Hashes, tokens & IDs', /hash-generator|jwt|uuid|ulid|nanoid|random-string|random-port/], ['Regex & strings', /regex|slug|email-normalizer|whitespace|ascii-art/], ['Dates & schedules', /timestamp|cron/], ['URLs', /url-|utm|query-string|safelink|github-url/], ['HTTP & APIs', /http|mime|curl|fetch-gen|axios|python-requests/], ['Browser & device', /user-agent|browser-info|keyboard/], ['Git & versions', /git|conventional|semver/], ['Format & minify', /sql-|formatter|minifier|xml-validator/], ['Networking & ops', /subnet|cidr|ip-|ipv6|mac-address|chmod|docker/], ['Playgrounds & editors', /./]],
  text: [['Count & analyse', /counter|analyzer|reading-time|word-frequency|duplicate-word|repeated-phrase|palindrome|anagram/], ['Compare', /diff/], ['Markdown & HTML', /markdown|html-to-markdown/], ['Change case', /case$|lowercase|uppercase/], ['Fancy text', /fancy|bold-text|italic|cursive|strikethrough|upside-down|small-caps|bubble|fullwidth/], ['Extract', /^extract-/], ['Lines & lists', /lines?$|line-|join-lines|split-text|prefix-suffix|list|text-wrap|repeater|line-breaks/], ['Clean up', /trim|spaces|cleaner|strip-html|quotes|punctuation|accents|find-replace/], ['Fun & generators', /./]],
  design: [['Colour', /color|hex-to-rgb|rgb-to-hex|contrast|palette|tints|mixer/], ['Typography', /type-scale|font|clamp|px-to-rem|gradient-text/], ['CSS generators', /gradient|shadow|border-radius|glassmorphism|neumorphism|brutalism|button|blob|noise|bezier|triangle|loader/], ['SVG', /svg/], ['Layout & sizing', /./]],
  files: [['Inspect & verify', /inspector|type-detector|hash|checksum|compare|duplicate/], ['Archives', /zip|tar|gzip/], ['Encrypt', /crypt/], ['Encode & convert', /base64|encoding/], ['Organise', /./]],
  utilities: [['Unit converters', /^(length|weight|temperature|speed|area|volume|bytes|time|pressure|energy|power|angle|frequency|fuel-economy|data-rate|force|cooking|density|torque|unit)-converter$/], ['Timers', /stopwatch|timer/], ['Money & finance', /loan|emi|mortgage|interest|sip|cagr|inflation|savings|rule-of-72|roi|discount|tip-|split-bill|vat|unit-price|salary|freelance/], ['Health & everyday', /bmi|calorie|pace|fuel-cost|electricity|resolution|gpa/], ['Date & time', /iso-8601|relative-time|date|days|week|age|time-calc|duration|eta|day-of-week|timezone|world-clock/], ['QR codes & barcodes', /qr|barcode/], ['Random & games', /random|dice|coin|team|lottery/], ['Maths', /./]],
  business: [['Invoices & documents', /invoice|receipt|quote|bill|proforma|credit-note|purchase-order|packing-slip|expense-report|signature/], ['Marketing metrics', /roas|conversion|ctr|cpm|cpc|cac|churn/], ['Pricing & finance', /./]],
  security: [['Passwords & secrets', /password|passphrase|pin-|random-hex|random-base64|secret|bip39/], ['Hashing & encryption', /hmac|crypt|bcrypt|htpasswd|hash|sri/], ['Keys, tokens & certificates', /totp|ssh|rsa|key-pair|jwt|certificate|basic-auth/], ['Web security', /csp|security-headers/], ['Privacy & checks', /./]],
  social: [['Post images', /image|thumbnail|banner|cover|pin|profile|grid/], ['Text & captions', /counter|line-break|caption|hashtag|thread/], ['Links', /./]],
  media: [['Edit audio', /audio-(volume|fade|speed|pitch|channels|equalizer|effects|trimmer|joiner)|normalize|reverse-audio|remove-silence|ringtone/], ['Analyse', /inspector|waveform|spectrogram|bpm/], ['Convert & extract', /audio-converter|extract-audio|video-converter|video-to-gif|video-frames|video-screenshot|video-thumbnails/], ['Edit video', /video-|mute-video|subtitles/], ['Record', /recorder/], ['Test your devices', /test|sound-meter|tuner/], ['Generate sound & speech', /./]],
};
function groupOf(t) { const g = GROUPS[t.c]; if (!g) return ''; for (const [name, re] of g) if (re.test(t.s)) return name; return 'More tools'; }

// ---------------------------------------------------------------- load modules
function stubProxy() {
  const f = function () { return p; };
  const p = new Proxy(f, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : p), apply: () => p });
  return p;
}
const OPT_TYPES = new Set(['t', 'n', 'c', 's', 'g', 'r', 'col', 'a', 'd', 'dt', 'tm', 'f', 'h', 'pw', 'em', 'url']);
export const WARN = [];
function validateOpts(slug, opts) {
  if (!Array.isArray(opts)) return;
  for (const o of opts) {
    if (typeof o !== 'string') continue;
    const p = o.split('|');
    if (p.length < 3 || p.length > 6) { WARN.push(`${slug}: option "${o}" has ${p.length} parts`); continue; }
    const [key, , type, def = '', extra = ''] = p;
    if (!OPT_TYPES.has(type)) WARN.push(`${slug}: option ${key} has unknown type ${type}`);
    if (type === 's' || type === 'g') {
      const ch = extra.split(',');
      if (!extra || ch.some((c) => !c || /^=|=$/.test(c))) WARN.push(`${slug}: option ${key} has bad choices "${extra}"`);
      const vals = ch.map((c) => c.split('=')[0]);
      if (!vals.includes(def)) WARN.push(`${slug}: option ${key} default "${def}" not in [${vals.join(',')}]`);
    }
    if ((type === 'n' || type === 'r') && def !== '' && isNaN(Number(def))) WARN.push(`${slug}: option ${key} default not numeric`);
    if (type === 'f' && def !== '') WARN.push(`${slug}: file option ${key} should have an empty default (put accept in the 5th part)`);
  }
}
export function loadTools() {
  const dir = path.join(B, 'app/tools');
  const tools = [];
  const seen = new Map();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort()) {
    const mod = f.replace(/\.js$/, '');
    const code = fs.readFileSync(path.join(dir, f), 'utf8');
    const DT = {
      module(cat, m, body) {
        const T = (slug, name, desc, impl = {}) => {
          if (seen.has(slug)) throw new Error(`Duplicate slug ${slug} in ${mod} (also in ${seen.get(slug)})`);
          if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Bad slug ' + slug);
          seen.set(slug, mod);
          validateOpts(slug, impl.opts);
          tools.push({ s: slug, n: name, d: desc, c: impl.cat || cat, m: mod, k: impl.kw || '', i: impl.icon || '', f: impl.feat ? 1 : 0, type: impl.type || 'custom', alias: impl.alias || [] });
        };
        body(T, stubProxy(), stubProxy(), DT);
      },
    };
    const ctx = vm.createContext({ DT, window: {}, console, Math, Date, JSON, Object, Array, String, Number, RegExp, Map, Set, Promise, Intl, parseInt, parseFloat, isNaN, isFinite, Uint8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Float64Array, ArrayBuffer, DataView, TextEncoder, TextDecoder, BigInt, Symbol, Error, encodeURIComponent, decodeURIComponent, escape, unescape });
    try { vm.runInContext(code, ctx, { filename: f }); }
    catch (e) { console.error('Module failed:', f, e); process.exit(1); }
  }
  return tools;
}

// ---------------------------------------------------------------- icon heuristics
const ICON_RULES = [
  [/qr/, 'qr-code'], [/barcode|ean|upc/, 'barcode'], [/pdf-to-(jpg|png|webp|images)|images-to-pdf/, 'images'],
  [/json/, 'braces'], [/csv|tsv/, 'sheet'], [/yaml|toml|xml/, 'file-code'], [/sql/, 'database'], [/regex/, 'regex'], [/jwt|token/, 'key-square'],
  [/password|passphrase|pin-/, 'key-round'], [/secret|key-pair|ssh|rsa/, 'key'], [/hash|md5|sha|checksum|crc/, 'hash'], [/encrypt|decrypt|cipher|aes/, 'lock'],
  [/uuid|ulid|nanoid/, 'fingerprint'], [/base64|base32|hex|binary|octal|ascii|unicode|encode|decode/, 'binary'], [/url|utm|query-string|link/, 'link'],
  [/color|colour|palette|contrast|hue/, 'palette'], [/gradient|mesh/, 'blend'], [/shadow/, 'square-stack'], [/border-radius|rounded/, 'square-dashed'],
  [/font|type-scale|typography/, 'type'], [/svg/, 'pen-tool'], [/css/, 'paintbrush'], [/html/, 'code'], [/markdown/, 'file-type'],
  [/compress|optimi[sz]/, 'shrink'], [/resize|scale/, 'scaling'], [/crop/, 'crop'], [/rotate/, 'rotate-cw'], [/flip/, 'flip-horizontal-2'],
  [/watermark/, 'stamp'], [/sign/, 'signature'], [/merge|combine|joiner|stitch/, 'merge'], [/split|splitter/, 'split'], [/blur|redact/, 'eye-off'],
  [/filter|effect|sepia|grayscale|invert|duotone|posterize|threshold|emboss|edge|sketch|halftone|vignette|grain|sharpen|gamma|solarize|colorize/, 'wand-sparkles'],
  [/background|remove-white|green-screen/, 'eraser'], [/meme|caption|add-text/, 'message-square-text'], [/mockup|frame|window/, 'app-window'], [/phone/, 'smartphone'], [/laptop/, 'laptop'],
  [/favicon|ico|app-icon/, 'app-window-mac'], [/gif/, 'film'], [/video/, 'video'], [/audio|sound|tone|noise|beat|dtmf|frequency|metronome|voice/, 'audio-lines'],
  [/screen-recorder|screenshot/, 'monitor'], [/webcam|camera/, 'camera'], [/zip/, 'archive'], [/file|folder/, 'file'], [/rename/, 'pencil-line'],
  [/exif|metadata/, 'scan-search'], [/word|character|sentence|paragraph|line-counter|reading/, 'whole-word'], [/case|upper|lower|camel|snake|kebab|pascal/, 'case-sensitive'],
  [/diff|compare/, 'git-compare'], [/sort/, 'arrow-down-a-z'], [/duplicate/, 'copy-x'], [/reverse/, 'undo-2'], [/shuffle|random|dice|picker/, 'dices'],
  [/lorem|fancy|bold|italic|cursive|bubble|upside|small-caps|strike/, 'pilcrow'], [/extract/, 'filter'], [/trim|whitespace|space/, 'space'],
  [/morse|nato|rot13/, 'radio'], [/time|clock|date|day|week|countdown|stopwatch|timer|pomodoro|cron|calendar|age/, 'clock'],
  [/timezone|world/, 'globe'], [/temperature/, 'thermometer'], [/length|area|volume|weight|speed|unit|bytes|converter/, 'ruler'],
  [/loan|emi|mortgage|interest|sip|cagr|roi|inflation|savings|salary|freelance|rule-of-72/, 'piggy-bank'], [/tip|bill|vat|discount|price|margin|markup|profit|revenue|commission|break-even/, 'badge-percent'],
  [/invoice|receipt|quote|purchase|proforma|credit-note|packing|expense/, 'receipt-text'], [/bmi|calorie|pace|fuel|electricity/, 'activity'],
  [/percent|ratio|proportion|average|statistics|deviation|percentile/, 'percent'], [/prime|gcd|factorial|exponent|logarithm|modulo|quadratic|fraction|roman|number/, 'sigma'],
  [/calculator/, 'calculator'], [/ip|subnet|cidr|mac-/, 'network'], [/http|curl|fetch|axios|httpie|header/, 'globe'], [/git/, 'git-branch'],
  [/semver|version/, 'tag'], [/mime|status/, 'list'], [/user-agent|browser|device|keyboard|keycode/, 'monitor-smartphone'], [/chmod/, 'shield-check'],
  [/instagram|x-post|x-header|linkedin|youtube|social|profile-picture/, 'image-play'], [/hashtag|mention/, 'hash'], [/thread/, 'messages-square'],
  [/resume|cover-letter|career|job/, 'briefcase'], [/totp|otp/, 'timer-reset'], [/wifi/, 'wifi'], [/vcard/, 'contact'], [/emoji/, 'smile'],
  [/pdf-(merge|split|compress|rotate|crop|resize|watermark|sign|redact|compare|duplicate|reverse)/, null], [/pdf/, 'file-text'],
  [/editor|studio/, 'square-pen'], [/viewer|inspector|preview/, 'eye'], [/generator/, 'sparkles'], [/playground/, 'square-terminal'],
];
const ICON_MAP = {
  'extract-audio': 'music', 'audio-converter': 'file-audio', 'audio-trimmer': 'scissors', 'ringtone-maker': 'bell-ring', 'normalize-audio': 'gauge', 'audio-volume': 'volume-2', 'audio-fade': 'blend', 'reverse-audio': 'undo-2', 'audio-speed': 'fast-forward', 'audio-pitch': 'music-2', 'remove-silence': 'volume-x', 'audio-channels': 'headphones', 'audio-equalizer': 'sliders-vertical', 'audio-effects': 'wand-sparkles', 'audio-inspector': 'scan-search', 'audio-waveform': 'audio-waveform', 'audio-spectrogram': 'chart-spline', 'bpm-detector': 'activity',
  'video-inspector': 'scan-search', 'video-frames': 'images', 'video-thumbnails': 'layout-grid', 'video-screenshot': 'camera', 'video-trim': 'scissors', 'mute-video': 'volume-x', 'video-converter': 'refresh-cw', 'burn-subtitles': 'captions', 'video-add-audio': 'music', 'video-player': 'circle-play', 'video-speed': 'fast-forward',
  'voice-recorder': 'mic', 'webcam-recorder': 'video', 'webcam-test': 'camera', 'mic-test': 'mic', 'tone-generator': 'audio-waveform', 'noise-generator': 'waves', 'binaural-beats': 'headphones', 'dtmf-generator': 'phone', 'frequency-sweep': 'activity', 'metronome': 'timer', 'tap-tempo': 'hand', 'instrument-tuner': 'guitar', 'sound-meter': 'gauge', 'speaker-test': 'speaker', 'text-to-speech': 'speech',
  'file-inspector': 'file-search', 'file-type-detector': 'file-question', 'checksum-verifier': 'shield-check', 'file-compare': 'git-compare', 'duplicate-files': 'copy-x', 'folder-inspector': 'folder-tree', 'zip-create': 'file-archive', 'tar-extract': 'package-open', 'gzip-tool': 'package', 'join-files': 'merge', 'text-encoding-converter': 'languages', 'dummy-file-generator': 'file-plus',
  'pdf-protect': 'lock', 'pdf-restrict': 'lock', 'pdf-change-password': 'key-round', 'pdf-unlock': 'lock-open', 'pdf-page-numbers': 'list-ordered', 'pdf-bates': 'list-ordered', 'pdf-to-text': 'file-type', 'pdf-to-html': 'code', 'pdf-organizer': 'layout-grid', 'pdf-reorder': 'arrow-down-up', 'pdf-booklet': 'book-open', 'pdf-n-up': 'layout-grid', 'pdf-annotate': 'highlighter', 'pdf-attachments': 'paperclip', 'pdf-presentation': 'presentation', 'pdf-delete-blank': 'file-x', 'pdf-header-footer': 'panel-top', 'pdf-page-dimensions': 'ruler', 'pdf-images': 'images', 'pdf-flatten': 'layers', 'latex-editor': 'sigma', 'pptx-to-pdf': 'presentation', 'docx-to-pdf': 'file-text', 'pdf-interleave': 'shuffle', 'pdf-delete-pages': 'file-minus', 'pdf-add-date': 'calendar', 'pdf-margins': 'square-dashed', 'pdf-structure': 'network', 'pdf-size-analyzer': 'chart-pie', 'pdf-page-counter': 'hash', 'pdf-viewer': 'book-open-text', 'pdf-word-counter': 'whole-word', 'pdf-extract': 'file-output', 'pdf-extract-odd-even': 'file-output', 'pdf-to-jpg': 'images', 'text-to-pdf': 'file-text', 'pdf-studio': 'files', 'pdf-editor': 'square-pen', 'pdf-inspector': 'scan-search', 'pdf-screenshot': 'camera',
};
function iconFor(t) {
  if (t.i) return t.i;
  if (ICON_MAP[t.s]) return ICON_MAP[t.s];
  for (const [re, ic] of ICON_RULES) if (ic && re.test(t.s)) return ic;
  return CATS.find((c) => c.id === t.c).icon;
}
// Lucide icons: either a folder of .svg/.json files (as in the Lucide repo) or the bundled vendor/lucide-icons.json
let LUC = null;
function lucide() {
  if (LUC) return LUC;
  LUC = { icons: {}, aliases: {} };
  const inner = (s) => s.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*\n\s*/g, '').trim();
  if (fs.existsSync(LUCIDE) && fs.statSync(LUCIDE).isDirectory()) {
    for (const f of fs.readdirSync(LUCIDE)) {
      if (f.endsWith('.svg')) LUC.icons[f.slice(0, -4)] = inner(fs.readFileSync(path.join(LUCIDE, f), 'utf8'));
      else if (f.endsWith('.json')) { try { const d = JSON.parse(fs.readFileSync(path.join(LUCIDE, f), 'utf8')); for (const a of d.aliases || []) LUC.aliases[typeof a === 'string' ? a : a.name] = f.slice(0, -5); } catch (e) {} }
    }
  } else LUC = JSON.parse(fs.readFileSync(path.join(VENDOR, 'lucide-icons.json'), 'utf8'));
  return LUC;
}
function aliasOf(name) { return lucide().aliases[name]; }
function hasIcon(name) { return !!(CUSTOM_ICONS[name] || lucide().icons[name]); }
const CUSTOM_ICONS = {
  // GitHub mark from Octicons (MIT), scaled into Lucide's 24px grid
  github: '<g transform="translate(2.4 2.4) scale(1.2)"><path fill="currentColor" stroke="none" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></g>',
};
function readIcon(name) { const L = lucide(); return CUSTOM_ICONS[name] || L.icons[name] || L.icons[L.aliases[name]] || null; }
if (process.argv.includes('--bundle-icons')) {
  fs.writeFileSync(path.join(VENDOR, 'lucide-icons.json'), JSON.stringify(lucide()));
  console.log('Wrote', path.join(VENDOR, 'lucide-icons.json'), Object.keys(LUC.icons).length, 'icons');
  process.exit(0);
}

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function cp(src, dst) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
function cpdir(src, dst, filter = () => true) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (!filter(s, e)) continue;
    if (e.isDirectory()) cpdir(s, d, filter); else cp(s, d);
  }
}
function write(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }

// ---------------------------------------------------------------- the site header + footer, as plain links (no-JS and crawlers)
const siteHref = (rel, p) => HAS_SITE ? rel + p : 'https://dartbrowser.com/' + p;
function staticNav(rel) {
  // DartBox leads, then the tools, then the browser
  const L = [['DartBox', HAS_SITE ? rel || './' : 'https://dartbrowser.com/'], ['Tools', rel + (HAS_SITE ? 'tools/' : 'index.html')], ['Dart Browser', siteHref(rel, 'browser.html')], ['Product', siteHref(rel, 'product.html')], ['Features', siteHref(rel, 'features.html')], ['Research', siteHref(rel, 'research.html')], ['Pricing', siteHref(rel, 'pricing.html')], ['Blog', siteHref(rel, 'blog.html')], ['About', siteHref(rel, 'about.html')], ['Security', siteHref(rel, 'security.html')], ['Contact', siteHref(rel, 'contact.html')], ['Download Private Beta', siteHref(rel, 'private-beta.html')]];
  return `<nav class="dt-pre-nav" aria-label="Dart Browser website">${L.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(' · ')}</nav>`;
}
function staticFoot(rel) {
  const T = [['About the tools', rel + 'about-tools/'], ['FAQ', rel + 'tools-faq/'], ['Open source', rel + 'tools-open-source/'], ['Tools privacy', rel + 'tools-privacy/'], ['Tools terms', rel + 'tools-terms/'], ['Contact', rel + 'tools-contact/'], ['Source code (GPL-3.0)', REPO]];
  const S = [['Privacy', siteHref(rel, 'privacy.html')], ['Terms', siteHref(rel, 'terms.html')], ['Security & data', siteHref(rel, 'security.html')], ['Careers', siteHref(rel, 'careers.html')], ['Publications', siteHref(rel, 'publications.html')]];
  const a = (l) => l.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(' · ');
  return `<footer class="dt-pre-foot"><p>${a(T)}</p><p>${a(S)}</p><p>© 2025–2026 Dart Browser · LG-41, A 2/3, Lusa Tower, Azadpur, Delhi 110033, India</p></footer>`;
}

// ---------------------------------------------------------------- page template
function page({ route, title, desc, h1, body, depth, jsonld, jsonld2, ogTitle }) {
  const rel = depth ? '../'.repeat(depth) : '';
  const url = ORIGIN + route;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="Dart Browser Tools">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(ogTitle || title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${ORIGIN}/og-tools.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(ogTitle || title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${ORIGIN}/og-tools.png">
<link rel="icon" href="${rel}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${rel}favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="${rel}apple-touch-icon.png">
<link rel="manifest" href="${rel}manifest.webmanifest">
<meta name="theme-color" content="#F6F6F3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#141414" media="(prefers-color-scheme: dark)">
<script>document.documentElement.className='js';try{var s=JSON.parse(localStorage.getItem('dt:settings')||'{}').theme||'system';if(s==='dark'||(s==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}</script>
<link rel="stylesheet" href="${rel}app/app.css?v=${VERSION}">
<link rel="preload" href="${rel}app/fonts/InterTight-var.woff" as="font" type="font/woff" crossorigin>
<script defer src="${rel}app/catalog.js?v=${VERSION}"></script>
<script defer src="${rel}app/icons.js?v=${VERSION}"></script>
<script defer src="${rel}app/core.js?v=${VERSION}"></script>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
${jsonld2 ? `<script type="application/ld+json">${JSON.stringify(jsonld2)}</script>` : ''}
</head>
<body>
<div id="dt-root">
<div class="dt-prerender">
${staticNav(rel)}
<h1>${esc(h1)}</h1>
${body}
<noscript><p>Dart Browser Tools run in your browser with JavaScript. Please enable JavaScript to use this tool. Nothing you open or paste is uploaded.</p></noscript>
${staticFoot(rel)}
</div>
</div>
</body>
</html>
`;
}

// ---------------------------------------------------------------- info pages (shared with the app)
const REPO = 'https://github.com/dartbrowser/dart-browser-tools';
const PG = (() => { const ctx = { window: {} }; ctx.window.DT = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(B, 'app/pages.js'), 'utf8'), ctx); return { DT: ctx.window.DT }; })();

// ---------------------------------------------------------------- build
function main() {
  const tools = loadTools();
  const counts = {};
  tools.forEach((t) => { counts[t.c] = (counts[t.c] || 0) + 1; t.i = iconFor(t); t.g = groupOf(t); });
  const catGroups = Object.fromEntries(CATS.map((c) => [c.id, [...new Set(tools.filter((t) => t.c === c.id).map((t) => t.g))].filter(Boolean).sort((a, b) => GROUPS[c.id].findIndex((x) => x[0] === a) - GROUPS[c.id].findIndex((x) => x[0] === b))]));
  // icons
  const iconNames = new Set(['house', 'history', 'star', 'layout-grid', 'search', 'menu', 'panel-left-close', 'panel-left-open', 'moon', 'settings', 'send', 'arrow-up-right', 'copy', 'download', 'clipboard-paste', 'folder-open', 'x', 'circle-alert', 'info', 'upload', 'image', 'file', 'file-text', 'music', 'video', 'archive', 'plus', 'rotate-ccw', 'arrow-up', 'arrow-down', 'play', 'refresh-cw', 'sparkles', 'shield-check', 'cloud-off', 'wifi-off', 'user-x', 'zap', 'cpu', 'shuffle', 'compass', 'chevron-right', 'trash-2', 'monitor-down', 'circle-dot', 'pause', 'square', 'circle', 'check', 'minus', 'chevron-left', 'chevron-down', 'eye', 'eye-off', 'mic', 'camera', 'monitor', 'type', 'move', 'undo-2', 'redo-2', 'pencil', 'eraser', 'square-dashed', 'zoom-in', 'zoom-out', 'maximize', 'scissors', 'rotate-cw', 'flip-horizontal-2', 'flip-vertical-2', 'grip-vertical', 'lock', 'lock-open', 'printer', 'external-link', 'volume-2', 'skip-back', 'skip-forward', 'repeat', 'list', 'calendar', 'clock', 'globe', 'link', 'image-plus', 'text-cursor-input', 'highlighter', 'pen-line', 'hand', 'mouse-pointer-2', 'save', 'files', 'layers', 'gauge']);
  tools.forEach((t) => iconNames.add(t.i));
  CATS.forEach((c) => iconNames.add(c.icon));
  // extra icon names referenced explicitly by modules via DT.icon('...')
  for (const f of fs.readdirSync(path.join(B, 'app/tools')).map((x) => 'tools/' + x).concat(['core.js'])) {
    const code = fs.readFileSync(path.join(B, 'app', f), 'utf8');
    for (const m of code.matchAll(/icon\(\s*'([a-z0-9-]+)'/g)) iconNames.add(m[1]);
    for (const m of code.matchAll(/(?:iconBtn\(|(?:btnIcon|icon|dropIcon|ic)\s*:\s*)\s*'([a-z0-9-]+)'/g)) if (m[1] !== 'auto') iconNames.add(m[1]);
    for (const m of code.matchAll(/,\s*'([a-z0-9-]+)'\)\s*[,;)]/g)) if (hasIcon(m[1])) iconNames.add(m[1]);
  }
  const icons = {};
  const missing = [];
  for (const n of iconNames) { const s = readIcon(n); if (s) icons[n] = s; else missing.push(n); }
  if (missing.length) console.warn('Missing icons:', missing.join(', '));
  tools.forEach((t) => { if (!icons[t.i]) t.i = CATS.find((c) => c.id === t.c).icon; });

  // output
  rmrf(OUT);
  fs.mkdirSync(OUT, { recursive: true });
  // marketing site (everything except the old tools app); its index.html is the site's home page, DartBox
  const SKIP = new Set(['humans.txt', 'tools-assets', 'sw.js', 'manifest.webmanifest', '_redirects', '_headers', 'sitemap.xml', 'README.md', 'site.webmanifest']);
  if (HAS_SITE && !fs.existsSync(path.join(SRC_SITE, 'index.html'))) throw new Error('SITE_SRC has no index.html for the home page');
  if (HAS_SITE) cpdir(SRC_SITE, OUT, (s, e) => {
    const rel = path.relative(SRC_SITE, s);
    if (SKIP.has(rel)) return false;
    if (/^workbox-.*\.js$/.test(rel)) return false;
    return true;
  });
  else cpdir(path.join(B, 'public'), OUT);
  // fix tools links in marketing pages
  for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith('.html'))) {
    let s = fs.readFileSync(path.join(OUT, f), 'utf8');
    s = s.replace(/free developer tools that run in your browser/g, `${Math.floor(tools.length / 10) * 10}+ free tools that run in your browser`);
    s = s.replace(/__TOOLS_N__/g, String(tools.length));
    fs.writeFileSync(path.join(OUT, f), s);
  }
  // app
  cpdir(path.join(B, 'app'), path.join(OUT, 'app'));
  cpdir(VENDOR, path.join(OUT, 'app/vendor'), (s) => !['fonts', 'lucide', 'lucide-icons.json'].includes(path.relative(VENDOR, s).split(path.sep)[0]));
  cpdir(path.join(VENDOR, 'fonts'), path.join(OUT, 'app/fonts'));
  cp(path.join(VENDOR, 'bip39-english.txt'), path.join(OUT, 'app/data/bip39-english.txt'));
  fs.rmSync(path.join(OUT, 'app/vendor/bip39-english.txt'), { force: true });
  write(path.join(OUT, 'app/vendor/LICENSE.pdf-lib.txt'), 'MIT License\n\nCopyright (c) 2019 Andrew Dillon\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n');
  write(path.join(OUT, 'app/vendor/LICENSE.bip39.txt'), 'BIP-0039 English wordlist from https://github.com/bitcoin/bips (BSD-2-Clause per the BIP repository licensing).\n');

  // asset list for offline caching
  const assets = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (!/LICENSE|\.txt$|\.map$/.test(e.name) || /bip39/.test(e.name)) assets.push(path.relative(OUT, p)); } })(path.join(OUT, 'app'));

  const catalog = {
    v: VERSION,
    cats: CATS.map((c) => Object.assign({}, c, { groups: catGroups[c.id] || [] })),
    tools: tools.map(({ s, n, d, c, m, k, i, f, alias, g, type }) => { const o = { s, n, d, c, m, i }; if (g) o.g = (catGroups[c] || []).indexOf(g); if (/files|image/.test(type)) o.y = 1; else if (type === 'custom') o.y = 2; const kk = [k].concat((alias || []).map((a) => a.replace(/-/g, ' '))).filter(Boolean).join(' '); if (kk) o.k = kk; if (f) o.f = 1; return o; }),
    ext: HAS_SITE ? 0 : 1,
    al: Object.fromEntries(tools.flatMap((t) => (t.alias || []).filter((a) => !tools.some((x) => x.s === a)).map((a) => [a, t.s]))),
    credits: CREDITS,
    home: TOOLS_HOME,
    all: ALL_TOOLS,
    assets: assets.filter((a) => !/catalog\.js|core\.js|app\.css|icons\.js/.test(a)).concat([SHELL_PAGE]),
  };
  {
    const F = [['Inter Tight', 'InterTight-var.woff', { weight: '100 900' }], ['Lora', 'Lora-var.woff', { weight: '400 700' }], ['Lora', 'Lora-Italic-var.woff', { weight: '400 700', style: 'italic' }], ['DM Mono', 'DMMono-Regular.woff', { weight: '400' }], ['DM Mono', 'DMMono-Medium.woff', { weight: '500' }]];
    const js = '/* fonts for file:// use (SIL OFL 1.1) */\n(function(){if(!window.FontFace)return;' + F.map(([fam, file, d]) => `try{var f=new FontFace(${JSON.stringify(fam)},'url(data:font/woff;base64,${fs.readFileSync(path.join(VENDOR, 'fonts', file)).toString('base64')})',${JSON.stringify(d)});f.load().then(function(x){document.fonts.add(x)});}catch(e){}`).join('') + '})();\n';
    write(path.join(OUT, 'app/fonts-local.js'), js);
  }
  write(path.join(OUT, 'app/catalog.js'), '/* generated */\nwindow.DT=window.DT||{};DT.catalog=' + JSON.stringify(catalog) + ';\n');
  write(path.join(OUT, 'app/icons.js'), '/* Lucide icons (ISC licence) — generated subset */\nwindow.DT=window.DT||{};DT.icons=' + JSON.stringify(icons) + ';\n');

  // pages
  const catOf = (id) => CATS.find((c) => c.id === id);
  const n = tools.length;
  // links from a page at `route` to the site root, for the static fallback (no JavaScript, crawlers)
  const up = (route) => '../'.repeat(route.split('/').length - 2);
  const home = page({
    route: TOOLS_HOME, depth: TOOLS_HOME.split('/').length - 2, title: `Dart Browser Tools: ${n} free online tools that run in your browser`,
    desc: `${n} free tools to edit images, merge and compress PDFs, clean data, format code and convert files. Everything runs on your device: nothing is uploaded, no sign-up, works offline.`,
    h1: 'Every tool you need. Right in your browser.',
    body: CATS.map((c) => `<h2><a href="${up(TOOLS_HOME)}${c.path}/">${esc(c.name)} tools</a></h2><ul>${tools.filter((t) => t.c === c.id).map((t) => `<li><a href="${up(TOOLS_HOME)}tools/${t.s}/">${esc(t.n)}</a> — ${esc(t.d)}</li>`).join('')}</ul>`).join('\n'),
    jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Dart Browser Tools', url: ORIGIN + TOOLS_HOME, potentialAction: { '@type': 'SearchAction', target: ORIGIN + ALL_TOOLS + '?q={q}', 'query-input': 'required name=q' } },
  });
  write(path.join(OUT, SHELL_PAGE), home);
  write(path.join(OUT, ALL_TOOLS.slice(1), 'index.html'), page({ route: ALL_TOOLS, depth: ALL_TOOLS.split('/').length - 2, title: `All ${n} tools · Dart Browser Tools`, desc: `Browse all ${n} free tools that run in your browser.`, h1: 'All tools', body: `<ul>${tools.map((t) => `<li><a href="${up(ALL_TOOLS)}tools/${t.s}/">${esc(t.n)}</a></li>`).join('')}</ul>` }));
  for (const c of CATS) {
    const list = tools.filter((t) => t.c === c.id);
    write(path.join(OUT, c.path, 'index.html'), page({
      route: `/${c.path}/`, depth: 1, title: `${c.name} tools: ${list.length} free tools that run in your browser · Dart Browser Tools`, desc: c.blurb, h1: `${c.name} tools`,
      body: `<p>${esc(c.blurb)}</p><ul>${list.map((t) => `<li><a href="../tools/${t.s}/">${esc(t.n)}</a> — ${esc(t.d)}</li>`).join('')}</ul>`,
      jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${c.name} tools`, url: `${ORIGIN}/${c.path}/`, description: c.blurb },
    }));
  }
  for (const t of tools) {
    const c = catOf(t.c);
    const rel = tools.filter((x) => x.c === t.c && x.s !== t.s).slice(0, 8);
    write(path.join(OUT, 'tools', t.s, 'index.html'), page({
      route: `/tools/${t.s}/`, depth: 2, title: `${t.n} — free, private, in your browser · Dart Browser Tools`, ogTitle: `${t.n} · Dart Browser Tools`,
      desc: `${t.d}. Free, runs entirely in your browser: nothing is uploaded and it works offline.`.replace(/\.\./g, '.'), h1: t.n,
      body: `<p>${esc(t.d)}</p><p>Category: <a href="../../${c.path}/">${esc(c.name)}</a>${t.g ? ' · ' + esc(t.g) : ''}</p><h2>How to use ${esc(t.n)}</h2><ol>${PG.DT.howTo(t.type).map((x) => `<li><b>${esc(x[0])}.</b> ${esc(x[1])}</li>`).join('')}</ol><h2>Frequently asked questions</h2>${PG.DT.faqHtml(PG.DT.toolFaq(t, c.name, t.type).map((q) => [q[0], PG.DT.fillPage(q[1], { repo: REPO })]))}<h2>Related tools</h2><ul>${rel.map((r) => `<li><a href="../${r.s}/">${esc(r.n)}</a></li>`).join('')}</ul>`,
      jsonld2: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: PG.DT.toolFaq(t, c.name, t.type).map((q) => ({ '@type': 'Question', name: q[0].replace(/&amp;/g, '&').replace(/&lt;/g, '<'), acceptedAnswer: { '@type': 'Answer', text: PG.DT.fillPage(q[1], { repo: REPO }).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<') } })) },
      jsonld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.n, url: `${ORIGIN}/tools/${t.s}/`, description: t.d, applicationCategory: c.name + 'Application', operatingSystem: 'Any (runs in the browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, isAccessibleForFree: true, publisher: { '@type': 'Organization', name: 'Dart Browser', url: ORIGIN + '/browser.html' } },
    }));
  }
  for (const key of PG.DT.PAGE_ORDER) {
    const pg = PG.DT.PAGES[key], ctx = { n, ncats: CATS.length, repo: REPO, launch: 'Q1 2027', credits: CREDITS };
    const content = pg.faq ? PG.DT.faqHtml(pg.faq.map((q) => [q[0], PG.DT.fillPage(q[1], ctx)])) : PG.DT.fillPage(pg.html, ctx);
    write(path.join(OUT, key, 'index.html'), page({ route: `/${key}/`, depth: 1, title: `${pg.title}`, desc: pg.desc, h1: pg.h1 || pg.title, body: `<p>${esc(PG.DT.fillPage(pg.lede, ctx))}</p>${content}`,
      jsonld: pg.faq ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: pg.faq.map((q) => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: PG.DT.fillPage(q[1], ctx).replace(/<[^>]+>/g, '') } })) } : null }));
  }
  for (const [p, h, d] of [['recent', 'Recent tools', 'Tools you used recently.'], ['favorites', 'Favorite tools', 'Your starred tools.'], ['settings', 'Settings', 'Theme, offline mode and privacy settings.']]) {
    write(path.join(OUT, p, 'index.html'), page({ route: `/${p}/`, depth: 1, title: `${h} · Dart Browser Tools`, desc: d, h1: h, body: `<p>${esc(d)}</p>` }));
  }

  // tool URLs from earlier versions of the site -> new tools
  const OLD = {
    'ascii-text-drawer': 'ascii-art', 'base64-file-converter': 'file-to-base64', 'base64-string-converter': 'base64', 'file-to-base64': 'file-to-base64', 'base64-converter': 'base64', 'basic-auth-generator': 'basic-auth-generator', bcrypt: 'bcrypt', 'benchmark-builder': 'benchmark-builder', 'bip39-generator': 'bip39-generator', 'camera-recorder': 'webcam-recorder', 'case-converter': 'case-converter', 'chmod-calculator': 'chmod-calculator', chronometer: 'stopwatch', 'color-converter': 'color-tools', 'color-picker-converter': 'color-tools', 'crontab-generator': 'cron-helper', 'date-converter': 'timestamp-converter', 'device-information': 'browser-info', 'docker-run-to-docker-compose-converter': 'docker-run-to-compose', 'email-normalizer': 'email-normalizer', 'emoji-picker': 'emoji-picker', encryption: 'encrypt-text', cypher: 'encrypt-text', 'eta-calculator': 'eta-calculator', 'git-memo': 'git-commands', 'hash-text': 'hash-generator', hash: 'hash-generator', 'hmac-generator': 'hmac-generator', 'html-entities': 'html-entities', 'html-wysiwyg-editor': 'html-wysiwyg-editor', 'http-status-codes': 'http-status', 'iban-validator-and-parser': 'iban-validator', 'base-converter': 'number-base-converter', 'ipv4-address-converter': 'ip-converter', 'ipv4-range-expander': 'ip-range-to-cidr', 'ipv4-subnet-calculator': 'subnet-calculator', 'ipv6-ula-generator': 'ipv6-ula-generator', 'json-diff': 'json-diff', 'json-minify': 'json-minifier', 'json-to-csv': 'json-to-csv', 'json-to-toml': 'json-to-toml', 'json-to-xml': 'json-to-xml', 'json-to-yaml-converter': 'yaml-json', 'json-prettify': 'json-formatter', 'json-viewer': 'json-viewer', 'jwt-parser': 'jwt-decoder', 'keycode-info': 'keyboard-tester', 'list-converter': 'list-converter', 'lorem-ipsum-generator': 'lorem-ipsum', 'mac-address-generator': 'mac-address-generator', 'mac-address-lookup': 'mac-address-generator', 'markdown-to-html': 'markdown-to-html', 'math-evaluator': 'scientific-calculator', 'og-meta-generator': 'meta-tag-generator', 'mime-types': 'mime-lookup', 'numeronym-generator': 'numeronym-generator', 'otp-generator': 'totp-generator', 'password-strength-analyser': 'password-strength', 'pdf-signature-checker': 'pdf-inspector', 'percentage-calculator': 'percentage-calculator', 'phone-parser-and-formatter': 'extract-phone-numbers', 'qrcode-generator': 'qr-generator', 'random-port-generator': 'random-port-generator', 'regex-memo': 'regex-library', 'regex-tester': 'regex-tester', 'roman-numeral-converter': 'roman-numerals', 'rsa-key-pair-generator': 'rsa-key-generator', 'safelink-decoder': 'safelink-decoder', 'slugify-string': 'slug-generator', 'sql-prettify': 'sql-formatter', 'string-obfuscator': 'string-obfuscator', 'svg-placeholder-generator': 'placeholder-image', 'temperature-converter': 'temperature-converter', 'text-diff': 'text-diff', 'text-statistics': 'text-analyzer', 'text-stats': 'text-analyzer', 'text-to-binary': 'binary-converter', 'text-to-nato-alphabet': 'nato-alphabet', 'text-to-unicode': 'unicode-converter', 'token-generator': 'random-string', 'toml-to-json': 'toml-converter', 'toml-to-yaml': 'toml-converter', 'ulid-generator': 'ulid-generator', 'url-encoder': 'url-encoder', 'url-parser': 'url-parser', 'user-agent-parser': 'user-agent', 'uuid-generator': 'uuid-generator', 'wifi-qrcode-generator': 'wifi-qr', 'xml-formatter': 'xml-formatter', 'xml-to-json': 'xml-to-json', 'yaml-to-json-converter': 'yaml-json', 'yaml-to-toml': 'toml-converter', 'yaml-prettify': 'yaml-formatter',
  };
  const slugs = new Set(tools.map((t) => t.s));
  const redirects = ['# Dart Browser Tools v' + VERSION, '# Old tool URLs (v30) -> new tool pages'];
  const badOld = [];
  for (const [o, nw] of Object.entries(OLD)) {
    const target = slugs.has(nw) ? nw : null;
    if (!target) { badOld.push(o + '->' + nw); continue; }
    redirects.push(`/${o}  /tools/${target}/  301`);
  }
  if (badOld.length) console.warn('Old slugs with no target:', badOld.join(', '));
  redirects.push('', '# Tools info pages', '/tools-about  /about-tools/  301', '/tools-about/  /about-tools/  301', '/tools-credits  /tools-open-source/  301', '/tools-credits/  /tools-open-source/  301');
  redirects.push('', '# Alternative tool names');
  const aliasSeen = new Set();
  for (const t of tools) for (const a of t.alias || []) { if (slugs.has(a) || aliasSeen.has(a)) continue; aliasSeen.add(a); redirects.push(`/tools/${a}  /tools/${t.s}/  301`, `/tools/${a}/  /tools/${t.s}/  301`); }
  // short URLs: /tools/<slug> without slash handled by Netlify; jellykit-style category shortcuts
  redirects.push('', '# Short category URLs');
  for (const c of CATS) if (!['security'].includes(c.id) && c.id !== c.path) redirects.push(`/${c.id}  /${c.path}/  301`);
  redirects.push('/home  /  301', `/all  ${ALL_TOOLS}  301`, '/tool/*  /tools/:splat  301');
  // the one-command installer, and the command that makes an Ubuntu template from the newest Ubuntu,
  // are served from the DartBox repository, so they are always the current ones:
  //   curl -fsSL https://dartbrowser.com/dartbox/install.sh | bash
  //   curl -fsSL https://dartbrowser.com/dartbox/ubuntu.sh | bash
  // DartBox is the home page, so its old address and short links go there
  if (HAS_SITE) redirects.push('', '# DartBox installer and short links', '/dartbox/install.sh  https://raw.githubusercontent.com/dartbrowser/dartbox/main/scripts/install.sh  200', '/dartbox/ubuntu.sh  https://raw.githubusercontent.com/dartbrowser/dartbox/main/scripts/ubuntu-template.sh  200', '/dartbox.html  /  301', '/dartbox  /  301', '/dartbox/  /  301', '/dartbox/build  /dartbox-build.html  301', '/dartbox/build/  /dartbox-build.html  301');
  write(path.join(OUT, '_redirects'), redirects.join('\n') + '\n');

  write(path.join(OUT, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: interest-cohort=()

/tools/*
  X-Frame-Options: SAMEORIGIN

/app/vendor/*
  Cache-Control: public, max-age=604800

/app/fonts/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *

/app/*
  Cache-Control: public, max-age=3600, must-revalidate

/sw.js
  Cache-Control: no-cache

/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: no-cache
`);
  write(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({
    name: 'Dart Browser Tools', short_name: 'Dart Tools', start_url: TOOLS_HOME, scope: '/', id: '/', display: 'standalone', background_color: '#F6F6F3', theme_color: '#F6F6F3', lang: 'en',
    description: `${n} free tools that run entirely in your browser. No uploads, no account, works offline.`,
    icons: [{ src: '/favicon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/favicon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
    shortcuts: [{ name: 'Compress image', url: '/tools/image-compress/' }, { name: 'Merge PDFs', url: '/tools/pdf-merge/' }, { name: 'JSON formatter', url: '/tools/json-formatter/' }],
  }));
  if (HAS_SITE) write(path.join(OUT, 'site.webmanifest'), fs.readFileSync(path.join(SRC_SITE, 'site.webmanifest'), 'utf8'));

  // sitemap: keep marketing pages from the old sitemap, add the tool pages
  const oldSitemap = HAS_SITE ? fs.readFileSync(path.join(SRC_SITE, 'sitemap.xml'), 'utf8') : '';
  const keep = [...oldSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => /\.html$/.test(u) && !/\/dartbox\.html$/.test(u));
  // "/" is the site's home page: DartBox when merged, the tools on their own
  const urls = [...new Set(['/', TOOLS_HOME, ALL_TOOLS, ...CATS.map((c) => `/${c.path}/`), ...tools.map((t) => `/tools/${t.s}/`), ...PG.DT.PAGE_ORDER.map((k) => `/${k}/`)])];
  write(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u, i) => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${TODAY}</lastmod>${i === 0 ? '<priority>1.0</priority>' : ''}</url>`).join('\n')}\n${keep.map((u) => `  <url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`);

  // service worker
  const shell = [SHELL_PAGE, 'app/app.css', 'app/core.js', 'app/catalog.js', 'app/icons.js', 'app/fonts/InterTight-var.woff', 'app/fonts/Lora-var.woff', 'app/fonts/Lora-Italic-var.woff', 'app/fonts/DMMono-Regular.woff', 'app/fonts/DMMono-Medium.woff', 'favicon.svg', 'manifest.webmanifest'];
  const appRoutes = ['tools', 'recent', 'favorites', 'settings', ...PG.DT.PAGE_ORDER, ...CATS.map((c) => c.path)];
  write(path.join(OUT, 'sw.js'), fs.readFileSync(path.join(B, 'sw.template.js'), 'utf8').replace('__VERSION__', VERSION).replace('__SHELL__', JSON.stringify(shell)).replace('__ROUTES__', JSON.stringify(appRoutes)).replace('__HOME__', JSON.stringify(TOOLS_HOME.slice(1))));

  // README
  write(path.join(OUT, 'humans.txt'), '/* TEAM */\nDart Browser Tools: Dart Browser\nSite: https://dartbrowser.com\nSource: https://github.com/dartbrowser/dart-browser-tools (GPL-3.0)\nDartBox: https://dartbrowser.com/, source at https://github.com/dartbrowser/dartbox (Apache-2.0)\nContact: team@dartbrowser.com\n\n/* SITE */\nStandards: HTML, CSS, JavaScript\nComponents: see /about-tools/ for the open-source libraries used\n');
  write(path.join(OUT, 'README.md'), fs.readFileSync(path.join(B, 'README.template.md'), 'utf8').replace(/__N__/g, n).replace('__CATS__', CATS.map((c) => `| ${c.name} | \`/${c.path}/\` | ${counts[c.id] || 0} |`).join('\n')).replace('__VERSION__', VERSION));

  if (WARN.length) console.warn('OPTION WARNINGS:\n  ' + WARN.join('\n  '));
  console.log(`Built ${n} tools in ${CATS.length} categories ->`, OUT);
  console.log(CATS.map((c) => `${c.id}:${counts[c.id] || 0}`).join('  '));
  const kinds = {}; tools.forEach((t) => kinds[t.type] = (kinds[t.type] || 0) + 1); console.log('kinds', JSON.stringify(kinds));
  write(path.join(B, 'tools.json'), JSON.stringify(tools, null, 0));
}

if (process.argv[1] && process.argv[1].endsWith('build.mjs')) main();
