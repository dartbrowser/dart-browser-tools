// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* PDF tools: organise, convert, stamp, compress */
DT.module('pdf', 'pdf', function (T, u, ui, DT) {
  var h = u.h;
  var P = DT.pdf = {};
  P.lib = function () { return DT.lib('pdf-lib'); };
  P.js = function () { return DT.lib('pdfjs'); };
  P.load = function (fileOrBytes, opts) {
    return Promise.all([P.lib(), fileOrBytes instanceof Uint8Array ? fileOrBytes : u.readBuf(fileOrBytes)]).then(function (r) {
      return r[0].PDFDocument.load(r[1], Object.assign({ updateMetadata: false }, opts || {})).catch(function (e) {
        if (/encrypt/i.test(e.message)) throw new Error((fileOrBytes.name ? fileOrBytes.name + ': ' : '') + 'this PDF is password-protected. Unlock it first with the PDF Unlock tool.');
        throw new Error((fileOrBytes.name ? fileOrBytes.name + ': ' : '') + 'could not read this PDF (' + e.message + ').');
      });
    });
  };
  P.open = function (fileOrBytes, password) {
    return Promise.all([P.js(), fileOrBytes instanceof Uint8Array ? fileOrBytes : u.readBuf(fileOrBytes)]).then(function (r) {
      return r[0].getDocument({ data: r[1].slice(), isEvalSupported: false, password: password || undefined, disableFontFace: false, useSystemFonts: true }).promise;
    });
  };
  P.render = function (doc, n, scale, bg) {
    return doc.getPage(n).then(function (page) { var vp = page.getViewport({ scale: scale || 1 }), c = u.canvas(vp.width, vp.height), x = u.ctx(c, { alpha: false }); x.fillStyle = bg || '#fff'; x.fillRect(0, 0, c.width, c.height); return page.render({ canvasContext: x, viewport: vp }).promise.then(function () { return c; }); });
  };
  P.text = function (doc, n) {
    return doc.getPage(n).then(function (page) { return page.getTextContent(); }).then(function (tc) {
      var out = '', lastY = null, lastX = 0;
      tc.items.forEach(function (it) { var y = it.transform[5], x = it.transform[4]; if (lastY != null && Math.abs(y - lastY) > Math.abs(it.transform[3] || 10) * 0.5) out += Math.abs(y - lastY) > Math.abs(it.transform[3] || 10) * 1.8 ? '\n\n' : '\n'; else if (lastY != null && x - lastX > 1 && !/\s$/.test(out) && !/^\s/.test(it.str)) out += ' '; out += it.str; lastY = y; lastX = x + (it.width || 0); if (it.hasEOL) { out += '\n'; lastY = null; } });
      return out.replace(/[ \t]+\n/g, '\n').trim();
    });
  };
  P.save = function (doc, name, opts) { return doc.save(Object.assign({ useObjectStreams: true }, opts || {})).then(function (b) { return { name: name, blob: new Blob([b], { type: 'application/pdf' }), info: doc.getPageCount() + ' page' + (doc.getPageCount() === 1 ? '' : 's') }; }); };
  /* page ranges: "1-3, 5, 8-" → zero-based indices */
  P.ranges = function (s, n) {
    var out = [];
    String(s || '').split(',').forEach(function (part) {
      part = part.trim().toLowerCase(); if (!part) return;
      if (part === 'odd' || part === 'even') { for (var k = part === 'odd' ? 0 : 1; k < n; k += 2) out.push(k); return; }
      if (part === 'last') { out.push(n - 1); return; }
      var m = /^(\d*)\s*-\s*(\d*|last)$/.exec(part);
      if (m) { var a = m[1] ? +m[1] : 1, b = !m[2] || m[2] === 'last' ? n : +m[2], step = a <= b ? 1 : -1; for (var i = a; step > 0 ? i <= b : i >= b; i += step) if (i >= 1 && i <= n) out.push(i - 1); return; }
      if (/^\d+$/.test(part)) { var p = +part; if (p >= 1 && p <= n) out.push(p - 1); return; }
      throw new Error('Could not read the page range “' + part + '”. Use something like 1-3, 5, 8-.');
    });
    return out;
  };
  P.name = function (f, suffix) { return u.baseName(f.name || 'document') + (suffix || '') + '.pdf'; };
  var SIZES = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a3: [841.89, 1190.55], a5: [419.53, 595.28], tabloid: [792, 1224] };
  P.SIZES = SIZES;
  var PDF = 'application/pdf,.pdf';
  function each(fs, ctx, fn) { var out = []; return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length, f.name); return fn(f, i).then(function (r) { if (r) out = out.concat(r); }); }); }, Promise.resolve()).then(function () { return out; }); }
  P.each = each;
  function rgbOf(hx) { var c = DT.hexRgb ? DT.hexRgb(hx) : [0, 0, 0]; return c; }
  function hex(L, hx) { hx = String(hx || '#000').replace('#', ''); if (hx.length === 3) hx = hx.replace(/./g, '$&$&'); return L.rgb(parseInt(hx.slice(0, 2), 16) / 255, parseInt(hx.slice(2, 4), 16) / 255, parseInt(hx.slice(4, 6), 16) / 255); }
  P.hex = hex;
  function safe(s) { return String(s).replace(/[^\x20-\x7E\u00A0-ÿ€£¥©®™•–—‘’“”…]/g, '?'); }
  P.safe = safe;

  /* ---------- merge, split, extract */
  T('pdf-merge', 'Merge PDF', 'Combine multiple PDFs into one file, in the order you choose', { type: 'files', feat: 1, multi: true, min: 2, accept: PDF, kw: 'merge combine join pdf files', drop: 'Drop PDFs to merge', btn: 'Merge PDFs', btnIcon: 'merge', opts: ['name|Output file name|t|merged'], fn: function (fs, o, ctx) {
    return P.lib().then(function (L) { return L.PDFDocument.create(); }).then(function (out) {
      return each(fs, ctx, function (f) { return P.load(f).then(function (src) { return out.copyPages(src, src.getPageIndices()).then(function (pages) { pages.forEach(function (p) { out.addPage(p); }); }); }); }).then(function () { return P.save(out, (o.name || 'merged').replace(/\.pdf$/i, '') + '.pdf'); });
    });
  } });
  T('pdf-split', 'Split PDF', 'Split a PDF into single pages, every N pages, or custom ranges', { type: 'files', feat: 1, accept: PDF, kw: 'split pdf pages separate', opts: ['mode|Split|g|each|each=Every page,every=Every N pages,ranges=Custom ranges,half=Into two halves', 'n|N|n|2|1,10000,1|mode=every', 'r|Ranges (each becomes a file)|t|1-3, 4-6, 7-|mode=ranges'], btn: 'Split PDF', btnIcon: 'split', fn: function (f, o, ctx) {
    return Promise.all([P.lib(), P.load(f)]).then(function (r) {
      var L = r[0], src = r[1], n = src.getPageCount(), groups = [];
      if (o.mode === 'each') for (var i = 0; i < n; i++) groups.push([i]);
      else if (o.mode === 'every') for (i = 0; i < n; i += +o.n) groups.push(Array.from({ length: Math.min(+o.n, n - i) }, function (_, k) { return i + k; }));
      else if (o.mode === 'half') { var m = Math.ceil(n / 2); groups = [Array.from({ length: m }, function (_, k) { return k; }), Array.from({ length: n - m }, function (_, k) { return m + k; })]; }
      else groups = o.r.split(',').map(function (x) { return P.ranges(x, n); }).filter(function (g) { return g.length; });
      var files = [];
      return groups.reduce(function (p, g, gi) { return p.then(function () { ctx.progress(gi / groups.length, 'Part ' + (gi + 1) + ' of ' + groups.length); return L.PDFDocument.create().then(function (d) { return d.copyPages(src, g).then(function (pages) { pages.forEach(function (pg) { d.addPage(pg); }); return P.save(d, u.baseName(f.name) + '-' + (g.length === 1 ? 'page-' + (g[0] + 1) : 'pages-' + (g[0] + 1) + '-' + (g[g.length - 1] + 1)) + '.pdf'); }).then(function (x) { files.push(x); }); }); }); }, Promise.resolve()).then(function () { return { note: n + ' pages split into ' + files.length + ' files.', files: files }; });
    });
  }, zip: 'split-pdf', autoDl: false });
  function pickPages(slug, name, desc, kw, opts, select, suffix, extra) {
    T(slug, name, desc, Object.assign({ type: 'files', accept: PDF, kw: kw, opts: opts, btnIcon: 'file-text', fn: function (f, o) {
      return Promise.all([P.lib(), P.load(f)]).then(function (r) { var src = r[1], n = src.getPageCount(), idx = select(n, o); if (!idx.length) throw new Error('No pages selected.'); return r[0].PDFDocument.create().then(function (d) { return d.copyPages(src, idx).then(function (pages) { pages.forEach(function (p) { d.addPage(p); }); return P.save(d, P.name(f, suffix)); }); }); });
    } }, extra || {}));
  }
  pickPages('pdf-extract', 'Extract PDF Pages', 'Pull selected pages out into a new PDF', 'extract pages select pdf', ['pages|Pages to keep|t|1-3, 5'], function (n, o) { return P.ranges(o.pages, n); }, '-extract', { btn: 'Extract pages' });
  pickPages('pdf-delete-pages', 'Delete PDF Pages', 'Remove pages you don’t need from a PDF', 'delete remove pages pdf', ['pages|Pages to delete|t|2, 4-5'], function (n, o) { var del = new Set(P.ranges(o.pages, n)); return Array.from({ length: n }, function (_, i) { return i; }).filter(function (i) { return !del.has(i); }); }, '-trimmed', { btn: 'Delete pages', feat: 0 });
  pickPages('pdf-reverse', 'Reverse PDF Pages', 'Flip the page order of a PDF (last page first)', 'reverse order pdf', [], function (n) { return Array.from({ length: n }, function (_, i) { return n - 1 - i; }); }, '-reversed', { btn: 'Reverse' });
  pickPages('pdf-extract-odd-even', 'Extract Odd or Even Pages', 'Split out odd or even pages — handy for double-sided printing', 'odd even pages duplex', ['which|Pages|g|odd|odd=Odd pages,even=Even pages'], function (n, o) { return P.ranges(o.which, n); }, '-pages', { btn: 'Extract' });
  pickPages('pdf-duplicate', 'Duplicate PDF Pages', 'Repeat pages — e.g. print two copies of every page', 'duplicate copy repeat pages', ['times|Copies of each page|n|2|2,20,1', 'mode|Order|g|each|each=1,1,2,2…,all=1,2…,1,2…', 'pages|Only these pages (blank = all)|t|'], function (n, o) { var sel = o.pages ? P.ranges(o.pages, n) : Array.from({ length: n }, function (_, i) { return i; }), out = []; if (o.mode === 'each') sel.forEach(function (i) { for (var k = 0; k < o.times; k++) out.push(i); }); else for (var k = 0; k < o.times; k++) out = out.concat(sel); return out; }, '-duplicated', { btn: 'Duplicate' });
  T('pdf-rotate', 'Rotate PDF', 'Rotate all pages, or just some, by 90°, 180° or 270°', { type: 'files', feat: 1, multi: true, accept: PDF, kw: 'rotate pdf pages landscape', opts: ['deg|Rotate|g|90|90=90° clockwise,180=180°,270=90° anticlockwise', 'pages|Pages (blank = all)|t|'], btn: 'Rotate', btnIcon: 'rotate-cw', fn: function (fs, o, ctx) { return P.lib().then(function (L) { return each(fs, ctx, function (f) { return P.load(f).then(function (d) { var n = d.getPageCount(), sel = o.pages ? P.ranges(o.pages, n) : d.getPageIndices(); sel.forEach(function (i) { var p = d.getPage(i); p.setRotation(L.degrees((p.getRotation().angle + +o.deg) % 360)); }); return P.save(d, P.name(f, '-rotated')); }); }); }).then(function (files) { return { files: files }; }); }, zip: 'rotated-pdfs' });
  T('pdf-interleave', 'Interleave PDFs', 'Merge front and back scans page by page (A1, B1, A2, B2…)', { type: 'files', multi: true, min: 2, accept: PDF, kw: 'interleave alternate duplex scan merge', opts: ['rev|Reverse the second PDF (back pages scanned in reverse)|c|1'], btn: 'Interleave', btnIcon: 'merge', fn: function (fs, o) { return Promise.all([P.lib(), P.load(fs[0]), P.load(fs[1])]).then(function (r) { var A = r[1], B = r[2], na = A.getPageCount(), nb = B.getPageCount(); return r[0].PDFDocument.create().then(function (d) { return Promise.all([d.copyPages(A, A.getPageIndices()), d.copyPages(B, B.getPageIndices())]).then(function (pp) { var pa = pp[0], pb = o.rev ? pp[1].slice().reverse() : pp[1]; for (var i = 0; i < Math.max(na, nb); i++) { if (pa[i]) d.addPage(pa[i]); if (pb[i]) d.addPage(pb[i]); } return P.save(d, 'interleaved.pdf'); }); }); }); } });

  /* ---------- organise (thumbnails) */
  function organizer(el, multi) {
    var items = [], srcs = [], grid = h('div', { class: 'dt-pages' }), bar = h('div', { class: 'dt-row', hidden: true, style: { marginBottom: '12px' } }), drag = null, info = h('span', { class: 'dt-muted' });
    var drop = ui.dropzone({ accept: PDF, multi: multi, label: multi ? 'Drop PDFs to organise' : 'Drop a PDF to organise', sub: 'Reorder, rotate, delete, duplicate and insert blank pages', icon: 'file-text', onFiles: add });
    function add(fs) {
      drop.classList.add('small'); drop.classList.remove('big'); u.$$('.dt-drop-ic,.dt-drop-s,.dt-drop-local', drop).forEach(function (n) { n.remove(); }); u.$('.dt-drop-t', drop).textContent = multi ? 'Add more PDFs' : 'Replace PDF'; bar.hidden = false;
      if (!multi) { items = []; srcs = []; }
      DT.status('Loading pages…', 'busy');
      fs.reduce(function (p, f) { return p.then(function () { return u.readBuf(f).then(function (b) { var si = srcs.length; srcs.push({ name: f.name, bytes: b }); return P.open(b).then(function (doc) { var jobs = []; for (var i = 1; i <= doc.numPages; i++) (function (i) { var it = { src: si, page: i - 1, rot: 0, label: (multi ? u.baseName(f.name).slice(0, 10) + ' · ' : '') + 'p' + i }; items.push(it); jobs.push(P.render(doc, i, 0.35).then(function (c) { it.thumb = c; })); })(i); return Promise.all(jobs); }); }); }); }, Promise.resolve()).then(function () { draw(); DT.status('Ready'); }, function (e) { u.toast(e.message, 'err'); DT.status('Error', 'err'); });
    }
    function draw() {
      grid.innerHTML = ''; info.textContent = items.length + ' pages';
      items.forEach(function (it, i) {
        var c = it.blank ? h('div', { style: { width: '110px', height: '150px', background: '#fff', boxShadow: '0 1px 6px rgba(0,0,0,.15)' } }) : it.thumb;
        if (c && c.style) { c.style.transform = 'rotate(' + it.rot + 'deg)'; c.style.maxHeight = '170px'; }
        var card = h('div', { class: 'dt-page-th', draggable: 'true', ondragstart: function (e) { drag = i; e.dataTransfer.effectAllowed = 'move'; }, ondragover: function (e) { e.preventDefault(); card.classList.add('drag-over'); }, ondragleave: function () { card.classList.remove('drag-over'); }, ondrop: function (e) { e.preventDefault(); if (drag == null || drag === i) return; var m = items.splice(drag, 1)[0]; items.splice(i, 0, m); drag = null; draw(); } },
          h('div', { style: { height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, c), h('span', { class: 'n' }, (i + 1) + ' · ' + (it.blank ? 'blank' : it.label)),
          h('div', { class: 'acts' }, ui.iconBtn('rotate-ccw', 'Rotate left', function () { it.rot = (it.rot + 270) % 360; draw(); }, 'sm'), ui.iconBtn('rotate-cw', 'Rotate right', function () { it.rot = (it.rot + 90) % 360; draw(); }, 'sm'), ui.iconBtn('copy', 'Duplicate', function () { items.splice(i + 1, 0, Object.assign({}, it, { thumb: it.thumb ? cloneCanvas(it.thumb) : null })); draw(); }, 'sm'), ui.iconBtn('plus', 'Insert blank page after', function () { items.splice(i + 1, 0, { blank: true, rot: 0 }); draw(); }, 'sm'), ui.iconBtn('trash-2', 'Delete', function () { items.splice(i, 1); draw(); }, 'sm')));
        grid.appendChild(card);
      });
    }
    function cloneCanvas(c) { var n = u.canvas(c.width, c.height); u.ctx(n).drawImage(c, 0, 0); return n; }
    function exportPdf() {
      if (!items.length) return;
      DT.status('Building PDF…', 'busy');
      P.lib().then(function (L) { return Promise.all(srcs.map(function (s) { return L.PDFDocument.load(s.bytes, { updateMetadata: false }); })).then(function (docs) { return L.PDFDocument.create().then(function (out) {
        var firstSize = null;
        return items.reduce(function (p, it) { return p.then(function () { if (it.blank) { var sz = firstSize || SIZES.a4; out.addPage(sz); return; } return out.copyPages(docs[it.src], [it.page]).then(function (pg) { var page = pg[0]; if (!firstSize) firstSize = [page.getWidth(), page.getHeight()]; page.setRotation(L.degrees((page.getRotation().angle + it.rot) % 360)); out.addPage(page); }); }); }, Promise.resolve()).then(function () { return out.save({ useObjectStreams: true }); });
      }); }); }).then(function (b) { u.dl(new Blob([b], { type: 'application/pdf' }), (srcs.length === 1 ? u.baseName(srcs[0].name) + '-organized' : 'organized') + '.pdf'); DT.status('Done', 'ok'); }, function (e) { u.toast(e.message, 'err'); DT.status('Error', 'err'); });
    }
    u.add(bar, [ui.btn('Download PDF', exportPdf, 'primary', 'download'), ui.btn('Reverse order', function () { items.reverse(); draw(); }, 'sm', 'undo-2'), ui.btn('Rotate all', function () { items.forEach(function (it) { it.rot = (it.rot + 90) % 360; }); draw(); }, 'sm', 'rotate-cw'), ui.btn('Sort by original', function () { items.sort(function (a, b) { return (a.src - b.src) || (a.page - b.page); }); draw(); }, 'sm'), info, h('span', { class: 'dt-muted' }, 'Drag pages to reorder.')]);
    u.add(el, [drop, bar, grid]);
    var pend = DT.takeFiles(); if (pend) add(pend.filter(function (f) { return /pdf$/i.test(f.name); }));
  }
  T('pdf-organizer', 'PDF Organizer', 'Reorder, rotate, delete, duplicate and insert pages visually', { type: 'custom', feat: 1, kw: 'organize arrange pages thumbnails pdf', mount: function (el) { organizer(el, false); } });
  T('pdf-reorder', 'Reorder PDF Pages', 'Drag and drop page thumbnails into a new order', { type: 'custom', kw: 'reorder rearrange sort pages', mount: function (el) { organizer(el, false); } });
  T('pdf-studio', 'PDF Studio', 'Open several PDFs, mix their pages, then rotate, delete and export one document', { type: 'custom', feat: 1, kw: 'pdf workspace combine pages multiple', mount: function (el) { organizer(el, true); } });

  /* ---------- compress, resize, n-up, booklet, crop, margins */
  T('pdf-compress', 'Compress PDF', 'Reduce PDF file size — lossless clean-up, or stronger image-based compression', { type: 'files', feat: 1, accept: PDF, kw: 'compress shrink reduce pdf size', opts: ['mode|Method|g|smart|lossless=Lossless (keeps text),smart=Strong (pages as images),extreme=Extreme (smallest)', 'dpi|Resolution (DPI)|r|110|50,300,5|mode=smart/extreme', 'q|JPEG quality|r|0.6|0.2,0.95,0.05|mode=smart/extreme', 'gray|Grayscale|c|0|mode=smart/extreme'], btn: 'Compress PDF', btnIcon: 'shrink', fn: function (f, o, ctx) {
    if (o.mode === 'lossless') return P.load(f).then(function (d) { d.setProducer('Dart Browser Tools'); return P.save(d, P.name(f, '-compressed')); }).then(function (r) { return { note: u.bytes(f.size) + ' → ' + u.bytes(r.blob.size) + ' (' + Math.round((1 - r.blob.size / f.size) * 100) + '% smaller). Text stays selectable.', files: [r] }; });
    var dpi = o.mode === 'extreme' ? Math.min(+o.dpi, 72) : +o.dpi, q = o.mode === 'extreme' ? Math.min(+o.q, 0.45) : +o.q;
    return Promise.all([P.lib(), P.open(f)]).then(function (r) { var L = r[0], doc = r[1]; return L.PDFDocument.create().then(function (out) {
      var chain = Promise.resolve();
      for (var i = 1; i <= doc.numPages; i++) (function (i) { chain = chain.then(function () { ctx.progress((i - 1) / doc.numPages, 'Page ' + i + ' of ' + doc.numPages); return doc.getPage(i).then(function (pg) { var vp = pg.getViewport({ scale: 1 }); return P.render(doc, i, dpi / 72).then(function (c) { if (o.gray) { var x = u.ctx(c), id = x.getImageData(0, 0, c.width, c.height), dd = id.data; for (var k = 0; k < dd.length; k += 4) dd[k] = dd[k + 1] = dd[k + 2] = 0.299 * dd[k] + 0.587 * dd[k + 1] + 0.114 * dd[k + 2]; x.putImageData(id, 0, 0); } return u.toBlob(c, 'image/jpeg', q); }).then(u.readBuf).then(function (jb) { return out.embedJpg(jb); }).then(function (img) { var page = out.addPage([vp.width, vp.height]); page.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height }); }); }); }); })(i);
      return chain.then(function () { return P.save(out, P.name(f, '-compressed')); });
    }); }).then(function (res) {
      if (res.blob.size < f.size * 0.97) { var pct = Math.round((1 - res.blob.size / f.size) * 100); return { note: u.bytes(f.size) + ' → ' + u.bytes(res.blob.size) + ' (' + pct + '% smaller). Pages are now images, so text is no longer selectable.', files: [res] }; }
      return P.load(f).then(function (d) { return P.save(d, P.name(f, '-compressed')); }).then(function (ll) { var best = ll.blob.size < f.size ? ll : null; return best ? { note: 'Image compression would have made this file bigger (it is mostly text and vector graphics), so a lossless clean-up was used instead: ' + u.bytes(f.size) + ' → ' + u.bytes(best.blob.size) + '. Text stays selectable.', files: [best] } : { note: 'This PDF is already well optimised — neither method made it smaller (' + u.bytes(f.size) + '). Mostly-text PDFs rarely shrink much.', files: [] }; });
    });
  } });
  T('pdf-resize', 'Resize PDF Pages', 'Scale every page to A4, Letter, A3 and more — content is fitted, not cropped', { type: 'files', multi: true, accept: PDF, kw: 'resize page size a4 letter scale pdf', opts: ['size|Page size|s|a4|a4=A4,letter=US Letter,legal=US Legal,a3=A3,a5=A5,tabloid=Tabloid', 'orient|Orientation|g|auto|auto=Match original,portrait=Portrait,landscape=Landscape'], btn: 'Resize', btnIcon: 'scaling', fn: function (fs, o, ctx) { return P.lib().then(function (L) { return each(fs, ctx, function (f) { return P.load(f).then(function (src) { return L.PDFDocument.create().then(function (out) { return out.embedPages(src.getPages()).then(function (emb) { emb.forEach(function (e, i) { var sp = src.getPage(i), land = o.orient === 'auto' ? sp.getWidth() > sp.getHeight() : o.orient === 'landscape', sz = SIZES[o.size], W = land ? sz[1] : sz[0], H = land ? sz[0] : sz[1], s = Math.min(W / e.width, H / e.height), pg = out.addPage([W, H]); pg.drawPage(e, { x: (W - e.width * s) / 2, y: (H - e.height * s) / 2, width: e.width * s, height: e.height * s }); }); return P.save(out, P.name(f, '-' + o.size)); }); }); }); }); }).then(function (files) { return { files: files }; }); }, zip: 'resized-pdfs' });
  T('pdf-margins', 'Add PDF Margins', 'Add white margins around every page (for binding, notes or printing)', { type: 'files', accept: PDF, kw: 'margins padding border binding pdf', opts: ['mm|Margin (mm)|n|15|0,200,1', 'bind|Extra binding margin on the left (mm)|n|0|0,100,1', 'keep|Keep original page size (shrink content)|c|0'], btn: 'Add margins', fn: function (f, o) { return Promise.all([P.lib(), P.load(f)]).then(function (r) { var L = r[0], src = r[1], m = o.mm * 2.8346, b = o.bind * 2.8346; return L.PDFDocument.create().then(function (out) { return out.embedPages(src.getPages()).then(function (emb) { emb.forEach(function (e) { var W = o.keep ? e.width : e.width + m * 2 + b, H = o.keep ? e.height : e.height + m * 2, s = o.keep ? Math.min((W - m * 2 - b) / e.width, (H - m * 2) / e.height) : 1, pg = out.addPage([W, H]); pg.drawPage(e, { x: m + b + ((W - m * 2 - b) - e.width * s) / 2, y: (H - e.height * s) / 2, width: e.width * s, height: e.height * s }); }); return P.save(out, P.name(f, '-margins')); }); }); }); } });
  T('pdf-crop', 'Crop PDF', 'Trim page margins by setting a crop box on every page', { type: 'files', accept: PDF, kw: 'crop trim margins pdf cropbox', opts: ['top|Top (mm)|n|10|0,500,0.5', 'bottom|Bottom (mm)|n|10|0,500,0.5', 'left|Left (mm)|n|10|0,500,0.5', 'right|Right (mm)|n|10|0,500,0.5', 'pages|Pages (blank = all)|t|'], btn: 'Crop', btnIcon: 'crop', fn: function (f, o) { return P.load(f).then(function (d) { var k = 2.8346, sel = o.pages ? P.ranges(o.pages, d.getPageCount()) : d.getPageIndices(); sel.forEach(function (i) { var p = d.getPage(i), mb = p.getMediaBox(), x = mb.x + o.left * k, y = mb.y + o.bottom * k, w = mb.width - (o.left + +o.right) * k, hh = mb.height - (o.top + +o.bottom) * k; if (w > 10 && hh > 10) { p.setCropBox(x, y, w, hh); p.setMediaBox(x, y, w, hh); } }); return P.save(d, P.name(f, '-cropped')); }); } });
  T('pdf-n-up', 'PDF N-up', 'Print 2, 4, 6, 8 or 9 pages on one sheet to save paper', { type: 'files', accept: PDF, kw: 'n-up multiple pages per sheet print handout', opts: ['n|Pages per sheet|g|4|2=2,4=4,6=6,8=8,9=9,16=16', 'size|Sheet|g|a4|a4=A4,letter=Letter,a3=A3', 'gap|Gap (mm)|n|4|0,30,1', 'border|Page borders|c|1'], btn: 'Create N-up', btnIcon: 'layout-grid', fn: function (f, o) {
    return Promise.all([P.lib(), P.load(f)]).then(function (r) { var L = r[0], src = r[1], n = +o.n, grid = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2], 9: [3, 3], 16: [4, 4] }[n], land = n === 2 || n === 6 || n === 8, sz = SIZES[o.size], W = land ? sz[1] : sz[0], H = land ? sz[0] : sz[1], g = o.gap * 2.8346, cols = land ? Math.max(grid[0], grid[1]) : Math.min(grid[0], grid[1]), rows = n / cols, cw = (W - g * (cols + 1)) / cols, ch = (H - g * (rows + 1)) / rows;
      return L.PDFDocument.create().then(function (out) { return out.embedPages(src.getPages()).then(function (emb) { var pg; emb.forEach(function (e, i) { var k = i % n; if (!k) pg = out.addPage([W, H]); var c = k % cols, rr = Math.floor(k / cols), s = Math.min(cw / e.width, ch / e.height), x = g + c * (cw + g) + (cw - e.width * s) / 2, y = H - g - (rr + 1) * ch - rr * g + (ch - e.height * s) / 2; pg.drawPage(e, { x: x, y: y, width: e.width * s, height: e.height * s }); if (o.border) pg.drawRectangle({ x: x, y: y, width: e.width * s, height: e.height * s, borderColor: L.rgb(0.75, 0.75, 0.75), borderWidth: 0.5 }); }); return P.save(out, P.name(f, '-' + n + 'up')); }); });
    });
  } });
  T('pdf-booklet', 'PDF Booklet Maker', 'Impose pages for a folded, saddle-stitched booklet (2 pages per side)', { type: 'files', accept: PDF, kw: 'booklet imposition saddle stitch zine print fold', opts: ['size|Sheet|g|a4|a4=A4,letter=Letter,a3=A3', 'creep|Creep compensation (mm)|n|0|0,5,0.1'], btn: 'Make booklet', btnIcon: 'book-open', fn: function (f, o) {
    return Promise.all([P.lib(), P.load(f)]).then(function (r) { var L = r[0], src = r[1], n = src.getPageCount(), N = Math.ceil(n / 4) * 4, sz = SIZES[o.size], W = sz[1], H = sz[0];
      return L.PDFDocument.create().then(function (out) { return out.embedPages(src.getPages()).then(function (emb) { var order = []; for (var i = 0; i < N / 2; i += 2) { order.push([N - 1 - i, i], [i + 1, N - 2 - i]); } order.forEach(function (pair, si) { var pg = out.addPage([W, H]), cr = Math.floor(si / 2) * o.creep * 2.8346 / Math.max(1, N / 4); pair.forEach(function (pi, side) { var e = emb[pi]; if (!e) return; var cw = W / 2, s = Math.min(cw / e.width, H / e.height), x = side * cw + (cw - e.width * s) / 2 + (side ? -cr : cr); pg.drawPage(e, { x: x, y: (H - e.height * s) / 2, width: e.width * s, height: e.height * s }); }); }); return P.save(out, P.name(f, '-booklet')); }); });
    }).then(function (r) { return { note: 'Print double-sided, flipping on the short edge, then fold the stack in half.', files: [r] }; });
  } });

  /* ---------- stamping: watermark, page numbers, header/footer, date, bates */
  function stamper(slug, name, desc, kw, opts, draw, extra) {
    T(slug, name, desc, Object.assign({ type: 'files', multi: true, accept: PDF, kw: kw, opts: opts, btnIcon: 'stamp', fn: function (fs, o, ctx) {
      return P.lib().then(function (L) { var counter = { n: +o.start || 1 }; return each(fs, ctx, function (f) { return P.load(f).then(function (d) { return Promise.all([d.embedFont(L.StandardFonts[o.font || 'Helvetica'] || L.StandardFonts.Helvetica), d.embedFont(L.StandardFonts.HelveticaBold)]).then(function (fonts) { var pages = d.getPages(), sel = o.pages ? new Set(P.ranges(o.pages, pages.length)) : null; return Promise.resolve(draw(L, d, pages, fonts, o, f, sel, counter)).then(function () { return P.save(d, P.name(f, extra && extra.suffix || '-stamped')); }); }); }); }); }).then(function (files) { return { files: files }; });
    } }, extra || {}));
  }
  function place(pos, pw, ph, tw, th, m) { var x = pos.indexOf('l') >= 0 ? m : pos.indexOf('r') >= 0 ? pw - tw - m : (pw - tw) / 2, y = pos[0] === 't' ? ph - th - m : pos[0] === 'b' ? m : (ph - th) / 2; return [x, y]; }
  var FONT_OPT = 'font|Font|s|Helvetica|Helvetica=Helvetica,HelveticaBold=Helvetica Bold,TimesRoman=Times,TimesRomanBold=Times Bold,Courier=Courier';
  stamper('pdf-watermark', 'Add Watermark to PDF', 'Stamp text like CONFIDENTIAL or DRAFT across every page', 'watermark pdf confidential draft stamp', ['text|Text|t|CONFIDENTIAL', 'size|Font size|n|60|6,300,1', 'color|Colour|col|#E0607E', 'op|Opacity (%)|r|25|5,100,1', 'rot|Angle|r|45|-90,90,1', 'pos|Position|g|c|c=Centre,tile=Tiled', FONT_OPT, 'pages|Pages (blank = all)|t|'], function (L, d, pages, fonts, o, f, sel) {
    pages.forEach(function (p, i) { if (sel && !sel.has(i)) return; var W = p.getWidth(), H = p.getHeight(), t = safe(o.text), tw = fonts[0].widthOfTextAtSize(t, +o.size), a = o.rot * Math.PI / 180, opt = { size: +o.size, font: fonts[0], color: hex(L, o.color), opacity: o.op / 100, rotate: L.degrees(+o.rot) };
      if (o.pos === 'tile') { for (var y = -H; y < H * 2; y += o.size * 4) for (var x = -W; x < W * 2; x += tw + o.size * 2) p.drawText(t, Object.assign({ x: x, y: y }, opt)); }
      else p.drawText(t, Object.assign({ x: W / 2 - (tw / 2) * Math.cos(a) + (o.size / 3) * Math.sin(a), y: H / 2 - (tw / 2) * Math.sin(a) - (o.size / 3) * Math.cos(a) }, opt)); });
  }, { feat: 1, suffix: '-watermarked', btn: 'Add watermark' });
  stamper('pdf-page-numbers', 'Add Page Numbers to PDF', 'Number pages with formats like “Page 3 of 12”, in any corner', 'page numbers numbering pdf', ['fmt|Format|s|{n}|{n}=1,Page {n}=Page 1,Page {n} of {total}=Page 1 of 9,{n} / {total}=1 / 9,- {n} -=- 1 -', 'pos|Position|s|bc|bc=Bottom centre,br=Bottom right,bl=Bottom left,tc=Top centre,tr=Top right,tl=Top left', 'start|Start at|n|1|0,100000,1', 'skip|Skip first N pages|n|0|0,1000,1', 'size|Font size|n|10|5,72,1', 'color|Colour|col|#333333', 'm|Margin (pt)|n|28|0,200,1', FONT_OPT], function (L, d, pages, fonts, o) {
    var total = pages.length - o.skip;
    pages.forEach(function (p, i) { if (i < o.skip) return; var t = safe(o.fmt.replace('{n}', i - o.skip + +o.start).replace('{total}', total + +o.start - 1)), tw = fonts[0].widthOfTextAtSize(t, +o.size), xy = place(o.pos, p.getWidth(), p.getHeight(), tw, +o.size, +o.m); p.drawText(t, { x: xy[0], y: xy[1], size: +o.size, font: fonts[0], color: hex(L, o.color) }); });
  }, { feat: 1, suffix: '-numbered', btn: 'Add page numbers' });
  stamper('pdf-header-footer', 'PDF Header & Footer', 'Add headers and footers with page numbers, dates and file names', 'header footer pdf stamp', ['hl|Header left|t|{file}', 'hc|Header centre|t|', 'hr|Header right|t|{date}', 'fl|Footer left|t|Confidential', 'fc|Footer centre|t|', 'fr|Footer right|t|Page {n} of {total}', 'size|Font size|n|9|5,36,1', 'color|Colour|col|#555555', 'm|Margin (pt)|n|24|0,200,1', 'line|Separator lines|c|0', FONT_OPT], function (L, d, pages, fonts, o, f) {
    var date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), sz = +o.size, col = hex(L, o.color), m = +o.m;
    pages.forEach(function (p, i) { var W = p.getWidth(), H = p.getHeight(), sub = function (t) { return safe(t.replace(/\{n\}/g, i + 1).replace(/\{total\}/g, pages.length).replace(/\{date\}/g, date).replace(/\{file\}/g, u.baseName(f.name))); };
      [['hl', 'tl'], ['hc', 'tc'], ['hr', 'tr'], ['fl', 'bl'], ['fc', 'bc'], ['fr', 'br']].forEach(function (k) { if (!o[k[0]]) return; var t = sub(o[k[0]]), tw = fonts[0].widthOfTextAtSize(t, sz), xy = place(k[1], W, H, tw, sz, m); p.drawText(t, { x: xy[0], y: xy[1], size: sz, font: fonts[0], color: col }); });
      if (o.line) { p.drawLine({ start: { x: m, y: H - m - 6 }, end: { x: W - m, y: H - m - 6 }, thickness: 0.4, color: col }); p.drawLine({ start: { x: m, y: m + sz + 4 }, end: { x: W - m, y: m + sz + 4 }, thickness: 0.4, color: col }); } });
  }, { suffix: '-header-footer', btn: 'Apply' });
  stamper('pdf-add-date', 'Add Date Stamp to PDF', 'Stamp today’s date (or any text with a date) onto pages', 'date stamp received approved pdf', ['fmt|Text|t|Received {date}', 'df|Date format|s|long|long=7 December 2026,iso=2026-12-07,us=12/07/2026,eu=07/12/2026,datetime=Date and time', 'pos|Position|s|tr|tr=Top right,tl=Top left,br=Bottom right,bl=Bottom left,tc=Top centre,bc=Bottom centre', 'box|Rubber-stamp box|c|1', 'color|Colour|col|#C2362B', 'size|Font size|n|12|6,72,1', 'pages|Pages (blank = first page only)|t|'], function (L, d, pages, fonts, o) {
    var now = new Date(), ds = { long: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), iso: now.toISOString().slice(0, 10), us: now.toLocaleDateString('en-US'), eu: now.toLocaleDateString('en-GB'), datetime: now.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }[o.df], t = safe(o.fmt.replace('{date}', ds)), sz = +o.size, col = hex(L, o.color), sel = o.pages ? new Set(P.ranges(o.pages, pages.length)) : new Set([0]);
    pages.forEach(function (p, i) { if (!sel.has(i)) return; var tw = fonts[1].widthOfTextAtSize(t, sz), xy = place(o.pos, p.getWidth(), p.getHeight(), tw + 12, sz + 10, 30); if (o.box) p.drawRectangle({ x: xy[0], y: xy[1], width: tw + 12, height: sz + 10, borderColor: col, borderWidth: 1.5, opacity: 0, borderOpacity: 0.9 }); p.drawText(t, { x: xy[0] + 6, y: xy[1] + 6, size: sz, font: fonts[1], color: col }); });
  }, { suffix: '-dated', btn: 'Stamp date' });
  stamper('pdf-bates', 'Bates Numbering', 'Add sequential Bates numbers across one or many PDFs for legal discovery', 'bates numbering legal discovery stamp', ['prefix|Prefix|t|ABC', 'start|Start number|n|1|0,99999999,1', 'digits|Digits|n|6|1,12,1', 'suffix|Suffix|t|', 'pos|Position|s|br|br=Bottom right,bl=Bottom left,bc=Bottom centre,tr=Top right', 'size|Font size|n|10|5,36,1'], function (L, d, pages, fonts, o, f, sel, counter) {
    pages.forEach(function (p) { var t = safe(o.prefix + u.pad(counter.n++, +o.digits) + o.suffix), tw = fonts[1].widthOfTextAtSize(t, +o.size), xy = place(o.pos, p.getWidth(), p.getHeight(), tw, +o.size, 20); p.drawRectangle({ x: xy[0] - 3, y: xy[1] - 3, width: tw + 6, height: +o.size + 5, color: L.rgb(1, 1, 1) }); p.drawText(t, { x: xy[0], y: xy[1], size: +o.size, font: fonts[1], color: L.rgb(0, 0, 0) }); });
  }, { suffix: '-bates', btn: 'Apply Bates numbers', order: true });

  /* ---------- convert to/from PDF */
  T('images-to-pdf', 'Images to PDF', 'Turn JPG, PNG, WebP and other images into one PDF — fit, A4 or Letter pages', { type: 'files', cat: 'images', feat: 1, multi: true, accept: 'image/*', kw: 'jpg to pdf png to pdf images convert photo', drop: 'Drop images to make a PDF', opts: ['size|Page size|s|fit|fit=Same as image,a4=A4,letter=US Letter', 'orient|Orientation|g|auto|auto=Auto,portrait=Portrait,landscape=Landscape|size!=fit', 'm|Margin (mm)|n|0|0,100,1', 'q|JPEG quality (for non-JPG images)|r|0.9|0.4,1,0.05', 'name|File name|t|images'], btn: 'Create PDF', btnIcon: 'file-text', fn: function (fs, o, ctx) {
    return P.lib().then(function (L) { return L.PDFDocument.create().then(function (doc) { return each(fs, ctx, function (f) {
      var isJ = /jpe?g$/i.test(f.type) || /\.jpe?g$/i.test(f.name), isP = /png$/i.test(f.type);
      return (isJ || isP ? u.readBuf(f).then(function (b) { return isJ ? doc.embedJpg(b) : doc.embedPng(b); }) : u.loadImg(f).then(function (img) { var c = u.draw(img), hasA = /png|gif|webp|svg/.test(f.type); return u.toBlob(c, hasA ? 'image/png' : 'image/jpeg', +o.q).then(u.readBuf).then(function (b) { return hasA ? doc.embedPng(b) : doc.embedJpg(b); }); })).catch(function () { return u.loadImg(f).then(function (img) { return u.toBlob(u.draw(img, 0, 0, '#fff'), 'image/jpeg', +o.q).then(u.readBuf).then(function (b) { return doc.embedJpg(b); }); }); })
        .then(function (img) { var m = o.m * 2.8346, iw = img.width, ih = img.height, W, H; if (o.size === 'fit') { W = iw + m * 2; H = ih + m * 2; } else { var sz = SIZES[o.size], land = o.orient === 'auto' ? iw > ih : o.orient === 'landscape'; W = land ? sz[1] : sz[0]; H = land ? sz[0] : sz[1]; } var s = Math.min((W - m * 2) / iw, (H - m * 2) / ih, o.size === 'fit' ? 1 : Infinity), pg = doc.addPage([W, H]); pg.drawImage(img, { x: (W - iw * s) / 2, y: (H - ih * s) / 2, width: iw * s, height: ih * s }); });
    }).then(function () { return P.save(doc, (o.name || 'images') + '.pdf'); }); }); });
  } });
  function pdfToImages(f, o, ctx, mime) {
    return P.open(f).then(function (doc) { var sel = o.pages ? P.ranges(o.pages, doc.numPages).map(function (i) { return i + 1; }) : Array.from({ length: doc.numPages }, function (_, i) { return i + 1; }), files = []; return sel.reduce(function (p, n, k) { return p.then(function () { ctx.progress(k / sel.length, 'Page ' + n); return P.render(doc, n, (+o.dpi || 150) / 72, mime === 'image/png' && o.trans ? 'rgba(0,0,0,0)' : '#fff').then(function (c) { return u.toBlob(c, mime, +o.q || 0.9); }).then(function (b) { files.push({ name: u.baseName(f.name) + '-page-' + u.pad(n, 3) + '.' + u.mimeExt(mime), blob: b }); }); }); }, Promise.resolve()).then(function () { return { note: files.length + ' page image(s) at ' + (o.dpi || 150) + ' DPI.', files: files }; }); });
  }
  var IMG_OPTS = ['dpi|Resolution (DPI)|r|150|36,600,1', 'pages|Pages (blank = all)|t|'];
  T('pdf-to-images', 'PDF to Images', 'Convert every PDF page to a PNG, JPG or WebP image', { type: 'files', cat: 'images', feat: 1, accept: PDF, kw: 'pdf to image png jpg convert pages', opts: ['fmt|Format|g|image/png|image/png=PNG,image/jpeg=JPG,image/webp=WebP', 'q|Quality (JPG/WebP)|r|0.9|0.3,1,0.05'].concat(IMG_OPTS), btn: 'Convert', btnIcon: 'images', fn: function (f, o, ctx) { return pdfToImages(f, o, ctx, o.fmt); }, zip: 'pdf-images', autoDl: false });
  T('pdf-to-jpg', 'PDF to JPG', 'Save each PDF page as a high-quality JPG', { type: 'files', feat: 1, accept: PDF, kw: 'pdf to jpg jpeg', opts: ['q|Quality|r|0.9|0.3,1,0.05'].concat(IMG_OPTS), btn: 'Convert to JPG', btnIcon: 'images', fn: function (f, o, ctx) { return pdfToImages(f, o, ctx, 'image/jpeg'); }, zip: 'pdf-jpg', autoDl: false });
  T('pdf-to-png', 'PDF to PNG', 'Save each PDF page as a lossless PNG', { type: 'files', accept: PDF, kw: 'pdf to png', opts: IMG_OPTS, btn: 'Convert to PNG', btnIcon: 'images', fn: function (f, o, ctx) { return pdfToImages(f, o, ctx, 'image/png'); }, zip: 'pdf-png', autoDl: false });
  T('pdf-to-webp', 'PDF to WebP', 'Save PDF pages as compact WebP images', { type: 'files', accept: PDF, kw: 'pdf to webp', opts: ['q|Quality|r|0.85|0.3,1,0.05'].concat(IMG_OPTS), btn: 'Convert to WebP', btnIcon: 'images', fn: function (f, o, ctx) { return pdfToImages(f, o, ctx, 'image/webp'); }, zip: 'pdf-webp', autoDl: false });
  T('pdf-to-text', 'PDF to Text', 'Extract the text from a PDF, page by page', { type: 'files', feat: 1, accept: PDF, auto: true, kw: 'pdf to text extract copy', opts: ['marks|Page markers|c|1'], fn: function (f, o, ctx) { return P.open(f).then(function (doc) { var parts = []; return Array.from({ length: doc.numPages }, function (_, i) { return i + 1; }).reduce(function (p, n) { return p.then(function () { ctx.progress(n / doc.numPages, 'Page ' + n); return P.text(doc, n).then(function (t) { parts.push((o.marks ? '——— Page ' + n + ' ———\n' : '') + t); }); }); }, Promise.resolve()).then(function () { var txt = parts.join('\n\n'); return { note: txt.trim() ? doc.numPages + ' pages · ' + (txt.match(/\S+/g) || []).length + ' words' : 'No text layer found — this PDF is probably scanned images.', text: txt }; }); }); }, dl: 'document.txt' });
  T('pdf-to-html', 'PDF to HTML', 'Convert PDF pages to an HTML page that keeps the text positions', { type: 'files', accept: PDF, kw: 'pdf to html web convert', opts: ['bg|Include page images as backgrounds|c|0'], btn: 'Convert', fn: function (f, o, ctx) {
    return P.open(f).then(function (doc) { var html = ['<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + u.esc(u.baseName(f.name)) + '</title><style>body{background:#eee;margin:0;padding:20px;font-family:sans-serif}.pg{position:relative;background:#fff;margin:0 auto 20px;box-shadow:0 2px 8px rgba(0,0,0,.15);overflow:hidden}.pg span{position:absolute;white-space:pre;transform-origin:0 0;line-height:1}.pg img{position:absolute;inset:0;width:100%;height:100%}</style></head><body>'];
      return Array.from({ length: doc.numPages }, function (_, i) { return i + 1; }).reduce(function (p, n) { return p.then(function () { ctx.progress(n / doc.numPages, 'Page ' + n); return doc.getPage(n).then(function (pg) { var vp = pg.getViewport({ scale: 1.333 }); return pg.getTextContent().then(function (tc) { return (o.bg ? P.render(doc, n, 1.333).then(function (c) { return c.toDataURL('image/jpeg', 0.7); }) : Promise.resolve(null)).then(function (bg) { var spans = tc.items.map(function (it) { var tx = DT.lib && window.pdfjsLib ? window.pdfjsLib.Util.transform(vp.transform, it.transform) : it.transform, fs = Math.hypot(tx[2], tx[3]); return '<span style="left:' + tx[4].toFixed(1) + 'px;top:' + (tx[5] - fs).toFixed(1) + 'px;font-size:' + fs.toFixed(1) + 'px' + (o.bg ? ';color:transparent' : '') + '">' + u.esc(it.str) + '</span>'; }).join(''); html.push('<div class="pg" style="width:' + vp.width + 'px;height:' + vp.height + 'px">' + (bg ? '<img src="' + bg + '" alt="">' : '') + spans + '</div>'); }); }); }); }); }, Promise.resolve()).then(function () { html.push('</body></html>'); return { files: [{ name: u.baseName(f.name) + '.html', blob: new Blob([html.join('\n')], { type: 'text/html' }) }] }; }); });
  } });
  function wrapLines(font, text, size, maxW) { var out = []; String(text).split('\n').forEach(function (para) { if (!para) { out.push(''); return; } var words = para.split(/(\s+)/), line = ''; words.forEach(function (w) { var t = line + w; if (font.widthOfTextAtSize(t, size) > maxW && line.trim()) { out.push(line.replace(/\s+$/, '')); line = w.replace(/^\s+/, ''); while (font.widthOfTextAtSize(line, size) > maxW && line.length > 1) { var k = line.length - 1; while (k > 1 && font.widthOfTextAtSize(line.slice(0, k), size) > maxW) k--; out.push(line.slice(0, k)); line = line.slice(k); } } else line = t; }); out.push(line); }); return out; }
  P.wrapLines = wrapLines;
  T('text-to-pdf', 'Text to PDF', 'Turn plain text into a clean, paginated PDF with selectable text', { type: 'text', kw: 'txt to pdf text convert', mono: false, live: false, btn: 'Create PDF', opts: ['font|Font|s|Helvetica|Helvetica=Helvetica,TimesRoman=Times,Courier=Courier (monospace)', 'size|Font size|n|11|6,40,0.5', 'size2|Page|g|a4|a4=A4,letter=Letter', 'm|Margin (mm)|n|20|5,60,1', 'title|Title (optional)|t|', 'num|Page numbers|c|1'], fn: function (s, o) {
    return P.lib().then(function (L) { return L.PDFDocument.create().then(function (doc) { return Promise.all([doc.embedFont(L.StandardFonts[o.font]), doc.embedFont(L.StandardFonts.HelveticaBold)]).then(function (fonts) {
      var F = fonts[0], sz = SIZES[o.size2], W = sz[0], H = sz[1], m = o.m * 2.8346, fs = +o.size, lh = fs * 1.4, lines = wrapLines(F, safe(s.replace(/\t/g, '    ')), fs, W - m * 2), page, y;
      function np() { page = doc.addPage([W, H]); y = H - m - fs; }
      np(); if (o.title) { page.drawText(safe(o.title), { x: m, y: y, size: fs * 1.8, font: fonts[1] }); y -= fs * 3; }
      lines.forEach(function (l) { if (y < m) np(); page.drawText(l, { x: m, y: y, size: fs, font: F }); y -= lh; });
      if (o.num) doc.getPages().forEach(function (p, i, a) { var t = (i + 1) + ' / ' + a.length; p.drawText(t, { x: W / 2 - F.widthOfTextAtSize(t, 9) / 2, y: m / 2, size: 9, font: F, color: L.rgb(0.5, 0.5, 0.5) }); });
      return doc.save();
    }); }); }).then(function (b) { var blob = new Blob([b], { type: 'application/pdf' }); u.dl(blob, (o.title || 'document').replace(/[^\w-]+/g, '-') + '.pdf'); return { note: 'PDF created and downloaded (' + u.bytes(blob.size) + '). Standard PDF fonts cover Latin text; for other scripts use Markdown to PDF.', files: [{ name: 'document.pdf', blob: blob }] }; });
  }, sample: 'Dart Browser Tools\n\nEverything you need, right in your browser. This PDF was generated on your own device — nothing was uploaded.' });
  /* print-based converters (full Unicode, selectable text) */
  P.printHtml = function (html, title) {
    var w = window.open('', '_blank'); if (!w) { u.toast('Please allow pop-ups to open the print dialog.', 'err'); return; }
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + u.esc(title || 'Document') + '</title><style>@page{margin:16mm}body{font:15px/1.6 Georgia,"Times New Roman",serif;color:#111;max-width:760px;margin:0 auto}h1,h2,h3{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.2}pre,code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px}pre{background:#f4f4f4;padding:10px;border-radius:6px;white-space:pre-wrap}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}img{max-width:100%}blockquote{border-left:3px solid #ccc;margin:0;padding-left:14px;color:#555}</style></head><body>' + html + '</body></html>');
    w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 500);
  };
  function printTool(slug, name, desc, kw, toHtml, extra) {
    T(slug, name, desc, Object.assign({ type: 'text', kw: kw, out: 'Preview', mono: false, fn: function (s, o) { return Promise.resolve(toHtml(s, o)).then(function (html) { var node = h('div', null, h('div', { class: 'dt-actions', style: { marginTop: 0, marginBottom: '12px' } }, ui.btn('Save as PDF (print)', function () { P.printHtml(html, o.title || name); }, 'primary', 'printer'), ui.btn('Download HTML', function () { u.dl('<!DOCTYPE html><meta charset="utf-8">' + html, 'document.html', 'text/html'); }, '', 'download')), h('div', { class: 'dt-html dt-box', html: html })); return { node: node }; }); } }, extra || {}));
  }
  printTool('markdown-to-pdf', 'Markdown to PDF', 'Write or paste Markdown and save it as a nicely typeset PDF', 'md to pdf markdown export', function (s) { return DT.lib('marked').then(function (m) { return m.parse(s, { gfm: true }); }); }, { sample: '# Project notes\n\n**Status:** on track\n\n## Next steps\n1. Ship the PDF tools\n2. Test offline mode\n\n> Everything runs locally.\n\n| Task | Owner |\n|---|---|\n| Docs | Ada |', feat: 0 });
  printTool('html-to-pdf', 'HTML to PDF', 'Paste HTML and save it as a PDF using your browser’s print engine', 'html to pdf web page convert', function (s) { var d = new DOMParser().parseFromString(s, 'text/html'); u.$$('script', d).forEach(function (n) { n.remove(); }); u.$$('*', d).forEach(function (n) { Array.prototype.slice.call(n.attributes).forEach(function (a) { if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) n.removeAttribute(a.name); }); }); return (d.head ? Array.prototype.map.call(d.head.querySelectorAll('style'), function (st) { return st.outerHTML; }).join('') : '') + d.body.innerHTML; }, { sample: '<h1>Invoice summary</h1><p>Generated by <b>Dart Browser Tools</b>.</p><ul><li>Private</li><li>Offline</li></ul>' });
  /* DOCX & PPTX (zip + XML) */
  function zipOpen(f) { return Promise.all([DT.lib('jszip'), u.readBuf(f)]).then(function (r) { return r[0].loadAsync(r[1]); }); }
  P.zipOpen = zipOpen;
  function docxToHtml(f) {
    return zipOpen(f).then(function (z) {
      var doc = z.file('word/document.xml'); if (!doc) throw new Error('This does not look like a .docx file.');
      return Promise.all([doc.async('string'), z.file('word/_rels/document.xml.rels') ? z.file('word/_rels/document.xml.rels').async('string') : '']).then(function (r) {
        var x = new DOMParser().parseFromString(r[0], 'application/xml'), rels = {}, W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', imgs = [];
        (r[1].match(/<Relationship [^>]+>/g) || []).forEach(function (t) { var id = /Id="([^"]+)"/.exec(t), tg = /Target="([^"]+)"/.exec(t); if (id && tg) rels[id[1]] = tg[1]; });
        function q(n, tag) { return Array.prototype.filter.call(n.childNodes, function (c) { return c.localName === tag; }); }
        function run(rn) { var t = '', props = q(rn, 'rPr')[0], b = props && q(props, 'b').length, i = props && q(props, 'i').length, ul = props && q(props, 'u').length; Array.prototype.forEach.call(rn.childNodes, function (c) { if (c.localName === 't') t += u.esc(c.textContent); else if (c.localName === 'tab') t += '&emsp;'; else if (c.localName === 'br') t += '<br>'; else if (c.localName === 'drawing') { var bl = c.getElementsByTagNameNS('*', 'blip')[0]; if (bl) { var id = bl.getAttribute('r:embed') || bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed'); if (rels[id]) { var ph = '@@IMG' + imgs.length + '@@'; imgs.push('word/' + rels[id].replace(/^\//, '')); t += ph; } } } }); if (b) t = '<b>' + t + '</b>'; if (i) t = '<i>' + t + '</i>'; if (ul) t = '<u>' + t + '</u>'; return t; }
        function para(p) { var pPr = q(p, 'pPr')[0], st = pPr && q(pPr, 'pStyle')[0], style = st ? st.getAttribute('w:val') || '' : '', num = pPr && q(pPr, 'numPr').length, inner = ''; Array.prototype.forEach.call(p.childNodes, function (c) { if (c.localName === 'r') inner += run(c); else if (c.localName === 'hyperlink') { var id = c.getAttribute('r:id'); inner += '<a href="' + u.esc(rels[id] || '#') + '">' + Array.prototype.map.call(q(c, 'r'), run).join('') + '</a>'; } }); var hm = /Heading(\d)|^Title$/i.exec(style); if (hm) { var lv = hm[1] ? Math.min(6, +hm[1]) : 1; return '<h' + lv + '>' + inner + '</h' + lv + '>'; } if (num) return '<li>' + inner + '</li>'; return '<p>' + (inner || '&nbsp;') + '</p>'; }
        var body = x.getElementsByTagNameNS(W, 'body')[0], html = '';
        Array.prototype.forEach.call(body.childNodes, function (n) { if (n.localName === 'p') html += para(n); else if (n.localName === 'tbl') { html += '<table>' + q(n, 'tr').map(function (tr) { return '<tr>' + q(tr, 'tc').map(function (tc) { return '<td>' + q(tc, 'p').map(para).join('') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; } });
        html = html.replace(/(<li>[\s\S]*?<\/li>)+/g, function (m) { return '<ul>' + m + '</ul>'; });
        return Promise.all(imgs.map(function (p) { var zf = z.file(p); return zf ? zf.async('base64').then(function (b64) { return 'data:image/' + (/\.png$/i.test(p) ? 'png' : /\.gif$/i.test(p) ? 'gif' : 'jpeg') + ';base64,' + b64; }) : ''; })).then(function (urls) { return html.replace(/@@IMG(\d+)@@/g, function (m, i) { return urls[+i] ? '<img src="' + urls[+i] + '">' : ''; }); });
      });
    });
  }
  P.docxToHtml = docxToHtml;
  function fileToPrint(slug, name, desc, accept, kw, conv) {
    T(slug, name, desc, { type: 'files', accept: accept, auto: true, kw: kw, fn: function (f) { return conv(f).then(function (html) { return { node: h('div', null, h('div', { class: 'dt-actions', style: { marginTop: 0, marginBottom: '12px' } }, ui.btn('Save as PDF (print)', function () { P.printHtml(html, u.baseName(f.name)); }, 'primary', 'printer'), ui.btn('Download HTML', function () { u.dl('<!DOCTYPE html><meta charset="utf-8">' + html, u.baseName(f.name) + '.html', 'text/html'); }, '', 'download')), h('div', { class: 'dt-html dt-box', style: { maxHeight: '70vh', overflow: 'auto' }, html: html })), note: 'Layout is simplified (text, headings, lists, tables and images). Choose “Save as PDF” in the print dialog.' }; }); } });
  }
  fileToPrint('docx-to-pdf', 'Word (DOCX) to PDF', 'Convert Word documents to PDF in your browser — text, headings, lists, tables and images', '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'word docx to pdf convert', docxToHtml);
  fileToPrint('pptx-to-pdf', 'PowerPoint (PPTX) to PDF', 'Convert slides to a printable PDF with their text and pictures', '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation', 'powerpoint pptx slides to pdf', function (f) {
    return zipOpen(f).then(function (z) {
      var names = Object.keys(z.files).filter(function (n) { return /^ppt\/slides\/slide\d+\.xml$/.test(n); }).sort(function (a, b) { return +a.match(/\d+/)[0] - +b.match(/\d+/)[0]; });
      if (!names.length) throw new Error('No slides found — is this a .pptx file?');
      return Promise.all(names.map(function (n) { var rp = n.replace('slides/', 'slides/_rels/') + '.rels'; return Promise.all([z.file(n).async('string'), z.file(rp) ? z.file(rp).async('string') : '']).then(function (r) {
        var x = new DOMParser().parseFromString(r[0], 'application/xml'), rels = {}; (r[1].match(/<Relationship [^>]+>/g) || []).forEach(function (t) { var id = /Id="([^"]+)"/.exec(t), tg = /Target="([^"]+)"/.exec(t); if (id && tg) rels[id[1]] = tg[1]; });
        var shapes = [], EMU = 12700;
        Array.prototype.forEach.call(x.getElementsByTagNameNS('*', 'sp'), function (sp) { var off = sp.getElementsByTagNameNS('*', 'off')[0], ext = sp.getElementsByTagNameNS('*', 'ext')[0], paras = Array.prototype.map.call(sp.getElementsByTagNameNS('*', 'p'), function (p) { return Array.prototype.map.call(p.getElementsByTagNameNS('*', 't'), function (t) { return u.esc(t.textContent); }).join(''); }).filter(Boolean); if (paras.length) shapes.push({ x: off ? +off.getAttribute('x') / EMU : 40, y: off ? +off.getAttribute('y') / EMU : 40 + shapes.length * 40, w: ext ? +ext.getAttribute('cx') / EMU : 600, html: paras.map(function (p) { return '<p style="margin:0 0 6px">' + p + '</p>'; }).join(''), title: !!sp.getElementsByTagNameNS('*', 'ph')[0] && /title/i.test((sp.getElementsByTagNameNS('*', 'ph')[0].getAttribute('type') || '')) }); });
        var pics = Array.prototype.map.call(x.getElementsByTagNameNS('*', 'pic'), function (pc) { var bl = pc.getElementsByTagNameNS('*', 'blip')[0], off = pc.getElementsByTagNameNS('*', 'off')[0], ext = pc.getElementsByTagNameNS('*', 'ext')[0], id = bl && (bl.getAttribute('r:embed') || bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed')); return { path: id && rels[id] ? 'ppt/' + rels[id].replace('../', '') : null, x: off ? +off.getAttribute('x') / EMU : 0, y: off ? +off.getAttribute('y') / EMU : 0, w: ext ? +ext.getAttribute('cx') / EMU : 200, h: ext ? +ext.getAttribute('cy') / EMU : 150 }; });
        return Promise.all(pics.map(function (p) { var zf = p.path && z.file(p.path); return zf ? zf.async('base64').then(function (b) { p.src = 'data:image/' + (/png$/i.test(p.path) ? 'png' : 'jpeg') + ';base64,' + b; return p; }) : p; })).then(function (pics2) { return '<div style="position:relative;width:960px;height:540px;border:1px solid #ddd;margin:0 auto 20px;page-break-after:always;overflow:hidden;background:#fff;font-family:system-ui,sans-serif">' + pics2.filter(function (p) { return p.src; }).map(function (p) { return '<img src="' + p.src + '" style="position:absolute;left:' + p.x * 960 / 720 + 'px;top:' + p.y * 960 / 720 + 'px;width:' + p.w * 960 / 720 + 'px;height:' + p.h * 960 / 720 + 'px;object-fit:contain">'; }).join('') + shapes.map(function (s) { return '<div style="position:absolute;left:' + s.x * 960 / 720 + 'px;top:' + s.y * 960 / 720 + 'px;width:' + s.w * 960 / 720 + 'px;font-size:' + (s.title ? 30 : 18) + 'px;' + (s.title ? 'font-weight:700' : '') + '">' + s.html + '</div>'; }).join('') + '</div>'; });
      }); })).then(function (slides) { return '<style>@page{size:landscape;margin:8mm}</style>' + slides.join(''); });
    });
  });
  T('latex-editor', 'LaTeX Math Editor', 'Write LaTeX equations and documents with a live preview — export as PDF or MathML', { type: 'custom', kw: 'latex math equations formula mathml katex', mount: function (el) {
    var ta = ui.ta({ rows: 18, value: u.store.get('latex', '\\section{Quadratic formula}\nThe roots of $ax^2 + bx + c = 0$ are\n$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$\n\n\\section{Euler}\n\\textbf{Euler\'s identity:} $e^{i\\pi} + 1 = 0$\n\n$$\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}$$\n\n$$\\int_0^1 x^2 \\, dx = \\frac{1}{3}$$') });
    var pv = h('div', { class: 'dt-box dt-html', style: { minHeight: '420px', fontFamily: 'Lora, Georgia, serif', fontSize: '17px' } });
    function go() { u.store.set('latex', ta.value); try { pv.innerHTML = texDoc(ta.value); } catch (e) { pv.textContent = e.message; } }
    ta.addEventListener('input', u.debounce(go, 150));
    u.add(el, [h('div', { class: 'dt-row', style: { marginBottom: '10px' } }, ui.btn('Save as PDF (print)', function () { P.printHtml(pv.innerHTML, 'LaTeX document'); }, 'primary', 'printer'), ui.btn('Copy MathML', function () { u.copy(pv.innerHTML); }, '', 'copy'), h('span', { class: 'dt-muted' }, 'Supports $inline$ and $$display$$ math, \\frac, \\sqrt, ^ _, Greek letters, \\sum \\int \\prod, \\section, \\textbf, \\emph and lists.')), h('div', { class: 'dt-split' }, h('div', { class: 'dt-pane' }, ta), pv)]); go();
  } });
  /* tiny TeX → MathML */
  var GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
  var SYM = { pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', infty: '∞', partial: '∂', nabla: '∇', to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftrightarrow: '⇔', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', forall: '∀', exists: '∃', cdots: '⋯', ldots: '…', dots: '…', circ: '∘', degree: '°', prime: '′', angle: '∠', perp: '⊥', parallel: '∥', neg: '¬', land: '∧', lor: '∨', emptyset: '∅', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ' };
  var BIG = { sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮', bigcup: '⋃', bigcap: '⋂', lim: 'lim' };
  function tex2mml(src) {
    var i = 0, s = src;
    function ws() { while (s[i] === ' ' || s[i] === '\n') i++; }
    function group() { ws(); if (s[i] === '{') { i++; var r = seq('}'); i++; return r; } return atom(); }
    function wrap(x) { return '<mrow>' + x + '</mrow>'; }
    function seq(end) { var out = ''; while (i < s.length && s[i] !== end) { if (end === '}' && s[i] === '}') break; if (s.slice(i, i + 5) === '\\right') break; out += script(); } return out; }
    function script() { var base = atom(); if (base == null) return ''; ws(); var sub = null, sup = null; for (var k = 0; k < 2; k++) { ws(); if (s[i] === '_') { i++; sub = group(); } else if (s[i] === '^') { i++; sup = group(); } } var big = /^<mo( [^>]*)?>(∑|∏|⋃|⋂)<\/mo>$/.test(base); if (sub != null && sup != null) return big ? '<munderover>' + base + wrap(sub) + wrap(sup) + '</munderover>' : '<msubsup>' + base + wrap(sub) + wrap(sup) + '</msubsup>'; if (sub != null) return big || base === '<mi>lim</mi>' ? '<munder>' + base + wrap(sub) + '</munder>' : '<msub>' + base + wrap(sub) + '</msub>'; if (sup != null) return '<msup>' + base + wrap(sup) + '</msup>'; return base; }
    function atom() {
      ws(); var c = s[i]; if (c == null) return null;
      if (c === '{') { i++; var g = seq('}'); i++; return wrap(g); }
      if (c === '\\') { var m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); i += m[0].length; var n = m[1];
        if (n === 'frac' || n === 'dfrac' || n === 'tfrac') return '<mfrac>' + wrap(group()) + wrap(group()) + '</mfrac>';
        if (n === 'sqrt') { ws(); if (s[i] === '[') { var e = s.indexOf(']', i); var idx = tex2mml(s.slice(i + 1, e)); i = e + 1; return '<mroot>' + wrap(group()) + wrap(idx) + '</mroot>'; } return '<msqrt>' + group() + '</msqrt>'; }
        if (n === 'left' || n === 'right') { ws(); var d = s[i] === '\\' ? (s[i + 1] === '{' || s[i + 1] === '}' ? s.slice(i + 1, i + 2) : '') : s[i]; i += s[i] === '\\' ? 2 : 1; return d && d !== '.' ? '<mo stretchy="true">' + u.esc(d) + '</mo>' : ''; }
        if (n === 'text' || n === 'mathrm' || n === 'textrm' || n === 'operatorname') { ws(); i++; var e2 = s.indexOf('}', i), t = s.slice(i, e2); i = e2 + 1; return '<mtext>' + u.esc(t) + '</mtext>'; }
        if (n === 'mathbf' || n === 'boldsymbol') return '<mstyle mathvariant="bold">' + group() + '</mstyle>';
        if (n === 'mathbb') return '<mstyle mathvariant="double-struck">' + group() + '</mstyle>';
        if (n === 'hat' || n === 'bar' || n === 'vec' || n === 'tilde' || n === 'dot') return '<mover accent="true">' + wrap(group()) + '<mo>' + { hat: '^', bar: '¯', vec: '→', tilde: '~', dot: '˙' }[n] + '</mo></mover>';
        if (GREEK[n]) return '<mi>' + GREEK[n] + '</mi>';
        if (SYM[n]) return '<mo>' + SYM[n] + '</mo>';
        if (BIG[n]) return BIG[n].length > 1 ? '<mi>' + BIG[n] + '</mi>' : '<mo largeop="true">' + BIG[n] + '</mo>';
        if (/^(sin|cos|tan|log|ln|exp|max|min|det|arcsin|arccos|arctan|sinh|cosh|tanh)$/.test(n)) return '<mi>' + n + '</mi>';
        if (n === ',' || n === ';' || n === 'quad' || n === ' ') return '<mspace width="' + (n === 'quad' ? '1em' : '0.25em') + '"/>';
        if (n === '{' || n === '}' || n === '%' || n === '$' || n === '#' || n === '&' || n === '_') return '<mo>' + u.esc(n) + '</mo>';
        return '<mi>' + u.esc(n) + '</mi>';
      }
      i++;
      if (/[0-9.]/.test(c)) { var num = c; while (/[0-9.]/.test(s[i] || '')) num += s[i++]; return '<mn>' + num + '</mn>'; }
      if (/[A-Za-z]/.test(c)) return '<mi>' + c + '</mi>';
      return '<mo>' + u.esc(c) + '</mo>';
    }
    return seq(null);
  }
  function texDoc(src) {
    var parts = src.split(/(\$\$[\s\S]*?\$\$|\$[^$]+\$)/g);
    return parts.map(function (p) {
      if (/^\$\$/.test(p)) return '<math display="block">' + tex2mml(p.slice(2, -2)) + '</math>';
      if (/^\$/.test(p)) return '<math>' + tex2mml(p.slice(1, -1)) + '</math>';
      return u.esc(p).replace(/\\section\*?\{([^}]*)\}/g, '<h2>$1</h2>').replace(/\\subsection\*?\{([^}]*)\}/g, '<h3>$1</h3>').replace(/\\textbf\{([^}]*)\}/g, '<b>$1</b>').replace(/\\(?:emph|textit)\{([^}]*)\}/g, '<i>$1</i>').replace(/\\begin\{itemize\}|\\end\{itemize\}/g, '').replace(/\\item\s*/g, '• ').replace(/\n\s*\n/g, '<br><br>').replace(/\\\\/g, '<br>');
    }).join('');
  }
  DT.tex2mml = tex2mml;
});
