// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Text tools */
DT.module('text', 'text', function (T, u, ui, DT) {
  var h = u.h;
  var L = function (s) { return u.lines(s); };
  var J = function (a) { return a.join('\n'); };

  /* ---------- counting & analysis */
  function stats(s) {
    var words = (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu) || []);
    var sentences = (s.match(/[^.!?…]+[.!?…]+(\s|$)|[^.!?…]+$/g) || []).filter(function (x) { return /\p{L}/u.test(x); });
    var paras = s.split(/\n\s*\n/).filter(function (p) { return p.trim(); });
    var lines = s === '' ? 0 : L(s).length;
    var syl = words.reduce(function (a, w) { return a + syllables(w); }, 0);
    return { chars: Array.from(s).length, noSpace: Array.from(s.replace(/\s/g, '')).length, words: words.length, sentences: sentences.length, paras: paras.length, lines: lines, syl: syl, list: words, bytes: u.enc(s).length };
  }
  function syllables(w) {
    w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    var m = w.match(/[aeiouy]{1,2}/g); return m ? m.length : 1;
  }
  function readTime(words, wpm) { var m = words / wpm; return m < 1 ? Math.max(1, Math.round(m * 60)) + ' sec' : Math.floor(m) + ' min ' + (Math.round((m % 1) * 60) ? Math.round((m % 1) * 60) + ' sec' : ''); }
  var stop = 'the a an and or but if of to in on at by for with from as is are was were be been being it its this that these those i you he she we they me him her us them my your his our their not no do does did have has had will would can could should may might must so than then there here what which who whom whose when where why how all any each few more most other some such only own same too very just also into over under about after before again further once up down out off'.split(' ');

  T('word-counter', 'Word Counter', 'Count words, characters, sentences and paragraphs as you type', { type: 'text', feat: 1, mono: false, kw: 'count words characters letters essay', fn: function (s) {
    var st = stats(s);
    return { cards: [['Words', u.fmt(st.words, 0)], ['Characters', u.fmt(st.chars, 0)], ['Without spaces', u.fmt(st.noSpace, 0)], ['Sentences', st.sentences], ['Paragraphs', st.paras], ['Lines', st.lines], ['Reading time', readTime(st.words, 238)], ['Speaking time', readTime(st.words, 140)]] };
  }, out: 'Counts', ph: 'Start typing or paste your text…', stats: false });
  T('character-counter', 'Character Counter', 'Count characters with and without spaces, plus bytes and limits for social posts', { type: 'text', mono: false, kw: 'letters length count limit twitter', fn: function (s) {
    var st = stats(s), n = st.chars;
    return { cards: [['Characters', u.fmt(n, 0)], ['Without spaces', u.fmt(st.noSpace, 0)], ['Letters', (s.match(/\p{L}/gu) || []).length], ['Digits', (s.match(/\p{N}/gu) || []).length], ['Spaces', (s.match(/ /g) || []).length], ['Punctuation', (s.match(/\p{P}/gu) || []).length], ['UTF-8 bytes', u.fmt(st.bytes, 0)], ['Left for X (280)', 280 - n], ['Left for SMS (160)', 160 - n], ['Left for meta description (160)', 160 - n]] };
  }, out: 'Counts', stats: false });
  T('text-analyzer', 'Text Analyzer', 'Readability scores, word frequency, longest words and more', { type: 'text', mono: false, kw: 'readability flesch kincaid statistics', alias: ['text-statistics'], fn: function (s) {
    var st = stats(s); if (!st.words) return '';
    var asl = st.words / Math.max(1, st.sentences), asw = st.syl / st.words;
    var fre = 206.835 - 1.015 * asl - 84.6 * asw, fk = 0.39 * asl + 11.8 * asw - 15.59;
    var freq = {}; st.list.forEach(function (w) { w = w.toLowerCase(); if (stop.indexOf(w) < 0 && w.length > 2) freq[w] = (freq[w] || 0) + 1; });
    var top = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 12);
    var uniq = new Set(st.list.map(function (w) { return w.toLowerCase(); })).size;
    var longest = st.list.slice().sort(function (a, b) { return b.length - a.length; }).slice(0, 5);
    return { cards: [['Flesch reading ease', u.round(fre, 1), fre >= 60 ? 'Plain English' : fre >= 30 ? 'Fairly difficult' : 'Very difficult'], ['Grade level', u.round(fk, 1), 'Flesch–Kincaid'], ['Words', st.words], ['Unique words', uniq, Math.round(uniq / st.words * 100) + '% lexical density'], ['Avg. sentence', u.round(asl, 1) + ' words'], ['Avg. word', u.round(st.noSpace / st.words, 1) + ' chars']],
      kv: ['Most frequent words'].concat(top.map(function (w) { return [w, freq[w] + '×']; })).concat(['Longest words'], longest.map(function (w, i) { return [String(i + 1), w]; })) };
  }, out: 'Analysis', stats: false });
  T('reading-time', 'Reading Time Calculator', 'Estimate reading and speaking time for any text', { type: 'text', mono: false, kw: 'minutes read speech', opts: ['wpm|Reading speed (wpm)|n|238|50,1000,1', 'spm|Speaking speed (wpm)|n|140|50,400,1'], fn: function (s, o) { var w = stats(s).words; return { cards: [['Reading time', readTime(w, o.wpm || 238)], ['Speaking time', readTime(w, o.spm || 140)], ['Words', w]] }; }, stats: false });
  T('sentence-counter', 'Sentence Counter', 'Count sentences and see the longest and average sentence length', { type: 'text', mono: false, fn: function (s) {
    var se = (s.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || []).map(function (x) { return x.trim(); }).filter(function (x) { return /\p{L}/u.test(x); });
    var lens = se.map(function (x) { return stats(x).words; });
    return { cards: [['Sentences', se.length], ['Average length', se.length ? u.round(lens.reduce(function (a, b) { return a + b; }, 0) / se.length, 1) + ' words' : '—'], ['Longest', Math.max.apply(null, lens.concat(0)) + ' words'], ['Shortest', se.length ? Math.min.apply(null, lens) + ' words' : '—']], kv: se.slice(0, 200).map(function (x, i) { return [String(i + 1), x]; }) };
  }, stats: false });
  T('paragraph-counter', 'Paragraph Counter', 'Count paragraphs and words per paragraph', { type: 'text', mono: false, fn: function (s) {
    var p = s.split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    return { cards: [['Paragraphs', p.length], ['Avg. words / paragraph', p.length ? u.round(stats(s).words / p.length, 1) : '—']], kv: p.map(function (x, i) { return ['¶ ' + (i + 1), stats(x).words + ' words · ' + x.slice(0, 80) + (x.length > 80 ? '…' : '')]; }) };
  }, stats: false });
  T('line-counter', 'Line Counter', 'Count total, blank and non-blank lines', { type: 'text', fn: function (s) {
    var l = L(s), blank = l.filter(function (x) { return !x.trim(); }).length;
    return { cards: [['Lines', l.length], ['Non-blank', l.length - blank], ['Blank', blank], ['Longest line', Math.max.apply(null, l.map(function (x) { return x.length; })) + ' chars'], ['Unique lines', new Set(l).size]] };
  }, stats: false });
  T('word-frequency', 'Word Frequency Counter', 'Rank every word by how often it appears', { type: 'text', mono: false, kw: 'keyword density', opts: ['stop|Ignore common words|c|1', 'min|Minimum length|n|2|1,30,1'], fn: function (s, o) {
    var f = {}, n = 0; (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).forEach(function (w) { w = w.toLowerCase(); n++; if (w.length < o.min || (o.stop && stop.indexOf(w) >= 0)) return; f[w] = (f[w] || 0) + 1; });
    var k = Object.keys(f).sort(function (a, b) { return f[b] - f[a] || a.localeCompare(b); });
    return { head: ['Word', 'Count', 'Density'], table: k.map(function (w) { return [w, f[w], (f[w] / n * 100).toFixed(2) + '%']; }), text: k.map(function (w) { return w + '\t' + f[w]; }).join('\n') };
  } });

  /* ---------- line operations */
  T('remove-duplicate-lines', 'Remove Duplicate Lines', 'Delete repeated lines and keep the first occurrence', { type: 'text', feat: 1, kw: 'dedupe unique distinct', opts: ['ci|Ignore case|c|0', 'trim|Ignore surrounding spaces|c|1', 'empty|Remove empty lines|c|0'], fn: function (s, o) {
    var seen = new Set(), out = [];
    L(s).forEach(function (l) { var k = o.trim ? l.trim() : l; if (o.ci) k = k.toLowerCase(); if (o.empty && !k) return; if (seen.has(k)) return; seen.add(k); out.push(l); });
    return J(out);
  } });
  T('sort-lines', 'Sort Lines', 'Sort lines alphabetically, numerically, by length or naturally', { type: 'text', kw: 'alphabetize order', opts: ['by|Sort by|s|alpha|alpha=Alphabetical,natural=Natural (file2 < file10),num=Numeric,len=Length', 'rev|Descending|c|0', 'ci|Ignore case|c|1', 'uniq|Remove duplicates|c|0'], fn: function (s, o) {
    var l = L(s);
    if (o.uniq) l = Array.from(new Set(l));
    var coll = new Intl.Collator(undefined, { numeric: o.by === 'natural', sensitivity: o.ci ? 'base' : 'variant' });
    l.sort(o.by === 'num' ? function (a, b) { return (parseFloat(a) || 0) - (parseFloat(b) || 0); } : o.by === 'len' ? function (a, b) { return a.length - b.length; } : coll.compare);
    if (o.rev) l.reverse();
    return J(l);
  } });
  T('reverse-lines', 'Reverse Lines', 'Flip the order of lines, top to bottom', { type: 'text', fn: function (s) { return J(L(s).reverse()); } });
  T('shuffle-lines', 'Shuffle Lines', 'Randomly reorder lines (cryptographically random)', { type: 'text', kw: 'randomize', fn: function (s) { return J(u.shuffle(L(s))); }, live: false, btn: 'Shuffle' });
  T('remove-empty-lines', 'Remove Empty Lines', 'Delete blank and whitespace-only lines', { type: 'text', opts: ['ws|Treat whitespace-only lines as empty|c|1'], fn: function (s, o) { return J(L(s).filter(function (l) { return o.ws ? l.trim() : l; })); } });
  T('line-numbers', 'Add Line Numbers', 'Number each line, with your choice of start, separator and padding', { type: 'text', opts: ['start|Start at|n|1', 'sep|Separator|t|. ', 'pad|Zero-pad|c|0', 'skip|Skip empty lines|c|0'], fn: function (s, o) {
    var l = L(s), n = +o.start || 0, w = String(n + l.length).length;
    return J(l.map(function (x) { if (o.skip && !x.trim()) return x; var k = String(n++); return (o.pad ? u.pad(k, w) : k) + o.sep + x; }));
  } });
  T('remove-line-numbers', 'Remove Line Numbers', 'Strip leading numbers, bullets and list markers from lines', { type: 'text', fn: function (s) { return J(L(s).map(function (l) { return l.replace(/^\s*(\d+[.):\]-]?|[-*•·]|[a-z][.)])\s+/i, ''); })); } });
  T('add-prefix-suffix', 'Add Prefix / Suffix to Lines', 'Add text to the start and end of every line', { type: 'text', kw: 'wrap lines quote', opts: ['pre|Prefix|t|', 'suf|Suffix|t|', 'skip|Skip empty lines|c|1'], fn: function (s, o) { return J(L(s).map(function (l) { return o.skip && !l.trim() ? l : o.pre + l + o.suf; })); } });
  T('join-lines', 'Join Lines', 'Merge lines into one with a separator of your choice', { type: 'text', kw: 'remove line breaks combine', opts: ['sep|Separator|t|, ', 'trim|Trim each line|c|1', 'skip|Skip empty lines|c|1'], fn: function (s, o) { var l = L(s); if (o.trim) l = l.map(function (x) { return x.trim(); }); if (o.skip) l = l.filter(Boolean); return l.join(o.sep.replace(/\\n/g, '\n').replace(/\\t/g, '\t')); } });
  T('split-text', 'Split Text to Lines', 'Split text on any delimiter and put each piece on its own line', { type: 'text', opts: ['sep|Split on|t|,', 'trim|Trim pieces|c|1', 'skip|Skip empty|c|1'], fn: function (s, o) { var d = o.sep.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); var p = d ? s.split(d) : Array.from(s); if (o.trim) p = p.map(function (x) { return x.trim(); }); if (o.skip) p = p.filter(Boolean); return J(p); } });
  T('remove-line-breaks', 'Remove Line Breaks', 'Turn wrapped text into flowing paragraphs', { type: 'text', mono: false, opts: ['keep|Keep paragraph breaks|c|1'], fn: function (s, o) { return o.keep ? s.split(/\n\s*\n/).map(function (p) { return p.replace(/\s*\n\s*/g, ' ').trim(); }).join('\n\n') : s.replace(/\s*\r?\n\s*/g, ' ').trim(); } });
  T('text-wrap', 'Wrap Text', 'Hard-wrap text at a fixed column width', { type: 'text', opts: ['w|Width|n|80|10,400,1', 'cut|Break long words|c|0'], fn: function (s, o) {
    var w = +o.w || 80;
    return s.split('\n').map(function (line) {
      var out = [], cur = '';
      line.split(/(\s+)/).forEach(function (tok) {
        if (/^\s+$/.test(tok)) { if (cur) cur += ' '; return; }
        while (o.cut && tok.length > w) { if (cur) { out.push(cur.trimEnd()); cur = ''; } out.push(tok.slice(0, w)); tok = tok.slice(w); }
        if ((cur + tok).length > w && cur.trim()) { out.push(cur.trimEnd()); cur = ''; }
        cur += tok;
      });
      out.push(cur.trimEnd()); return out.join('\n');
    }).join('\n');
  } });
  T('text-repeater', 'Text Repeater', 'Repeat text any number of times with a separator', { type: 'text', opts: ['n|Times|n|5|1,10000,1', 'sep|Separator|t|\\n'], fn: function (s, o) { var n = Math.min(10000, Math.max(1, +o.n || 1)); return Array(n).fill(s).join(o.sep.replace(/\\n/g, '\n').replace(/\\t/g, '\t')); } });
  T('trim-whitespace', 'Trim Whitespace', 'Remove leading and trailing spaces from every line', { type: 'text', opts: ['mode|Trim|g|both|both=Both ends,start=Start,end=End', 'tabs|Convert tabs to spaces|c|0'], fn: function (s, o) { return J(L(s).map(function (l) { if (o.tabs) l = l.replace(/\t/g, '    '); return o.mode === 'start' ? l.replace(/^\s+/, '') : o.mode === 'end' ? l.replace(/\s+$/, '') : l.trim(); })); } });
  T('remove-extra-spaces', 'Remove Extra Spaces', 'Collapse repeated spaces and tidy spacing around punctuation', { type: 'text', mono: false, opts: ['punct|Fix spaces before punctuation|c|1', 'lines|Collapse blank lines|c|1'], fn: function (s, o) {
    var r = s.replace(/[ \t\u00A0]+/g, ' ').replace(/ *\n */g, '\n');
    if (o.punct) r = r.replace(/ +([,.;:!?)])/g, '$1').replace(/([(]) +/g, '$1');
    if (o.lines) r = r.replace(/\n{3,}/g, '\n\n');
    return r.trim();
  } });
  T('whitespace-visualizer', 'Whitespace Visualizer', 'Reveal spaces, tabs, line endings and invisible Unicode characters', { type: 'text', cat: 'developer', kw: 'invisible zero width nbsp tab crlf', fn: function (s) {
    var names = { '\u00A0': 'NBSP', '\u200B': 'ZWSP', '\u200C': 'ZWNJ', '\u200D': 'ZWJ', '\uFEFF': 'BOM', '\u2028': 'LSEP', '\u2029': 'PSEP', '\u00AD': 'SHY', '\u202F': 'NNBSP', '\u2060': 'WJ' };
    var html = u.esc(s).replace(/\r\n/g, '<mark class="dt-hl alt">␍␊</mark>\n').replace(/\r/g, '<mark class="dt-hl alt">␍</mark>').replace(/\n/g, '<mark class="dt-hl alt">␊</mark>\n').replace(/\t/g, '<mark class="dt-hl">⇥   </mark>').replace(/ /g, '<span style="color:var(--ink-4)">·</span>')
      .replace(/[\u00A0\u200B\u200C\u200D\uFEFF\u2028\u2029\u00AD\u202F\u2060]/g, function (c) { return '<mark class="dt-hl">[' + names[c] + ']</mark>'; });
    var inv = (s.match(/[\u00A0\u200B\u200C\u200D\uFEFF\u2028\u2029\u00AD\u202F\u2060]/g) || []).length;
    return { note: inv ? inv + ' invisible character(s) found.' : 'No invisible Unicode characters found.', html: '<pre class="dt-pre">' + html + '</pre>', copy: s.replace(/[\u200B\u200C\u200D\uFEFF\u2060\u00AD]/g, '').replace(/[\u00A0\u202F]/g, ' ') };
  } });

  /* ---------- cleaning */
  T('text-cleaner', 'Text Cleaner', 'Fix spacing, smart quotes, line breaks and stray characters in one pass', { type: 'text', feat: 1, mono: false, kw: 'clean tidy normalize sanitize', opts: ['spaces|Collapse spaces|c|1', 'lines|Remove line breaks inside paragraphs|c|0', 'blank|Collapse blank lines|c|1', 'quotes|Straighten quotes|c|1', 'invis|Remove invisible characters|c|1', 'html|Strip HTML tags|c|0', 'emoji|Remove emoji|c|0', 'accents|Remove accents|c|0', 'nonascii|Remove non-ASCII|c|0'], fn: function (s, o) {
    if (o.html) s = stripHtml(s);
    if (o.invis) s = s.replace(/[\u200B-\u200D\uFEFF\u2060\u00AD]/g, '').replace(/[\u00A0\u202F]/g, ' ');
    if (o.quotes) s = s.replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"').replace(/…/g, '...').replace(/[–—]/g, '-');
    if (o.emoji) s = s.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '');
    if (o.accents) s = s.normalize('NFD').replace(/[\u0300-\u036F]/g, '');
    if (o.nonascii) s = s.replace(/[^\x00-\x7F]/g, '');
    if (o.lines) s = s.split(/\n\s*\n/).map(function (p) { return p.replace(/\s*\n\s*/g, ' '); }).join('\n\n');
    if (o.spaces) s = s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n');
    if (o.blank) s = s.replace(/\n{3,}/g, '\n\n');
    return s.trim();
  } });
  function stripHtml(s) { var d = new DOMParser().parseFromString(s, 'text/html'); u.$$('script,style,noscript', d).forEach(function (n) { n.remove(); }); u.$$('br', d).forEach(function (n) { n.replaceWith('\n'); }); u.$$('p,div,li,h1,h2,h3,h4,h5,h6,tr,section,article', d).forEach(function (n) { n.append('\n'); }); return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); }
  T('strip-html-tags', 'Strip HTML Tags', 'Remove HTML markup and keep readable text', { type: 'text', kw: 'html to text plain', fn: stripHtml });
  T('smart-quotes', 'Smart Quotes Converter', 'Convert straight quotes to typographic “curly” quotes, or back', { type: 'text', mono: false, opts: ['mode|Direction|g|smart|smart=Straight → curly,straight=Curly → straight', 'dash|Also convert -- to em dash and ... to ellipsis|c|1'], fn: function (s, o) {
    if (o.mode === 'straight') return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '--').replace(/…/g, '...');
    s = s.replace(/(^|[\s(\[{<—-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[{<—-])'/g, '$1‘').replace(/'/g, '’');
    if (o.dash) s = s.replace(/---/g, '—').replace(/--/g, '–').replace(/\.\.\./g, '…');
    return s;
  } });
  T('remove-punctuation', 'Remove Punctuation', 'Strip punctuation marks, optionally keeping some', { type: 'text', mono: false, opts: ['keep|Keep these characters|t|'], fn: function (s, o) { return s.replace(/[\p{P}\p{S}]/gu, function (c) { return o.keep.indexOf(c) >= 0 ? c : ''; }); } });
  T('remove-accents', 'Remove Accents', 'Turn “Crème brûlée” into “Creme brulee” by stripping diacritics', { type: 'text', mono: false, kw: 'diacritics ascii fold', fn: function (s) { return s.normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/Æ/g, 'AE').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/œ/g, 'oe').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/đ/g, 'd'); } });
  T('text-redactor', 'Text Redactor', 'Black out emails, phone numbers, card numbers and words you choose', { type: 'text', cat: 'security', mono: false, kw: 'redact censor anonymize pii', opts: ['email|Emails|c|1', 'phone|Phone numbers|c|1', 'card|Card numbers|c|1', 'url|URLs|c|0', 'nums|All numbers|c|0', 'words|Also redact these words (comma separated)|t|', 'ch|Replacement|g|█|█=█████,*=*****,[REDACTED]=[REDACTED]'], fn: function (s, o) {
    var rep = function (m) { return o.ch === '[REDACTED]' ? '[REDACTED]' : m.replace(/\S/g, o.ch); };
    if (o.email) s = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, rep);
    if (o.url) s = s.replace(/https?:\/\/\S+/g, rep);
    if (o.card) s = s.replace(/\b(?:\d[ -]?){13,19}\b/g, rep);
    if (o.phone) s = s.replace(/(\+?\d[\d ().-]{7,}\d)/g, rep);
    if (o.nums) s = s.replace(/\d+/g, rep);
    o.words.split(',').map(function (w) { return w.trim(); }).filter(Boolean).forEach(function (w) { s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), rep); });
    return s;
  } });

  /* ---------- extract */
  function extractor(slug, name, desc, re, opts) {
    T(slug, name, desc, { type: 'text', kw: (opts && opts.kw) || 'extract find list', opts: ['uniq|Unique only|c|1', 'sort|Sort|c|0'], fn: function (s, o) {
      var m = s.match(re) || []; if (opts && opts.map) m = m.map(opts.map);
      if (o.uniq) m = Array.from(new Set(m)); if (o.sort) m.sort();
      return { note: m.length + ' found', text: J(m) };
    } });
  }
  extractor('extract-urls', 'Extract URLs', 'Pull every link out of text, HTML or Markdown', /https?:\/\/[^\s<>"'()\[\]]+[^\s<>"'()\[\].,;:!?]/g, { kw: 'links urls find' });
  extractor('extract-emails', 'Extract Emails', 'Find every email address in a block of text', /[\w.+-]+@[\w-]+(\.[\w-]+)+/g, { map: function (x) { return x.toLowerCase(); } });
  extractor('extract-hashtags', 'Extract Hashtags', 'List all #hashtags in a post or document', /#[\p{L}\p{N}_]+/gu);
  extractor('extract-mentions', 'Extract Mentions', 'List all @mentions in text', /(^|[^\w])@[A-Za-z0-9_.]+/g, { map: function (x) { return x.replace(/^[^@]*/, ''); } });
  extractor('extract-numbers', 'Extract Numbers', 'Find all numbers, including decimals and negatives', /-?\d[\d,]*(\.\d+)?/g, { kw: 'digits figures' });
  extractor('extract-phone-numbers', 'Extract Phone Numbers', 'Find phone numbers in many international formats', /(\+\d{1,3}[\s.-]?)?(\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}/g, { kw: 'telephone mobile' });
  extractor('extract-ip-addresses', 'Extract IP Addresses', 'Find IPv4 and IPv6 addresses in logs or text', /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b|\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/gi, { kw: 'logs ipv4 ipv6' });

  /* ---------- find & replace, compare */
  T('find-replace', 'Find and Replace', 'Search and replace text, with optional regular expressions', { type: 'text', feat: 1, kw: 'search substitute regex', opts: ['find|Find|t|', 'rep|Replace with|t|', 'regex|Regular expression|c|0', 'ci|Ignore case|c|0', 'whole|Whole words|c|0'], fn: function (s, o) {
    if (!o.find) return s;
    var src = o.regex ? o.find : o.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (o.whole) src = '\\b' + src + '\\b';
    var re = new RegExp(src, 'g' + (o.ci ? 'i' : '') + 'u'), n = (s.match(re) || []).length;
    return { note: n + ' match' + (n === 1 ? '' : 'es') + ' replaced', text: s.replace(re, o.regex ? o.rep.replace(/\\n/g, '\n') : o.rep.replace(/\$/g, '$$$$')) };
  } });
  T('text-diff', 'Text Diff', 'Compare two texts and highlight additions and deletions', { type: 'text', feat: 1, inputs: ['Original', 'Changed'], kw: 'compare difference', opts: ['mode|Compare|g|line|line=Lines,word=Words,char=Characters'], fn: function (a, o) {
    var d = u.diffHtml(a[0], a[1], o.mode);
    return { note: d.added + ' added · ' + d.removed + ' removed', html: d.html };
  }, sample: ['The quick brown fox\njumps over the lazy dog.\nIt was a sunny day.', 'The quick red fox\njumps over the lazy dog!\nIt was a sunny day.\nThe end.'] });
  T('markdown-diff', 'Markdown Diff', 'Compare two Markdown documents line by line and word by word', { type: 'text', inputs: ['Original Markdown', 'Changed Markdown'], opts: ['mode|Compare|g|line|line=Lines,word=Words'], fn: function (a, o) { var d = u.diffHtml(a[0], a[1], o.mode); return { note: d.added + ' added · ' + d.removed + ' removed', html: d.html }; } });
  T('duplicate-word-finder', 'Duplicate Word Finder', 'Spot doubled words like “the the” and overused words', { type: 'text', mono: false, fn: function (s) {
    var dbl = []; var re = /\b(\p{L}+)\s+\1\b/giu, m; while ((m = re.exec(s))) dbl.push(m[0]);
    var f = {}; (s.match(/\p{L}{4,}/gu) || []).forEach(function (w) { w = w.toLowerCase(); if (stop.indexOf(w) < 0) f[w] = (f[w] || 0) + 1; });
    var over = Object.keys(f).filter(function (w) { return f[w] > 2; }).sort(function (a, b) { return f[b] - f[a]; });
    return { kv: ['Doubled words (' + dbl.length + ')'].concat(dbl.map(function (d, i) { return [String(i + 1), d]; }), ['Overused words (' + over.length + ')'], over.slice(0, 40).map(function (w) { return [w, f[w] + '×']; })), html: '<div class="dt-pre">' + u.esc(s).replace(/\b(\p{L}+)(\s+)\1\b/giu, '<mark class="dt-hl">$1$2$1</mark>') + '</div>' };
  } });
  T('repeated-phrase-finder', 'Repeated Phrase Finder', 'Find phrases of 2–6 words that appear more than once', { type: 'text', mono: false, opts: ['n|Phrase length (words)|n|3|2,8,1', 'min|Minimum repeats|n|2|2,50,1'], fn: function (s, o) {
    var w = (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []), f = {}, n = +o.n || 3;
    for (var i = 0; i + n <= w.length; i++) { var p = w.slice(i, i + n).join(' '); f[p] = (f[p] || 0) + 1; }
    var k = Object.keys(f).filter(function (p) { return f[p] >= (o.min || 2); }).sort(function (a, b) { return f[b] - f[a]; });
    return { head: ['Phrase', 'Times'], table: k.map(function (p) { return [p, f[p]]; }), note: k.length + ' repeated phrase(s)' };
  } });

  /* ---------- case */
  var caseFns = {
    lower: function (s) { return s.toLowerCase(); }, upper: function (s) { return s.toUpperCase(); },
    title: function (s) { var small = /^(a|an|and|as|at|but|by|for|in|nor|of|on|or|per|the|to|vs?\.?|via)$/i; return s.toLowerCase().replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, function (w, i, all) { return i > 0 && small.test(w) && !/[:.!?]\s*$/.test(all.slice(0, i)) ? w : w[0].toUpperCase() + w.slice(1); }); },
    sentence: function (s) { return s.toLowerCase().replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, function (m) { return m.toUpperCase(); }).replace(/\bi\b/g, 'I'); },
    camel: function (s) { return u.words(s).map(function (w, i) { w = w.toLowerCase(); return i ? w[0].toUpperCase() + w.slice(1) : w; }).join(''); },
    pascal: function (s) { return u.words(s).map(function (w) { w = w.toLowerCase(); return w[0].toUpperCase() + w.slice(1); }).join(''); },
    snake: function (s) { return u.words(s).join('_').toLowerCase(); }, kebab: function (s) { return u.words(s).join('-').toLowerCase(); },
    constant: function (s) { return u.words(s).join('_').toUpperCase(); }, dot: function (s) { return u.words(s).join('.').toLowerCase(); },
    path: function (s) { return u.words(s).join('/').toLowerCase(); }, train: function (s) { return u.words(s).map(function (w) { return w[0].toUpperCase() + w.slice(1).toLowerCase(); }).join('-'); },
    alt: function (s) { var i = 0; return s.replace(/\p{L}/gu, function (c) { return i++ % 2 ? c.toUpperCase() : c.toLowerCase(); }); },
    inverse: function (s) { return s.replace(/\p{L}/gu, function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); }); }
  };
  var perLine = function (f) { return function (s) { return J(L(s).map(f)); }; };
  T('case-converter', 'Case Converter', 'Convert text to UPPER, lower, Title, Sentence, camelCase, snake_case and more', { type: 'text', feat: 1, kw: 'uppercase lowercase capitalize title camel snake kebab', fn: function (s) {
    var l = function (f) { return J(L(s).map(f)); };
    return { kv: [['UPPER CASE', caseFns.upper(s)], ['lower case', caseFns.lower(s)], ['Title Case', l(caseFns.title)], ['Sentence case', caseFns.sentence(s)], ['camelCase', l(caseFns.camel)], ['PascalCase', l(caseFns.pascal)], ['snake_case', l(caseFns.snake)], ['kebab-case', l(caseFns.kebab)], ['CONSTANT_CASE', l(caseFns.constant)], ['dot.case', l(caseFns.dot)], ['path/case', l(caseFns.path)], ['Train-Case', l(caseFns.train)], ['aLtErNaTiNg', caseFns.alt(s)], ['iNVERSE', caseFns.inverse(s)]] };
  }, out: 'All cases' });
  [['lowercase', 'Lowercase Converter', 'Convert any text to lowercase', 'lower'], ['uppercase', 'Uppercase Converter', 'Convert any text to UPPERCASE', 'upper'], ['title-case', 'Title Case Converter', 'Capitalize titles properly, keeping small words lowercase', 'title'], ['sentence-case', 'Sentence Case Converter', 'Capitalize the first letter of each sentence', 'sentence'],
   ['camel-case', 'camelCase Converter', 'Turn phrases and identifiers into camelCase', 'camel'], ['pascal-case', 'PascalCase Converter', 'Turn phrases and identifiers into PascalCase', 'pascal'], ['snake-case', 'snake_case Converter', 'Turn phrases and identifiers into snake_case', 'snake'], ['kebab-case', 'kebab-case Converter', 'Turn phrases into kebab-case for URLs and CSS', 'kebab'],
   ['constant-case', 'CONSTANT_CASE Converter', 'Turn phrases into SCREAMING_SNAKE_CASE constants', 'constant'], ['dot-case', 'dot.case Converter', 'Turn phrases into dot.case keys', 'dot'], ['path-case', 'path/case Converter', 'Turn phrases into path/case', 'path'], ['alternating-case', 'Alternating Case', 'wRiTe In AlTeRnAtInG cAsE', 'alt'], ['inverse-case', 'Inverse Case', 'Swap upper and lower case letters', 'inverse']]
    .forEach(function (x) { T(x[0], x[1], x[2], { type: 'text', kw: 'case convert', fn: x[3] === 'sentence' || x[3] === 'alt' || x[3] === 'inverse' || x[3] === 'upper' || x[3] === 'lower' ? caseFns[x[3]] : perLine(caseFns[x[3]]) }); });

  /* ---------- fancy unicode */
  function mathAlpha(A, a, d, ex) { return function (s) { return Array.from(s).map(function (c) { if (ex && ex[c]) return ex[c]; var k = c.charCodeAt(0); if (k >= 65 && k <= 90 && A) return String.fromCodePoint(A + k - 65); if (k >= 97 && k <= 122 && a) return String.fromCodePoint(a + k - 97); if (k >= 48 && k <= 57 && d) return String.fromCodePoint(d + k - 48); return c; }).join(''); }; }
  var X = function (o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = String.fromCodePoint(o[k]); }); return r; };
  var smallCaps = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
  var flip = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', A: '∀', B: 'ꓭ', C: 'Ɔ', D: 'ꓷ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ꓘ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ꓤ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z', 1: 'Ɩ', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6', 0: '0', '.': '˙', ',': '\'', '\'': ',', '"': '„', '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '_': '‾', '&': '⅋' };
  var styles = {
    'Bold': mathAlpha(0x1D400, 0x1D41A, 0x1D7CE), 'Italic': mathAlpha(0x1D434, 0x1D44E, 0, X({ h: 0x210E })), 'Bold italic': mathAlpha(0x1D468, 0x1D482),
    'Script': mathAlpha(0x1D49C, 0x1D4B6, 0, X({ B: 0x212C, E: 0x2130, F: 0x2131, H: 0x210B, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211B, e: 0x212F, g: 0x210A, o: 0x2134 })), 'Bold script': mathAlpha(0x1D4D0, 0x1D4EA),
    'Fraktur': mathAlpha(0x1D504, 0x1D51E, 0, X({ C: 0x212D, H: 0x210C, I: 0x2111, R: 0x211C, Z: 0x2128 })), 'Bold fraktur': mathAlpha(0x1D56C, 0x1D586),
    'Double-struck': mathAlpha(0x1D538, 0x1D552, 0x1D7D8, X({ C: 0x2102, H: 0x210D, N: 0x2115, P: 0x2119, Q: 0x211A, R: 0x211D, Z: 0x2124 })),
    'Sans': mathAlpha(0x1D5A0, 0x1D5BA, 0x1D7E2), 'Sans bold': mathAlpha(0x1D5D4, 0x1D5EE, 0x1D7EC), 'Sans italic': mathAlpha(0x1D608, 0x1D622), 'Sans bold italic': mathAlpha(0x1D63C, 0x1D656),
    'Monospace': mathAlpha(0x1D670, 0x1D68A, 0x1D7F6),
    'Fullwidth': function (s) { return s.replace(/[!-~]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0xFEE0); }).replace(/ /g, '\u3000'); },
    'Circled': mathAlpha(0x24B6, 0x24D0, 0, X({ 0: 0x24EA, 1: 0x2460, 2: 0x2461, 3: 0x2462, 4: 0x2463, 5: 0x2464, 6: 0x2465, 7: 0x2466, 8: 0x2467, 9: 0x2468 })),
    'Negative circled': function (s) { return mathAlpha(0x1F150, 0, 0)(s.toUpperCase()); }, 'Squared': function (s) { return mathAlpha(0x1F130, 0, 0)(s.toUpperCase()); }, 'Negative squared': function (s) { return mathAlpha(0x1F170, 0, 0)(s.toUpperCase()); },
    'Parenthesized': mathAlpha(0, 0x249C, 0), 'Small caps': function (s) { return s.toLowerCase().replace(/[a-z]/g, function (c) { return smallCaps[c]; }); },
    'Upside down': function (s) { return Array.from(s).map(function (c) { return flip[c] || flip[c.toLowerCase()] || c; }).reverse().join(''); },
    'Strikethrough': function (s) { return Array.from(s).map(function (c) { return c + '\u0336'; }).join(''); }, 'Underline': function (s) { return Array.from(s).map(function (c) { return c + '\u0332'; }).join(''); },
    'Double underline': function (s) { return Array.from(s).map(function (c) { return c + '\u0333'; }).join(''); }, 'Slash': function (s) { return Array.from(s).map(function (c) { return c + '\u0338'; }).join(''); },
    'Wide': function (s) { return Array.from(s).join(' '); }, 'Bubbles': function (s) { return Array.from(s).map(function (c) { return c === ' ' ? ' ' : c + '\u20DD'; }).join(''); }
  };
  function fancyList(names) { return function (s) { return { kv: names.map(function (n) { return [n, styles[n](s)]; }) }; }; }
  T('fancy-text-generator', 'Fancy Text Generator', 'Turn plain text into 25+ Unicode styles you can paste anywhere', { type: 'text', feat: 1, mono: false, kw: 'unicode font instagram bio stylish', fn: fancyList(Object.keys(styles)), out: 'Styles — click copy', ph: 'Type something…', stats: false });
  [['bold-text-generator', 'Bold Text Generator', 'Make 𝐛𝐨𝐥𝐝 Unicode text for bios and posts', ['Bold', 'Sans bold', 'Bold italic', 'Sans bold italic', 'Bold script', 'Bold fraktur']],
   ['italic-text-generator', 'Italic Text Generator', 'Write 𝑖𝑡𝑎𝑙𝑖𝑐 Unicode text that works in any app', ['Italic', 'Sans italic', 'Bold italic', 'Sans bold italic']],
   ['cursive-text-generator', 'Cursive Text Generator', 'Write in 𝒸𝓊𝓇𝓈𝒾𝓋𝑒 script letters', ['Script', 'Bold script', 'Fraktur', 'Bold fraktur']],
   ['strikethrough-text', 'Strikethrough Text', 'Cross out text with s\u0336t\u0336r\u0336i\u0336k\u0336e\u0336 characters', ['Strikethrough', 'Slash', 'Underline', 'Double underline']],
   ['upside-down-text', 'Upside Down Text', 'Flip text ʇxǝʇ uʍop ǝpısdn', ['Upside down']],
   ['small-caps-text', 'Small Caps Text', 'Write in ꜱᴍᴀʟʟ ᴄᴀᴘꜱ', ['Small caps']],
   ['bubble-text', 'Bubble Text Generator', 'Write in ⓑⓤⓑⓑⓛⓔ and 🅂🅀🅄🄰🅁🄴 letters', ['Circled', 'Negative circled', 'Squared', 'Negative squared', 'Parenthesized', 'Bubbles']],
   ['fullwidth-text', 'Fullwidth Text', 'Ｗｉｄｅ ａｅｓｔｈｅｔｉｃ text', ['Fullwidth', 'Wide']]].forEach(function (x) {
    T(x[0], x[1], x[2], { type: 'text', mono: false, kw: 'unicode fancy font', fn: fancyList(x[3]), out: 'Result — click copy', stats: false });
  });
  var unflip = {}; Object.keys(flip).forEach(function (k) { if (!unflip[flip[k]]) unflip[flip[k]] = k; });
  var unsmall = {}; Object.keys(smallCaps).forEach(function (k) { unsmall[smallCaps[k]] = k; });
  T('fancy-to-plain-text', 'Fancy Text to Plain Text', 'Convert 𝓯𝓪𝓷𝓬𝔂 Unicode letters back to normal, searchable text', { type: 'text', mono: false, kw: 'normalize unicode', fn: function (s) {
    var r = s.normalize('NFKC').replace(/[\u0332\u0333\u0336\u0338\u20DD]/g, '');
    r = r.replace(/[\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}\u{1F130}-\u{1F149}]/gu, function (c) { var k = c.codePointAt(0); return String.fromCharCode(65 + (k - (k >= 0x1F170 ? 0x1F170 : k >= 0x1F150 ? 0x1F150 : 0x1F130))); });
    r = Array.from(r).map(function (c) { return unsmall[c] || c; }).join('');
    if (/[ɐɔǝɟƃɥᴉɾʞɯɹʇʌʍʎ∀Ǝ⅄]/.test(r)) r = Array.from(r).map(function (c) { return unflip[c] || c; }).reverse().join('');
    return r;
  } });

  /* ---------- generators & misc */
  var LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis et commodo pharetra est eros bibendum elit nec luctus magna felis sollicitudin mauris integer in mauris eu nibh euismod gravida duis ac tellus et risus vulputate vehicula donec lobortis risus a elit etiam tempor ut ullamcorper ligula eu tempor congue eros est euismod turpis id tincidunt sapien risus a quam maecenas fermentum consequat mi donec fermentum pellentesque malesuada nulla a mi duis sapien sem aliquet nec commodo eget consequat quis neque aliquam faucibus elit ut dictum aliquet felis nisl adipiscing sapien sed malesuada diam lacus eget erat cras mollis scelerisque nunc nullam arcu aliquam consequat curabitur augue lorem dapibus quis laoreet et pretium ac nisi aenean magna nisl mollis quis molestie eu feugiat in orci in hac habitasse platea dictumst'.split(' ');
  function sentence() { var n = 6 + u.rand(10), w = []; for (var i = 0; i < n; i++) w.push(u.pick(LOREM)); var s = w.join(' '); if (n > 9) { var c = 3 + u.rand(n - 6); w[c] += ','; s = w.join(' '); } return s[0].toUpperCase() + s.slice(1) + '.'; }
  function para(n) { var s = []; for (var i = 0; i < n; i++) s.push(sentence()); return s.join(' '); }
  T('lorem-ipsum', 'Lorem Ipsum Generator', 'Generate placeholder paragraphs, sentences, words or list items', { type: 'gen', feat: 1, kw: 'placeholder dummy filler text', alias: ['lorem-ipsum-generator'], opts: ['n|How many|n|3|1,500,1', 'unit|Of|g|p|p=Paragraphs,s=Sentences,w=Words,l=List items', 'start|Start with “Lorem ipsum dolor sit amet”|c|1', 'html|Wrap in HTML tags|c|0'], mono: false, fn: function (o) {
    var n = Math.max(1, Math.min(500, +o.n || 1)), out;
    if (o.unit === 'w') { var w = []; for (var i = 0; i < n; i++) w.push(u.pick(LOREM)); out = [w.join(' ')]; }
    else if (o.unit === 's') { out = [Array.from({ length: n }, sentence).join(' ')]; }
    else if (o.unit === 'l') out = Array.from({ length: n }, function () { return sentence().replace(/\.$/, ''); });
    else out = Array.from({ length: n }, function () { return para(4 + u.rand(4)); });
    if (o.start) out[0] = 'Lorem ipsum dolor sit amet, ' + out[0].charAt(0).toLowerCase() + out[0].slice(1);
    if (o.html) return o.unit === 'l' ? '<ul>\n' + out.map(function (x) { return '  <li>' + x + '</li>'; }).join('\n') + '\n</ul>' : out.map(function (x) { return '<p>' + x + '</p>'; }).join('\n');
    return out.join(o.unit === 'l' ? '\n' : '\n\n');
  } });
  T('reverse-text', 'Reverse Text', 'Reverse characters, words or each word in your text', { type: 'text', mono: false, opts: ['mode|Reverse|g|chars|chars=Characters,words=Word order,each=Each word'], fn: function (s, o) {
    if (o.mode === 'words') return J(L(s).map(function (l) { return l.split(/(\s+)/).reverse().join(''); }));
    if (o.mode === 'each') return s.replace(/[\p{L}\p{N}]+/gu, function (w) { return Array.from(w).reverse().join(''); });
    return Array.from(s).reverse().join('');
  } });
  T('palindrome-checker', 'Palindrome Checker', 'Check whether a word or sentence reads the same backwards', { type: 'text', mono: false, fn: function (s) { var c = s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, ''); var ok = c.length > 0 && c === Array.from(c).reverse().join(''); return { cards: [[ok ? 'Yes — it’s a palindrome' : 'Not a palindrome', c.length + ' letters compared']] }; }, stats: false });
  T('anagram-checker', 'Anagram Checker', 'Check whether two words or phrases are anagrams', { type: 'text', mono: false, inputs: ['First phrase', 'Second phrase'], layout: 'stack', fn: function (a) { var k = function (s) { return Array.from(s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')).sort().join(''); }; var ok = k(a[0]) && k(a[0]) === k(a[1]); return { cards: [[ok ? 'Yes — they are anagrams' : 'Not anagrams', 'Letters: ' + k(a[0]) + ' / ' + k(a[1])]] }; }, stats: false });
  T('nato-alphabet', 'NATO Phonetic Alphabet', 'Spell text out as Alfa, Bravo, Charlie…', { type: 'text', mono: false, kw: 'spelling phonetic radio', alias: ['text-to-nato-alphabet'], fn: function (s) {
    var N = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' '), D = 'Zero One Two Three Four Five Six Seven Eight Nine'.split(' ');
    return Array.from(s).map(function (c) { var k = c.toUpperCase().charCodeAt(0); return k >= 65 && k <= 90 ? N[k - 65] : k >= 48 && k <= 57 ? D[k - 48] : c === ' ' ? '/' : c; }).join(' ').replace(/ \/ /g, '  ·  ');
  } });
  T('numeronym-generator', 'Numeronym Generator', 'Turn “internationalization” into “i18n”', { type: 'text', fn: function (s) { return s.replace(/\p{L}{4,}/gu, function (w) { return w[0] + (w.length - 2) + w[w.length - 1]; }); } });
  T('string-obfuscator', 'String Obfuscator', 'Mask the middle of secrets, tokens or emails for safe sharing', { type: 'text', cat: 'security', opts: ['keep|Keep first/last characters|n|4|0,50,1', 'ch|Mask character|t|*', 'sp|Keep spaces|c|1'], fn: function (s, o) { var k = +o.keep || 0; return J(L(s).map(function (l) { if (l.length <= k * 2) return l; return l.slice(0, k) + l.slice(k, l.length - k).replace(o.sp ? /\S/g : /./g, o.ch || '*') + l.slice(l.length - k); })); } });
  T('list-converter', 'List Converter', 'Reformat a list: add quotes, commas, brackets, bullets or numbers', { type: 'text', kw: 'array csv quotes sql in', opts: ['wrap|Wrap items in|s|none|none=Nothing,dq=Double quotes,sq=Single quotes,bt=Backticks', 'sep|Join with|s|nl|nl=New line,comma=Comma,commasp=Comma + space,semi=Semicolon,space=Space,pipe=Pipe', 'pre|Prefix each|t|', 'suf|Suffix each|t|', 'brk|Surround with|s|none|none=Nothing,sq=[ ],par=( ),cur={ }', 'trim|Trim items|c|1', 'skip|Remove empty|c|1', 'uniq|Unique|c|0', 'sort|Sort|c|0'], fn: function (s, o) {
    var l = s.split(/\r?\n|,(?=(?:[^"]*"[^"]*")*[^"]*$)/); if (o.trim) l = l.map(function (x) { return x.trim().replace(/^["'`]|["'`]$/g, ''); }); if (o.skip) l = l.filter(Boolean); if (o.uniq) l = Array.from(new Set(l)); if (o.sort) l.sort();
    var q = { none: '', dq: '"', sq: "'", bt: '`' }[o.wrap];
    var j = { nl: '\n', comma: ',', commasp: ', ', semi: ';', space: ' ', pipe: '|' }[o.sep];
    var r = l.map(function (x) { return o.pre + q + x + q + o.suf; }).join(j);
    var b = { none: ['', ''], sq: ['[', ']'], par: ['(', ')'], cur: ['{', '}'] }[o.brk];
    return b[0] + r + b[1];
  } });
  T('text-to-list', 'Text to Bulleted List', 'Turn lines into a bulleted, numbered or checklist list', { type: 'text', opts: ['style|Style|g|bullet|bullet=• Bullets,dash=- Dashes,num=1. Numbers,alpha=a. Letters,check=☐ Checklist,md=Markdown'], fn: function (s, o) { var n = 0; return J(L(s).filter(function (l) { return l.trim(); }).map(function (l) { n++; l = l.trim(); return ({ bullet: '• ', dash: '- ', num: n + '. ', alpha: String.fromCharCode(96 + ((n - 1) % 26) + 1) + '. ', check: '☐ ', md: '- [ ] ' })[o.style] + l; })); } });
  T('random-line-picker', 'Random Line Picker', 'Pick one or more random lines from a list', { type: 'text', live: false, btn: 'Pick', opts: ['n|How many|n|1|1,1000,1', 'uniq|No repeats|c|1'], fn: function (s, o) { var l = L(s).filter(function (x) { return x.trim(); }); if (!l.length) return ''; var n = Math.min(+o.n || 1, o.uniq ? l.length : 1e4); return J(o.uniq ? u.shuffle(l).slice(0, n) : Array.from({ length: n }, function () { return u.pick(l); })); } });
  T('ascii-art', 'ASCII Art Text', 'Render text as big block letters for READMEs and banners', { type: 'text', cat: 'developer', kw: 'banner figlet', opts: ['ch|Fill character|t|█'], fn: function (s, o) {
    var F = { A: '01110,10001,11111,10001,10001', B: '11110,10001,11110,10001,11110', C: '01111,10000,10000,10000,01111', D: '11110,10001,10001,10001,11110', E: '11111,10000,11110,10000,11111', F: '11111,10000,11110,10000,10000', G: '01111,10000,10011,10001,01111', H: '10001,10001,11111,10001,10001', I: '11111,00100,00100,00100,11111', J: '00111,00010,00010,10010,01100', K: '10010,10100,11000,10100,10010', L: '10000,10000,10000,10000,11111', M: '10001,11011,10101,10001,10001', N: '10001,11001,10101,10011,10001', O: '01110,10001,10001,10001,01110', P: '11110,10001,11110,10000,10000', Q: '01110,10001,10101,10010,01101', R: '11110,10001,11110,10010,10001', S: '01111,10000,01110,00001,11110', T: '11111,00100,00100,00100,00100', U: '10001,10001,10001,10001,01110', V: '10001,10001,10001,01010,00100', W: '10001,10001,10101,11011,10001', X: '10001,01010,00100,01010,10001', Y: '10001,01010,00100,00100,00100', Z: '11111,00010,00100,01000,11111', 0: '01110,10011,10101,11001,01110', 1: '00100,01100,00100,00100,01110', 2: '11110,00001,01110,10000,11111', 3: '11110,00001,00110,00001,11110', 4: '10010,10010,11111,00010,00010', 5: '11111,10000,11110,00001,11110', 6: '01110,10000,11110,10001,01110', 7: '11111,00001,00010,00100,00100', 8: '01110,10001,01110,10001,01110', 9: '01110,10001,01111,00001,01110', ' ': '000,000,000,000,000', '!': '1,1,1,0,1', '?': '1110,0001,0110,0000,0100', '.': '0,0,0,0,1', '-': '000,000,111,000,000', ':': '0,1,0,1,0' };
    var ch = o.ch || '█';
    return J(L(s.toUpperCase()).map(function (line) { var rows = ['', '', '', '', '']; Array.from(line).forEach(function (c) { var g = (F[c] || F['?']).split(','); for (var r = 0; r < 5; r++) rows[r] += g[r].replace(/1/g, ch).replace(/0/g, ' ') + ' '; }); return J(rows.map(function (r) { return r.replace(/\s+$/, ''); })); }));
  } });
  T('emoji-picker', 'Emoji Picker', 'Browse, search and copy emoji with their names and code points', { type: 'custom', cat: 'text', kw: 'emoticons smiley unicode', mount: function (el) {
    var groups = [['Smileys', 0x1F600, 0x1F64F], ['People & gestures', 0x1F466, 0x1F487], ['Hands', 0x1F44A, 0x1F450], ['Animals & nature', 0x1F400, 0x1F43F], ['Plants & weather', 0x1F330, 0x1F37F], ['Food & drink', 0x1F345, 0x1F37F], ['Travel & places', 0x1F680, 0x1F6C5], ['Activities', 0x1F3A0, 0x1F3CF], ['Objects', 0x1F4A0, 0x1F4FC], ['Symbols', 0x2600, 0x26FF], ['Dingbats', 0x2700, 0x27BF], ['Supplemental', 0x1F90C, 0x1F9FF], ['Extended-A', 0x1FA70, 0x1FAF8]];
    var q = h('input', { type: 'search', class: 'dt-filter', placeholder: 'Filter by code point (e.g. 1F60) or paste an emoji…' });
    var box = h('div'), info = h('div', { class: 'dt-muted' }, 'Click an emoji to copy it.');
    var isEmoji = /\p{Extended_Pictographic}/u;
    function draw() {
      box.innerHTML = ''; var s = q.value.trim().toUpperCase().replace(/^U\+/, '');
      groups.forEach(function (g) {
        var items = [];
        for (var c = g[1]; c <= g[2]; c++) { var ch = String.fromCodePoint(c); if (!isEmoji.test(ch)) continue; var hx = c.toString(16).toUpperCase(); if (s && hx.indexOf(s) < 0 && ch !== q.value.trim()) continue; items.push([ch, hx]); }
        if (!items.length) return;
        box.appendChild(h('h3', { style: { font: '600 15px var(--sans)', margin: '18px 0 8px' } }, g[0]));
        box.appendChild(h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, items.map(function (it) { return h('button', { type: 'button', title: 'U+' + it[1], style: { fontSize: '26px', width: '46px', height: '46px', border: '1px solid var(--line)', borderRadius: '10px', background: 'var(--card)', cursor: 'copy' }, onclick: function () { u.copy(it[0], 'Copied ' + it[0] + '  (U+' + it[1] + ')'); info.textContent = it[0] + '  U+' + it[1] + '  ·  HTML &#x' + it[1] + ';  ·  JS \\u{' + it[1] + '}'; } }, it[0]); })));
      });
    }
    q.addEventListener('input', u.debounce(draw, 120));
    u.add(el, [h('div', { class: 'dt-optbar' }, q), info, box]); draw();
  } });

  /* ---------- markdown */
  T('markdown-preview', 'Markdown Preview', 'Write Markdown and see it rendered live', { type: 'text', feat: 1, libs: ['marked'], kw: 'md render github', out: 'Preview', fn: function (s) { return { html: window.marked.parse(s, { gfm: true, breaks: false }), copy: window.marked.parse(s) }; }, sample: '# Hello, Markdown\n\nThis is **bold**, this is *italic* and this is `code`.\n\n- Lists\n- [Links](https://dartbrowser.com)\n\n> Quotes too.\n\n| Table | Works |\n|---|---|\n| yes | ✓ |', dl: 'preview.html' });
  T('markdown-to-html', 'Markdown to HTML', 'Convert Markdown to clean HTML markup', { type: 'text', libs: ['marked'], kw: 'md convert', opts: ['full|Full HTML document|c|0'], fn: function (s, o) { var b = window.marked.parse(s, { gfm: true }); return o.full ? '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Document</title>\n</head>\n<body>\n' + b + '</body>\n</html>' : b; }, dl: 'document.html' });
  function htmlToMd(html) {
    var d = new DOMParser().parseFromString(html, 'text/html');
    function kids(n, ctx) { return Array.prototype.map.call(n.childNodes, function (c) { return node(c, ctx); }).join(''); }
    function node(n, ctx) {
      if (n.nodeType === 3) return ctx.pre ? n.nodeValue : n.nodeValue.replace(/\s+/g, ' ');
      if (n.nodeType !== 1) return '';
      var t = n.tagName.toLowerCase(), c;
      switch (t) {
        case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': return '\n\n' + '#'.repeat(+t[1]) + ' ' + kids(n, ctx).trim() + '\n\n';
        case 'p': case 'div': case 'section': case 'article': case 'header': case 'footer': return '\n\n' + kids(n, ctx).trim() + '\n\n';
        case 'br': return '  \n';
        case 'hr': return '\n\n---\n\n';
        case 'strong': case 'b': c = kids(n, ctx); return c.trim() ? '**' + c.trim() + '**' : c;
        case 'em': case 'i': c = kids(n, ctx); return c.trim() ? '*' + c.trim() + '*' : c;
        case 'del': case 's': case 'strike': return '~~' + kids(n, ctx) + '~~';
        case 'code': return ctx.pre ? n.textContent : '`' + n.textContent + '`';
        case 'pre': var lang = ((n.querySelector('code') || n).className.match(/language-(\w+)/) || [])[1] || ''; return '\n\n```' + lang + '\n' + n.textContent.replace(/\n$/, '') + '\n```\n\n';
        case 'a': c = kids(n, ctx).trim(); var hr = n.getAttribute('href'); return hr ? '[' + (c || hr) + '](' + hr + (n.title ? ' "' + n.title + '"' : '') + ')' : c;
        case 'img': return '![' + (n.getAttribute('alt') || '') + '](' + (n.getAttribute('src') || '') + ')';
        case 'blockquote': return '\n\n' + kids(n, ctx).trim().split('\n').map(function (l) { return '> ' + l; }).join('\n') + '\n\n';
        case 'ul': case 'ol':
          var i = +(n.getAttribute('start') || 1), depth = (ctx.depth || 0);
          return '\n' + Array.prototype.filter.call(n.children, function (li) { return li.tagName === 'LI'; }).map(function (li) {
            var m = t === 'ol' ? (i++) + '. ' : '- ', body = kids(li, { depth: depth + 1 }).trim().replace(/\n\n+/g, '\n');
            var chk = li.querySelector(':scope > input[type=checkbox]'); if (chk) m += chk.checked ? '[x] ' : '[ ] ';
            return '  '.repeat(depth) + m + body.split('\n').join('\n' + '  '.repeat(depth + 1));
          }).join('\n') + '\n\n';
        case 'table':
          var rows = Array.prototype.map.call(n.querySelectorAll('tr'), function (tr) { return Array.prototype.map.call(tr.children, function (td) { return kids(td, ctx).trim().replace(/\|/g, '\\|'); }); });
          if (!rows.length) return '';
          return '\n\n| ' + rows[0].join(' | ') + ' |\n|' + rows[0].map(function () { return ' --- '; }).join('|') + '|\n' + rows.slice(1).map(function (r) { return '| ' + r.join(' | ') + ' |'; }).join('\n') + '\n\n';
        case 'script': case 'style': case 'head': return '';
        case 'input': return '';
        default: return kids(n, ctx);
      }
    }
    return kids(d.body, {}).replace(/\n{3,}/g, '\n\n').trim();
  }
  T('html-to-markdown', 'HTML to Markdown', 'Convert HTML markup into readable Markdown', { type: 'text', kw: 'convert md', fn: htmlToMd, sample: '<h1>Title</h1><p>Some <strong>bold</strong> and <em>italic</em> text with a <a href="https://example.com">link</a>.</p><ul><li>One</li><li>Two</li></ul>', dl: 'document.md' });
  function ghSlug(s, seen) { var b = s.toLowerCase().trim().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-'), k = b, i = 1; while (seen[k]) k = b + '-' + (i++); seen[k] = 1; return k; }
  T('markdown-toc', 'Markdown Table of Contents', 'Generate a linked table of contents from Markdown headings', { type: 'text', kw: 'toc headings index', opts: ['min|From level|n|2|1,6,1', 'max|To level|n|3|1,6,1', 'num|Numbered|c|0'], fn: function (s, o) {
    var seen = {}, inCode = false, out = [], cnt = [0, 0, 0, 0, 0, 0, 0];
    L(s).forEach(function (l) {
      if (/^```/.test(l)) inCode = !inCode; if (inCode) return;
      var m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(l); if (!m) return;
      var lv = m[1].length, slug = ghSlug(m[2], seen); if (lv < o.min || lv > o.max) return;
      cnt[lv]++; for (var k = lv + 1; k < 7; k++) cnt[k] = 0;
      out.push('  '.repeat(lv - o.min) + (o.num ? cnt[lv] + '. ' : '- ') + '[' + m[2].replace(/[*_`]/g, '') + '](#' + slug + ')');
    });
    return J(out);
  } });
  T('markdown-link-extractor', 'Markdown Link Extractor', 'List every link and image in a Markdown document', { type: 'text', fn: function (s) {
    var rows = [], m, re = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g;
    while ((m = re.exec(s))) rows.push([m[1] ? 'Image' : 'Link', m[2], m[3]]);
    var re2 = /<(https?:\/\/[^>]+)>/g; while ((m = re2.exec(s))) rows.push(['Autolink', '', m[1]]);
    var re3 = /^\s*\[([^\]]+)\]:\s*(\S+)/gm; while ((m = re3.exec(s))) rows.push(['Reference', m[1], m[2]]);
    return { head: ['Type', 'Text', 'URL'], table: rows, text: J(rows.map(function (r) { return r[2]; })) };
  } });
  T('markdown-formatter', 'Markdown Formatter', 'Tidy Markdown: consistent lists, headings, tables and spacing', { type: 'text', kw: 'prettier md format', opts: ['wrap|Prose wrap|g|preserve|preserve=Preserve,always=Wrap at 80,never=Unwrap'], fn: function (s, o) { return DT.prettier(['markdown']).then(function (p) { return p.prettier.format(s, { parser: 'markdown', plugins: p.plugins, proseWrap: o.wrap }); }); }, dl: 'formatted.md' });
  T('markdown-editor', 'Markdown Editor', 'A distraction-free Markdown editor with live preview, autosave and export', { type: 'custom', feat: 1, libs: ['marked'], kw: 'md write notes', mount: function (el) {
    var ta = ui.ta({ rows: 26, placeholder: '# Start writing…', value: u.store.get('md-editor', '# Untitled\n\nStart writing **Markdown** here. It is saved in this browser as you type.\n') });
    var pv = h('div', { class: 'dt-html dt-box', style: { minHeight: '520px', overflow: 'auto' } });
    var wc = h('span', { class: 'dt-muted' });
    function go() { pv.innerHTML = window.marked.parse(ta.value, { gfm: true }); var w = (ta.value.match(/\S+/g) || []).length; wc.textContent = w + ' words · ' + ta.value.length + ' chars · saved locally'; u.store.set('md-editor', ta.value); }
    ta.addEventListener('input', u.debounce(go, 120));
    function wrap(a, b) { var s = ta.selectionStart, e = ta.selectionEnd, v = ta.value; ta.value = v.slice(0, s) + a + v.slice(s, e) + (b == null ? a : b) + v.slice(e); ta.focus(); ta.selectionStart = s + a.length; ta.selectionEnd = e + a.length; go(); }
    function line(p) { var s = ta.selectionStart, v = ta.value, ls = v.lastIndexOf('\n', s - 1) + 1; ta.value = v.slice(0, ls) + p + v.slice(ls); ta.focus(); go(); }
    var bar = h('div', { class: 'dt-row', style: { marginBottom: '10px' } },
      ui.btn('B', function () { wrap('**'); }, 'sm'), ui.btn('I', function () { wrap('*'); }, 'sm'), ui.btn('H2', function () { line('## '); }, 'sm'), ui.btn('List', function () { line('- '); }, 'sm'), ui.btn('Link', function () { wrap('[', '](https://)'); }, 'sm'), ui.btn('Code', function () { wrap('`'); }, 'sm'), ui.btn('Quote', function () { line('> '); }, 'sm'),
      h('span', { style: { flex: 1 } }), wc,
      ui.btn('.md', function () { u.dl(ta.value, 'document.md', 'text/markdown'); }, 'sm', 'download'), ui.btn('.html', function () { u.dl('<!DOCTYPE html><meta charset="utf-8"><title>Document</title>' + pv.innerHTML, 'document.html', 'text/html'); }, 'sm', 'download'),
      ui.btn('Print / PDF', function () { var w = window.open('', '_blank'); w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Document</title><style>body{font:16px/1.6 Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px}pre{background:#f4f4f4;padding:12px}code{font-family:monospace}</style>' + pv.innerHTML); w.document.close(); setTimeout(function () { w.print(); }, 300); }, 'sm', 'printer'));
    u.add(el, [bar, h('div', { class: 'dt-split' }, h('div', { class: 'dt-pane' }, ta), pv)]); go();
  } });
});
