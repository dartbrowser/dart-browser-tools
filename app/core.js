// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/*! Dart Browser Tools · core · runs entirely in your browser */
(function () {
  'use strict';
  var DT = (window.DT = window.DT || {});
  DT.version = '31.5';
  DT.USERS = '100k+';          /* shown above the home heading — keep in line with your analytics */
  DT.LAUNCH = 'Q1 2027';       /* full Dart Browser launch */
  DT.REPO = 'https://github.com/dartbrowser/dart-browser-tools';
  DT.DARTBOX = 'https://github.com/dartbrowser/dartbox';   /* DartBox: disposable computers for AI agents */
  var me = document.currentScript;
  DT.base = (me && me.src ? me.src : location.href).replace(/app\/core\.js.*$/, '');
  DT.file = location.protocol === 'file:';
  /* Chrome blocks @font-face from file:// — load the same fonts as data URLs instead */
  if (DT.file) { var fs0 = document.createElement('script'); fs0.src = DT.base + 'app/fonts-local.js'; fs0.async = true; document.head.appendChild(fs0); }
  DT.impl = DT.impl || {};
  DT.loaded = {};

  /* ===================================================================== utils */
  var u = (DT.u = {});
  u.$ = function (s, r) { return (r || document).querySelector(s); };
  u.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  u.h = function (tag, props) {
    var el = document.createElement(tag), k, v;
    if (props) for (k in props) {
      v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') { for (var sk in v) { if (sk.slice(0, 2) === '--') el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'multiple' || k === 'readOnly') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  };
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  u.add = add;
  u.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  u.debounce = function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms == null ? 150 : ms); }; };
  u.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  u.clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  u.round = function (n, d) { var p = Math.pow(10, d == null ? 2 : d); return Math.round(n * p) / p; };
  u.fmt = function (n, d) {
    if (n == null || n === '' || isNaN(n)) return '—';
    if (!isFinite(n)) return n > 0 ? '∞' : '−∞';
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: d == null ? 2 : d, minimumFractionDigits: 0 });
  };
  u.money = function (n, cur) {
    if (n == null || isNaN(n)) return '—';
    try { return Number(n).toLocaleString('en-US', { style: 'currency', currency: cur || 'USD' }); } catch (e) { return (cur || '$') + ' ' + u.fmt(n, 2); }
  };
  u.bytes = function (n, d) {
    if (n == null || isNaN(n)) return '—';
    var s = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0; n = +n;
    while (Math.abs(n) >= 1024 && i < s.length - 1) { n /= 1024; i++; }
    return (i ? n.toFixed(d == null ? (n < 10 ? 2 : 1) : d) : n) + ' ' + s[i];
  };
  u.pad = function (n, w, c) { n = String(n); while (n.length < (w || 2)) n = (c || '0') + n; return n; };
  u.uid = function () { return Math.random().toString(36).slice(2, 9); };
  u.store = {
    get: function (k, d) { try { var v = localStorage.getItem('dt:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('dt:' + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('dt:' + k); } catch (e) {} }
  };
  u.baseName = function (n) { return String(n || 'file').replace(/\.[^.\/]+$/, ''); };
  u.ext = function (n) { var m = /\.([^.\/]+)$/.exec(n || ''); return m ? m[1].toLowerCase() : ''; };

  /* bytes / text */
  u.enc = function (s) { return new TextEncoder().encode(s); };
  u.dec = function (b, label) { return new TextDecoder(label || 'utf-8').decode(b); };
  u.toU8 = function (x) { return typeof x === 'string' ? u.enc(x) : x instanceof Uint8Array ? x : new Uint8Array(x); };
  u.b64 = function (x) {
    var b = u.toU8(x), s = '', i, CH = 0x8000;
    for (i = 0; i < b.length; i += CH) s += String.fromCharCode.apply(null, b.subarray(i, i + CH));
    return btoa(s);
  };
  u.unb64 = function (s) {
    s = String(s).replace(/[\s]/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  u.hex = function (x, sep) { return Array.prototype.map.call(u.toU8(x), function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(sep || ''); };
  u.unhex = function (s) {
    s = String(s).replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '');
    if (s.length % 2) s = '0' + s;
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  };
  u.randBytes = function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
  u.rand = function (n) { // uniform int in [0,n)
    if (n <= 1) return 0;
    if (n > 4294967296) { var b = new Uint32Array(2); crypto.getRandomValues(b); return Math.floor(((b[0] >>> 5) * 67108864 + (b[1] >>> 6)) / 9007199254740992 * n); }
    var max = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= max);
    return a[0] % n;
  };
  u.randInt = function (lo, hi) { return lo + u.rand(hi - lo + 1); };
  u.pick = function (arr) { return arr[u.rand(arr.length)]; };
  u.shuffle = function (arr) { arr = arr.slice(); for (var i = arr.length - 1; i > 0; i--) { var j = u.rand(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
  u.uuid = function () { return crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = u.rand(16); return (c === 'x' ? r : (r & 3) | 8).toString(16); }); };

  /* hashing */
  u.sha = function (alg, data) { return crypto.subtle.digest(alg, u.toU8(data)).then(function (b) { return u.hex(new Uint8Array(b)); }); };
  u.md5 = function (data) {
    var b = u.toU8(data), n = b.length, words = ((n + 8) >>> 6) + 1, x = new Int32Array(words * 16), i;
    for (i = 0; i < n; i++) x[i >> 2] |= b[i] << ((i % 4) * 8);
    x[n >> 2] |= 0x80 << ((n % 4) * 8);
    x[words * 16 - 2] = (n * 8) >>> 0; x[words * 16 - 1] = Math.floor(n / 536870912);
    var a = 1732584193, bb = -271733879, c = -1732584194, d = 271733878;
    var K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    for (i = 0; i < 64; i++) K[i] = (Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
    for (var o = 0; o < x.length; o += 16) {
      var A = a, B = bb, C = c, D = d;
      for (i = 0; i < 64; i++) {
        var f, g, r = i >> 4;
        if (r === 0) { f = (B & C) | (~B & D); g = i; }
        else if (r === 1) { f = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (r === 2) { f = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { f = C ^ (B | ~D); g = (7 * i) % 16; }
        var t = D; D = C; C = B;
        var s = S[r * 4 + (i % 4)], sum = (A + f + K[i] + x[o + g]) | 0;
        B = (B + ((sum << s) | (sum >>> (32 - s)))) | 0; A = t;
      }
      a = (a + A) | 0; bb = (bb + B) | 0; c = (c + C) | 0; d = (d + D) | 0;
    }
    return [a, bb, c, d].map(function (v) { var h = ''; for (var j = 0; j < 4; j++) h += u.pad(((v >>> (j * 8)) & 255).toString(16), 2); return h; }).join('');
  };
  var CRC;
  u.crc32 = function (data) {
    if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var b = u.toU8(data), crc = 0xffffffff;
    for (var i = 0; i < b.length; i++) crc = CRC[(crc ^ b[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  };
  u.hmac = function (alg, key, msg) {
    return crypto.subtle.importKey('raw', u.toU8(key), { name: 'HMAC', hash: alg }, false, ['sign'])
      .then(function (k) { return crypto.subtle.sign('HMAC', k, u.toU8(msg)); })
      .then(function (s) { return new Uint8Array(s); });
  };

  /* files */
  u.readText = function (f) { return f.text ? f.text() : new Response(f).text(); };
  u.readBuf = function (f) { return (f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer()).then(function (b) { return new Uint8Array(b); }); };
  u.readURL = function (f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(f); }); };
  u.loadImg = function (src) {
    return new Promise(function (res, rej) {
      var url = typeof src === 'string' ? src : URL.createObjectURL(src), img = new Image();
      img.onload = function () { res(img); };
      img.onerror = function () { rej(new Error('This file could not be read as an image.')); };
      img.decoding = 'async'; img.src = url;
    });
  };
  u.canvas = function (w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  u.ctx = function (c, opts) { return c.getContext('2d', opts || { willReadFrequently: true }); };
  u.draw = function (src, w, h, bg) {
    var sw = src.naturalWidth || src.videoWidth || src.width, sh = src.naturalHeight || src.videoHeight || src.height;
    var c = u.canvas(w || sw, h || sh), x = u.ctx(c);
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  u.dims = function (src) { return [src.naturalWidth || src.videoWidth || src.width, src.naturalHeight || src.videoHeight || src.height]; };
  u.toBlob = function (c, mime, q) {
    return new Promise(function (res, rej) {
      if (c.convertToBlob) return c.convertToBlob({ type: mime || 'image/png', quality: q }).then(res, rej);
      c.toBlob(function (b) { b ? res(b) : rej(new Error('Could not encode the image.')); }, mime || 'image/png', q);
    });
  };
  u.mimeExt = function (m) { return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/bmp': 'bmp', 'image/x-icon': 'ico', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'audio/wav': 'wav', 'video/webm': 'webm', 'video/mp4': 'mp4', 'audio/webm': 'webm', 'application/zip': 'zip', 'text/plain': 'txt', 'application/json': 'json' }[m] || 'bin'; };
  u.dl = function (data, name, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain;charset=utf-8' });
    var a = u.h('a', { href: URL.createObjectURL(blob), download: name || 'download' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  };
  u.copy = function (text, msg) {
    var done = function () { u.toast(msg || 'Copied to clipboard'); };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(String(text)).then(done, function () { legacy(); });
    legacy();
    function legacy() { var t = u.h('textarea', { value: String(text), style: { position: 'fixed', opacity: 0 } }); document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) {} t.remove(); }
  };
  u.zip = function (files, name) {
    return DT.lib('jszip').then(function (JSZip) {
      var z = new JSZip(), seen = {};
      files.forEach(function (f) {
        var n = f.name, i = 1;
        while (seen[n]) { n = u.baseName(f.name) + ' (' + (i++) + ')' + (u.ext(f.name) ? '.' + u.ext(f.name) : ''); }
        seen[n] = 1; z.file(n, f.blob || f.data);
      });
      return z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    }).then(function (b) { if (name) u.dl(b, name); return b; });
  };
  u.lines = function (s) { return String(s).split(/\r?\n/); };

  /* CSV (RFC 4180) */
  u.csvParse = function (text, delim) {
    text = String(text).replace(/^\uFEFF/, '');
    if (!delim) { var first = text.split(/\r?\n/, 1)[0] || ''; var cand = [',', '\t', ';', '|'], best = ','; var bc = -1; cand.forEach(function (d) { var c = first.split(d).length; if (c > bc) { bc = c; best = d; } }); delim = best; }
    var rows = [], row = [], f = '', q = false, i = 0, c;
    for (; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"' && f === '') q = true;
      else if (c === delim) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    rows.delim = delim;
    return rows;
  };
  u.csvCell = function (v, d) { v = v == null ? '' : String(v); return /[",\r\n]/.test(v) || v.indexOf(d || ',') >= 0 || /^\s|\s$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  u.csvStringify = function (rows, d) { d = d || ','; return rows.map(function (r) { return r.map(function (v) { return u.csvCell(v, d); }).join(d); }).join('\n'); };
  u.csvObjects = function (text, delim) {
    var rows = u.csvParse(text, delim).filter(function (r) { return r.length > 1 || r[0] !== ''; });
    var head = rows.shift() || [];
    return { head: head, rows: rows, objs: rows.map(function (r) { var o = {}; head.forEach(function (h, i) { o[h] = r[i] == null ? '' : r[i]; }); return o; }) };
  };
  /* diff of two token arrays → [[op, token]], op: 0 same, -1 removed, 1 added */
  u.diff = function (a, b) {
    var pre = 0, suf = 0, n = a.length, m = b.length, out = [], i, j;
    while (pre < n && pre < m && a[pre] === b[pre]) pre++;
    while (suf < n - pre && suf < m - pre && a[n - 1 - suf] === b[m - 1 - suf]) suf++;
    for (i = 0; i < pre; i++) out.push([0, a[i]]);
    var A = a.slice(pre, n - suf), Bb = b.slice(pre, m - suf), N = A.length, M = Bb.length;
    if (N * M > 16e6) { A.forEach(function (x) { out.push([-1, x]); }); Bb.forEach(function (x) { out.push([1, x]); }); }
    else if (N || M) {
      var W = M + 1, L = new Uint16Array((N + 1) * W);
      for (i = N - 1; i >= 0; i--) for (j = M - 1; j >= 0; j--) L[i * W + j] = A[i] === Bb[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
      i = 0; j = 0;
      while (i < N && j < M) {
        if (A[i] === Bb[j]) { out.push([0, A[i]]); i++; j++; }
        else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) out.push([-1, A[i++]]);
        else out.push([1, Bb[j++]]);
      }
      while (i < N) out.push([-1, A[i++]]);
      while (j < M) out.push([1, Bb[j++]]);
    }
    for (i = n - suf; i < n; i++) out.push([0, a[i]]);
    return out;
  };
  u.tokens = function (s, mode) { return mode === 'char' ? Array.from(s) : mode === 'word' ? s.split(/(\s+|[^\w\s])/).filter(function (x) { return x !== ''; }) : s.split(/\r?\n/); };
  u.diffHtml = function (a, b, mode) {
    var d = u.diff(u.tokens(a, mode), u.tokens(b, mode)), add = 0, del = 0, html;
    if (mode === 'line' || !mode) {
      html = d.map(function (x) { if (x[0] > 0) add++; if (x[0] < 0) del++; return '<span class="ln' + (x[0] > 0 ? ' add' : x[0] < 0 ? ' del' : '') + '">' + (x[0] > 0 ? '+ ' : x[0] < 0 ? '− ' : '  ') + u.esc(x[1]) + '</span>'; }).join('');
    } else {
      html = d.map(function (x) { if (x[0] > 0) add++; if (x[0] < 0) del++; var e = u.esc(x[1]); return x[0] > 0 ? '<ins>' + e + '</ins>' : x[0] < 0 ? '<del>' + e + '</del>' : e; }).join('');
    }
    return { html: '<div class="dt-diff">' + html + '</div>', added: add, removed: del, same: d.length - add - del };
  };
  u.parseNum = function (v) { if (typeof v === 'number') return v; var s = String(v).trim().replace(/[,\s$€£¥₹%]/g, ''); return s === '' ? NaN : Number(s); };
  u.title = function (s) { return String(s).replace(/\w\S*/g, function (w) { return w[0].toUpperCase() + w.slice(1).toLowerCase(); }); };
  u.words = function (s) { return String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[^A-Za-z0-9À-￿]+/).filter(Boolean); };

  /* ===================================================================== library loader */
  var LIBS = {
    'pdf-lib': [['vendor/pdf-lib.min.js'], function () { return window.PDFLib; }],
    pdfjs: [['vendor/pdf.min.js'], function () {
      var p = window.pdfjsLib;
      p.GlobalWorkerOptions.workerSrc = DT.base + 'app/vendor/pdf.worker.min.js';
      return p;
    }],
    'pdfjs-worker': [['vendor/pdf.worker.min.js'], function () { return window.pdfjsWorker; }],
    jszip: [['vendor/jszip.min.js'], function () { return window.JSZip; }],
    qrcode: [['vendor/qrcode.js'], function () { var q = window.qrcode; q.stringToBytes = q.stringToBytesFuncs['UTF-8']; return q; }],
    jsqr: [['vendor/jsQR.js'], function () { return window.jsQR; }],
    jsbarcode: [['vendor/JsBarcode.all.min.js'], function () { return window.JsBarcode; }],
    yaml: [['vendor/js-yaml.min.js'], function () { return window.jsyaml; }],
    papa: [['vendor/papaparse.min.js'], function () { return window.Papa; }],
    bcrypt: [['vendor/bcrypt.min.js'], function () { return window.dcodeIO ? window.dcodeIO.bcrypt : window.bcrypt; }],
    marked: [['vendor/marked.min.js'], function () { return window.marked; }],
    gifenc: [['vendor/gifenc.js'], function () { return window.gifenc; }],
    docx: [['vendor/docx.iife.js'], function () { return window.docx; }],
    prettier: [['vendor/prettier/standalone.js'], function () { return window.prettier; }],
    lame: [['vendor/lame.min.js'], function () { return window.lamejs; }]
  };
  ['babel', 'estree', 'html', 'postcss', 'markdown', 'yaml', 'typescript', 'graphql'].forEach(function (p) {
    LIBS['prettier-' + p] = [['vendor/prettier/' + p + '.js'], function () { return window.prettierPlugins && window.prettierPlugins[p]; }];
  });
  var scriptCache = {};
  DT.script = function (src) {
    if (!scriptCache[src]) scriptCache[src] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.async = false;
      s.onload = res; s.onerror = function () { delete scriptCache[src]; rej(new Error('Could not load ' + src.split('/').pop() + '. Check your connection, or open Settings → Offline to save every tool on this device.')); };
      document.head.appendChild(s);
    });
    return scriptCache[src];
  };
  DT.lib = function (name) {
    var L = LIBS[name];
    if (!L) return Promise.reject(new Error('Unknown library ' + name));
    var pre = name === 'pdfjs' && DT.file ? DT.lib('pdfjs-worker') : Promise.resolve();
    return pre.then(function () { return Promise.all(L[0].map(function (p) { return DT.script(DT.base + 'app/' + p); })); }).then(L[1]);
  };
  DT.prettier = function (plugins) {
    return DT.lib('prettier').then(function (pr) {
      return Promise.all(plugins.map(function (p) { return DT.lib('prettier-' + p); })).then(function (pl) { return { prettier: pr, plugins: pl }; });
    });
  };
  DT.text = function (path) { return fetch(DT.base + 'app/' + path).then(function (r) { if (!r.ok) throw new Error('Could not load ' + path); return r.text(); }); };

  /* ===================================================================== toast & status */
  var toastBox;
  u.toast = function (msg, kind) {
    if (!toastBox) { toastBox = u.h('div', { class: 'dt-toasts', 'aria-live': 'polite' }); document.body.appendChild(toastBox); }
    var t = u.h('div', { class: 'dt-toast' + (kind ? ' is-' + kind : '') }, msg);
    toastBox.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, kind === 'err' ? 4200 : 2200);
  };
  DT.status = function (msg, kind) {
    var s = u.$('#dt-status-msg'); if (!s) return;
    s.textContent = msg || 'Ready';
    s.parentNode.className = 'dt-status-l' + (kind ? ' is-' + kind : '');
  };

  /* ===================================================================== icons */
  DT.icon = function (name, size, cls) {
    var I = DT.icons || {}, p = I[name] || I['circle-dot'] || '';
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size || 18); s.setAttribute('height', size || 18);
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = p;
    return s;
  };

  /* ===================================================================== UI kit */
  var ui = (DT.ui = {});
  var h = u.h;
  ui.btn = function (label, onClick, cls, icon, title) {
    return h('button', { type: 'button', class: 'dt-btn ' + (cls || ''), onclick: onClick, title: title || null }, icon ? DT.icon(icon, 16) : null, label ? h('span', null, label) : null);
  };
  ui.iconBtn = function (icon, title, onClick, cls) { return h('button', { type: 'button', class: 'dt-ibtn ' + (cls || ''), title: title, 'aria-label': title, onclick: onClick }, DT.icon(icon, 16)); };

  /* option DSL:  key|Label|type|default|extra|cond
     types: t text, n number, c checkbox, s select, g segmented, r range, col colour, a textarea, d date, dt datetime, tm time, f file, h heading, pw password */
  ui.parseOpt = function (s) {
    if (typeof s !== 'string') return Object.assign({ def: '', extra: '', cond: '', label: s.key }, s);
    var p = s.split('|');
    var o = { key: p[0], label: p[1] == null ? p[0] : p[1], type: p[2] || 't', def: p[3] == null ? '' : p[3], extra: p[4] || '', cond: p[5] || '' };
    return o;
  };
  function optChoices(o) {
    if (o.options) return o.options.map(function (x) { return Array.isArray(x) ? x : [x, x]; });
    return o.extra ? o.extra.split(',').map(function (x) { var i = x.indexOf('='); return i < 0 ? [x, x] : [x.slice(0, i), x.slice(i + 1)]; }) : [];
  }
  function optDefault(o) {
    var d = o.def;
    if (typeof d === 'function') d = d();
    if (o.type === 'c') return d === true || d === '1' || d === 'true' || d === 'on';
    if (o.type === 'n' || o.type === 'r') return d === '' ? '' : Number(d);
    if (o.type === 'd' && d === 'today') return new Date().toISOString().slice(0, 10);
    if (o.type === 'dt' && d === 'now') { var n = new Date(); n.setMinutes(n.getMinutes() - n.getTimezoneOffset()); return n.toISOString().slice(0, 16); }
    return d;
  }
  ui.defaults = function (specs) { var v = {}; (specs || []).map(ui.parseOpt).forEach(function (o) { if (o.type !== 'h') v[o.key] = optDefault(o); }); return v; };
  function condOk(cond, v) {
    if (!cond) return true;
    return cond.split('&').every(function (c) {
      var m = /^(\w+)(!?=)(.*)$/.exec(c);
      if (!m) return c[0] === '!' ? !v[c.slice(1)] : !!v[c];
      var vals = m[3].split('/'), has = vals.indexOf(String(v[m[1]])) >= 0;
      return m[2] === '=' ? has : !has;
    });
  }
  ui.opts = function (specs, values, onChange) {
    var list = (specs || []).map(ui.parseOpt), wrap = h('div', { class: 'dt-opts' }), rows = [];
    values = values || {};
    list.forEach(function (o) { if (o.type !== 'h' && values[o.key] === undefined) values[o.key] = optDefault(o); });
    function fire(o) { refresh(); onChange && onChange(values, o.key); }
    function refresh() { rows.forEach(function (r) { r.el.hidden = !condOk(r.o.cond, values); }); }
    list.forEach(function (o) {
      var id = 'o-' + o.key + '-' + u.uid(), ctl, row, ex = o.extra.split(',');
      var val = values[o.key];
      switch (o.type) {
        case 'h': row = h('div', { class: 'dt-opt-h' }, o.label); break;
        case 'c':
          ctl = h('input', { type: 'checkbox', id: id, checked: !!val, onchange: function () { values[o.key] = ctl.checked; fire(o); } });
          row = h('label', { class: 'dt-opt dt-opt-c', for: id }, ctl, h('span', { class: 'dt-switch' }), h('span', null, o.label));
          break;
        case 's':
          ctl = h('select', { id: id, onchange: function () { values[o.key] = ctl.value; fire(o); } },
            optChoices(o).map(function (c) { return h('option', { value: c[0], selected: String(val) === c[0] }, c[1]); }));
          break;
        case 'g':
          ctl = h('div', { class: 'dt-seg', role: 'radiogroup' }, optChoices(o).map(function (c) {
            return h('button', { type: 'button', role: 'radio', 'aria-checked': String(val) === c[0] ? 'true' : 'false', class: String(val) === c[0] ? 'on' : '', onclick: function () {
              values[o.key] = c[0]; u.$$('button', ctl).forEach(function (b) { b.className = ''; b.setAttribute('aria-checked', 'false'); }); this.className = 'on'; this.setAttribute('aria-checked', 'true'); fire(o);
            } }, c[1]);
          }));
          break;
        case 'r':
          var out = h('output', { class: 'dt-range-v' }, String(val));
          ctl = h('div', { class: 'dt-range' }, h('input', { type: 'range', id: id, min: ex[0] || 0, max: ex[1] || 100, step: ex[2] || 1, value: val, oninput: function () { values[o.key] = Number(this.value); out.textContent = this.value; fire(o); } }), out);
          break;
        case 'col':
          var tx = h('input', { type: 'text', class: 'dt-col-t', value: val, spellcheck: 'false', onchange: function () { values[o.key] = this.value; pk.value = /^#[0-9a-f]{6}$/i.test(this.value) ? this.value : pk.value; fire(o); } });
          var pk = h('input', { type: 'color', id: id, value: /^#[0-9a-f]{6}$/i.test(val) ? val : '#000000', oninput: function () { values[o.key] = this.value; tx.value = this.value; fire(o); } });
          ctl = h('div', { class: 'dt-col' }, pk, tx);
          break;
        case 'a':
          ctl = h('textarea', { id: id, rows: ex[0] || 3, value: val, placeholder: o.ph || '', spellcheck: 'false', oninput: u.debounce(function () { values[o.key] = ctl.value; fire(o); }, 200) });
          break;
        case 'f':
          ctl = h('input', { type: 'file', id: id, accept: o.extra || '', onchange: function () { values[o.key] = ctl.files[0] || null; fire(o); } });
          break;
        default:
          var type = { n: 'number', d: 'date', dt: 'datetime-local', tm: 'time', pw: 'password', t: 'text', em: 'email', url: 'url' }[o.type] || 'text';
          ctl = h('input', { type: type, id: id, value: val, placeholder: o.ph || (o.type === 't' || o.type === 'pw' ? o.extra : ''), spellcheck: 'false', autocomplete: 'off' });
          if (o.type === 'n') { if (ex[0] !== '' && ex[0] != null) ctl.min = ex[0]; if (ex[1] !== '' && ex[1] != null) ctl.max = ex[1]; ctl.step = ex[2] || 'any'; }
          ctl.addEventListener('input', u.debounce(function () { values[o.key] = o.type === 'n' ? (ctl.value === '' ? '' : Number(ctl.value)) : ctl.value; fire(o); }, o.type === 'n' ? 120 : 220));
      }
      if (!row) row = h('div', { class: 'dt-opt dt-opt-' + o.type + (o.wide ? ' wide' : '') }, h('label', { for: id }, o.label), ctl);
      rows.push({ o: o, el: row });
      wrap.appendChild(row);
    });
    refresh();
    wrap.values = values;
    return wrap;
  };

  /* Output component: renders string | {text, html, kv, cards, table, head, files, img, err, note} */
  ui.output = function (cfg) {
    cfg = cfg || {};
    var body = h('div', { class: 'dt-out-body' }), last = null, textEl = null;
    var copyB = ui.iconBtn('copy', 'Copy', function () { if (last != null) u.copy(last); });
    var dlB = ui.iconBtn('download', 'Download', function () { if (last != null) u.dl(last, (typeof cfg.dl === 'function' ? cfg.dl() : cfg.dl) || 'output.txt'); });
    var head = cfg.label === false ? null : h('div', { class: 'dt-pane-h' }, h('span', { class: 'dt-pane-t' }, cfg.label || 'Output'), h('div', { class: 'dt-pane-a' }, copyB, dlB));
    var el = h('div', { class: 'dt-pane dt-out ' + (cfg.cls || '') }, head, body);
    function set(res) {
      body.innerHTML = ''; last = null; textEl = null;
      if (res == null || res === '') { body.appendChild(h('div', { class: 'dt-empty' }, cfg.empty || 'Output will appear here.')); toggle(false); return; }
      if (typeof res === 'string' || typeof res === 'number') res = { text: String(res) };
      if (Array.isArray(res)) res = { kv: res };
      if (res.err) { body.appendChild(h('div', { class: 'dt-alert is-err' }, DT.icon('circle-alert', 16), h('span', null, String(res.err)))); }
      if (res.note) body.appendChild(h('div', { class: 'dt-alert' }, DT.icon('info', 16), h('span', null, res.note)));
      if (res.cards) body.appendChild(ui.cards(res.cards));
      if (res.kv) body.appendChild(ui.kv(res.kv));
      if (res.html != null) body.appendChild(h('div', { class: 'dt-html', html: res.html }));
      if (res.node) body.appendChild(res.node);
      if (res.table) body.appendChild(ui.table(res.head, res.table));
      if (res.img) body.appendChild(h('div', { class: 'dt-out-img' }, res.img));
      if (res.files) body.appendChild(ui.files(res.files, cfg.zipName));
      if (res.text != null) {
        last = res.text;
        textEl = h('textarea', { class: 'dt-ta dt-ta-out' + (cfg.mono === false ? '' : ' mono'), readOnly: true, spellcheck: 'false', value: res.text });
        if (cfg.rows) textEl.rows = cfg.rows;
        body.appendChild(textEl);
      } else if (res.copy != null) last = res.copy;
      toggle(last != null);
    }
    function toggle(on) { copyB.disabled = !on; dlB.disabled = !on; }
    set(null);
    return { el: el, set: set, body: body, get value() { return last; } };
  };
  ui.kv = function (rows) {
    return h('div', { class: 'dt-kv' }, rows.filter(Boolean).map(function (r) {
      if (typeof r === 'string') return h('div', { class: 'dt-kv-h' }, r);
      var v = r[1] == null ? '—' : r[1];
      return h('div', { class: 'dt-kv-r' }, h('div', { class: 'dt-kv-k' }, r[0]),
        h('div', { class: 'dt-kv-v' }, v && v.nodeType ? v : String(v)),
        v && v.nodeType ? h('span') : ui.iconBtn('copy', 'Copy', function () { u.copy(String(v)); }, 'sm'));
    }));
  };
  ui.cards = function (rows) {
    return h('div', { class: 'dt-cards' }, rows.filter(Boolean).map(function (r, i) {
      return h('div', { class: 'dt-card-r' + (i === 0 && rows.length > 1 ? ' big' : '') }, h('div', { class: 'dt-card-k' }, r[0]), h('div', { class: 'dt-card-v' }, r[1] == null ? '—' : String(r[1])), r[2] ? h('div', { class: 'dt-card-s' }, r[2]) : null);
    }));
  };
  ui.table = function (head, rows, max) {
    max = max || 2000;
    var t = h('table', { class: 'dt-table' });
    if (head) t.appendChild(h('thead', null, h('tr', null, head.map(function (c) { return h('th', null, String(c)); }))));
    var tb = h('tbody');
    rows.slice(0, max).forEach(function (r) { tb.appendChild(h('tr', null, r.map(function (c) { return h('td', null, c && c.nodeType ? c : String(c == null ? '' : c)); }))); });
    t.appendChild(tb);
    var w = h('div', { class: 'dt-table-w' }, t);
    if (rows.length > max) w.appendChild(h('div', { class: 'dt-muted' }, 'Showing ' + max + ' of ' + rows.length + ' rows.'));
    return w;
  };
  ui.files = function (files, zipName) {
    var w = h('div', { class: 'dt-files' });
    files.forEach(function (f) {
      var isImg = /^image\//.test(f.blob && f.blob.type);
      w.appendChild(h('div', { class: 'dt-file' },
        isImg ? h('img', { class: 'dt-file-th', src: URL.createObjectURL(f.blob), alt: '' }) : h('span', { class: 'dt-file-ic' }, DT.icon('file', 18)),
        h('div', { class: 'dt-file-m' }, h('div', { class: 'dt-file-n' }, f.name), h('div', { class: 'dt-file-s' }, u.bytes(f.blob.size) + (f.info ? ' · ' + f.info : ''))),
        ui.btn('Download', function () { u.dl(f.blob, f.name); }, 'sm', 'download')));
    });
    if (files.length > 1) w.appendChild(h('div', { class: 'dt-files-all' }, ui.btn('Download all as ZIP', function () { u.zip(files, zipName || 'dart-tools.zip'); }, 'primary', 'archive')));
    return w;
  };
  ui.progress = function () {
    var bar = h('div', { class: 'dt-prog-b' }), txt = h('span', { class: 'dt-prog-t' }), el = h('div', { class: 'dt-prog', hidden: true }, h('div', { class: 'dt-prog-track' }, bar), txt);
    return { el: el, set: function (p, msg) { el.hidden = p == null; if (p != null) { bar.style.width = Math.round(u.clamp(p, 0, 1) * 100) + '%'; txt.textContent = msg || Math.round(p * 100) + '%'; DT.status(msg || 'Working… ' + Math.round(p * 100) + '%', 'busy'); } } };
  };
  ui.card = function (title) { var c = h('div', { class: 'dt-card' }, title ? h('div', { class: 'dt-card-t' }, title) : null); for (var i = 1; i < arguments.length; i++) add(c, arguments[i]); return c; };
  ui.field = function (label, ctl, hint) { return h('div', { class: 'dt-opt' }, h('label', null, label), ctl, hint ? h('div', { class: 'dt-hint' }, hint) : null); };
  ui.ta = function (props) { return h('textarea', Object.assign({ class: 'dt-ta mono', spellcheck: 'false' }, props || {})); };

  /* Dropzone */
  ui.dropzone = function (cfg) {
    var input = h('input', { type: 'file', accept: cfg.accept || '', multiple: !!cfg.multi, hidden: true, onchange: function () { if (input.files.length) take(input.files); input.value = ''; } });
    if (cfg.dir) { input.setAttribute('webkitdirectory', ''); input.setAttribute('directory', ''); }
    function take(list) {
      var arr = Array.prototype.slice.call(list);
      if (cfg.accept && !cfg.anyType) {
        var acc = cfg.accept.split(',').map(function (s) { return s.trim().toLowerCase(); });
        var ok = arr.filter(function (f) { var t = (f.type || '').toLowerCase(), n = f.name.toLowerCase(); return acc.some(function (a) { return a[0] === '.' ? n.slice(-a.length) === a : a.slice(-2) === '/*' ? t.indexOf(a.slice(0, -1)) === 0 : t === a; }); });
        if (!ok.length && arr.length) { u.toast('That file type does not fit this tool.', 'err'); return; }
        arr = ok;
      }
      if (!cfg.multi) arr = arr.slice(0, 1);
      cfg.onFiles(arr);
    }
    var big = !cfg.small;
    var el = h('div', { class: 'dt-drop' + (big ? ' big' : ' small'), tabindex: 0, role: 'button', 'aria-label': cfg.label || 'Choose a file',
      onclick: function (e) { if (e.target.closest('button') && !e.target.closest('.dt-drop-pick')) return; input.click(); },
      onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
      ondragover: function (e) { e.preventDefault(); el.classList.add('over'); },
      ondragleave: function () { el.classList.remove('over'); },
      ondrop: function (e) {
        e.preventDefault(); el.classList.remove('over');
        var items = e.dataTransfer.items, entries = [];
        if (cfg.multi && items && items.length && items[0].webkitGetAsEntry) for (var i = 0; i < items.length; i++) { var en = items[i].webkitGetAsEntry && items[i].webkitGetAsEntry(); if (en) entries.push(en); }
        if (entries.some(function (en) { return en.isDirectory; })) { readEntries(entries).then(function (fs) { if (fs.length) take(fs); }); return; }
        if (e.dataTransfer.files.length) take(e.dataTransfer.files);
      } },
      input,
      big ? h('div', { class: 'dt-drop-ic' }, DT.icon(cfg.icon || 'upload', 26)) : null,
      h('div', { class: 'dt-drop-t' }, cfg.label || (cfg.multi ? 'Drop files here' : 'Drop a file here')),
      big && cfg.sub ? h('div', { class: 'dt-drop-s' }, cfg.sub) : null,
      h('div', { class: 'dt-drop-a' }, h('span', { class: 'dt-btn primary dt-drop-pick' }, cfg.multi ? 'Choose files' : 'Choose file'), cfg.paste !== false && big ? h('span', { class: 'dt-muted' }, 'or paste ', h('kbd', null, 'Ctrl'), ' ', h('kbd', null, 'V')) : null),
      big ? h('div', { class: 'dt-drop-local' }, h('i', { class: 'dt-dot' }), 'Your files stay on this device') : null);
    el.take = take;
    if (cfg.paste !== false) DT.onPaste = function (e) {
      var fs = e.clipboardData && e.clipboardData.files;
      if (fs && fs.length && document.body.contains(el)) { e.preventDefault(); take(fs); }
    };
    return el;
  };
  /* walk dropped folders; files get webkitRelativePath like a folder picker */
  function readEntries(entries) {
    var out = [];
    function walk(en, path) {
      if (en.isFile) return new Promise(function (res) { en.file(function (f) { try { Object.defineProperty(f, 'webkitRelativePath', { value: path + f.name }); } catch (e) {} out.push(f); res(); }, function () { res(); }); });
      if (en.isDirectory) { var rd = en.createReader(), all = []; return new Promise(function (res) { (function more() { rd.readEntries(function (batch) { if (!batch.length) res(Promise.all(all.map(function (c) { return walk(c, path + en.name + '/'); }))); else { all = all.concat(Array.prototype.slice.call(batch)); more(); } }, function () { res(); }); })(); }); }
      return Promise.resolve();
    }
    return Promise.all(entries.map(function (en) { return walk(en, ''); })).then(function () { return out; });
  }
  document.addEventListener('paste', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'input' || e.target.isContentEditable) return;
    if (DT.onPaste) DT.onPaste(e);
  });

  /* pending hand-off from "Drop anything" */
  DT.pending = null;
  DT.takeFiles = function () { var p = DT.pending; if (p && p.files) { DT.pending = null; return p.files; } return null; };
  DT.takeText = function () { var p = DT.pending; if (p && p.text != null) { DT.pending = null; return p.text; } return null; };

  /* ===================================================================== tool kinds */
  var kinds = (DT.kinds = {});

  function optsBlock(t, ctx, onChange) {
    var saved = DT.settings.remember ? u.store.get('o:' + t.slug, null) : null;
    var vals = Object.assign(ui.defaults(t.opts), saved || {});
    var el = ui.opts(t.opts, vals, function (v, k) { if (DT.settings.remember) u.store.set('o:' + t.slug, v); onChange(v, k); });
    // files can't be stored
    return el;
  }
  function run(fn, args, onDone) {
    var r;
    try { r = fn.apply(null, args); } catch (e) { onDone({ err: e.message || String(e) }); DT.status('Error', 'err'); return; }
    if (r && typeof r.then === 'function') {
      DT.status('Working…', 'busy');
      r.then(function (x) { onDone(x); DT.status('Done', 'ok'); }, function (e) { console.error(e); onDone({ err: e.message || String(e) }); DT.status('Error', 'err'); });
    } else { onDone(r); DT.status('Ready'); }
  }

  /* text → text */
  kinds.text = function (el, t, ctx) {
    var inputsN = Array.isArray(t.inputs) ? t.inputs : [t.in || 'Input'];
    var tas = inputsN.map(function (lbl, i) {
      var ta = ui.ta({ placeholder: (Array.isArray(t.ph) ? t.ph[i] : t.ph) || 'Type or paste here…', rows: t.rows || 12, class: 'dt-ta' + (t.mono === false ? '' : ' mono') });
      ta.addEventListener('input', go);
      ta.addEventListener('dragover', function (e) { e.preventDefault(); });
      ta.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); u.readText(f).then(function (s) { ta.value = s; go(); }); } });
      var file = h('input', { type: 'file', hidden: true, onchange: function () { var f = file.files[0]; if (f) u.readText(f).then(function (s) { ta.value = s; go(); }); file.value = ''; } });
      var pane = h('div', { class: 'dt-pane' },
        h('div', { class: 'dt-pane-h' }, h('span', { class: 'dt-pane-t' }, lbl),
          h('div', { class: 'dt-pane-a' },
            t.sample != null && i === 0 ? ui.btn('Sample', function () { ta.value = typeof t.sample === 'function' ? t.sample() : Array.isArray(t.sample) ? t.sample[i] : t.sample; if (Array.isArray(t.sample)) tas.forEach(function (x, j) { x.value = t.sample[j]; }); go(); }, 'ghost sm') : null,
            ui.iconBtn('clipboard-paste', 'Paste', function () { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (s) { ta.value = s; go(); }, function () { u.toast('Press Ctrl+V to paste', 'err'); }); }),
            ui.iconBtn('folder-open', 'Open a file', function () { file.click(); }),
            ui.iconBtn('x', 'Clear', function () { ta.value = ''; go(); ta.focus(); })), file),
        ta);
      ta.pane = pane;
      return ta;
    });
    var out = ui.output({ label: t.out || 'Output', dl: t.dl, mono: t.mono, cls: t.outCls });
    var vals;
    var optsEl = t.opts ? optsBlock(t, ctx, function () { go(); }) : null;
    vals = optsEl ? optsEl.values : {};
    var runBtn = t.live === false ? ui.btn(t.btn || 'Run', function () { go(true); }, 'primary', 'play') : null;
    var stats = h('div', { class: 'dt-muted dt-io-stats' });
    function go(force) {
      if (t.live === false && force !== true) return;
      var inp = tas.map(function (x) { return x.value; });
      var empty = inp.every(function (x) { return x === ''; });
      if (empty && !t.allowEmpty) { out.set(null); stats.textContent = ''; return; }
      run(t.fn, [tas.length > 1 ? inp : inp[0], vals, ctx], function (r) {
        out.set(r);
        if (t.stats !== false && typeof out.value === 'string') stats.textContent = u.fmt(inp.join('').length, 0) + ' chars in → ' + u.fmt(out.value.length, 0) + ' chars out';
      });
    }
    var pend = DT.takeText();
    if (pend != null) tas[0].value = pend;
    if (optsEl) el.appendChild(h('div', { class: 'dt-optbar' }, optsEl, runBtn));
    else if (runBtn) el.appendChild(h('div', { class: 'dt-optbar' }, runBtn));
    var layout = t.layout || (tas.length > 1 ? 'stack' : 'split');
    el.appendChild(h('div', { class: 'dt-io dt-io-' + layout + (tas.length > 1 ? ' multi' : '') }, h('div', { class: 'dt-io-in' }, tas.map(function (x) { return x.pane; })), out.el));
    el.appendChild(stats);
    ctx.go = go; ctx.inputs = tas; ctx.out = out;
    if (t.init) t.init(ctx);
    if (pend != null || t.allowEmpty) go(true);
    setTimeout(function () { tas[0].focus(); }, 30);
    go = u.debounce(go, t.delay || 120);
    ctx.go = go;
  };

  /* generator: options → output, regenerate */
  kinds.gen = function (el, t, ctx) {
    var out = ui.output({ label: t.out || 'Result', dl: t.dl, mono: t.mono, rows: t.rows });
    var optsEl = t.opts ? optsBlock(t, ctx, function () { if (!t.manual) go(); }) : null;
    var vals = optsEl ? optsEl.values : {};
    function go() { run(t.fn, [vals, ctx], out.set); }
    el.appendChild(h('div', { class: 'dt-gen' },
      h('div', { class: 'dt-side-panel' }, optsEl, h('div', { class: 'dt-actions' }, ui.btn(t.btn || 'Generate', go, 'primary', t.btnIcon || 'refresh-cw'))),
      out.el));
    ctx.go = go;
    if (t.init) t.init(ctx);
    if (!t.manual) go();
  };

  /* form calculator: options → result cards */
  kinds.form = function (el, t, ctx) {
    var out = ui.output({ label: t.out || 'Result', dl: t.dl, cls: 'dt-out-form', empty: t.empty || 'Fill in the fields to see the result.' });
    var optsEl = optsBlock(t, ctx, function () { if (!t.manual) go(); });
    var vals = optsEl.values;
    function go() {
      run(t.fn, [vals, ctx], function (r) {
        if (Array.isArray(r)) r = { cards: r };
        out.set(r);
      });
    }
    el.appendChild(h('div', { class: 'dt-form' }, h('div', { class: 'dt-side-panel' }, optsEl, t.btn ? h('div', { class: 'dt-actions' }, ui.btn(t.btn, go, 'primary')) : null), out.el));
    if (t.foot) el.appendChild(h('div', { class: 'dt-note' }, t.foot));
    ctx.go = go;
    if (!t.manual) go();
  };

  /* unit converter */
  kinds.units = function (el, t, ctx) {
    var U = t.units, keys = Object.keys(U);
    var val = h('input', { type: 'number', value: t.v == null ? 1 : t.v, step: 'any', class: 'dt-big-in' });
    var from = h('select', null, keys.map(function (k) { return h('option', { value: k, selected: k === (t.def || keys[0]) }, U[k][0] + ' (' + k + ')'); }));
    var prec = h('select', null, [2, 4, 6, 8, 10, 12].map(function (p) { return h('option', { value: p, selected: p === 6 }, p + ' digits'); }));
    var list = h('div', { class: 'dt-units' });
    function toBase(k, v) { var x = U[k]; return typeof x[1] === 'function' ? x[1](v) : v * x[1]; }
    function fromBase(k, b) { var x = U[k]; return typeof x[2] === 'function' ? x[2](b) : b / x[1]; }
    function go() {
      var v = parseFloat(val.value), base = toBase(from.value, v), p = +prec.value;
      list.innerHTML = '';
      keys.forEach(function (k) {
        var r = fromBase(k, base), s = isNaN(r) ? '—' : fmtSig(r, p);
        list.appendChild(h('button', { type: 'button', class: 'dt-unit' + (k === from.value ? ' on' : ''), onclick: function () { u.copy(s); } },
          h('span', { class: 'dt-unit-v' }, s), h('span', { class: 'dt-unit-n' }, U[k][0]), h('span', { class: 'dt-unit-k' }, k)));
      });
    }
    function fmtSig(n, p) {
      if (n === 0) return '0';
      var a = Math.abs(n);
      if (a >= 1e15 || a < 1e-7) return n.toExponential(Math.min(p, 10)).replace(/\.?0+e/, 'e');
      return Number(n.toPrecision(Math.max(p, 1) + (a >= 1 ? Math.floor(Math.log10(a)) : 0) > 15 ? 15 : Math.max(p, 1) + (a >= 1 ? Math.floor(Math.log10(a)) : 0))).toLocaleString('en-US', { maximumFractionDigits: p });
    }
    [val, from, prec].forEach(function (x) { x.addEventListener('input', go); });
    el.appendChild(h('div', { class: 'dt-unit-bar' }, ui.field('Value', val), ui.field('From', from), ui.field('Precision', prec)));
    el.appendChild(list);
    el.appendChild(h('div', { class: 'dt-note' }, 'Click any result to copy it.'));
    go();
  };

  /* reference / lookup table */
  kinds.ref = function (el, t, ctx) {
    var rows = typeof t.rows === 'function' ? t.rows() : t.rows;
    var q = h('input', { type: 'search', placeholder: 'Filter ' + rows.length + ' entries…', class: 'dt-filter' });
    var box = h('div');
    function go() {
      var s = q.value.toLowerCase().trim();
      var f = s ? rows.filter(function (r) { return r.join(' ').toLowerCase().indexOf(s) >= 0; }) : rows;
      box.innerHTML = '';
      var tbl = ui.table(t.head, f.map(function (r) { return r.map(function (c, i) { return i === 0 ? h('button', { type: 'button', class: 'dt-copycell', title: 'Copy', onclick: function () { u.copy(c); } }, String(c)) : c; }); }), 5000);
      box.appendChild(tbl);
    }
    q.addEventListener('input', u.debounce(go, 80));
    el.appendChild(h('div', { class: 'dt-optbar' }, q));
    el.appendChild(box);
    go();
  };

  /* image in → canvas out */
  kinds.image = function (el, t, ctx) {
    var state = { files: [], imgs: [], result: null, fmt: null };
    var drop = ui.dropzone({ accept: t.accept || 'image/*', multi: !!t.multi, label: t.drop || (t.multi ? 'Drop images here' : 'Drop an image'), sub: t.sub || 'PNG, JPG, WebP, GIF, AVIF, BMP or SVG', icon: 'image', onFiles: load });
    var work = h('div', { class: 'dt-imgwork', hidden: true });
    el.appendChild(drop); el.appendChild(work);
    var optsEl, vals, fmtSel, qSel, prev = h('div', { class: 'dt-preview' }), info = h('div', { class: 'dt-muted dt-imginfo' }), dlBtn, outFiles = h('div');
    var outFmt = t.fmt || 'choose';
    function load(files) {
      DT.status('Loading…', 'busy');
      Promise.all(files.map(function (f) { return u.loadImg(f).then(function (img) { return { file: f, img: img }; }); })).then(function (arr) {
        state.files = state.multi ? state.files.concat(arr) : arr;
        drop.hidden = true; work.hidden = false; build(); DT.status('Ready');
      }, function (e) { u.toast(e.message, 'err'); DT.status('Error', 'err'); });
    }
    function build() {
      work.innerHTML = '';
      optsEl = t.opts ? optsBlock(t, ctx, u.debounce(function () { render(); }, t.multi ? 300 : 60)) : h('div');
      vals = optsEl.values || {};
      var side = h('div', { class: 'dt-side-panel' }, optsEl);
      if (outFmt === 'choose') {
        var src = state.files[0].file.type;
        var def = t.defFmt || (/png|gif|svg|bmp/.test(src) ? 'image/png' : /webp/.test(src) ? 'image/webp' : 'image/jpeg');
        fmtSel = h('select', { onchange: function () { qWrap.hidden = fmtSel.value === 'image/png'; render(true); } }, [['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']].map(function (x) { return h('option', { value: x[0], selected: x[0] === def }, x[1]); }));
        qSel = h('input', { type: 'range', min: 0.3, max: 1, step: 0.01, value: t.q || 0.9, oninput: u.debounce(function () { qv.textContent = Math.round(qSel.value * 100) + '%'; render(true); }, 120) });
        var qv = h('output', { class: 'dt-range-v' }, Math.round((t.q || 0.9) * 100) + '%');
        var qWrap = h('div', { class: 'dt-opt' }, h('label', null, 'Quality'), h('div', { class: 'dt-range' }, qSel, qv));
        qWrap.hidden = def === 'image/png';
        side.appendChild(h('div', { class: 'dt-opts dt-fmt' }, h('div', { class: 'dt-opt-h' }, 'Export'), ui.field('Format', fmtSel), qWrap));
      }
      dlBtn = ui.btn(t.multi ? 'Download all' : 'Download', download, 'primary', 'download');
      side.appendChild(h('div', { class: 'dt-actions' }, dlBtn, ui.btn(t.multi ? 'Add more' : 'New image', function () { if (t.multi) { drop.hidden = false; drop.querySelector('input').click(); } else { state.files = []; work.hidden = true; drop.hidden = false; DT.status('Ready'); } }, 'ghost', t.multi ? 'plus' : 'rotate-ccw')));
      side.appendChild(info);
      work.appendChild(h('div', { class: 'dt-imgwrap' }, h('div', { class: 'dt-stage' }, prev, outFiles), side));
      render();
    }
    function mime() { return outFmt === 'choose' ? fmtSel.value : outFmt === 'keep' ? (state.files[0].file.type === 'image/svg+xml' ? 'image/png' : state.files[0].file.type || 'image/png') : outFmt; }
    function quality() { return qSel ? +qSel.value : t.q || 0.92; }
    function process(item) {
      var c = { W: u.dims(item.img)[0], H: u.dims(item.img)[1], file: item.file, index: state.files.indexOf(item) };
      Object.assign(c, ctx);
      var r = t.fn ? t.fn(item.img, vals, c) : pixelOp(item.img, vals);
      return Promise.resolve(r).then(function (x) { return x && x.canvas ? x : { canvas: x }; });
    }
    function pixelOp(img, o) {
      var cv = u.draw(img), x = u.ctx(cv);
      if (t.cssf) { var c2 = u.canvas(cv.width, cv.height), x2 = u.ctx(c2); x2.filter = t.cssf(o); x2.drawImage(cv, 0, 0); return c2; }
      var d = x.getImageData(0, 0, cv.width, cv.height);
      var r = t.px(d.data, o, cv.width, cv.height, d);
      x.putImageData(r && r.data ? r : d, 0, 0);
      return cv;
    }
    var renderTok = 0;
    function render(sizeOnly) {
      var tok = ++renderTok;
      if (t.multi) { renderMulti(); return; }
      DT.status('Processing…', 'busy');
      var item = state.files[0];
      (sizeOnly && state.result ? Promise.resolve(state.result) : process(item)).then(function (r) {
        if (tok !== renderTok) return;
        state.result = r;
        prev.innerHTML = '';
        if (r.node) { prev.appendChild(r.node); }
        else {
          var cv = r.canvas; cv.classList.add('dt-cv');
          prev.appendChild(cv);
        }
        if (r.text != null || r.kv || r.html != null) { var o2 = ui.output({ label: r.label || 'Result', dl: r.dl }); o2.set(r.kv || r.html != null ? { kv: r.kv, html: r.html, text: r.text } : r.text); prev.appendChild(o2.el); }
        if (r.canvas && !r.noExport) {
          return (r.blob ? Promise.resolve(r.blob) : u.toBlob(r.canvas, r.mime || mime(), r.q || quality())).then(function (b) {
            if (tok !== renderTok) return;
            state.blob = b;
            var d0 = u.dims(item.img);
            info.innerHTML = '';
            u.add(info, [h('div', null, 'Original: ' + d0[0] + ' × ' + d0[1] + ' px · ' + u.bytes(item.file.size)), h('div', null, 'Result: ' + r.canvas.width + ' × ' + r.canvas.height + ' px · ' + u.bytes(b.size) + pct(b.size, item.file.size))]);
            DT.status('Ready');
          });
        }
        info.textContent = ''; DT.status('Ready');
      }).catch(function (e) { console.error(e); prev.innerHTML = ''; prev.appendChild(h('div', { class: 'dt-alert is-err' }, e.message)); DT.status('Error', 'err'); });
    }
    function pct(a, b) { if (!b) return ''; var d = Math.round((a / b - 1) * 100); return ' (' + (d > 0 ? '+' : '') + d + '%)'; }
    function renderMulti() {
      prev.innerHTML = ''; outFiles.innerHTML = '';
      var grid = h('div', { class: 'dt-thumbs' });
      state.files.forEach(function (it, i) {
        grid.appendChild(h('div', { class: 'dt-thumb' }, h('img', { src: it.img.src, alt: '' }), h('div', { class: 'dt-thumb-n' }, it.file.name), h('div', { class: 'dt-thumb-s' }, u.dims(it.img).join(' × ') + ' · ' + u.bytes(it.file.size)),
          ui.iconBtn('x', 'Remove', function () { state.files.splice(i, 1); if (!state.files.length) { work.hidden = true; drop.hidden = false; } else renderMulti(); }, 'sm dt-thumb-x')));
      });
      prev.appendChild(grid);
      info.textContent = state.files.length + ' image' + (state.files.length === 1 ? '' : 's') + ' ready.';
    }
    function download() {
      if (!t.multi) {
        var r = state.result; if (!r || !r.canvas) return;
        var m = r.mime || mime();
        (r.blob ? Promise.resolve(r.blob) : state.blob ? Promise.resolve(state.blob) : u.toBlob(r.canvas, m, r.q || quality())).then(function (b) {
          u.dl(b, (r.name || u.baseName(state.files[0].file.name) + (t.suffix || '')) + '.' + u.mimeExt(b.type || m));
        });
        return;
      }
      var p = ui.progress(); outFiles.innerHTML = ''; outFiles.appendChild(p.el);
      var outs = [], i = 0;
      (function next() {
        if (i >= state.files.length) {
          p.set(null); outFiles.innerHTML = '';
          outFiles.appendChild(ui.files(outs, (t.zip || 'images') + '.zip'));
          if (outs.length > 1) u.zip(outs, (t.zip || 'images') + '.zip'); else if (outs[0]) u.dl(outs[0].blob, outs[0].name);
          DT.status('Done — ' + outs.length + ' file' + (outs.length === 1 ? '' : 's'), 'ok');
          return;
        }
        var it = state.files[i]; p.set(i / state.files.length, 'Processing ' + (i + 1) + ' of ' + state.files.length);
        process(it).then(function (r) { var m = r.mime || mime(); return (r.blob ? Promise.resolve(r.blob) : u.toBlob(r.canvas, m, r.q || quality())).then(function (b) { outs.push({ name: (r.name || u.baseName(it.file.name) + (t.suffix || '')) + '.' + u.mimeExt(b.type || m), blob: b }); }); })
          .catch(function (e) { u.toast(it.file.name + ': ' + e.message, 'err'); })
          .then(function () { i++; setTimeout(next, 0); });
      })();
    }
    state.multi = !!t.multi;
    var pend = DT.takeFiles();
    if (pend) load(pend.filter(function (f) { return /^image\//.test(f.type) || /\.svg$/i.test(f.name); }).slice(0, t.multi ? 99 : 1));
    ctx.rerender = function () { render(); };
  };

  /* files in → result out (PDF, archives, media, inspectors) */
  kinds.files = function (el, t, ctx) {
    var files = [];
    var drop = ui.dropzone({ accept: t.accept || '', anyType: t.anyType, multi: !!t.multi, label: t.drop || dropLabel(t), sub: t.sub, icon: t.dropIcon || 'upload', dir: t.dir, onFiles: add });
    var list = h('div', { class: 'dt-flist' });
    var optsEl = t.opts ? optsBlock(t, ctx, function (v, k) { if (t.auto && files.length) go(); }) : null;
    var vals = optsEl ? optsEl.values : {};
    var prog = ui.progress();
    var out = ui.output({ label: t.out || 'Result', dl: t.dl, zipName: t.zip, mono: t.mono });
    var btn = ui.btn(t.btn || 'Run', function () { go(); }, 'primary', t.btnIcon || 'play');
    var panel = h('div', { class: 'dt-fpanel', hidden: true }, list, optsEl ? h('div', { class: 'dt-optbar' }, optsEl) : null, t.auto ? null : h('div', { class: 'dt-actions' }, btn), prog.el);
    el.appendChild(drop); el.appendChild(panel); el.appendChild(out.el);
    out.el.hidden = true;
    function add(fs) {
      files = t.multi ? files.concat(fs) : fs.slice(0, 1);
      drop.classList.remove('big'); drop.classList.add('small');
      u.$$('.dt-drop-ic,.dt-drop-s,.dt-drop-local', drop).forEach(function (n) { n.remove(); });
      u.$('.dt-drop-t', drop).textContent = t.multi ? 'Add more files' : 'Replace file';
      panel.hidden = false; draw();
      if (t.onFiles) t.onFiles(files, vals, ctx);
      if (t.auto) go();
    }
    function draw() {
      list.innerHTML = '';
      files.forEach(function (f, i) {
        list.appendChild(h('div', { class: 'dt-fitem' }, h('span', { class: 'dt-fitem-i' }, DT.icon(iconFor(f), 16)), h('span', { class: 'dt-fitem-n' }, f.name || f.webkitRelativePath), h('span', { class: 'dt-fitem-s' }, u.bytes(f.size)),
          t.multi && t.order !== false ? ui.iconBtn('arrow-up', 'Move up', function () { if (i) { files.splice(i - 1, 0, files.splice(i, 1)[0]); draw(); } }, 'sm') : null,
          t.multi && t.order !== false ? ui.iconBtn('arrow-down', 'Move down', function () { if (i < files.length - 1) { files.splice(i + 1, 0, files.splice(i, 1)[0]); draw(); } }, 'sm') : null,
          ui.iconBtn('x', 'Remove', function () { files.splice(i, 1); draw(); if (!files.length) { panel.hidden = true; out.el.hidden = true; } }, 'sm')));
      });
      if (t.multi && files.length > 1) list.appendChild(h('div', { class: 'dt-muted' }, files.length + ' files · ' + u.bytes(files.reduce(function (a, f) { return a + f.size; }, 0))));
    }
    function go() {
      if (!files.length) return;
      if (t.min && files.length < t.min) { u.toast('Add at least ' + t.min + ' files.', 'err'); return; }
      btn.disabled = true; out.el.hidden = false; out.set({ note: 'Working…' });
      prog.set(0, 'Starting…');
      var c = Object.assign({}, ctx, { progress: prog.set, out: out });
      run(t.fn, [t.multi ? files : files[0], vals, c], function (r) {
        btn.disabled = false; prog.set(null);
        if (r && r.blob && !r.files) r = { files: [r] };
        if (Array.isArray(r) && r[0] && r[0].blob) r = { files: r };
        out.set(r);
        if (r && r.files && r.files.length === 1 && t.autoDl !== false) u.dl(r.files[0].blob, r.files[0].name);
      });
    }
    ctx.add = add; ctx.go = go;
    var pend = DT.takeFiles();
    if (pend) add(pend);
  };
  function dropLabel(t) {
    var a = String(t.accept || '').toLowerCase(), m = !!t.multi;
    if (t.dir) return 'Choose a folder';
    if (/pdf/.test(a) && !/image|audio|video/.test(a)) return m ? 'Drop PDFs here' : 'Drop a PDF';
    if (/^video|video\/\*/.test(a) && !/^audio/.test(a)) return m ? 'Drop videos here' : 'Drop a video';
    if (/^audio/.test(a)) return m ? 'Drop audio files here' : 'Drop an audio file';
    if (/^image/.test(a)) return m ? 'Drop images here' : 'Drop an image';
    if (/zip|tar|gz/.test(a)) return 'Drop an archive';
    return m ? 'Drop files here' : 'Drop a file';
  }
  function iconFor(f) {
    var n = (f.name || '').toLowerCase(), t = f.type || '';
    if (/pdf$/.test(n)) return 'file-text';
    if (/^image\//.test(t)) return 'image';
    if (/^audio\//.test(t)) return 'music';
    if (/^video\//.test(t)) return 'video';
    if (/\.(zip|rar|7z|tar|gz)$/.test(n)) return 'archive';
    return 'file';
  }

  kinds.custom = function (el, t, ctx) { return t.mount(el, ctx); };

  /* ===================================================================== settings */
  DT.settings = Object.assign({ theme: 'system', remember: true, sidebar: true }, u.store.get('settings', {}));
  DT.saveSettings = function () { u.store.set('settings', DT.settings); };
  function applyTheme() {
    var t = DT.settings.theme, dark = t === 'dark' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  }
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  /* ===================================================================== catalog */
  var C = DT.catalog || { cats: [], tools: [] };
  /* links to the Dart Browser marketing site: same origin when merged in, otherwise dartbrowser.com */
  function siteLink(p) { return DT.file || C.ext ? 'https://dartbrowser.com' + p : DT.href(p); }
  /* the tools' home page and the list of every tool: / and /tools/ on their own; /tools/ and /tools/all/
     when merged into dartbrowser.com, whose home page is DartBox */
  DT.home = C.home || '/';
  DT.allPath = C.all || '/tools/';
  /* dartbrowser.com's home page, DartBox: never a page of the tools app */
  var SITE_HOME = DT.file || C.ext ? 'https://dartbrowser.com/' : '/';
  var bySlug = {}, byCat = {};
  C.tools.forEach(function (t) { bySlug[t.s] = t; (byCat[t.c] = byCat[t.c] || []).push(t); });
  Object.keys(C.al || {}).forEach(function (a) { if (!bySlug[a] && bySlug[C.al[a]]) bySlug[a] = bySlug[C.al[a]]; });
  var catById = {}; C.cats.forEach(function (c) { catById[c.id] = c; });
  DT.tool = function (s) { return bySlug[s]; };
  DT.catOf = function (id) { return catById[id]; };

  DT.module = function (cat, mod, body) {
    var T = function (slug, name, desc, impl) {
      impl = impl || {};
      impl.slug = slug; impl.name = name; impl.desc = desc; impl.cat = impl.cat || cat;
      DT.impl[slug] = impl;
    };
    body(T, u, ui, DT);
    DT.loaded[mod] = true;
  };
  function loadModule(m) {
    if (DT.loaded[m]) return Promise.resolve();
    return DT.script(DT.base + 'app/tools/' + m + '.js?v=' + DT.version);
  }
  DT.useModule = loadModule;

  /* ===================================================================== router */
  var root, view, scroller, side, crumbs, searchModal;
  function routeFromLocation() {
    if (DT.file) return (location.hash.slice(1) || '/');
    var p = location.pathname, b = new URL(DT.base).pathname;
    if (p.indexOf(b) === 0) p = '/' + p.slice(b.length);
    p = p.replace(/index\.html$/, '');
    return p || '/';
  }
  DT.href = function (path) {
    if (DT.file) return DT.base + 'index.html#' + path;
    return new URL(DT.base).pathname.replace(/\/$/, '') + path;
  };
  DT.go = function (path, replace) {
    if (DT.file) { location.hash = path; return; }
    history[replace ? 'replaceState' : 'pushState']({}, '', DT.href(path));
    render(path);
  };
  window.addEventListener('popstate', function () { render(routeFromLocation()); });
  window.addEventListener('hashchange', function () { if (DT.file) render(routeFromLocation()); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-nav]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    DT.go(a.getAttribute('data-nav'));
    closeDrawer();
  });
  function link(path, kids, cls, extra) { return h('a', Object.assign({ href: DT.href(path), 'data-nav': path, class: cls || null }, extra || {}), kids); }
  DT.link = link;
  function toolPath(s) { return '/tools/' + s + '/'; }
  function catPath(c) { return '/' + c.path + '/'; }
  DT.toolPath = toolPath;

  /* ===================================================================== shell */
  function tile(catId, icon, size) {
    var c = catById[catId] || {};
    return h('span', { class: 'dt-tile', style: { '--tb': 'var(--c-' + (c.color || 'lav') + ')', '--tf': 'var(--c-' + (c.color || 'lav') + '-ink)' } }, DT.icon(icon || c.icon, size || 16));
  }
  DT.tile = tile;

  /* ---- dartbrowser.com header + footer, shared with the rest of the site */
  var LOGO_PATH = 'M4.4 14.2 26.3 4.6c.95-.42 1.9.53 1.48 1.48L18.2 27.9c-.44 1-1.9.9-2.2-.15l-2.3-8.1a1.2 1.2 0 0 0-.82-.82L4.6 16.5c-1.05-.3-1.15-1.8-.2-2.3Z';
  var LINKEDIN_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14ZM7.12 20.45H3.55V9h3.57v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.72v20.55C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.72C24 .77 23.2 0 22.22 0Z"/></svg>';
  function siteNavData() {
    return [
      [['DartBox', h('span', { class: 'dt-snav-new' }, 'New')], [
        ['DartBox', [['DartBox', SITE_HOME, 'Disposable computers for AI agents, on your Mac'], ['Install', SITE_HOME + '#install', 'One command in Terminal, about a minute'], ['Build from source', '/dartbox-build.html', 'If you want to build it yourself'], ['Security limits', SITE_HOME + '#limits', 'What it isolates, and what it does not']]],
        ['Open source', [['Source code', DT.DARTBOX, 'Apache-2.0, built on UTM'], ['Agent guide', DT.DARTBOX + '/blob/main/Documentation/Agents.md', 'Sessions, files, commands and screenshots'], ['Security model', DT.DARTBOX + '/blob/main/Documentation/SecurityModel.md', 'Every layer of isolation, written down'], ['Report a vulnerability', DT.DARTBOX + '/security/advisories/new', 'Privately, on GitHub']]]]],
      ['Browser', [
        ['The browser', [['Dart Browser', '/browser.html', 'Private beta now, full release in ' + DT.LAUNCH], ['Overview', '/product.html', 'How the three layers fit together'], ['All features', '/features.html', 'Every capability, with specs and known limits'], ['Dart Agent', '/product.html#agent', 'A local agent that reads your tabs, not your life'], ['Security layer', '/product.html#security', 'Hardware-bound keys, post-quantum by default']]],
        ['Choose your model', [['Bring your own model', '/product.html#byom', 'Cloud key, local runtime, or company gateway'], ['Security & data', '/security.html', 'Exactly what leaves your machine, and when'], ['Download Private Beta', '/private-beta.html', 'macOS and Windows, Linux in progress'], ['Dart Browser Tools', DT.home, C.tools.length + ' free tools that run in your browser']]]]],
      ['Research', [
        ['The group', [['Overview', '/research.html', 'Five areas, their leads, and the open problems'], ['Publications', '/publications.html', 'Papers, technical notes, preprints, and talks'], ['People', '/people.html', 'One researcher and three external advisors']]],
        ['Selected papers', [['Quantisation trade-offs', '/research-1.html', 'What actually runs inside a browser’s budget'], ['Prompt injection resistance', '/research-3.html', '1,400 attacks across nine vectors'], ['Open artefacts', '/open-source.html', 'Corpora, harnesses, and attribution tables']]]]],
      ['Pricing', '/pricing.html'],
      ['Blog', '/blog.html'],
      ['Company', [
        ['Dart Browser', [['About', '/about.html', 'Why we started, and what we refuse to build'], ['Careers', '/careers.html', 'Four open roles, all remote'], ['Contact', '/contact.html', 'A person reads every message']]]]],
      ['Security', '/security.html']];
  }
  /* a link that goes to the right place: app routes stay in the app, site pages and outside links leave it */
  function sA(p, kids, cls) {
    /* dartbrowser.com opens in the same tab, like the site's own pages; other sites in a new one */
    if (/^https:\/\/dartbrowser\.com\//.test(p)) return h('a', { href: p, class: cls || null }, kids);
    if (/^https?:/.test(p)) return h('a', { href: p, target: '_blank', rel: 'noopener', class: cls || null }, kids);
    if (/^mailto:/.test(p)) return h('a', { href: p, class: cls || null }, kids);
    if (/\.html/.test(p)) return h('a', { href: siteLink(p), class: cls || null }, kids);
    if (p === SITE_HOME || p.indexOf(SITE_HOME + '#') === 0) return h('a', { href: p, class: cls || null }, kids);
    return link(p, kids, cls);
  }
  function closeMenus(except) {
    u.$$('.dt-snav-i.is-open').forEach(function (i) { if (i === except) return; i.classList.remove('is-open'); var b = u.$('.dt-snav-b', i); if (b) b.setAttribute('aria-expanded', 'false'); });
  }
  function menu(label, panel, cls) {
    var b = h('button', { type: 'button', class: 'dt-snav-b', 'aria-expanded': 'false', 'aria-haspopup': 'true' }, label, DT.icon('chevron-down', 12));
    var it = h('div', { class: 'dt-snav-i' + (cls ? ' ' + cls : '') }, b, panel);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !it.classList.contains('is-open');
      closeMenus(it);
      it.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    /* keyboard: the menu stays open while focus is inside it */
    it.addEventListener('focusout', function (e) { if (!it.contains(e.relatedTarget)) { it.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); } });
    return it;
  }
  function siteNav() {
    var data = siteNavData(), items = [], compact = [];
    data.forEach(function (it) {
      if (typeof it[1] === 'string') { items.push(sA(it[1], it[0], 'dt-snav-a')); return; }
      items.push(menu(it[0], h('div', { class: 'dt-snav-p' + (it[1].length === 1 ? ' one' : '') }, it[1].map(function (g) {
        return h('div', { class: 'dt-snav-g' }, h('span', { class: 'dt-snav-gl' }, g[0]), g[1].map(function (l) { return sA(l[1], [h('b', null, l[0]), h('span', null, l[2])]); }));
      }))));
    });
    /* one menu with every page, for narrow screens */
    compact = [
      ['DartBox', [['DartBox', SITE_HOME], ['Install', SITE_HOME + '#install'], ['Build from source', '/dartbox-build.html'], ['Source code', DT.DARTBOX]]],
      ['Browser', [['Dart Browser', '/browser.html'], ['Overview', '/product.html'], ['All features', '/features.html'], ['Bring your own model', '/product.html#byom'], ['Pricing', '/pricing.html'], ['Download Private Beta', '/private-beta.html']]],
      ['Research', [['Overview', '/research.html'], ['Publications', '/publications.html'], ['People', '/people.html'], ['Open artefacts', '/open-source.html']]],
      ['Company', [['About', '/about.html'], ['Careers', '/careers.html'], ['Blog', '/blog.html'], ['Contact', '/contact.html'], ['Security & data', '/security.html']]]];
    var more = menu('Dart Browser', h('div', { class: 'dt-snav-p compact' }, compact.map(function (g) {
      return h('div', { class: 'dt-snav-g' }, h('span', { class: 'dt-snav-gl' }, g[0]), g[1].map(function (l) { return sA(l[1], h('b', null, l[0])); }));
    })), 'dt-snav-more');
    /* DartBox leads, then these tools, then everything else */
    return h('nav', { class: 'dt-snav', 'aria-label': 'Dart Browser website' }, items[0], link(DT.home, 'Tools', 'dt-snav-a dt-snav-tools', { title: 'Dart Browser Tools: ' + C.tools.length + ' free tools' }), items.slice(1), more);
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('.dt-snav-p a') || !e.target.closest('.dt-snav-i')) closeMenus();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var open = u.$('.dt-snav-i.is-open');
    if (!open) return;
    closeMenus();
    if (open.contains(document.activeElement)) u.$('.dt-snav-b', open).focus();
  });

  function siteFooter() {
    var N = C.tools.length, yr = Math.max(2026, new Date().getFullYear());
    function cp(id) { return catById[id] ? catPath(catById[id]) : DT.allPath; }
    var cols = [
      ['DartBox', [['DartBox', SITE_HOME], ['Install', SITE_HOME + '#install'], ['Build from source', '/dartbox-build.html'], ['How it works', SITE_HOME + '#how'], ['Security limits', SITE_HOME + '#limits'], ['Source code (Apache-2.0)', DT.DARTBOX]]],
      ['Tools', [['Dart Browser Tools', DT.home], ['All ' + N + ' tools', DT.allPath], ['Image tools', cp('images')], ['PDF tools', cp('pdf')], ['Developer tools', cp('developer')], ['About the tools', '/about-tools/'], ['FAQ', '/tools-faq/'], ['Source code (GPL-3.0)', DT.REPO]]],
      ['Browser', [['Dart Browser', '/browser.html'], ['Overview', '/product.html'], ['All features', '/features.html'], ['Dart Agent', '/product.html#agent'], ['Security layer', '/product.html#security'], ['Bring your own model', '/product.html#byom'], ['Pricing', '/pricing.html'], ['Private beta', '/private-beta.html']]],
      ['Research', [['Overview', '/research.html'], ['Publications', '/publications.html'], ['People', '/people.html'], ['Open artefacts', '/open-source.html'], ['research@dartbrowser.com', 'mailto:research@dartbrowser.com']]],
      ['Company', [['About', '/about.html'], ['Careers', '/careers.html'], ['Blog', '/blog.html'], ['Contact', '/contact.html']]],
      ['Trust', [['Security & data', '/security.html'], ['Privacy', '/privacy.html'], ['Terms', '/terms.html'], ['Tools privacy', '/tools-privacy/'], ['Tools terms', '/tools-terms/'], ['DartBox privacy', '/dartbox-privacy.html'], ['DartBox terms', '/dartbox-terms.html'], ['security@dartbrowser.com', 'mailto:security@dartbrowser.com'], ['legal@dartbrowser.com', 'mailto:legal@dartbrowser.com']]]];
    var seal = '<svg viewBox="0 0 120 120"><defs><path id="dt-seal-path" d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1-90 0"/></defs><g class="dt-seal-spin"><text font-family="Lora, Georgia, serif" font-size="10.5" font-weight="600" fill="currentColor"><textPath href="#dt-seal-path" textLength="279" lengthAdjust="spacing">DART BROWSER &#183; BUILT IN DELHI &amp; SF &#183;</textPath></text></g><circle cx="60" cy="60" r="31" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="60" cy="60" r="21" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="60" cy="60" r="11" fill="none" stroke="currentColor" stroke-width="1"/><g transform="translate(49.5 49.5) scale(0.66)"><path d="' + LOGO_PATH + '" fill="currentColor"/></g></svg>';
    /* the signup opens a ready-to-send email; the form itself never posts to a mailto: address,
       which browsers treat as an insecure form on an https page */
    var sfEmail = h('input', { id: 'dt-sf-email', name: 'email', type: 'email', placeholder: 'you@company.com', autocomplete: 'email', spellcheck: 'false', required: true });
    var sfNote = h('p', { class: 'dt-sf-ok', role: 'status', 'aria-live': 'polite' });
    var form = h('form', { class: 'dt-sf-form', onsubmit: function (e) {
        e.preventDefault();
        if (!sfEmail.checkValidity()) { sfEmail.reportValidity(); return; }
        location.href = 'mailto:team@dartbrowser.com?subject=' + encodeURIComponent('Subscribe me to the Dart newsletter') + '&body=' + encodeURIComponent('Please add ' + sfEmail.value.trim() + ' to the Dart newsletter.');
        sfNote.textContent = 'Your email app should open with the request ready to send.';
      } },
      h('label', { class: 'dt-vh', for: 'dt-sf-email' }, 'Email address'),
      sfEmail,
      h('button', { type: 'submit', class: 'dt-btn primary' }, 'Subscribe'));
    return h('footer', { class: 'dt-sf' },
      h('div', { class: 'dt-sf-w' },
        h('div', { class: 'dt-sf-sign' },
          h('div', null, h('h2', null, 'The web is changing shape. We’ll tell you how.'), h('p', null, 'Roughly one letter a month: what we shipped, what broke, and what we learned about running agents on your own hardware.')),
          h('div', null, form, sfNote, h('p', { class: 'dt-sf-fine' }, 'We use your address for this newsletter and nothing else. Unsubscribe from any issue. See the ', sA('/privacy.html', 'privacy policy'), '.'))),
        h('div', { class: 'dt-sf-top' },
          h('div', { class: 'dt-sf-brand' },
            h('a', { href: SITE_HOME, class: 'dt-sf-logo', 'aria-label': 'Dart Browser home' }, h('span', { html: '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="' + LOGO_PATH + '" fill="currentColor"/></svg>' }), h('span', { class: 'dt-sf-logo-t' }, 'Dart')),
            h('p', { class: 'dt-sf-tag' }, 'Disposable computers for your AI agents, free tools that run in your browser, and a Chromium browser with a local-first agent.'),
            h('p', { class: 'dt-sf-addr' }, 'Dart Browser', h('br'), 'LG-41, A 2/3, Lusa Tower', h('br'), 'Azadpur', h('br'), 'Delhi 110033, India'),
            h('ul', { class: 'dt-sf-social', 'aria-label': 'Social media' },
              h('li', null, h('a', { href: 'https://github.com/dartbrowser', target: '_blank', rel: 'noopener', 'aria-label': 'Dart Browser on GitHub' }, DT.icon('github', 15), h('span', null, 'GitHub'))),
              h('li', null, h('a', { href: 'https://linkedin.com/company/dart-browser', target: '_blank', rel: 'noopener', 'aria-label': 'Dart Browser on LinkedIn' }, h('span', { class: 'dt-sf-ic', html: LINKEDIN_SVG }), h('span', null, 'LinkedIn'))))),
          cols.map(function (c) {
            return h('div', { class: 'dt-sf-col' }, h('h3', null, c[0]), h('ul', null, c[1].map(function (l) { return h('li', null, sA(l[1], l[0], /^mailto:/.test(l[1]) ? 'dt-sf-mail' : null)); })));
          }),
          h('div', { class: 'dt-sf-seal', 'aria-hidden': 'true', html: seal })),
        h('div', { class: 'dt-sf-bot' },
          h('div', null, h('b', null, 'Copyright'), '© 2025–' + yr + ' Dart Browser'),
          h('div', null, h('b', null, 'Designed and built in'), 'Delhi & SF'),
          h('div', { class: 'dt-sf-r' }, 'DartBox is free software under Apache-2.0, based on UTM. Dart Browser Tools is free software under GPL-3.0. Dart Browser is built on Chromium, an independent open-source project. We are not affiliated with or endorsed by Google.'))),
      h('div', { class: 'dt-sf-sky', 'aria-hidden': 'true' }, h('div', null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function () { return h('i'); }))));
  }

  function buildShell() {
    root = u.$('#dt-root');
    root.innerHTML = '';
    root.className = 'dt-app' + (DT.settings.sidebar === false ? ' side-off' : '');
    side = h('aside', { class: 'dt-side', 'aria-label': 'Tools navigation' });
    var brand = h('div', { class: 'dt-brand' },
      link(DT.home, [h('span', { class: 'dt-logo', html: '<svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><rect width="64" height="64" rx="15" fill="currentColor"/><g transform="translate(12.5 12.5) scale(1.22)"><path d="M4.4 14.2 26.3 4.6c.95-.42 1.9.53 1.48 1.48L18.2 27.9c-.44 1-1.9.9-2.2-.15l-2.3-8.1a1.2 1.2 0 0 0-.82-.82L4.6 16.5c-1.05-.3-1.15-1.8-.2-2.3Z" fill="var(--paper)"/></g></svg>' }),
        h('span', { class: 'dt-brand-t' }, h('b', null, 'Dart Tools'), h('small', null, 'Runs in your browser'))], 'dt-brand-l'),
      ui.iconBtn('panel-left-close', 'Collapse sidebar', function () { DT.settings.sidebar = false; DT.saveSettings(); root.classList.add('side-off'); }, 'dt-side-x'));
    var sbtn = h('button', { type: 'button', class: 'dt-sbtn', onclick: openSearch }, DT.icon('search', 16), h('span', null, 'Search ' + C.tools.length + ' tools'), h('kbd', null, 'Ctrl K'));
    var nav = h('nav', { class: 'dt-nav' },
      link(DT.home, [DT.icon('house', 17), h('span', { class: 'dt-nav-t' }, 'Home')], 'dt-nav-i', { 'data-r': DT.home }),
      link('/recent/', [DT.icon('history', 17), h('span', { class: 'dt-nav-t' }, 'Recent')], 'dt-nav-i', { 'data-r': '/recent/' }),
      link('/favorites/', [DT.icon('star', 17), h('span', { class: 'dt-nav-t' }, 'Favorites')], 'dt-nav-i', { 'data-r': '/favorites/' }),
      link(DT.allPath, [DT.icon('layout-grid', 17), h('span', { class: 'dt-nav-t' }, 'All tools'), h('span', { class: 'dt-count' }, C.tools.length)], 'dt-nav-i', { 'data-r': DT.allPath }),
      h('div', { class: 'dt-nav-l' }, 'Categories'),
      C.cats.map(function (c) {
        var tools = byCat[c.id] || [];
        var open = false;
        var sub = h('div', { class: 'dt-nav-sub', hidden: true },
          tools.filter(function (t) { return t.f; }).slice(0, 4).map(function (t) { return link(toolPath(t.s), t.n, 'dt-nav-s'); }),
          link(catPath(c), 'All ' + tools.length + ' ' + c.name.toLowerCase() + ' tools', 'dt-nav-s dt-nav-all'));
        var chev = h('button', { type: 'button', class: 'dt-chev', 'aria-label': 'Show ' + c.name + ' tools', 'aria-expanded': 'false', onclick: function (e) { e.preventDefault(); e.stopPropagation(); open = !open; sub.hidden = !open; chev.setAttribute('aria-expanded', open); chev.classList.toggle('on', open); } }, DT.icon('chevron-right', 14));
        var row = h('div', { class: 'dt-nav-c', 'data-cat': c.id }, link(catPath(c), [tile(c.id, c.icon, 14), h('span', { class: 'dt-nav-t' }, c.name), h('span', { class: 'dt-count' }, tools.length)], 'dt-nav-i', { 'data-r': catPath(c) }), chev);
        row.sub = sub; row.chev = chev; row.setOpen = function (v) { open = v; sub.hidden = !v; chev.classList.toggle('on', v); chev.setAttribute('aria-expanded', v); };
        return [row, sub];
      }));
    var foot = h('div', { class: 'dt-side-f' },
      h('a', { class: 'dt-oss', href: DT.REPO, target: '_blank', rel: 'noopener' }, DT.icon('github', 18), h('span', null, h('b', null, 'Open source'), h('small', null, 'GPL-3.0 · Star on GitHub')), DT.icon('arrow-up-right', 14)),
      h('a', { class: 'dt-box', href: SITE_HOME }, DT.icon('box', 17), h('span', null, h('b', null, 'DartBox', h('i', null, 'New')), h('small', null, 'Computers for AI agents')), DT.icon('arrow-up-right', 14)),
      h('a', { class: 'dt-cta', href: siteLink('/browser.html') }, DT.icon('send', 16), h('span', null, h('b', null, 'Dart Browser'), h('small', null, 'Full browser · ' + DT.LAUNCH)), DT.icon('arrow-up-right', 14)),
      h('div', { class: 'dt-side-links' }, link('/about-tools/', 'About'), link('/tools-privacy/', 'Privacy'), link('/tools-terms/', 'Terms'), link('/tools-contact/', 'Contact')));
    u.add(side, [brand, sbtn, h('div', { class: 'dt-side-scroll' }, nav), foot]);
    crumbs = h('nav', { class: 'dt-crumbs', 'aria-label': 'Breadcrumb' });
    var top = h('header', { class: 'dt-top' },
      ui.iconBtn('menu', 'Open tools menu', openDrawer, 'dt-burger'),
      ui.iconBtn('panel-left-open', 'Show sidebar', function () { DT.settings.sidebar = true; DT.saveSettings(); root.classList.remove('side-off'); }, 'dt-side-o'),
      siteNav(),
      h('div', { class: 'dt-top-r' },
        h('button', { type: 'button', class: 'dt-top-search', onclick: openSearch, title: 'Search ' + C.tools.length + ' tools (Ctrl K)', 'aria-label': 'Search tools' }, DT.icon('search', 15), h('span', null, 'Search'), h('kbd', null, 'Ctrl K')),
        h('a', { class: 'dt-gh', href: DT.REPO, target: '_blank', rel: 'noopener', title: 'Dart Browser Tools is open source (GPL-3.0). View the code on GitHub.', 'aria-label': 'Open source on GitHub' }, DT.icon('github', 15), h('span', null, 'Open source')),
        ui.iconBtn('moon', 'Toggle dark mode', function () { var d = document.documentElement.classList.contains('dark'); DT.settings.theme = d ? 'light' : 'dark'; DT.saveSettings(); applyTheme(); }, 'dt-theme'),
        link('/settings/', DT.icon('settings', 17), 'dt-ibtn', { title: 'Settings', 'aria-label': 'Settings' }),
        h('a', { class: 'dt-beta', href: siteLink('/private-beta.html') }, h('span', { class: 'dt-beta-x' }, 'Download '), 'Private Beta')));
    view = h('main', { id: 'main', class: 'dt-vmain', tabindex: '-1' });
    scroller = h('div', { class: 'dt-view' }, view, siteFooter());
    var status = h('footer', { class: 'dt-status' }, h('div', { class: 'dt-status-l' }, h('i', { class: 'dt-dot' }), h('span', { id: 'dt-status-msg' }, 'Ready')), h('div', { class: 'dt-status-r' }, 'Runs in this browser · nothing uploaded'));
    var scrim = h('div', { class: 'dt-scrim', onclick: closeDrawer });
    u.add(root, [h('a', { class: 'dt-skip', href: '#main' }, 'Skip to content'), side, scrim, h('div', { class: 'dt-main' }, top, scroller, status)]);
  }
  function openDrawer() { root.classList.add('drawer'); }
  function closeDrawer() { root && root.classList.remove('drawer'); }

  function setCrumbs(parts) {
    crumbs.innerHTML = '';
    crumbs.hidden = parts.length < 2;
    parts.forEach(function (p, i) {
      if (i) crumbs.appendChild(h('span', { class: 'dt-crumb-sep' }, '/'));
      crumbs.appendChild(p[1] ? link(p[1], p[0]) : h('span', { class: 'dt-crumb-cur' }, p[0]));
    });
  }
  /* breadcrumbs sit at the top of the page itself */
  function placeCrumbs() {
    var pg = u.$('.dt-page', view);
    if (pg && pg.firstChild !== crumbs) pg.insertBefore(crumbs, pg.firstChild);
  }
  function markNav(path, catId) {
    u.$$('.dt-nav-i', side).forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-r') === path); });
    u.$$('.dt-nav-c', side).forEach(function (r) { var on = r.getAttribute('data-cat') === catId; r.classList.toggle('in', on); if (on) r.setOpen(true); });
  }
  function setMeta(title, desc) {
    document.title = title;
    var m = u.$('meta[name="description"]'); if (m && desc) m.setAttribute('content', desc);
  }

  function render(path) {
    DT.onPaste = null; DT.status('Ready'); closeMenus();
    if (DT.cleanup) { try { DT.cleanup(); } catch (e) {} DT.cleanup = null; }
    view.innerHTML = ''; scroller.scrollTop = 0;
    if (!/\/$/.test(path) && !/\.\w+$/.test(path)) path += '/';
    route(path);
    placeCrumbs();
  }
  function route(path) {
    var m;
    /* "/" too, in case an older offline copy of the app opens there */
    if (path === DT.home || path === '/') return pageHome();
    if (path === DT.allPath) return pageAll();
    if ((m = /^\/tools\/([a-z0-9-]+)\/$/.exec(path))) return pageTool(m[1]);
    if (path === '/recent/') return pageList('recent');
    if (path === '/favorites/') return pageList('favorites');
    if (path === '/settings/') return pageSettings();
    var ik = path.slice(1, -1); if (INFO.indexOf(ik) >= 0) return pageInfo(ik);
    var cat = C.cats.filter(function (c) { return catPath(c) === path; })[0];
    if (cat) return pageCat(cat);
    page404(path);
  }

  /* ---- cards */
  function toolCard(t, opts) {
    opts = opts || {};
    var fav = isFav(t.s);
    return link(toolPath(t.s), [
      h('div', { class: 'dt-tc-top' }, tile(t.c, t.i, 17), h('span', { class: 'dt-tc-cat' }, (catById[t.c] || {}).name), fav ? h('span', { class: 'dt-tc-fav' }, DT.icon('star', 13)) : null),
      h('div', { class: 'dt-tc-n' }, t.n),
      opts.desc === false ? null : h('div', { class: 'dt-tc-d' }, t.d)
    ], 'dt-tc');
  }
  DT.toolCard = toolCard;
  function grid(tools, cls) { return h('div', { class: 'dt-grid ' + (cls || '') }, tools.map(function (t) { return toolCard(t); })); }

  /* ---- shared bits */
  var INFO = ['about-tools', 'tools-faq', 'tools-open-source', 'tools-security', 'tools-privacy', 'tools-terms', 'tools-contact'];
  var INFO_NAMES = { 'about-tools': 'About', 'tools-faq': 'FAQ', 'tools-open-source': 'Open source', 'tools-security': 'Security', 'tools-privacy': 'Privacy', 'tools-terms': 'Terms', 'tools-contact': 'Contact' };
  var CAT_WORD = { images: 'Image', files: 'File', utilities: 'Utility' };
  function catTitle(c) { return (CAT_WORD[c.id] || c.name) + ' tools'; }
  function cs(c) { return '--tb:var(--c-' + c.color + ');--tf:var(--c-' + c.color + '-ink)'; }
  function loadPages() { return DT.PAGES ? Promise.resolve() : DT.script(DT.base + 'app/pages.js?v=' + DT.version); }
  DT.loadPages = loadPages;
  function pageCtx() { return { n: C.tools.length, ncats: C.cats.length, repo: DT.REPO, launch: DT.LAUNCH, credits: C.credits || [] }; }
  /* make links inside generated HTML work in the app (and from file://) */
  function fixLinks(el) {
    u.$$('a[href]', el).forEach(function (a) {
      var href = a.getAttribute('href');
      if (/^\//.test(href)) { if (/\.html$/.test(href)) a.setAttribute('href', siteLink(href)); else { a.setAttribute('href', DT.href(href)); a.setAttribute('data-nav', href); } }
      else if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    });
    return el;
  }
  function featuredOf(c, n) {
    var tools = byCat[c.id] || [], out = tools.filter(function (t) { return t.f; });
    POP.forEach(function (s) { var t = bySlug[s]; if (t && t.c === c.id && out.indexOf(t) < 0) out.push(t); });
    tools.forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); });
    return out.slice(0, n);
  }
  function featCard(t, big) {
    var c = catById[t.c] || {};
    return link(toolPath(t.s), [
      h('div', { class: 'dt-fc-h' }, h('span', null, c.name), h('span', null, 'Featured')),
      h('div', { class: 'dt-fc-art' }, h('span', { class: 'dt-fc-ic' }, DT.icon(t.i, big ? 60 : 44))),
      h('div', { class: 'dt-fc-b' }, h('div', { class: 'dt-fc-t' }, tile(t.c, t.i, big ? 18 : 16), h('b', null, t.n)), h('p', null, t.d), h('span', { class: 'dt-fc-go' }, 'Open ', DT.icon('arrow-right', 14)))
    ], 'dt-fc' + (big ? ' big' : ''), { style: cs(c) });
  }
  function popItem(t) { return link(toolPath(t.s), [tile(t.c, t.i, 18), h('span', { class: 'dt-pop-t' }, h('b', null, t.n), h('small', null, t.d))], 'dt-pop-i'); }
  function rowCard(t) { return link(toolPath(t.s), [tile(t.c, t.i, 17), h('span', { class: 'dt-row-t' }, h('b', null, t.n), h('small', null, t.d))], 'dt-row'); }
  function chip(t) { return link(toolPath(t.s), [tile(t.c, t.i, 13), h('span', null, t.n)], 'dt-tchip'); }
  function emptyCard(ic, title, text) { return h('div', { class: 'dt-emptycard' }, DT.icon(ic, 22), h('b', null, title), h('p', null, text)); }

  /* ---- home */
  var POP = ['image-compress', 'pdf-merge', 'image-resize', 'json-formatter', 'pdf-compress', 'remove-background', 'qr-generator', 'word-counter', 'image-convert', 'pdf-to-jpg', 'password-generator', 'base64', 'regex-tester', 'csv-to-json', 'video-to-gif', 'unit-converter'];
  var QUICK = ['photo-editor', 'image-compress', 'pdf-merge', 'pdf-editor', 'csv-studio', 'json-formatter', 'password-generator', 'unit-converter', 'zip-create', 'word-counter', 'audio-trimmer', 'screen-recorder'];
  var TRY = ['image-compress', 'pdf-merge', 'remove-background', 'json-formatter', 'pdf-sign', 'video-to-gif'];
  /* the hero's search box: type, see matching tools, open one with Enter */
  function heroSearch() {
    var n = C.tools.length, items = [], sel = 0;
    var input = h('input', { type: 'search', class: 'dt-hs-in', placeholder: 'Search ' + n + ' tools, for example “compress pdf”', 'aria-label': 'Search tools', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'dt-hs-list', 'aria-autocomplete': 'list' });
    var list = h('div', { class: 'dt-hs-list', id: 'dt-hs-list', role: 'listbox', 'aria-label': 'Matching tools', hidden: true });
    var box = h('div', { class: 'dt-hs' }, h('label', { class: 'dt-hs-f' }, DT.icon('search', 20), input, h('kbd', { title: 'Press / to search' }, '/')), list);
    function mark() {
      u.$$('.dt-hs-i', list).forEach(function (a, i) { a.classList.toggle('on', i === sel); a.setAttribute('aria-selected', i === sel ? 'true' : 'false'); });
      if (items.length) input.setAttribute('aria-activedescendant', 'dt-hs-o' + sel); else input.removeAttribute('aria-activedescendant');
    }
    function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); }
    function draw() {
      var q = input.value.trim();
      items = q ? searchTools(q, 7) : [];
      list.innerHTML = '';
      if (!q) { close(); return; }
      if (!items.length) list.appendChild(h('div', { class: 'dt-hs-empty' }, 'No tool matches “' + q + '”. Try a shorter word, or ', link(DT.allPath, 'browse all ' + n + ' tools'), '.'));
      items.forEach(function (t, i) {
        var a = link(toolPath(t.s), [tile(t.c, t.i, 16), h('span', { class: 'dt-hs-t' }, h('b', null, t.n), h('small', null, t.d)), h('span', { class: 'dt-hs-c' }, (catById[t.c] || {}).name)], 'dt-hs-i', { role: 'option', id: 'dt-hs-o' + i, 'aria-selected': 'false' });
        a.addEventListener('mousemove', function () { if (sel !== i) { sel = i; mark(); } });
        list.appendChild(a);
      });
      list.hidden = false; input.setAttribute('aria-expanded', 'true'); mark();
    }
    input.addEventListener('input', function () { sel = 0; draw(); });
    input.addEventListener('focus', function () { if (input.value.trim()) draw(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); sel = (sel + 1) % items.length; mark(); }
      else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; mark(); }
      else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); DT.go(toolPath(items[sel].s)); }
      else if (e.key === 'Escape') { if (input.value) { input.value = ''; draw(); } else input.blur(); }
    });
    box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) close(); });
    return box;
  }
  function pageHome() {
    setCrumbs([['Home']]); markNav(DT.home);
    setMeta('Dart Browser Tools: ' + C.tools.length + '+ free tools that run in your browser', null);
    var n = C.tools.length;
    var hero = h('section', { class: 'dt-hx' },
      h('div', { class: 'dt-hx-l' },
        h('ul', { class: 'dt-hx-facts', 'aria-label': 'About Dart Browser Tools' },
          h('li', null, DT.icon('users', 15), h('span', null, h('b', null, DT.USERS), ' people use Dart Tools')),
          h('li', null, h('a', { href: DT.REPO, target: '_blank', rel: 'noopener' }, DT.icon('github', 15), h('span', null, 'Open source, GPL-3.0'))),
          h('li', null, h('a', { href: SITE_HOME }, DT.icon('box', 15), h('span', null, h('b', null, 'New:'), ' DartBox, computers for your AI agents'))),
          h('li', null, h('a', { href: siteLink('/browser.html') }, h('i', { class: 'dt-dot' }), h('span', null, 'The full Dart Browser arrives in ', h('b', null, DT.LAUNCH))))),
        h('h1', { class: 'dt-hx-h' }, 'Every tool you need, right in your browser.'),
        h('p', { class: 'dt-hx-p' }, n + ' free tools for images, PDFs, data, code, files and media. They run on this device, so nothing you open is ever uploaded.'),
        heroSearch(),
        h('div', { class: 'dt-hx-try' }, h('span', null, 'Popular'), TRY.map(function (s) { return bySlug[s]; }).filter(Boolean).map(function (t) { return link(toolPath(t.s), [tile(t.c, t.i, 13), h('span', null, t.n)], 'dt-try'); }))),
      h('div', { class: 'dt-hx-r' }, dropAnything()),
      h('div', { class: 'dt-hx-glow', 'aria-hidden': 'true' }));
    var quick = QUICK.map(function (s) { return bySlug[s]; }).filter(Boolean);
    var popular = h('section', { class: 'dt-hsec', 'aria-labelledby': 'h-popular' },
      h('div', { class: 'dt-hsec-h' }, h('h2', { id: 'h-popular' }, 'Popular tools'), link(DT.allPath, 'See all ' + n, 'dt-hsec-more')),
      h('div', { class: 'dt-pop' }, quick.map(popItem)));
    var recent = u.store.get('recent', []).map(function (s) { return bySlug[s]; }).filter(Boolean).slice(0, 8);
    var favs = u.store.get('fav', []).map(function (s) { return bySlug[s]; }).filter(Boolean).slice(0, 8);
    var yours = recent.length || favs.length ? h('section', { class: 'dt-hsec dt-yours', 'aria-labelledby': 'h-yours' },
      h('div', { class: 'dt-hsec-h' }, h('h2', { id: 'h-yours' }, 'Pick up where you left off'), link(favs.length ? '/favorites/' : '/recent/', favs.length ? 'Your favourites' : 'All recent tools', 'dt-hsec-more')),
      h('div', { class: 'dt-tchips' }, favs.map(chip), recent.filter(function (t) { return favs.indexOf(t) < 0; }).map(chip))) : null;
    var dir = h('section', { class: 'dt-hsec dt-dir', id: 'categories', 'aria-labelledby': 'h-dir' },
      h('div', { class: 'dt-hsec-h' }, h('h2', { id: 'h-dir' }, 'Browse by category'), h('span', { class: 'dt-hsec-note' }, n + ' tools in ' + C.cats.length + ' categories')),
      h('nav', { class: 'dt-dir-idx', 'aria-label': 'Categories' }, C.cats.map(function (c) { return link(catPath(c), [tile(c.id, c.icon, 15), h('span', null, c.name), h('small', null, (byCat[c.id] || []).length)], 'dt-dir-chip'); })),
      C.cats.map(catBand));
    u.add(view, [h('div', { class: 'dt-page dt-home' }, hero, yours, popular, familyBand(), dir, ossBand(), whyBlock())]);
    var slash = function (e) {
      var inp = u.$('.dt-hs-in');
      if (e.key === '/' && inp && !/input|textarea|select/i.test(e.target.tagName) && !e.target.isContentEditable) { e.preventDefault(); e.stopImmediatePropagation(); inp.focus(); }
    };
    document.addEventListener('keydown', slash, true);
    DT.cleanup = function () { document.removeEventListener('keydown', slash, true); };
  }
  /* one row per category: what it covers, and the tools people open most */
  function catBand(c) {
    var tools = byCat[c.id] || [], top = featuredOf(c, 9);
    return h('section', { class: 'dt-band', style: cs(c), id: 'sec-' + c.id, 'aria-labelledby': 'h-' + c.id },
      h('div', { class: 'dt-band-h' },
        tile(c.id, c.icon, 20),
        h('div', null, h('h3', { id: 'h-' + c.id }, link(catPath(c), catTitle(c))), h('p', null, c.blurb)),
        link(catPath(c), ['All ' + tools.length, h('span', { class: 'dt-vh' }, ' ' + catTitle(c).toLowerCase())], 'dt-band-all')),
      h('ul', { class: 'dt-band-l' }, top.map(function (t) { return h('li', null, link(toolPath(t.s), [DT.icon(t.i, 16), h('span', null, t.n)])); })));
  }
  /* the rest of the family: DartBox, which leads dartbrowser.com, then the browser */
  function familyBand() {
    var dots = function () { return h('span', { class: 'dt-fam-dots' }, h('i'), h('i'), h('i')); };
    var box = h('article', { class: 'dt-fam dt-fam-box', 'aria-labelledby': 'h-dartbox' },
      h('div', { class: 'dt-fam-vis', 'aria-hidden': 'true' },
        h('div', { class: 'dt-fam-term' }, dots(),
          // cut in the middle on narrow cards, so the two commands still read differently
          h('code', { class: 'mid' }, h('span', { class: 'p' }, '$ '), h('span', { class: 'cut' }, 'curl -fsSL https://dartbrowser.com/dartbox/'), h('span', null, 'install.sh | bash')),
          h('code', { class: 'mid' }, h('span', { class: 'p' }, '$ '), h('span', { class: 'cut' }, 'curl -fsSL https://dartbrowser.com/dartbox/'), h('span', null, 'ubuntu.sh | bash')),
          h('code', { class: 'out' }, 'Ubuntu is ready in DartBox as "Ubuntu Agent".'),
          h('code', null, h('span', { class: 'p' }, '$ '), 'dartctl session create "Ubuntu Agent"'),
          h('code', { class: 'out' }, 'agent-7f3c · disposable · nothing of yours shared'))),
      h('div', { class: 'dt-fam-t' },
        h('span', { class: 'dt-fam-tag' }, h('i', { class: 'dt-dot' }), 'New · Open source'),
        h('h3', { id: 'h-dartbox' }, h('a', { href: SITE_HOME }, 'DartBox')),
        h('p', { class: 'dt-fam-lede' }, 'Disposable computers for your AI agents, on the Mac you already have.'),
        h('p', null, 'Every agent gets its own virtual machine, with root and a terminal, a desktop when it needs one, and none of your files, clipboard or devices. When the work is done, the whole machine is thrown away.'),
        h('div', { class: 'dt-fam-a' },
          h('a', { class: 'dt-btn primary', href: SITE_HOME }, h('span', null, 'Meet DartBox'), DT.icon('arrow-right', 15)),
          h('a', { class: 'dt-btn', href: SITE_HOME + '#install' }, h('span', null, 'Install in one command')))));
    var browser = h('article', { class: 'dt-fam dt-fam-browser', 'aria-labelledby': 'h-dbrowser' },
      h('div', { class: 'dt-fam-vis', 'aria-hidden': 'true' },
        h('div', { class: 'dt-fam-win' }, dots(),
          h('div', { class: 'dt-fam-url' }, 'dart://agent / ', h('b', null, 'research task')),
          h('div', { class: 'dt-fam-row' }, h('span', null, 'model'), h('b', null, 'Llama 3.3 70B · local')),
          h('div', { class: 'dt-fam-row' }, h('span', null, 'identity'), h('b', null, 'in the security chip')),
          h('div', { class: 'dt-fam-row' }, h('span', null, 'sent to the cloud'), h('b', { class: 'ok' }, '0 bytes')))),
      h('div', { class: 'dt-fam-t' },
        h('span', { class: 'dt-fam-tag' }, h('i', { class: 'dt-dot' }), 'Private beta · Full release ' + DT.LAUNCH),
        h('h3', { id: 'h-dbrowser' }, h('a', { href: siteLink('/browser.html') }, 'Dart Browser')),
        h('p', { class: 'dt-fam-lede' }, 'A Chromium browser with a local-first agent and hardware-bound cryptography.'),
        h('p', null, 'Bring your own model. The agent runs on your machine, your identity lives in your device’s security chip, and we never mark up your inference.'),
        h('div', { class: 'dt-fam-a' },
          h('a', { class: 'dt-btn primary', href: siteLink('/browser.html') }, h('span', null, 'See Dart Browser'), DT.icon('arrow-right', 15)),
          h('a', { class: 'dt-btn', href: siteLink('/private-beta.html') }, h('span', null, 'Download Private Beta')))));
    return h('section', { class: 'dt-hsec dt-family', 'aria-labelledby': 'h-family' },
      h('div', { class: 'dt-hsec-h' }, h('h2', { id: 'h-family' }, 'More from Dart'), h('span', { class: 'dt-hsec-note' }, 'Made by the team behind these tools')),
      h('div', { class: 'dt-fam-grid' }, box, browser));
  }
  function ossBand() {
    return h('section', { class: 'dt-ossband' },
      h('div', { class: 'dt-ossband-t' }, h('h2', { class: 'dt-big' }, 'Built in the open.'), h('p', null, 'Every tool is free software under the GPL-3.0 licence. Read the code your browser runs, host your own copy, or help build the next tool.')),
      h('div', { class: 'dt-ossband-a' }, h('a', { class: 'dt-btn lg', href: DT.REPO, target: '_blank', rel: 'noopener' }, DT.icon('github', 16), h('span', null, 'View the code on GitHub')), link('/tools-open-source/', [DT.icon('scale', 16), h('span', null, 'Licence and credits')], 'dt-btn lg dt-btn-inv')));
  }
  function whyBlock() {
    var items = [['cloud-off', 'Nothing is uploaded', 'Files, text and images are processed by your own browser. No server ever receives them.'],
      ['wifi-off', 'Works offline', 'After your first visit the tools are cached on your device. Save every tool for offline use in Settings.'],
      ['user-x', 'No account, no tracking', 'No cookies, analytics or ads. Favourites and recent tools stay in your browser.'],
      ['zap', 'Fast on any device', 'Each tool loads only the code it needs, so big image and PDF jobs start right away.']];
    return h('section', { class: 'dt-why', 'aria-label': 'Why Dart Browser Tools' }, items.map(function (i) { return h('div', { class: 'dt-why-i' }, h('span', { class: 'dt-why-ic' }, DT.icon(i[0], 18)), h('h3', null, i[1]), h('p', null, i[2])); }));
  }

  var DROP_MAP = [
    [/^image\/svg/, ['svg-optimizer', 'svg-to-png', 'svg-inspector', 'image-to-base64']],
    [/^image\//, ['image-compress', 'image-resize', 'image-convert', 'image-crop', 'photo-editor', 'remove-background', 'images-to-pdf', 'exif-viewer', 'image-filters', 'image-to-base64', 'color-extractor', 'image-watermark']],
    [/pdf$/, ['pdf-merge', 'pdf-compress', 'pdf-split', 'pdf-to-jpg', 'pdf-organizer', 'pdf-rotate', 'pdf-to-text', 'pdf-sign', 'pdf-watermark', 'pdf-page-numbers', 'pdf-protect', 'pdf-viewer']],
    [/\.(csv|tsv)$|text\/csv/, ['csv-studio', 'csv-to-json', 'csv-analyzer', 'csv-chart', 'csv-cleaner', 'csv-duplicates', 'csv-to-sql']],
    [/\.json$|application\/json/, ['json-formatter', 'json-viewer', 'json-to-csv', 'json-to-typescript', 'json-validator', 'yaml-json']],
    [/^audio\//, ['audio-trimmer', 'audio-converter', 'audio-waveform', 'audio-volume', 'audio-speed', 'normalize-audio', 'audio-inspector']],
    [/^video\//, ['video-to-gif', 'video-trim', 'video-compress', 'video-frames', 'extract-audio', 'video-converter', 'video-thumbnails', 'mute-video']],
    [/\.(zip)$|zip/, ['zip-extract', 'file-inspector', 'file-hash']],
    [/\.(tar|tgz|gz)$|gzip|x-tar/, ['tar-extract', 'gzip-tool', 'file-inspector']],
    [/\.(srt|vtt)$/, ['burn-subtitles', 'text-encoding-converter']],
    [/\.(md|markdown)$/, ['markdown-preview', 'markdown-to-pdf', 'markdown-to-html', 'word-counter']],
    [/\.docx$/, ['docx-to-pdf', 'file-inspector']],
    [/\.pptx$/, ['pptx-to-pdf', 'file-inspector']],
    [/\.(ttf|otf|woff2?)$/, ['font-inspector']],
    [/\.(html?)$/, ['html-to-pdf', 'html-formatter', 'html-to-markdown', 'html-minifier']],
    [/^text\/|\.(txt|log)$/, ['word-counter', 'text-cleaner', 'case-converter', 'remove-duplicate-lines', 'sort-lines', 'text-to-pdf']],
    [/.*/, ['file-inspector', 'file-hash', 'file-type-detector', 'hex-viewer', 'encrypt-file', 'zip-create', 'split-file']]
  ];
  function suggestFor(files) {
    var f = files[0], key = (f.type || '') + ' ' + f.name.toLowerCase();
    if (files.length > 1 && files.every(function (x) { return /^image\//.test(x.type); })) return ['batch-compress', 'batch-resize', 'batch-convert', 'images-to-pdf', 'image-combine', 'contact-sheet', 'gif-maker'];
    if (files.length > 1 && files.every(function (x) { return /pdf$/i.test(x.name); })) return ['pdf-merge', 'pdf-compress', 'pdf-interleave'];
    if (files.length > 1 && files.every(function (x) { return /^audio\//.test(x.type); })) return ['audio-joiner', 'audio-converter', 'file-hash'];
    if (files.length > 1 && files.every(function (x) { return /^video\//.test(x.type); })) return ['video-merger', 'file-hash', 'zip-create'];
    if (files.length > 1) return ['zip-create', 'batch-rename', 'duplicate-files', 'file-hash', 'file-type-detector'];
    for (var i = 0; i < DROP_MAP.length; i++) if (DROP_MAP[i][0].test(key)) return DROP_MAP[i][1];
    return [];
  }
  function suggestText(s) {
    var t = s.trim();
    if (/^[\[{]/.test(t)) { try { JSON.parse(t); return ['json-formatter', 'json-viewer', 'json-to-csv', 'json-to-typescript', 'json-minifier']; } catch (e) {} }
    if (/^https?:\/\/\S+$/.test(t)) return ['url-parser', 'utm-cleaner', 'qr-generator', 'url-encoder', 'url-cleaner'];
    if (/^eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(t)) return ['jwt-decoder', 'base64-decode'];
    if (/^[A-Za-z0-9+\/=\s]{16,}$/.test(t) && t.length % 4 === 0) return ['base64-decode', 'base64', 'hash-generator'];
    if (/^\s*(select|insert|update|delete|create)\s/i.test(t)) return ['sql-formatter', 'sql-minifier'];
    if (/^\s*</.test(t)) return ['html-formatter', 'xml-formatter', 'html-to-markdown', 'strip-html-tags'];
    if (/,/.test(t) && t.split('\n').length > 1) return ['csv-to-json', 'csv-studio', 'csv-analyzer'];
    return ['word-counter', 'case-converter', 'text-cleaner', 'remove-duplicate-lines', 'sort-lines', 'find-replace', 'text-diff', 'qr-generator'];
  }
  function dropAnything() {
    var res = h('div', { class: 'dt-da-res', hidden: true });
    var box = h('div', { class: 'dt-da' });
    var drop = ui.dropzone({ multi: true, label: 'Drop anything', sub: 'We’ll figure out what it is and suggest the right tools.', icon: 'plus', onFiles: function (fs) { show(suggestFor(fs), fs.length === 1 ? fs[0].name + ' · ' + u.bytes(fs[0].size) : fs.length + ' files', { files: fs }); } });
    drop.classList.add('dt-da-drop');
    u.$('.dt-drop-a', drop).appendChild(h('button', { type: 'button', class: 'dt-btn', onclick: function (e) {
      e.stopPropagation();
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (s) { if (s) show(suggestText(s), 'Pasted text · ' + s.length + ' characters', { text: s }); }, function () { u.toast('Press Ctrl+V to paste', 'err'); });
    } }, DT.icon('clipboard-paste', 15), h('span', null, 'Paste')));
    DT.onPaste = function (e) {
      var fs = e.clipboardData.files;
      if (fs && fs.length) { e.preventDefault(); drop.take(fs); return; }
      var s = e.clipboardData.getData('text');
      if (s) { e.preventDefault(); show(suggestText(s), 'Pasted text · ' + s.length + ' characters', { text: s }); }
    };
    function show(slugs, label, payload) {
      res.hidden = false; res.innerHTML = '';
      res.appendChild(h('div', { class: 'dt-da-h' }, h('span', null, DT.icon('sparkles', 15), ' ', label), ui.iconBtn('x', 'Clear', function () { res.hidden = true; DT.pending = null; }, 'sm')));
      res.appendChild(h('div', { class: 'dt-da-list' }, slugs.map(function (s) { return bySlug[s]; }).filter(Boolean).map(function (t) {
        var a = link(toolPath(t.s), [tile(t.c, t.i, 15), h('span', null, t.n)], 'dt-da-t');
        a.addEventListener('click', function () { DT.pending = payload; });
        return a;
      })));
    }
    u.add(box, [drop, res]);
    return box;
  }

  /* ---- all tools */
  function pageAll() {
    setCrumbs([['Home', DT.home], ['All tools']]); markNav(DT.allPath);
    setMeta('All ' + C.tools.length + ' tools · Dart Browser Tools');
    var q = h('input', { type: 'search', class: 'dt-filter', placeholder: 'Filter ' + C.tools.length + ' tools…', 'aria-label': 'Filter all tools' });
    var body = h('div');
    function draw() {
      var s = q.value.trim(); body.innerHTML = '';
      var list = s ? searchTools(s, 999) : null;
      if (list) { body.appendChild(list.length ? grid(list) : h('div', { class: 'dt-empty' }, 'No tools match “' + s + '”.')); return; }
      C.cats.forEach(function (c) { body.appendChild(h('section', { class: 'dt-sec', id: 'c-' + c.id }, h('div', { class: 'dt-sec-h' }, h('h2', null, tile(c.id, c.icon, 16), ' ', c.name), link(catPath(c), 'Open ' + c.name.toLowerCase() + ' (' + (byCat[c.id] || []).length + ')', 'dt-more')), grid(byCat[c.id] || [], 'compact'))); });
    }
    q.addEventListener('input', u.debounce(draw, 100));
    u.add(view, h('div', { class: 'dt-page' }, h('div', { class: 'dt-phead' }, h('h1', { class: 'dt-h2' }, 'All tools'), h('p', { class: 'dt-muted' }, C.tools.length + ' tools across ' + C.cats.length + ' categories. Every one runs on this device.')), h('div', { class: 'dt-optbar' }, q), body));
    draw();
  }

  /* ---- category */
  function pageCat(c) {
    var tools = byCat[c.id] || [], groups = c.groups || [];
    setCrumbs([['Home', DT.home], [c.name]]); markNav(catPath(c), c.id);
    setMeta(catTitle(c) + ' — ' + tools.length + ' free tools that run in your browser · Dart Browser Tools', c.blurb);
    var idx = C.cats.indexOf(c) + 1, feat = featuredOf(c, 3);
    var popular = POP.map(function (s) { return bySlug[s]; }).filter(function (t) { return t && t.c === c.id && feat.indexOf(t) < 0; });
    tools.forEach(function (t) { if (popular.length < 8 && feat.indexOf(t) < 0 && popular.indexOf(t) < 0 && t.f) popular.push(t); });
    tools.forEach(function (t) { if (popular.length < 8 && feat.indexOf(t) < 0 && popular.indexOf(t) < 0) popular.push(t); });
    var top = feat.concat(popular).slice(0, 6);
    var q = h('input', { type: 'search', class: 'dt-filter', placeholder: 'Filter ' + tools.length + ' tools', 'aria-label': 'Filter ' + c.name + ' tools' });
    var state = { sort: 'group', group: -1 };
    var sortBar = h('div', { class: 'dt-chipbar' }, h('span', { class: 'dt-chipbar-l' }, 'Sort'), [['group', 'By group'], ['az', 'A–Z'], ['recent', 'Recently used']].map(function (o) { return h('button', { type: 'button', class: 'dt-chip' + (state.sort === o[0] ? ' on' : ''), 'data-k': o[0], onclick: function () { state.sort = o[0]; u.$$('.dt-chip', sortBar).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === o[0]); }); draw(); } }, o[1]); }));
    var groupBar = groups.length > 1 ? h('div', { class: 'dt-chipbar' }, [h('button', { type: 'button', class: 'dt-chip on', 'data-g': '-1', onclick: function () { pickGroup(-1); } }, 'All ', h('span', null, tools.length))].concat(groups.map(function (g, gi) { return h('button', { type: 'button', class: 'dt-chip', 'data-g': String(gi), onclick: function () { pickGroup(gi); } }, g, ' ', h('span', null, tools.filter(function (t) { return t.g === gi; }).length)); }))) : null;
    function pickGroup(gi) { state.group = gi; u.$$('.dt-chip', groupBar).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-g') === String(gi)); }); draw(); }
    var g = h('div');
    function draw() {
      var s = q.value.trim(), list = s ? searchTools(s, 999).filter(function (t) { return t.c === c.id; }) : tools.slice();
      if (state.group >= 0) list = list.filter(function (t) { return t.g === state.group; });
      g.innerHTML = '';
      if (!list.length) { g.appendChild(h('div', { class: 'dt-empty' }, 'No tools match.')); return; }
      if (state.sort === 'az') list.sort(function (a, b) { return a.n.localeCompare(b.n); });
      if (state.sort === 'recent') { var r = u.store.get('recent', []); list.sort(function (a, b) { var x = r.indexOf(a.s), y = r.indexOf(b.s); return (x < 0 ? 1e4 : x) - (y < 0 ? 1e4 : y); }); }
      if (state.sort === 'group' && !s && state.group < 0 && groups.length > 1) {
        groups.forEach(function (name, gi) { var l = list.filter(function (t) { return t.g === gi; }); if (!l.length) return; g.appendChild(h('div', { class: 'dt-group' }, h('h3', { class: 'dt-group-h' }, name, h('span', null, l.length)), grid(l))); });
      } else g.appendChild(grid(list));
    }
    q.addEventListener('input', u.debounce(draw, 80));
    u.add(view, h('div', { class: 'dt-page dt-catpage' },
      h('section', { class: 'dt-cathero', style: cs(c) },
        h('h1', { class: 'dt-h1 sm' }, catTitle(c)),
        h('p', { class: 'dt-lede' }, c.blurb),
        h('div', { class: 'dt-pills' }, h('span', { class: 'dt-pill dark' }, tools.length + ' tools'), groups.length > 1 ? h('span', { class: 'dt-pill' }, groups.length + ' groups') : null, h('span', { class: 'dt-pill' }, h('i', { class: 'dt-dot' }), 'Everything runs locally')),
        h('div', { class: 'dt-cathero-ic' }, DT.icon(c.icon, 160))),
      top.length ? h('section', { class: 'dt-sec' }, h('div', { class: 'dt-sec-h line' }, h('h2', null, 'Most used')), h('div', { class: 'dt-pop' }, top.map(popItem))) : null,
      h('section', { class: 'dt-sec' }, h('div', { class: 'dt-sec-h line' }, h('h2', null, 'All ' + catTitle(c).toLowerCase().replace(/^pdf/, 'PDF')), q), sortBar, groupBar, g)));
    draw();
  }

  /* ---- recent / favorites */
  function isFav(s) { return u.store.get('fav', []).indexOf(s) >= 0; }
  DT.isFav = isFav;
  function toggleFav(s) { var f = u.store.get('fav', []), i = f.indexOf(s); if (i >= 0) f.splice(i, 1); else f.unshift(s); u.store.set('fav', f); return i < 0; }
  function pageList(kind) {
    var fav = kind === 'favorites';
    setCrumbs([['Home', DT.home], [fav ? 'Favorites' : 'Recent']]); markNav(fav ? '/favorites/' : '/recent/');
    setMeta((fav ? 'Favorites' : 'Recently used') + ' · Dart Browser Tools');
    var list = u.store.get(fav ? 'fav' : 'recent', []).map(function (s) { return bySlug[s]; }).filter(Boolean);
    u.add(view, h('div', { class: 'dt-page' }, h('div', { class: 'dt-phead' }, h('h1', { class: 'dt-h2' }, fav ? 'Favorites' : 'Recent'),
      h('p', { class: 'dt-muted' }, fav ? 'Star a tool to pin it here. Stored only in this browser.' : 'The tools you opened most recently, newest first. Stored only in this browser.'),
      !fav && list.length ? ui.btn('Clear history', function () { u.store.set('recent', []); render('/recent/'); }, 'ghost sm', 'trash-2') : null),
      list.length ? grid(list) : h('div', { class: 'dt-emptybig' }, DT.icon(fav ? 'star' : 'history', 30), h('p', null, fav ? 'No favorites yet. Open any tool and press the star next to its name.' : 'Nothing here yet. Tools you open will show up here.'), link(DT.allPath, 'Browse all tools', 'dt-btn primary'))));
  }

  /* ---- settings */
  function pageSettings() {
    setCrumbs([['Home', DT.home], ['Settings']]); markNav('/settings/');
    setMeta('Settings · Dart Browser Tools');
    var s = DT.settings;
    var theme = ui.opts(['theme|Appearance|g|' + s.theme + '|system=System,light=Light,dark=Dark'], {}, function (v) { s.theme = v.theme; DT.saveSettings(); applyTheme(); });
    var rem = ui.opts(['remember|Remember each tool’s options between visits|c|' + (s.remember ? 1 : 0)], {}, function (v) { s.remember = v.remember; DT.saveSettings(); });
    var offMsg = h('div', { class: 'dt-muted' }, 'swCtl' in DT ? '' : 'Offline caching needs the site to be served over https (or localhost).');
    var offBtn = ui.btn('Save every tool for offline use', function () {
      if (!navigator.serviceWorker || !navigator.serviceWorker.controller) { u.toast('Offline mode is not available here (service worker inactive).', 'err'); return; }
      offBtn.disabled = true; offMsg.textContent = 'Downloading tools and libraries…';
      navigator.serviceWorker.controller.postMessage({ type: 'cache-all', list: (C.assets || []).map(function (p) { return DT.base + p; }) });
    }, 'primary', 'download');
    navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'cache-progress') offMsg.textContent = 'Saved ' + e.data.done + ' of ' + e.data.total + ' files…';
      if (e.data && e.data.type === 'cache-done') { offMsg.textContent = 'All tools are saved on this device (' + e.data.total + ' files). They will keep working without a connection.'; offBtn.disabled = false; }
    });
    var install = ui.btn('Install as an app', function () { if (DT.installPrompt) { DT.installPrompt.prompt(); } else u.toast('Use your browser menu → “Install Dart Tools” (or “Add to Home Screen”).'); }, '', 'monitor-down');
    var clear = ui.btn('Clear all local data', function () { if (!confirm('Remove favourites, recent tools and saved options from this browser?')) return; Object.keys(localStorage).filter(function (k) { return k.indexOf('dt:') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); u.toast('Local data cleared'); }, 'danger', 'trash-2');
    u.add(view, h('div', { class: 'dt-page narrow' }, h('div', { class: 'dt-phead' }, h('h1', { class: 'dt-h2' }, 'Settings'), h('p', { class: 'dt-muted' }, 'Everything here is stored in this browser only.')),
      ui.card('Appearance', theme), ui.card('Tools', rem), ui.card('Offline', h('p', { class: 'dt-muted' }, 'Tools are cached as you use them. Save all ' + C.tools.length + ' tools (about 12 MB) to use them on a plane or behind a firewall.'), h('div', { class: 'dt-actions' }, offBtn, install), offMsg),
      ui.card('Privacy', h('p', { class: 'dt-muted' }, 'Dart Browser Tools has no accounts, no analytics and no server-side processing. Your favourites, recent tools and options are kept in local storage.'), h('div', { class: 'dt-actions' }, clear))));
  }

  /* ---- about, privacy, terms, contact, FAQ, open source, security */
  function pageInfo(key) {
    setCrumbs([['Home', DT.home], [INFO_NAMES[key]]]); markNav('/' + key + '/');
    var box = h('div', { class: 'dt-page narrow dt-info' }, h('div', { class: 'dt-loading' }, h('span', { class: 'dt-spin' }), 'Loading…'));
    u.add(view, box);
    loadPages().then(function () {
      var pg = DT.PAGES[key], ctx = pageCtx();
      setMeta(pg.title, pg.desc);
      var body = h('div', { class: 'dt-prose' });
      body.innerHTML = pg.faq ? DT.faqHtml(pg.faq.map(function (q) { return [q[0], DT.fillPage(q[1], ctx)]; })) : DT.fillPage(pg.html, ctx);
      fixLinks(body);
      u.$$('.dt-gh-btn', body).forEach(function (b) { b.insertBefore(DT.icon('github', 16), b.firstChild); });
      box.innerHTML = '';
      u.add(box, [h('div', { class: 'dt-kicker' }, DT.icon(key === 'tools-open-source' ? 'github' : 'info', 14), ' Dart Browser Tools'),
        h('h1', { class: 'dt-h1 sm' }, pg.h1 || pg.title),
        h('p', { class: 'dt-lede' }, DT.fillPage(pg.lede, ctx)),
        h('nav', { class: 'dt-infonav', 'aria-label': 'Information pages' }, INFO.map(function (k) { return link('/' + k + '/', INFO_NAMES[k], 'dt-chip' + (k === key ? ' on' : '')); })),
        body]);
      placeCrumbs();
    }, function () { box.innerHTML = ''; box.appendChild(h('div', { class: 'dt-alert is-err' }, 'Could not load this page. Check your connection and try again.')); });
  }
  function page404(path) {
    setCrumbs([['Home', DT.home], ['Not found']]); markNav('');
    u.add(view, h('div', { class: 'dt-page narrow' }, h('div', { class: 'dt-emptybig' }, DT.icon('compass', 30), h('h1', { class: 'dt-h2' }, 'That page isn’t here'), h('p', null, 'Try searching for the tool you need.'), h('button', { type: 'button', class: 'dt-btn primary', onclick: openSearch }, 'Search tools'))));
  }

  /* ---- tool page */
  function pageTool(slug) {
    var t = bySlug[slug];
    if (!t) return page404();
    var c = catById[t.c];
    setCrumbs([['Home', DT.home], [c.name, catPath(c)], [t.n]]); markNav('', t.c);
    setMeta(t.n + ' — free, private, in your browser · Dart Browser Tools', t.d);
    var rec = u.store.get('recent', []).filter(function (s) { return s !== slug; }); rec.unshift(slug); u.store.set('recent', rec.slice(0, 40));
    var star = h('button', { type: 'button', class: 'dt-star' + (isFav(slug) ? ' on' : ''), title: 'Add to favorites', 'aria-pressed': isFav(slug) ? 'true' : 'false', onclick: function () { var on = toggleFav(slug); star.classList.toggle('on', on); star.setAttribute('aria-pressed', on); u.toast(on ? 'Added to favorites' : 'Removed from favorites'); } }, DT.icon('star', 18));
    var related = relatedTools(t, 8);
    var relBtn = h('div', { class: 'dt-rel' }, h('button', { type: 'button', class: 'dt-btn ghost sm', onclick: function () { relMenu.hidden = !relMenu.hidden; } }, DT.icon('shuffle', 15), h('span', null, 'Related')),
      h('div', { class: 'dt-rel-m', hidden: true }));
    var relMenu = relBtn.lastChild;
    related.forEach(function (r) { relMenu.appendChild(link(toolPath(r.s), [tile(r.c, r.i, 14), h('span', null, r.n)], 'dt-rel-i')); });
    var body = h('div', { class: 'dt-tool-b' }, h('div', { class: 'dt-loading' }, h('span', { class: 'dt-spin' }), 'Loading tool…'));
    var info = h('section', { class: 'dt-sec dt-tinfo' });
    u.add(view, h('div', { class: 'dt-page tool' },
      h('div', { class: 'dt-thead' }, tile(t.c, t.i, 20), h('div', { class: 'dt-thead-t' }, link(catPath(c), c.name, 'dt-thead-c'), h('h1', null, t.n)), star, relBtn),
      h('p', { class: 'dt-tdesc' }, t.d),
      body,
      info,
      h('section', { class: 'dt-sec dt-tfoot' },
        h('div', { class: 'dt-sec-h line' }, h('h2', null, 'Related tools'), link(catPath(c), 'All ' + c.name.toLowerCase() + ' tools', 'dt-more')), grid(related.slice(0, 6), 'compact'))));
    loadPages().then(function () {
      var kind = t.y === 1 ? 'files' : t.y === 2 ? 'custom' : 'text', ctx = pageCtx();
      var kws = (t.k || '').split(/\s+/).filter(function (w, i, a) { return w.length > 2 && a.indexOf(w) === i; }).slice(0, 8);
      var faq = h('div', { class: 'dt-prose dt-faq' }); faq.innerHTML = DT.faqHtml(DT.toolFaq(t, c.name, kind).map(function (q) { return [q[0], DT.fillPage(q[1], ctx)]; })); fixLinks(faq);
      u.add(info, [
        h('h2', { class: 'dt-h3' }, 'How to use ' + t.n),
        h('div', { class: 'dt-steps' }, DT.howTo(kind).map(function (st, i) { return h('div', { class: 'dt-step' }, h('span', { class: 'dt-step-n' }, i + 1), h('b', null, st[0]), h('p', null, st[1])); })),
        kws.length ? h('p', { class: 'dt-also' }, h('b', null, 'Also useful for '), kws.map(function (k) { return h('span', { class: 'dt-also-k' }, k); })) : null,
        h('div', { class: 'dt-checks' }, h('span', null, DT.icon('check', 15), 'Free, no sign-up or watermark'), h('span', null, DT.icon('check', 15), 'Files never leave your device'), h('span', null, DT.icon('check', 15), 'Works offline'), h('a', { href: DT.REPO, target: '_blank', rel: 'noopener' }, DT.icon('github', 15), 'Open source (GPL-3.0)')),
        h('h2', { class: 'dt-h3' }, 'Frequently asked questions'), faq]);
    }, function () {});
    loadModule(t.m).then(function () {
      var impl = DT.impl[slug];
      body.innerHTML = '';
      if (!impl) throw new Error('This tool failed to register.');
      var ctx = { tool: impl, el: body, u: u, ui: ui, h: h };
      var kind = kinds[impl.type || 'custom'];
      if (impl.libs) return Promise.all(impl.libs.map(DT.lib)).then(function () { kind(body, impl, ctx); });
      kind(body, impl, ctx);
    }).catch(function (e) { console.error(e); body.innerHTML = ''; body.appendChild(h('div', { class: 'dt-alert is-err' }, DT.icon('circle-alert', 16), h('span', null, e.message))); DT.status('Error', 'err'); });
  }
  function relatedTools(t, n) {
    var words = (t.n + ' ' + (t.k || '')).toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length > 2 && ['the', 'and', 'tool', 'generator', 'converter', 'calculator', 'online', 'free'].indexOf(w) < 0; });
    var scored = C.tools.filter(function (x) { return x.s !== t.s; }).map(function (x) {
      var hay = (x.n + ' ' + (x.k || '') + ' ' + x.s).toLowerCase(), sc = x.c === t.c ? 4 : 0;
      words.forEach(function (w) { if (hay.indexOf(w) >= 0) sc += 3; });
      return [sc + (x.f ? 0.5 : 0), x];
    }).sort(function (a, b) { return b[0] - a[0]; });
    return scored.slice(0, n).map(function (x) { return x[1]; });
  }

  /* ===================================================================== search */
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036F]/g, ''); }
  function searchTools(q, max) {
    var terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var res = [];
    C.tools.forEach(function (t) {
      var name = norm(t.n), slug = t.s, kw = norm(t.k), desc = norm(t.d), cat = norm((catById[t.c] || {}).name), sc = 0, ok = true;
      terms.forEach(function (w) {
        var s = 0;
        if (name === w) s = 120; else if (name.indexOf(w) === 0) s = 60; else if (new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(name)) s = 40; else if (name.indexOf(w) >= 0) s = 25;
        else if (slug.indexOf(w) >= 0) s = 20; else if (kw.indexOf(w) >= 0) s = 15; else if (cat.indexOf(w) === 0) s = 8; else if (desc.indexOf(w) >= 0) s = 5;
        if (!s) ok = false; sc += s;
      });
      if (ok) res.push([sc - name.length * 0.05 + (t.f ? 2 : 0), t]);
    });
    return res.sort(function (a, b) { return b[0] - a[0]; }).slice(0, max || 30).map(function (x) { return x[1]; });
  }
  DT.search = searchTools;
  function openSearch() {
    if (searchModal) { searchModal.remove(); }
    var sel = 0, items = [];
    var inp = h('input', { type: 'search', class: 'dt-cmd-in', placeholder: 'Search ' + C.tools.length + ' tools…', 'aria-label': 'Search tools', autocomplete: 'off', spellcheck: 'false' });
    var list = h('div', { class: 'dt-cmd-l', role: 'listbox' });
    function draw() {
      var q = inp.value.trim();
      items = q ? searchTools(q, 40) : u.store.get('recent', []).slice(0, 6).concat(POP).filter(function (s, i, a) { return a.indexOf(s) === i; }).map(function (s) { return bySlug[s]; }).filter(Boolean).slice(0, 12);
      sel = 0; list.innerHTML = '';
      if (!q) list.appendChild(h('div', { class: 'dt-cmd-g' }, u.store.get('recent', []).length ? 'Recent & popular' : 'Popular'));
      if (!items.length) list.appendChild(h('div', { class: 'dt-empty' }, 'No tools match “' + q + '”. Try a shorter word.'));
      items.forEach(function (t, i) {
        list.appendChild(h('a', { href: DT.href(toolPath(t.s)), class: 'dt-cmd-i' + (i === 0 ? ' on' : ''), role: 'option', onmouseenter: function () { mark(i); }, onclick: function (e) { e.preventDefault(); pick(i); } },
          tile(t.c, t.i, 15), h('span', { class: 'dt-cmd-n' }, t.n), h('span', { class: 'dt-cmd-d' }, t.d), h('span', { class: 'dt-cmd-c' }, (catById[t.c] || {}).name)));
      });
    }
    function mark(i) { sel = i; u.$$('.dt-cmd-i', list).forEach(function (a, j) { a.classList.toggle('on', j === i); if (j === i) a.scrollIntoView({ block: 'nearest' }); }); }
    function pick(i) { var t = items[i]; if (!t) return; close(); DT.go(toolPath(t.s)); }
    function close() { searchModal && searchModal.remove(); searchModal = null; }
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(items.length - 1, sel + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, sel - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
      else if (e.key === 'Escape') close();
    });
    searchModal = h('div', { class: 'dt-cmd', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Search tools', onclick: function (e) { if (e.target === searchModal) close(); } },
      h('div', { class: 'dt-cmd-box' }, h('div', { class: 'dt-cmd-top' }, DT.icon('search', 18), inp, h('kbd', null, 'Esc')), list,
        h('div', { class: 'dt-cmd-f' }, h('span', null, h('kbd', null, '↑'), h('kbd', null, '↓'), ' to move'), h('span', null, h('kbd', null, 'Enter'), ' to open'), h('span', null, C.tools.length + ' tools · all local'))));
    document.body.appendChild(searchModal);
    draw(); inp.focus();
  }
  DT.openSearch = openSearch;
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !/input|textarea|select/i.test(e.target.tagName) && !e.target.isContentEditable) { e.preventDefault(); openSearch(); }
    else if (e.key === 'Escape') { closeDrawer(); }
  });

  /* ===================================================================== boot */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); DT.installPrompt = e; });
  function boot() {
    /* the icons and manifest are linked relative to the first page; the app changes pages without
       reloading, which would resolve them again from the new address, so pin them where they are */
    u.$$('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').forEach(function (l) { l.setAttribute('href', l.href); });
    applyTheme();
    buildShell();
    render(routeFromLocation());
    if ('serviceWorker' in navigator && !DT.file && location.hostname !== '' ) {
      DT.swCtl = true;
      navigator.serviceWorker.register(DT.href('/sw.js')).catch(function () {});
    }
  }
  if (typeof document !== 'undefined' && document.getElementById('dt-root')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  }
})();
