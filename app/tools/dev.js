// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Developer tools: encoders, decoders, IDs, regex, URLs, numbers */
DT.module('developer', 'dev', function (T, u, ui, DT) {
  var h = u.h;
  var L = function (s) { return u.lines(s); };
  var J = function (a) { return a.join('\n'); };

  /* ---------- Base64 & friends */
  T('base64', 'Base64 Encode / Decode', 'Encode text to Base64 or decode Base64 back to text (UTF-8 safe)', { type: 'text', feat: 1, kw: 'b64 encode decode atob btoa', alias: ['base64-string-converter'], opts: ['mode|Mode|g|enc|enc=Encode,dec=Decode', 'url|URL-safe alphabet|c|0', 'wrap|Wrap at 76 chars|c|0', 'lines|Each line separately|c|0'], fn: function (s, o) {
    function one(x) {
      if (o.mode === 'dec') return u.dec(u.unb64(x.trim()));
      var r = u.b64(x); if (o.url) r = r.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return o.wrap ? r.replace(/(.{76})/g, '$1\n').trim() : r;
    }
    return o.lines ? J(L(s).map(function (l) { return l ? one(l) : ''; })) : one(s);
  } });
  T('base64-decode', 'Base64 Decoder', 'Decode Base64 to text, an image preview or a downloadable file', { type: 'text', kw: 'b64 data uri decode file image', fn: function (s) {
    var m = /^data:([^;,]+)?(;base64)?,/.exec(s.trim()), mime = m ? m[1] : '';
    var bytes = u.unb64(m ? s.trim().slice(m[0].length) : s);
    var sig = u.hex(bytes.slice(0, 8));
    if (!mime) mime = /^89504e47/.test(sig) ? 'image/png' : /^ffd8ff/.test(sig) ? 'image/jpeg' : /^47494638/.test(sig) ? 'image/gif' : /^52494646/.test(sig) && u.dec(bytes.slice(8, 12)) === 'WEBP' ? 'image/webp' : /^25504446/.test(sig) ? 'application/pdf' : /^504b0304/.test(sig) ? 'application/zip' : '';
    var text = null; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) {}
    var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
    var res = { kv: [['Decoded size', u.bytes(bytes.length)], ['Detected type', mime || (text != null ? 'text/plain' : 'binary')]] };
    if (/^image\//.test(mime)) res.img = h('img', { src: URL.createObjectURL(blob), style: { maxWidth: '100%' } });
    if (mime && text == null || /^image|pdf|zip/.test(mime)) res.files = [{ name: 'decoded.' + u.mimeExt(mime), blob: blob }];
    if (text != null && !/^image|pdf|zip/.test(mime)) res.text = text;
    return res;
  } });
  T('file-to-base64', 'File to Base64', 'Convert any file to a Base64 string or data URI', { type: 'files', cat: 'files', auto: true, kw: 'data uri encode file', alias: ['base64-file-converter'], opts: ['uri|As data URI|c|1', 'wrap|Wrap at 76 chars|c|0'], fn: function (f, o) {
    return u.readBuf(f).then(function (b) { var s = u.b64(b); if (o.wrap) s = s.replace(/(.{76})/g, '$1\n'); if (o.uri) s = 'data:' + (f.type || 'application/octet-stream') + ';base64,' + s; return { kv: [['File', f.name], ['Size', u.bytes(f.size)], ['Base64 length', u.fmt(s.length, 0) + ' chars']], text: s }; });
  }, dl: 'base64.txt' });
  T('base32-encoder', 'Base32 Encode / Decode', 'RFC 4648 Base32 (and Crockford) encoding and decoding', { type: 'text', opts: ['mode|Mode|g|enc|enc=Encode,dec=Decode', 'alpha|Alphabet|s|rfc|rfc=RFC 4648,hex=Base32hex,crock=Crockford', 'pad|Padding|c|1'], fn: function (s, o) {
    var A = { rfc: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', hex: '0123456789ABCDEFGHIJKLMNOPQRSTUV', crock: '0123456789ABCDEFGHJKMNPQRSTVWXYZ' }[o.alpha];
    if (o.mode === 'enc') { var b = u.enc(s), out = '', bits = 0, val = 0; for (var i = 0; i < b.length; i++) { val = (val << 8) | b[i]; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += A[(val << (5 - bits)) & 31]; if (o.pad && o.alpha !== 'crock') while (out.length % 8) out += '='; return out; }
    var t = s.toUpperCase().replace(/[=\s-]/g, ''); if (o.alpha === 'crock') t = t.replace(/O/g, '0').replace(/[IL]/g, '1');
    var bytes = [], bt = 0, v = 0; for (var j = 0; j < t.length; j++) { var k = A.indexOf(t[j]); if (k < 0) throw new Error('Invalid Base32 character “' + t[j] + '”'); v = (v << 5) | k; bt += 5; if (bt >= 8) { bytes.push((v >>> (bt - 8)) & 255); bt -= 8; } }
    return u.dec(new Uint8Array(bytes));
  } });
  T('hex-encoder', 'Text to Hex', 'Encode text as hexadecimal bytes', { type: 'text', kw: 'hexadecimal bytes', opts: ['sep|Separator|s|space|none=None,space=Space,colon=Colon,0x=0x prefix,esc=\\x escape', 'up|Uppercase|c|0'], fn: function (s, o) { var b = Array.from(u.enc(s)).map(function (x) { var hx = u.pad(x.toString(16), 2); return o.up ? hx.toUpperCase() : hx; }); return { none: b.join(''), space: b.join(' '), colon: b.join(':'), '0x': b.map(function (x) { return '0x' + x; }).join(' '), esc: b.map(function (x) { return '\\x' + x; }).join('') }[o.sep]; } });
  T('hex-decoder', 'Hex to Text', 'Decode hexadecimal bytes back to text', { type: 'text', fn: function (s) { return u.dec(u.unhex(s.replace(/\\x/g, ''))); } });
  T('binary-converter', 'Text ↔ Binary', 'Convert text to binary (01001000…) and back', { type: 'text', kw: 'binary bits text', alias: ['text-to-binary'], opts: ['mode|Mode|g|enc|enc=Text → binary,dec=Binary → text'], fn: function (s, o) { if (o.mode === 'enc') return Array.from(u.enc(s)).map(function (b) { return u.pad(b.toString(2), 8); }).join(' '); var bits = s.replace(/[^01]/g, ''); var out = []; for (var i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.substr(i, 8), 2)); return u.dec(new Uint8Array(out)); } });
  T('ascii-converter', 'Text ↔ ASCII Codes', 'Convert characters to decimal character codes and back', { type: 'text', kw: 'char codes decimal', opts: ['mode|Mode|g|enc|enc=Text → codes,dec=Codes → text', 'sep|Separator|t| '], fn: function (s, o) { if (o.mode === 'enc') return Array.from(s).map(function (c) { return c.codePointAt(0); }).join(o.sep); return (s.match(/\d+/g) || []).map(function (n) { return String.fromCodePoint(+n); }).join(''); } });
  T('octal-converter', 'Text ↔ Octal', 'Convert text to octal byte values and back', { type: 'text', opts: ['mode|Mode|g|enc|enc=Text → octal,dec=Octal → text'], fn: function (s, o) { if (o.mode === 'enc') return Array.from(u.enc(s)).map(function (b) { return u.pad(b.toString(8), 3); }).join(' '); return u.dec(new Uint8Array((s.match(/[0-7]+/g) || []).map(function (n) { return parseInt(n, 8); }))); } });
  T('unicode-converter', 'Unicode Escape Converter', 'Convert text to \\u escapes, U+ notation, HTML entities or CSS escapes — and back', { type: 'text', kw: 'escape unescape unicode js', alias: ['text-to-unicode'], opts: ['mode|Mode|g|enc|enc=Escape,dec=Unescape', 'fmt|Format|s|js|js=\\uXXXX (JavaScript/JSON),es6=\\u{X} (ES6),u=U+XXXX,html=&#xXXXX;,dec=&#NNN;,css=\\XXXX (CSS),py=\\UXXXXXXXX (Python)', 'all|Escape ASCII too|c|0'], fn: function (s, o) {
    if (o.mode === 'dec') return s.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})|\\U([0-9a-f]{8})|U\+([0-9a-f]{4,6})|&#x([0-9a-f]+);|&#(\d+);/gi, function (m, a, b, c, d, e, f) { return String.fromCodePoint(parseInt(a || b || c || d || e, 16) || +f); }).replace(/\\([0-9a-f]{1,6}) ?/gi, function (m, a) { return String.fromCodePoint(parseInt(a, 16)); });
    return Array.from(s).map(function (ch) {
      var cp = ch.codePointAt(0); if (!o.all && cp < 128) return ch; var hx = cp.toString(16).toUpperCase();
      switch (o.fmt) {
        case 'js': return cp > 0xFFFF ? ch.split('').map(function (x) { return '\\u' + u.pad(x.charCodeAt(0).toString(16).toUpperCase(), 4); }).join('') : '\\u' + u.pad(hx, 4);
        case 'es6': return '\\u{' + hx + '}'; case 'u': return 'U+' + u.pad(hx, 4) + ' '; case 'html': return '&#x' + hx + ';'; case 'dec': return '&#' + cp + ';'; case 'css': return '\\' + hx + ' '; case 'py': return cp > 0xFFFF ? '\\U' + u.pad(hx, 8) : '\\u' + u.pad(hx, 4);
      }
    }).join('');
  } });
  T('code-point-converter', 'Code Point Converter', 'List every character with its code point, UTF-8 and UTF-16 encodings', { type: 'text', kw: 'unicode utf8 utf16', fn: function (s) {
    return { head: ['Char', 'Code point', 'Decimal', 'UTF-8', 'UTF-16', 'HTML'], table: Array.from(s).slice(0, 2000).map(function (c) { var cp = c.codePointAt(0); return [c === ' ' ? '␠' : c === '\n' ? '␊' : c, 'U+' + u.pad(cp.toString(16).toUpperCase(), 4), cp, u.hex(u.enc(c), ' ').toUpperCase(), c.split('').map(function (x) { return u.pad(x.charCodeAt(0).toString(16).toUpperCase(), 4); }).join(' '), '&#' + cp + ';']; }) };
  } });
  var GC = [['Lu', 'Uppercase letter'], ['Ll', 'Lowercase letter'], ['Lt', 'Titlecase letter'], ['Lm', 'Modifier letter'], ['Lo', 'Other letter'], ['Mn', 'Non-spacing mark'], ['Mc', 'Spacing mark'], ['Me', 'Enclosing mark'], ['Nd', 'Decimal digit'], ['Nl', 'Letter number'], ['No', 'Other number'], ['Pc', 'Connector punctuation'], ['Pd', 'Dash'], ['Ps', 'Open punctuation'], ['Pe', 'Close punctuation'], ['Pi', 'Initial quote'], ['Pf', 'Final quote'], ['Po', 'Other punctuation'], ['Sm', 'Math symbol'], ['Sc', 'Currency symbol'], ['Sk', 'Modifier symbol'], ['So', 'Other symbol'], ['Zs', 'Space separator'], ['Zl', 'Line separator'], ['Zp', 'Paragraph separator'], ['Cc', 'Control'], ['Cf', 'Format'], ['Co', 'Private use'], ['Cn', 'Unassigned']];
  var SCRIPTS = ['Latin', 'Greek', 'Cyrillic', 'Armenian', 'Hebrew', 'Arabic', 'Devanagari', 'Bengali', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Thai', 'Georgian', 'Hangul', 'Hiragana', 'Katakana', 'Han', 'Ethiopic', 'Common', 'Inherited'];
  var gcRe = GC.map(function (g) { try { return [new RegExp('^\\p{' + g[0] + '}$', 'u'), g[1] + ' (' + g[0] + ')']; } catch (e) { return null; } }).filter(Boolean);
  var scRe = SCRIPTS.map(function (n) { try { return [new RegExp('^\\p{Script=' + n + '}$', 'u'), n]; } catch (e) { return null; } }).filter(Boolean);
  T('unicode-inspector', 'Unicode Inspector', 'Inspect each character: category, script, code point and hidden look-alikes', { type: 'text', kw: 'homoglyph confusable character info', fn: function (s) {
    var chars = Array.from(s), mixed = new Set();
    var rows = chars.slice(0, 1000).map(function (c) {
      var cp = c.codePointAt(0), cat = (gcRe.filter(function (r) { return r[0].test(c); })[0] || [0, '—'])[1], sc = (scRe.filter(function (r) { return r[0].test(c); })[0] || [0, 'Other'])[1];
      if (/\p{L}/u.test(c)) mixed.add(sc);
      return [c.replace(/\s/, '␠'), 'U+' + u.pad(cp.toString(16).toUpperCase(), 4), cat, sc, u.hex(u.enc(c), ' ').toUpperCase()];
    });
    return { note: mixed.size > 1 ? 'Mixed scripts detected (' + Array.from(mixed).join(', ') + ') — possible look-alike (homoglyph) characters.' : chars.length + ' characters inspected.', head: ['Char', 'Code point', 'Category', 'Script', 'UTF-8'], table: rows };
  } });
  T('rot13', 'ROT13 / ROT47', 'Apply the ROT13 letter rotation (or ROT47, ROT5, Caesar shift)', { type: 'text', kw: 'caesar cipher rotate', opts: ['mode|Cipher|g|13|13=ROT13,47=ROT47,5=ROT5 (digits),c=Caesar', 'shift|Shift (Caesar)|n|3|-25,25,1|mode=c'], fn: function (s, o) {
    if (o.mode === '47') return s.replace(/[!-~]/g, function (c) { return String.fromCharCode(33 + ((c.charCodeAt(0) + 14) % 94)); });
    if (o.mode === '5') return s.replace(/\d/g, function (d) { return (+d + 5) % 10; });
    var k = o.mode === 'c' ? ((+o.shift % 26) + 26) % 26 : 13;
    return s.replace(/[a-z]/gi, function (c) { var b = c <= 'Z' ? 65 : 97; return String.fromCharCode(b + ((c.charCodeAt(0) - b + k) % 26)); });
  } });
  var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.' };
  var UNMORSE = {}; Object.keys(MORSE).forEach(function (k) { UNMORSE[MORSE[k]] = k; });
  T('morse-code', 'Morse Code Translator', 'Translate text to Morse code and back — and play it as sound', { type: 'text', feat: 0, kw: 'telegraph dots dashes', opts: ['mode|Mode|g|enc|enc=Text → Morse,dec=Morse → text', 'wpm|Playback speed (WPM)|n|18|5,40,1'], fn: function (s, o) {
    if (o.mode === 'dec') return s.trim().split(/\s*[\/|]\s*|\s{3,}/).map(function (w) { return w.split(/\s+/).map(function (c) { return UNMORSE[c.replace(/[–—]/g, '-').replace(/[·•]/g, '.')] || (c ? '?' : ''); }).join(''); }).join(' ');
    return s.toUpperCase().split(/\s+/).map(function (w) { return Array.from(w).map(function (c) { return MORSE[c] || ''; }).filter(Boolean).join(' '); }).join(' / ');
  }, init: function (ctx) {
    var play = ui.btn('Play sound', function () {
      var vals = ctx.tool; var morse = ctx.out.value || ''; if (!morse) return;
      var wpm = +(u.store.get('o:morse-code', {}).wpm || 18), unit = 1.2 / wpm, ac = new (window.AudioContext || window.webkitAudioContext)(), t = ac.currentTime + 0.1;
      var code = /^[.\-\s\/]+$/.test(morse) ? morse : ctx.inputs[0].value;
      code.split('').forEach(function (c) {
        if (c === '.' || c === '-') { var osc = ac.createOscillator(), g = ac.createGain(); osc.frequency.value = 650; osc.connect(g); g.connect(ac.destination); var d = c === '.' ? unit : unit * 3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.005); g.gain.setValueAtTime(0.5, t + d - 0.005); g.gain.linearRampToValueAtTime(0, t + d); osc.start(t); osc.stop(t + d + 0.01); t += d + unit; }
        else if (c === ' ') t += unit * 2; else if (c === '/') t += unit * 2;
      });
    }, 'sm', 'volume-2');
    u.$('.dt-pane-a', ctx.out.el).prepend(play);
  } });

  /* ---------- URL & HTML encoding */
  T('url-encoder', 'URL Encode', 'Percent-encode text for use in URLs and query strings', { type: 'text', kw: 'percent encode uri component', opts: ['mode|Encode as|g|comp|comp=Component (encodeURIComponent),uri=Full URL (encodeURI),form=Form (+ for spaces)', 'lines|Each line separately|c|0'], fn: function (s, o) { var f = function (x) { return o.mode === 'uri' ? encodeURI(x) : o.mode === 'form' ? encodeURIComponent(x).replace(/%20/g, '+') : encodeURIComponent(x); }; return o.lines ? J(L(s).map(f)) : f(s); } });
  T('url-decoder', 'URL Decode', 'Decode percent-encoded URLs and query strings', { type: 'text', kw: 'percent decode uri', opts: ['plus|Treat + as space|c|1', 'rec|Decode repeatedly (double-encoded)|c|0'], fn: function (s, o) { var dec = function (x) { if (o.plus) x = x.replace(/\+/g, ' '); try { return decodeURIComponent(x); } catch (e) { return x.replace(/%[0-9a-f]{2}/gi, function (m) { try { return decodeURIComponent(m); } catch (e2) { return m; } }); } }; var r = dec(s); if (o.rec) { var i = 0; while (/%[0-9a-f]{2}/i.test(r) && i++ < 5) r = dec(r); } return r; } });
  var ENT = { '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot', "'": '#39', '\u00A0': 'nbsp', '©': 'copy', '®': 'reg', '™': 'trade', '€': 'euro', '£': 'pound', '¥': 'yen', '¢': 'cent', '§': 'sect', '°': 'deg', '±': 'plusmn', '×': 'times', '÷': 'divide', '…': 'hellip', '–': 'ndash', '—': 'mdash', '‘': 'lsquo', '’': 'rsquo', '“': 'ldquo', '”': 'rdquo', '•': 'bull', '→': 'rarr', '←': 'larr', '↑': 'uarr', '↓': 'darr', '½': 'frac12', '¼': 'frac14', '¾': 'frac34' };
  T('html-entities', 'HTML Entity Encoder', 'Escape text into HTML entities (named, decimal or hex)', { type: 'text', kw: 'escape html special characters', opts: ['mode|Encode|s|basic|basic=Only & < > " \',named=Named where possible,all=All non-ASCII as numeric', 'fmt|Numeric format|g|hex|hex=Hex &#x..;,dec=Decimal &#..;'], fn: function (s, o) {
    return Array.from(s).map(function (c) {
      if ('&<>"\''.indexOf(c) >= 0) return '&' + ENT[c] + ';';
      if (o.mode === 'basic') return c;
      if (o.mode === 'named' && ENT[c]) return '&' + ENT[c] + ';';
      var cp = c.codePointAt(0); if (cp < 128) return c;
      return o.fmt === 'hex' ? '&#x' + cp.toString(16).toUpperCase() + ';' : '&#' + cp + ';';
    }).join('');
  } });
  T('html-decode', 'HTML Entity Decoder', 'Turn &amp;lt;, &amp;#39; and other HTML entities back into characters', { type: 'text', kw: 'unescape html entities', fn: function (s) { var t = document.createElement('textarea'); t.innerHTML = s; return t.value; } });

  /* ---------- hashing */
  function hmacMd5(key, msg) { var k = u.toU8(key); if (k.length > 64) k = u.unhex(u.md5(k)); var ip = new Uint8Array(64 + msg.length), op = new Uint8Array(80); for (var i = 0; i < 64; i++) { var b = k[i] || 0; ip[i] = b ^ 0x36; op[i] = b ^ 0x5c; } ip.set(msg, 64); op.set(u.unhex(u.md5(ip)), 64); return u.md5(op); }
  T('hash-generator', 'Hash Generator', 'MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC32 hashes of any text', { type: 'text', feat: 1, kw: 'md5 sha1 sha256 sha512 checksum digest', alias: ['hash-text'], opts: ['fmt|Output|g|hex|hex=Hex,HEX=HEX,b64=Base64'], fn: function (s, o) {
    var b = u.enc(s), f = function (hx) { return o.fmt === 'HEX' ? hx.toUpperCase() : o.fmt === 'b64' ? u.b64(u.unhex(hx)) : hx; };
    return Promise.all(['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map(function (a) { return u.sha(a, b); })).then(function (r) {
      return { kv: [['MD5', f(u.md5(b))], ['SHA-1', f(r[0])], ['SHA-256', f(r[1])], ['SHA-384', f(r[2])], ['SHA-512', f(r[3])], ['CRC32', f(u.pad(u.crc32(b).toString(16), 8))]] };
    });
  }, allowEmpty: true });
  T('hmac-generator', 'HMAC Generator', 'Create HMAC signatures with SHA-1, SHA-256, SHA-384, SHA-512 or MD5', { type: 'text', cat: 'security', kw: 'hmac signature webhook', opts: ['key|Secret key|t|', 'kenc|Key encoding|g|utf8|utf8=Text,hex=Hex,b64=Base64', 'fmt|Output|g|hex|hex=Hex,b64=Base64'], fn: function (s, o) {
    var key = o.kenc === 'hex' ? u.unhex(o.key) : o.kenc === 'b64' ? u.unb64(o.key) : u.enc(o.key), msg = u.enc(s);
    var f = function (b) { return o.fmt === 'b64' ? u.b64(b) : u.hex(b); };
    if (!key.length) return { note: 'Enter a secret key above.' };
    return Promise.all(['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map(function (a) { return u.hmac(a, key, msg); })).then(function (r) { return { kv: [['HMAC-SHA256', f(r[1])], ['HMAC-SHA512', f(r[3])], ['HMAC-SHA384', f(r[2])], ['HMAC-SHA1', f(r[0])], ['HMAC-MD5', f(u.unhex(hmacMd5(key, msg)))]] }; });
  }, allowEmpty: true });

  /* ---------- JWT */
  function b64urlJson(p) { return JSON.parse(u.dec(u.unb64(p))); }
  function tsNote(k, v) { return /^(exp|iat|nbf|auth_time|updated_at)$/.test(k) && typeof v === 'number' ? v + '  (' + new Date(v * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC') + ')' : typeof v === 'object' ? JSON.stringify(v) : String(v); }
  T('jwt-decoder', 'JWT Decoder', 'Decode JSON Web Token headers and claims, check expiry and verify HMAC signatures', { type: 'text', feat: 1, kw: 'json web token bearer decode verify', alias: ['jwt-parser'], opts: ['secret|Secret to verify HS256/384/512 (optional)|t|'], fn: function (s, o) {
    var t = s.trim().replace(/^Bearer\s+/i, ''), p = t.split('.');
    if (p.length < 2) throw new Error('A JWT has three parts separated by dots.');
    var hd = b64urlJson(p[0]), pl = b64urlJson(p[1]), now = Date.now() / 1000;
    var status = pl.exp ? (pl.exp < now ? 'Expired ' + rel(now - pl.exp) + ' ago' : 'Valid for ' + rel(pl.exp - now)) : 'No expiry (exp) claim';
    var res = { kv: ['Header'].concat(Object.keys(hd).map(function (k) { return [k, String(hd[k])]; }), ['Payload'], Object.keys(pl).map(function (k) { return [k, tsNote(k, pl[k])]; }), ['Status'], [['Expiry', status], ['Signature', p[2] ? p[2].slice(0, 24) + '…' : '(none)']]), text: JSON.stringify({ header: hd, payload: pl }, null, 2) };
    if (o.secret && /^HS(256|384|512)$/.test(hd.alg)) {
      return u.hmac('SHA-' + hd.alg.slice(2), o.secret, p[0] + '.' + p[1]).then(function (sig) { var ok = u.b64(sig).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === p[2]; res.note = ok ? '✓ Signature verified with this secret.' : '✗ Signature does NOT match this secret.'; return res; });
    }
    return res;
  }, sample: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c' });
  function rel(sec) { sec = Math.abs(sec); var d = Math.floor(sec / 86400), hr = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60); return (d ? d + 'd ' : '') + (hr ? hr + 'h ' : '') + m + 'm'; }
  T('jwt-generator', 'JWT Generator', 'Create and sign JSON Web Tokens with HS256, HS384 or HS512', { type: 'text', kw: 'json web token sign create', in: 'Payload (JSON)', opts: ['alg|Algorithm|g|HS256|HS256,HS384,HS512', 'secret|Secret|t|your-256-bit-secret', 'iat|Add iat (issued at)|c|1', 'exp|Expires in (minutes, 0 = never)|n|60|0,525600,1'], fn: function (s, o) {
    var pl = JSON.parse(s || '{}'), now = Math.floor(Date.now() / 1000);
    if (o.iat) pl.iat = now; if (+o.exp) pl.exp = now + o.exp * 60;
    var enc = function (x) { return u.b64(JSON.stringify(x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    var head = enc({ alg: o.alg, typ: 'JWT' }) + '.' + enc(pl);
    return u.hmac('SHA-' + o.alg.slice(2), o.secret, head).then(function (sig) { return head + '.' + u.b64(sig).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); });
  }, sample: '{\n  "sub": "1234567890",\n  "name": "Ada Lovelace",\n  "role": "admin"\n}' });

  /* ---------- IDs */
  function uuidV7() { var b = u.randBytes(16), t = Date.now(); for (var i = 5; i >= 0; i--) { b[i] = t % 256; t = Math.floor(t / 256); } b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80; return fmtUuid(b); }
  function fmtUuid(b) { var x = u.hex(b); return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20); }
  var NS = { dns: '6ba7b810-9dad-11d1-80b4-00c04fd430c8', url: '6ba7b811-9dad-11d1-80b4-00c04fd430c8', oid: '6ba7b812-9dad-11d1-80b4-00c04fd430c8', x500: '6ba7b814-9dad-11d1-80b4-00c04fd430c8' };
  function uuidName(ver, ns, name) {
    var nsb = u.unhex(ns.replace(/-/g, '')), nb = u.enc(name), all = new Uint8Array(16 + nb.length); all.set(nsb); all.set(nb, 16);
    var p = ver === 3 ? Promise.resolve(u.md5(all)) : u.sha('SHA-1', all);
    return p.then(function (hx) { var b = u.unhex(hx).slice(0, 16); b[6] = (b[6] & 0x0f) | (ver << 4); b[8] = (b[8] & 0x3f) | 0x80; return fmtUuid(b); });
  }
  T('uuid-generator', 'UUID Generator', 'Generate UUID v4 (random), v7 (time-ordered), v1, v5/v3 (name-based) and nil UUIDs', { type: 'gen', feat: 1, kw: 'guid unique id', opts: ['v|Version|s|4|4=v4 random,7=v7 time-ordered,1=v1 time-based,5=v5 name (SHA-1),3=v3 name (MD5),nil=Nil,max=Max', 'n|How many|n|5|1,1000,1|v=4/7/1', 'ns|Namespace|s|dns|dns=DNS,url=URL,oid=OID,x500=X.500|v=5/3', 'name|Name|t|dartbrowser.com|v=5/3', 'up|Uppercase|c|0', 'hy|Hyphens|c|1', 'br|Braces {…}|c|0'], fn: function (o) {
    var fmt = function (x) { if (!o.hy) x = x.replace(/-/g, ''); if (o.up) x = x.toUpperCase(); return o.br ? '{' + x + '}' : x; };
    if (o.v === 'nil') return fmt('00000000-0000-0000-0000-000000000000');
    if (o.v === 'max') return fmt('ffffffff-ffff-ffff-ffff-ffffffffffff');
    if (o.v === '5' || o.v === '3') return uuidName(+o.v, NS[o.ns], o.name).then(fmt);
    var n = Math.min(1000, Math.max(1, +o.n || 1)), out = [];
    for (var i = 0; i < n; i++) out.push(fmt(o.v === '7' ? uuidV7() : o.v === '1' ? uuidV1() : u.uuid()));
    return J(out);
  } });
  var v1seq = u.rand(16384);
  function uuidV1() { var t = BigInt(Date.now()) * 10000n + 122192928000000000n, tl = Number(t & 0xffffffffn), tm = Number((t >> 32n) & 0xffffn), th = Number((t >> 48n) & 0x0fffn) | 0x1000; v1seq = (v1seq + 1) & 0x3fff; var node = u.randBytes(6); node[0] |= 1; return u.pad(tl.toString(16), 8) + '-' + u.pad(tm.toString(16), 4) + '-' + u.pad(th.toString(16), 4) + '-' + u.pad(((v1seq & 0x3fff) | 0x8000).toString(16), 4) + '-' + u.hex(node); }
  T('uuid-validator', 'UUID Validator', 'Check whether a UUID is valid and read its version, variant and timestamp', { type: 'text', kw: 'guid parse decode', fn: function (s) {
    return { table: L(s).filter(function (x) { return x.trim(); }).map(function (x) {
      var c = x.trim().replace(/[{}]/g, ''), ok = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(c);
      if (!ok) return [x, '✗ invalid', '', '', ''];
      var hx = c.replace(/-/g, ''), v = parseInt(hx[12], 16), vr = parseInt(hx[16], 16), ts = '';
      if (v === 7) ts = new Date(parseInt(hx.slice(0, 12), 16)).toISOString();
      if (v === 1) { var t = (BigInt('0x' + hx.slice(13, 16)) << 48n) | (BigInt('0x' + hx.slice(8, 12)) << 32n) | BigInt('0x' + hx.slice(0, 8)); ts = new Date(Number((t - 122192928000000000n) / 10000n)).toISOString(); }
      return [x, '✓ valid', 'v' + v, vr >= 8 && vr <= 11 ? 'RFC 4122' : vr < 8 ? 'NCS' : 'Microsoft', ts];
    }), head: ['Input', 'Valid', 'Version', 'Variant', 'Timestamp'] };
  } });
  var CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  T('ulid-generator', 'ULID Generator', 'Generate sortable ULIDs (Universally Unique Lexicographically Sortable IDs)', { type: 'gen', kw: 'sortable unique id', opts: ['n|How many|n|5|1,1000,1', 'low|Lowercase|c|0'], fn: function (o) {
    var out = [];
    for (var k = 0; k < Math.min(1000, +o.n || 1); k++) { var t = Date.now(), s = ''; for (var i = 9; i >= 0; i--) { s = CROCK[t % 32] + s; t = Math.floor(t / 32); } var r = u.randBytes(16); for (var j = 0; j < 16; j++) s += CROCK[r[j] % 32]; out.push(o.low ? s.toLowerCase() : s); }
    return J(out);
  } });
  T('nanoid-generator', 'Nano ID Generator', 'Generate compact, URL-friendly unique IDs with your own alphabet and length', { type: 'gen', kw: 'nanoid short id', opts: ['size|Length|n|21|2,256,1', 'n|How many|n|5|1,1000,1', 'alpha|Alphabet|s|url|url=URL-safe (A-Za-z0-9_-),alnum=Alphanumeric,lower=Lowercase + digits,hex=Hex,num=Numbers,nolook=No look-alikes,custom=Custom', 'custom|Custom alphabet|t|abcdef123456|alpha=custom'], fn: function (o) {
    var A = { url: 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict', alnum: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', lower: 'abcdefghijklmnopqrstuvwxyz0123456789', hex: '0123456789abcdef', num: '0123456789', nolook: '346789ABCDEFGHJKLMNPQRTUVWXYabcdefghijkmnpqrtwxyz', custom: o.custom }[o.alpha] || 'ab';
    return J(Array.from({ length: Math.min(1000, +o.n || 1) }, function () { var s = ''; for (var i = 0; i < (+o.size || 21); i++) s += A[u.rand(A.length)]; return s; }));
  } });
  T('random-string', 'Random String Generator', 'Generate random strings and tokens from any character set', { type: 'gen', feat: 1, kw: 'token random characters api key', alias: ['token-generator'], opts: ['len|Length|n|32|1,4096,1', 'n|How many|n|5|1,1000,1', 'upper|A–Z|c|1', 'lower|a–z|c|1', 'num|0–9|c|1', 'sym|Symbols|c|0', 'nolook|Avoid look-alikes (0 O l 1 I)|c|0', 'extra|Extra characters|t|'], fn: function (o) {
    var cs = (o.upper ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '') + (o.lower ? 'abcdefghijklmnopqrstuvwxyz' : '') + (o.num ? '0123456789' : '') + (o.sym ? '!@#$%^&*()-_=+[]{};:,.<>?/~' : '') + o.extra;
    if (o.nolook) cs = cs.replace(/[0Ol1I|]/g, '');
    cs = Array.from(new Set(Array.from(cs)));
    if (!cs.length) throw new Error('Pick at least one character set.');
    return J(Array.from({ length: Math.min(1000, +o.n || 1) }, function () { var s = ''; for (var i = 0; i < Math.min(4096, +o.len || 1); i++) s += cs[u.rand(cs.length)]; return s; }));
  } });
  T('random-port-generator', 'Random Port Generator', 'Pick random unprivileged TCP/UDP port numbers', { type: 'gen', opts: ['n|How many|n|5|1,100,1', 'lo|From|n|1024|1,65535,1', 'hi|To|n|65535|1,65535,1'], fn: function (o) { return J(Array.from({ length: +o.n || 1 }, function () { return u.randInt(+o.lo || 1024, +o.hi || 65535); })); } });

  /* ---------- Number bases */
  T('number-base-converter', 'Number Base Converter', 'Convert numbers between binary, octal, decimal, hex and any base up to 36 (BigInt-safe)', { type: 'text', feat: 1, kw: 'binary octal hex decimal radix', alias: ['base-converter'], opts: ['from|Input base|s|10|2=Binary (2),8=Octal (8),10=Decimal (10),16=Hex (16),36=Base 36,custom=Other', 'cb|Custom base|n|7|2,36,1|from=custom', 'to|Also show base|n|3|2,36,1'], fn: function (s, o) {
    var base = o.from === 'custom' ? +o.cb : +o.from;
    var rows = [];
    L(s).filter(function (x) { return x.trim(); }).forEach(function (line) {
      var t = line.trim().toLowerCase().replace(/[_\s,]/g, ''), neg = t[0] === '-'; if (neg) t = t.slice(1);
      t = t.replace(/^0[xbo]/, '');
      var v = 0n, B = BigInt(base);
      for (var i = 0; i < t.length; i++) { var d = parseInt(t[i], 36); if (isNaN(d) || d >= base) throw new Error('“' + t[i] + '” is not a valid digit in base ' + base); v = v * B + BigInt(d); }
      if (neg) v = -v;
      rows.push(line.trim(), ['Binary', v.toString(2)], ['Octal', v.toString(8)], ['Decimal', v.toString(10)], ['Hexadecimal', v.toString(16).toUpperCase()], ['Base 36', v.toString(36)], ['Base ' + o.to, v.toString(+o.to || 3)]);
    });
    return { kv: rows };
  } });
  T('roman-numerals', 'Roman Numeral Converter', 'Convert numbers to Roman numerals and back (1–3,999,999)', { type: 'text', cat: 'utilities', kw: 'roman numbers', alias: ['roman-numeral-converter'], fn: function (s) {
    var M = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    return J(L(s).map(function (l) {
      l = l.trim(); if (!l) return '';
      if (/^\d+$/.test(l)) { var n = +l; if (n < 1 || n > 3999999) return l + ' → out of range'; var big = Math.floor(n / 1000), r = ''; if (n >= 4000) { var b = ''; var x = big; M.forEach(function (m) { while (x >= m[0]) { b += m[1]; x -= m[0]; } }); r = b.split('').map(function (c) { return c + '\u0305'; }).join(''); n %= 1000; } M.forEach(function (m) { while (n >= m[0]) { r += m[1]; n -= m[0]; } }); return l + ' → ' + r; }
      var R = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }, t = l.toUpperCase(), sum = 0;
      if (!/^[IVXLCDM]+$/.test(t)) return l + ' → not a Roman numeral';
      for (var i = 0; i < t.length; i++) { var a = R[t[i]], b2 = R[t[i + 1]] || 0; sum += a < b2 ? -a : a; }
      return l + ' → ' + sum;
    }));
  }, sample: '2026\nMCMLXXXIV\n49' });

  /* ---------- Regex */
  T('regex-tester', 'Regex Tester', 'Test regular expressions live with highlighted matches, groups and replace preview', { type: 'custom', feat: 1, kw: 'regular expression regexp match test', mount: function (el) {
    var st = u.store.get('regex', { p: '\\b(\\w+)@(\\w+)\\.com\\b', f: 'gi', t: 'Contact ada@example.com or grace@navy.com — not bob@site.org.', r: '$1 at $2' });
    var pat = h('input', { type: 'text', value: st.p, spellcheck: 'false', class: 'mono', style: { fontFamily: 'var(--mono)' } });
    var flags = h('input', { type: 'text', value: st.f, spellcheck: 'false', style: { width: '90px', fontFamily: 'var(--mono)' } });
    var txt = ui.ta({ rows: 10, value: st.t }), rep = h('input', { type: 'text', value: st.r, spellcheck: 'false', style: { fontFamily: 'var(--mono)' } });
    var hl = h('div', { class: 'dt-pre', style: { minHeight: '120px' } }), info = h('div', { class: 'dt-muted' }), tbl = h('div'), repOut = h('div', { class: 'dt-pre' });
    function go() {
      u.store.set('regex', { p: pat.value, f: flags.value, t: txt.value, r: rep.value });
      var re; try { re = new RegExp(pat.value, flags.value.replace(/[^dgimsuyv]/g, '')); } catch (e) { info.innerHTML = ''; info.appendChild(h('span', { class: 'dt-chip err' }, e.message)); hl.textContent = txt.value; tbl.innerHTML = ''; repOut.textContent = ''; return; }
      var s = txt.value, matches = [], m, g = re.global || re.sticky;
      if (pat.value === '') { hl.textContent = s; info.textContent = ''; tbl.innerHTML = ''; repOut.textContent = s; return; }
      if (g) { re.lastIndex = 0; while ((m = re.exec(s)) && matches.length < 5000) { matches.push(m); if (m[0] === '') re.lastIndex++; } } else if ((m = re.exec(s))) matches.push(m);
      var out = '', last = 0;
      matches.forEach(function (x, i) { out += u.esc(s.slice(last, x.index)) + '<mark class="dt-hl' + (i % 2 ? ' alt' : '') + '">' + u.esc(x[0]) + '</mark>'; last = x.index + x[0].length; });
      hl.innerHTML = out + u.esc(s.slice(last));
      info.innerHTML = ''; info.appendChild(h('span', { class: 'dt-chip ' + (matches.length ? 'ok' : '') }, matches.length + ' match' + (matches.length === 1 ? '' : 'es')));
      tbl.innerHTML = '';
      if (matches.length) tbl.appendChild(ui.table(['#', 'Match', 'Index'].concat(Array.from({ length: matches[0].length - 1 }, function (_, i) { return 'Group ' + (i + 1); })).concat(matches[0].groups ? Object.keys(matches[0].groups).map(function (k) { return '‹' + k + '›'; }) : []),
        matches.map(function (x, i) { return [i + 1, x[0], x.index].concat(x.slice(1).map(function (v) { return v == null ? '—' : v; })).concat(x.groups ? Object.values(x.groups) : []); }), 500));
      try { repOut.textContent = s.replace(re, rep.value); } catch (e) { repOut.textContent = e.message; }
    }
    [pat, flags, rep].forEach(function (x) { x.addEventListener('input', u.debounce(go, 80)); }); txt.addEventListener('input', u.debounce(go, 80));
    u.add(el, [h('div', { class: 'dt-opts', style: { marginBottom: '12px' } }, h('div', { class: 'dt-opt', style: { flex: 1 } }, h('label', null, 'Pattern  /…/'), pat), h('div', { class: 'dt-opt', style: { minWidth: 0 } }, h('label', null, 'Flags'), flags), info),
      h('div', { class: 'dt-split' }, h('div', { class: 'dt-pane' }, h('div', { class: 'dt-pane-h' }, h('span', { class: 'dt-pane-t' }, 'Test text')), txt), h('div', { class: 'dt-pane' }, h('div', { class: 'dt-pane-h' }, h('span', { class: 'dt-pane-t' }, 'Matches')), h('div', { style: { padding: '12px' } }, hl))),
      h('h3', { style: { margin: '20px 0 8px', fontSize: '15px' } }, 'Match details'), tbl,
      h('div', { class: 'dt-opts', style: { margin: '20px 0 8px' } }, h('div', { class: 'dt-opt', style: { flex: 1 } }, h('label', null, 'Replace with ($1, $<name>, $&)'), rep)), repOut,
      h('p', { class: 'dt-note' }, 'Flags: g global · i ignore case · m multiline · s dotAll · u unicode · y sticky · d indices. Uses your browser’s JavaScript regex engine.')]);
    go();
  } });
  var RX = [['Email address', '^[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+$'], ['URL (http/https)', '^https?:\\/\\/[\\w.-]+(?:\\.[\\w.-]+)+[\\w\\-._~:/?#[\\]@!$&\'()*+,;=%]*$'], ['Domain name', '^(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\\.[A-Za-z0-9-]{1,63})*\\.[A-Za-z]{2,}$'], ['IPv4 address', '^((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)$'], ['IPv6 address (simplified)', '^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|::([0-9a-fA-F]{1,4}:){0,6}[0-9a-fA-F]{1,4})$'], ['MAC address', '^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$'],
    ['Date YYYY-MM-DD', '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'], ['Date DD/MM/YYYY', '^(0[1-9]|[12]\\d|3[01])\\/(0[1-9]|1[0-2])\\/\\d{4}$'], ['Time HH:MM (24h)', '^([01]\\d|2[0-3]):[0-5]\\d$'], ['ISO 8601 datetime', '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2}(\\.\\d+)?)?(Z|[+-]\\d{2}:?\\d{2})?$'], ['Hex colour', '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$'], ['UUID', '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'],
    ['Slug', '^[a-z0-9]+(?:-[a-z0-9]+)*$'], ['Username (3–16, letters/digits/_/-)', '^[A-Za-z0-9_-]{3,16}$'], ['Strong password (8+, upper, lower, digit, symbol)', '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^\\w\\s]).{8,}$'], ['Integer', '^-?\\d+$'], ['Decimal number', '^-?\\d*\\.?\\d+$'], ['Number with thousands separators', '^\\d{1,3}(,\\d{3})*(\\.\\d+)?$'],
    ['US ZIP code', '^\\d{5}(-\\d{4})?$'], ['UK postcode', '^[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}$'], ['Indian PIN code', '^[1-9]\\d{5}$'], ['E.164 phone number', '^\\+[1-9]\\d{1,14}$'], ['Credit card (digits only)', '^\\d{13,19}$'], ['Semantic version', '^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-[\\da-z-]+(?:\\.[\\da-z-]+)*)?(?:\\+[\\da-z-]+(?:\\.[\\da-z-]+)*)?$'],
    ['HTML tag', '<\\/?([a-z][a-z0-9]*)\\b[^>]*>'], ['HTML comment', '<!--[\\s\\S]*?-->'], ['Markdown link', '\\[([^\\]]+)\\]\\(([^)]+)\\)'], ['Hashtag', '#[\\p{L}\\p{N}_]+'], ['Mention', '@[A-Za-z0-9_]+'], ['Leading/trailing whitespace', '^\\s+|\\s+$'], ['Multiple spaces', ' {2,}'], ['Empty line', '^\\s*$'], ['Duplicate word', '\\b(\\w+)\\s+\\1\\b'], ['Base64 string', '^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$'], ['JWT', '^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*$'], ['File extension', '\\.([A-Za-z0-9]+)$'], ['Windows path', '^[A-Za-z]:\\\\(?:[^\\\\/:*?"<>|\\r\\n]+\\\\)*[^\\\\/:*?"<>|\\r\\n]*$'], ['Unix path', '^(\\/[^\\/\\0]+)+\\/?$']];
  T('regex-library', 'Regex Library', 'Copy-ready regular expressions for emails, URLs, dates, IPs, passwords and more', { type: 'ref', kw: 'regex cheat sheet patterns', alias: ['regex-memo'], head: ['Pattern (click to copy)', 'Use for'], rows: RX.map(function (r) { return [r[1], r[0]]; }) });
  T('regex-escape', 'Regex Escape', 'Escape special characters so text can be used literally in a regex', { type: 'text', fn: function (s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); } });
  T('regex-splitter', 'Regex Splitter', 'Split text into pieces using a regular expression', { type: 'text', opts: ['re|Split on (regex)|t|[,;]\\s*', 'flags|Flags|t|g', 'trim|Trim pieces|c|1', 'skip|Skip empty|c|1'], fn: function (s, o) { var p = s.split(new RegExp(o.re, o.flags.replace(/g/g, ''))); if (o.trim) p = p.map(function (x) { return x == null ? '' : x.trim(); }); if (o.skip) p = p.filter(Boolean); return { note: p.length + ' pieces', text: J(p) }; } });
  T('regex-match-extractor', 'Regex Match Extractor', 'Extract every regex match (or a capture group) from text', { type: 'text', opts: ['re|Pattern|t|\\d+', 'flags|Flags|t|gi', 'grp|Capture group (0 = whole match)|n|0|0,20,1', 'uniq|Unique|c|0'], fn: function (s, o) { var re = new RegExp(o.re, o.flags.indexOf('g') < 0 ? o.flags + 'g' : o.flags), out = []; Array.from(s.matchAll(re)).forEach(function (m) { if (m[+o.grp] != null) out.push(m[+o.grp]); }); if (o.uniq) out = Array.from(new Set(out)); return { note: out.length + ' matches', text: J(out) }; } });

  /* ---------- Slugs & misc string tools */
  function slugify(s, sep, low) { s = s.normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/œ/g, 'oe').replace(/&/g, ' and '); s = s.replace(/[^A-Za-z0-9]+/g, sep).replace(new RegExp('^' + sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '+|' + sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '+$', 'g'), ''); return low ? s.toLowerCase() : s; }
  T('slug-generator', 'Slug Generator', 'Turn titles into clean, URL-safe slugs', { type: 'text', kw: 'slugify url permalink seo', alias: ['slugify-string'], opts: ['sep|Separator|g|-|-=Hyphen,_=Underscore,.=Dot', 'low|Lowercase|c|1', 'max|Max length (0 = none)|n|0|0,200,1', 'stop|Remove stop words (a, the, of…)|c|0'], fn: function (s, o) { return J(L(s).map(function (l) { if (o.stop) l = l.replace(/\b(a|an|the|of|and|or|in|on|at|to|for|with|is)\b/gi, ' '); var r = slugify(l, o.sep, o.low); if (+o.max) r = r.slice(0, +o.max).replace(/[-_.]+$/, ''); return r; })); } });
  T('email-normalizer', 'Email Normalizer', 'Normalize email addresses: lowercase, strip +tags and Gmail dots to spot duplicates', { type: 'text', kw: 'gmail plus alias dedupe', opts: ['plus|Remove +tags|c|1', 'dots|Remove dots for Gmail|c|1', 'dedupe|Remove duplicates|c|1'], fn: function (s, o) {
    var out = L(s).map(function (l) { var e = l.trim().toLowerCase(); var m = /^([^@\s]+)@([^@\s]+)$/.exec(e); if (!m) return e; var user = m[1], dom = m[2]; if (dom === 'googlemail.com') dom = 'gmail.com'; if (o.plus) user = user.replace(/\+.*$/, ''); if (o.dots && dom === 'gmail.com') user = user.replace(/\./g, ''); return user + '@' + dom; }).filter(Boolean);
    return J(o.dedupe ? Array.from(new Set(out)) : out);
  } });
});
