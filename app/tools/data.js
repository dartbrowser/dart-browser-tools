// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Data tools: CSV, JSON, YAML, TOML, XML, statistics, mock data */
DT.module('data', 'data', function (T, u, ui, DT) {
  var h = u.h;
  var L = function (s) { return u.lines(s); };
  var J = function (a) { return a.join('\n'); };
  var DELIM = { comma: ',', semi: ';', tab: '\t', pipe: '|' };
  var CSV_SAMPLE = 'name,city,age,joined,plan\nAda Lovelace,London,36,2024-02-11,Pro\nAlan Turing,Wilmslow,41,2023-11-03,Free\nGrace Hopper,New York,85,2024-06-21,Pro\nKatherine Johnson,Hampton,101,2025-01-15,Team\nLinus Torvalds,Portland,,2024-08-30,Free\nAda Lovelace,London,36,2024-02-11,Pro';
  var JSON_SAMPLE = '{"id":42,"name":"Dart Browser","local":true,"tags":["privacy","offline"],"owner":{"name":"Dart","url":"https://dartbrowser.com"},"versions":[{"v":"30","tools":86},{"v":"31","tools":560}]}';

  function parseJSON(s) {
    try { return JSON.parse(s); } catch (e) {
      var m = /position (\d+)/.exec(e.message), pos = m ? +m[1] : -1;
      if (pos >= 0) { var before = s.slice(0, pos), line = before.split('\n').length, col = pos - before.lastIndexOf('\n'); throw new Error(e.message.replace(/ in JSON at position \d+.*/, '') + ' — line ' + line + ', column ' + col + ': …' + s.slice(Math.max(0, pos - 20), pos) + '⟨here⟩' + s.slice(pos, pos + 20) + '…'); }
      throw e;
    }
  }
  function relaxed(s) { try { return JSON.parse(s); } catch (e) { return Function('"use strict";return (' + s.replace(/^\s*[a-z_$][\w$]*\s*=\s*/i, '').replace(/;\s*$/, '') + ')')(); } }
  function sortKeys(v) { if (Array.isArray(v)) return v.map(sortKeys); if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = sortKeys(v[k]); }); return o; } return v; }
  DT.parseJSON = parseJSON;

  /* ---------- JSON */
  T('json-formatter', 'JSON Formatter', 'Format, validate and beautify JSON with clear error locations', { type: 'text', feat: 1, kw: 'json pretty print beautify validate', alias: ['json-prettify'], opts: ['ind|Indent|g|2|2=2 spaces,4=4 spaces,tab=Tab,0=Minify', 'sort|Sort keys|c|0', 'relax|Accept JS-style (comments, single quotes)|c|0'], fn: function (s, o) {
    var v = o.relax ? relaxed(s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')) : parseJSON(s);
    if (o.sort) v = sortKeys(v);
    return JSON.stringify(v, null, o.ind === 'tab' ? '\t' : +o.ind);
  }, sample: JSON_SAMPLE, dl: 'formatted.json' });
  T('json-minifier', 'JSON Minifier', 'Compress JSON to a single line', { type: 'text', alias: ['json-minify'], fn: function (s) { var r = JSON.stringify(parseJSON(s)); return { note: 'Saved ' + u.bytes(s.length - r.length) + ' (' + Math.round((1 - r.length / s.length) * 100) + '%)', text: r }; }, sample: JSON_SAMPLE });
  T('json-validator', 'JSON Validator', 'Check JSON syntax and see exactly where an error is', { type: 'text', kw: 'json lint check', fn: function (s) {
    var v = parseJSON(s), count = { o: 0, a: 0, s: 0, n: 0, b: 0, z: 0 }, depth = 0;
    (function walk(x, d) { depth = Math.max(depth, d); if (Array.isArray(x)) { count.a++; x.forEach(function (y) { walk(y, d + 1); }); } else if (x && typeof x === 'object') { count.o++; Object.keys(x).forEach(function (k) { walk(x[k], d + 1); }); } else if (typeof x === 'string') count.s++; else if (typeof x === 'number') count.n++; else if (typeof x === 'boolean') count.b++; else count.z++; })(v, 0);
    return { cards: [['✓ Valid JSON', u.bytes(u.enc(s).length)], ['Objects', count.o], ['Arrays', count.a], ['Strings', count.s], ['Numbers', count.n], ['Booleans', count.b], ['Nulls', count.z], ['Max depth', depth]] };
  }, sample: JSON_SAMPLE });
  T('json-sort-keys', 'JSON Sort Keys', 'Sort object keys alphabetically at every level', { type: 'text', opts: ['ind|Indent|g|2|2=2 spaces,4=4 spaces,0=Minify', 'rev|Z → A|c|0'], fn: function (s, o) { var v = sortKeys(parseJSON(s)); if (o.rev) v = (function rev(x) { if (Array.isArray(x)) return x.map(rev); if (x && typeof x === 'object') { var r = {}; Object.keys(x).reverse().forEach(function (k) { r[k] = rev(x[k]); }); return r; } return x; })(v); return JSON.stringify(v, null, +o.ind); }, sample: JSON_SAMPLE });
  function flatten(v, sep, arr) { var out = {}; (function walk(x, p) { if (x && typeof x === 'object' && (Array.isArray(x) ? arr && x.length : Object.keys(x).length)) { Object.keys(x).forEach(function (k) { walk(x[k], p ? p + (Array.isArray(x) && arr === 'br' ? '[' + k + ']' : sep + k) : k); }); } else out[p] = x; })(v, ''); return out; }
  T('json-flatten', 'JSON Flatten', 'Flatten nested JSON into dot-notation keys', { type: 'text', opts: ['sep|Separator|t|.', 'arr|Arrays|g|idx|idx=a.0.b,br=a[0].b,keep=Keep arrays'], fn: function (s, o) { return JSON.stringify(flatten(parseJSON(s), o.sep || '.', o.arr === 'keep' ? false : o.arr), null, 2); }, sample: JSON_SAMPLE });
  T('json-unflatten', 'JSON Unflatten', 'Turn dot-notation keys back into nested JSON', { type: 'text', opts: ['sep|Separator|t|.'], fn: function (s, o) {
    var flat = parseJSON(s), out = {};
    Object.keys(flat).forEach(function (k) { var parts = k.replace(/\[(\d+)\]/g, (o.sep || '.') + '$1').split(o.sep || '.'), cur = out; parts.forEach(function (p, i) { if (i === parts.length - 1) cur[p] = flat[k]; else { if (cur[p] == null) cur[p] = /^\d+$/.test(parts[i + 1]) ? [] : {}; cur = cur[p]; } }); });
    return JSON.stringify(out, null, 2);
  }, sample: '{"owner.name":"Dart","owner.url":"https://dartbrowser.com","tags.0":"privacy","tags.1":"offline"}' });
  T('json-escape', 'JSON Escape', 'Escape text so it can be placed inside a JSON string', { type: 'text', opts: ['q|Wrap in quotes|c|0'], fn: function (s, o) { var r = JSON.stringify(s); return o.q ? r : r.slice(1, -1); } });
  T('json-unescape', 'JSON Unescape', 'Turn an escaped JSON string back into plain text or JSON', { type: 'text', opts: ['pretty|Pretty-print if the result is JSON|c|1'], fn: function (s, o) { var t = s.trim(); if (!/^".*"$/s.test(t)) t = '"' + t.replace(/(^|[^\\])"/g, '$1\\"') + '"'; var r = JSON.parse(t); if (o.pretty) { try { return JSON.stringify(JSON.parse(r), null, 2); } catch (e) {} } return r; }, sample: '{\\"name\\":\\"Dart\\",\\"tags\\":[\\"a\\",\\"b\\"]}' });
  function tree(v, key, depth) {
    var t = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
    var label = h('span', null, key != null ? h('span', { style: { color: 'var(--accent)' } }, JSON.stringify(key).slice(1, -1) + ': ') : null);
    if (t === 'object' || t === 'array') {
      var keys = Object.keys(v), d = h('details', { open: depth < 2 });
      d.appendChild(h('summary', { style: { cursor: 'pointer' } }, label, h('span', { class: 'dt-muted' }, t === 'array' ? 'Array [' + keys.length + ']' : 'Object {' + keys.length + '}')));
      var box = h('div', { style: { paddingLeft: '18px', borderLeft: '1px dashed var(--line-2)', marginLeft: '4px' } });
      keys.slice(0, 2000).forEach(function (k) { box.appendChild(tree(v[k], t === 'array' ? +k : k, depth + 1)); });
      if (keys.length > 2000) box.appendChild(h('div', { class: 'dt-muted' }, '… ' + (keys.length - 2000) + ' more'));
      d.appendChild(box); return d;
    }
    var col = { string: '#2f8f46', number: '#c2410c', boolean: '#7c3aed', null: 'var(--ink-3)' }[t];
    return h('div', { style: { fontFamily: 'var(--mono)', fontSize: '13px', padding: '1px 0' } }, label, h('span', { style: { color: col } }, t === 'string' ? JSON.stringify(v) : String(v)));
  }
  T('json-viewer', 'JSON Viewer', 'Explore JSON as a collapsible tree', { type: 'text', feat: 1, kw: 'json tree explore inspect', out: 'Tree', fn: function (s) { var v = parseJSON(s); return { node: h('div', { style: { fontFamily: 'var(--mono)', fontSize: '13px' } }, tree(v, null, 0)), copy: JSON.stringify(v, null, 2) }; }, sample: JSON_SAMPLE });
  function jsonPath(root, path) {
    var toks = [], re = /\.\.|\.([\w$-]+)|\[\s*(['"])(.*?)\2\s*\]|\[\s*(-?\d*)\s*:\s*(-?\d*)\s*\]|\[\s*(-?\d+)\s*\]|\[\s*\*\s*\]|\.\*|\[\?\((.*?)\)\]|\$/g, m;
    path = path.trim(); if (path[0] !== '$') path = '$.' + path;
    while ((m = re.exec(path))) { if (m[0] === '$') continue; if (m[0] === '..') toks.push({ t: 'desc' }); else if (m[1] != null) toks.push({ t: 'key', k: m[1] }); else if (m[3] != null) toks.push({ t: 'key', k: m[3] }); else if (m[4] != null || m[5] != null) toks.push({ t: 'slice', a: m[4], b: m[5] }); else if (m[6] != null) toks.push({ t: 'idx', i: +m[6] }); else if (m[7] != null) toks.push({ t: 'filter', f: m[7] }); else toks.push({ t: 'all' }); }
    var cur = [root];
    function all(x) { return x && typeof x === 'object' ? Object.keys(x).map(function (k) { return x[k]; }) : []; }
    function descend(x, acc) { acc.push(x); all(x).forEach(function (c) { descend(c, acc); }); return acc; }
    toks.forEach(function (tk, i) {
      var next = [];
      cur.forEach(function (x) {
        if (tk.t === 'desc') { descend(x, next); return; }
        if (x == null || typeof x !== 'object') return;
        if (tk.t === 'key') { if (tk.k in x) next.push(x[tk.k]); }
        else if (tk.t === 'idx' && Array.isArray(x)) { var j = tk.i < 0 ? x.length + tk.i : tk.i; if (j in x) next.push(x[j]); }
        else if (tk.t === 'slice' && Array.isArray(x)) next = next.concat(x.slice(tk.a === '' ? 0 : +tk.a, tk.b === '' ? undefined : +tk.b));
        else if (tk.t === 'all') next = next.concat(all(x));
        else if (tk.t === 'filter') { var items = Array.isArray(x) ? x : all(x); items.forEach(function (it) { try { var expr = tk.f.replace(/@\.([\w$]+)/g, function (_, k) { return 'it[' + JSON.stringify(k) + ']'; }).replace(/@/g, 'it'); if (Function('it', '"use strict";return (' + expr + ')')(it)) next.push(it); } catch (e) {} }); }
      });
      cur = tk.t === 'desc' ? next : next;
    });
    return cur;
  }
  T('json-path', 'JSONPath Tester', 'Query JSON with JSONPath expressions like $.store.book[?(@.price < 10)].title', { type: 'text', kw: 'jsonpath query filter jq', opts: ['q|JSONPath|t|$.versions[*].tools'], fn: function (s, o) { var r = jsonPath(parseJSON(s), o.q); return { note: r.length + ' result(s)', text: JSON.stringify(r, null, 2) }; }, sample: JSON_SAMPLE });
  function jdiff(a, b, p, out) {
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || a === null || b === null || typeof a !== 'object') { if (JSON.stringify(a) !== JSON.stringify(b)) out.push(a === undefined ? ['+', p, b] : b === undefined ? ['−', p, a] : ['~', p, a, b]); return out; }
    var keys = Array.from(new Set(Object.keys(a).concat(Object.keys(b))));
    keys.forEach(function (k) { jdiff(a[k], b[k], p + (Array.isArray(a) ? '[' + k + ']' : '.' + k), out); });
    return out;
  }
  T('json-diff', 'JSON Diff', 'Compare two JSON documents structurally — added, removed and changed values', { type: 'text', feat: 1, inputs: ['Original JSON', 'Changed JSON'], kw: 'compare json difference', fn: function (a) {
    var d = jdiff(parseJSON(a[0]), parseJSON(a[1]), '$', []);
    if (!d.length) return { cards: [['No differences', 'The two documents are equivalent']] };
    return { note: d.filter(function (x) { return x[0] === '+'; }).length + ' added · ' + d.filter(function (x) { return x[0] === '−'; }).length + ' removed · ' + d.filter(function (x) { return x[0] === '~'; }).length + ' changed', head: ['', 'Path', 'Before', 'After'], table: d.map(function (x) { return [x[0], x[1], x[0] === '+' ? '' : JSON.stringify(x[2]), x[0] === '+' ? JSON.stringify(x[2]) : x[0] === '~' ? JSON.stringify(x[3]) : '']; }) };
  }, sample: [JSON_SAMPLE, '{"id":42,"name":"Dart Browser Tools","local":true,"tags":["privacy","offline","free"],"owner":{"name":"Dart"},"versions":[{"v":"30","tools":86},{"v":"31","tools":560}]}'] });
  function schemaOf(v) {
    if (Array.isArray(v)) { var items = v.map(schemaOf); return { type: 'array', items: items.length ? items.reduce(merge) : {} }; }
    if (v === null) return { type: 'null' };
    if (typeof v === 'object') { var p = {}; Object.keys(v).forEach(function (k) { p[k] = schemaOf(v[k]); }); return { type: 'object', properties: p, required: Object.keys(v) }; }
    if (typeof v === 'number') return { type: Number.isInteger(v) ? 'integer' : 'number' };
    if (typeof v === 'string') { var s = { type: 'string' }; if (/^\d{4}-\d{2}-\d{2}T/.test(v)) s.format = 'date-time'; else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) s.format = 'date'; else if (/^[^@\s]+@[^@\s]+\.\w+$/.test(v)) s.format = 'email'; else if (/^https?:\/\//.test(v)) s.format = 'uri'; else if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) s.format = 'uuid'; return s; }
    return { type: typeof v };
  }
  function merge(a, b) {
    if (a.type === 'object' && b.type === 'object') { var p = Object.assign({}, a.properties); Object.keys(b.properties).forEach(function (k) { p[k] = p[k] ? merge(p[k], b.properties[k]) : b.properties[k]; }); return { type: 'object', properties: p, required: a.required.filter(function (k) { return b.required.indexOf(k) >= 0; }) }; }
    if (a.type === b.type) return a.type === 'array' ? { type: 'array', items: merge(a.items, b.items) } : a;
    if (a.type === 'integer' && b.type === 'number' || a.type === 'number' && b.type === 'integer') return { type: 'number' };
    var types = [].concat(a.type, b.type).filter(function (t, i, x) { return x.indexOf(t) === i; }); return { type: types };
  }
  T('json-schema', 'JSON Schema Generator', 'Infer a JSON Schema (draft 2020-12) from sample JSON', { type: 'text', kw: 'schema infer validate draft', opts: ['req|Mark keys as required|c|1', 'title|Title|t|Root'], fn: function (s, o) {
    var sc = schemaOf(parseJSON(s)); if (!o.req) (function strip(x) { if (!x || typeof x !== 'object') return; delete x.required; Object.keys(x).forEach(function (k) { strip(x[k]); }); })(sc);
    return JSON.stringify(Object.assign({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: o.title }, sc), null, 2);
  }, sample: JSON_SAMPLE, dl: 'schema.json' });
  T('json-to-typescript', 'JSON to TypeScript', 'Generate TypeScript interfaces or types from JSON', { type: 'text', feat: 1, kw: 'typescript interface types ts', opts: ['root|Root name|t|Root', 'kind|Declare as|g|interface|interface=interface,type=type', 'exp|Export|c|1', 'opt|Make all fields optional|c|0'], fn: function (s, o) {
    var defs = [], names = {};
    function pascal(k) { var n = String(k).replace(/[^A-Za-z0-9]+(.)?/g, function (_, c) { return c ? c.toUpperCase() : ''; }); n = n[0] ? n[0].toUpperCase() + n.slice(1) : 'Item'; if (/^\d/.test(n)) n = 'T' + n; var b = n, i = 2; while (names[n]) n = b + i++; names[n] = 1; return n; }
    function tsType(v, key) {
      if (v === null) return 'null'; if (Array.isArray(v)) { if (!v.length) return 'unknown[]'; var objs = v.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); }); if (objs.length === v.length) { var keys = {}; objs.forEach(function (x) { Object.keys(x).forEach(function (k) { keys[k] = (keys[k] || 0) + 1; }); }); var merged = {}; objs.forEach(function (x) { Object.assign(merged, x); }); return obj(merged, singular(key), function (k) { return keys[k] < objs.length; }) + '[]'; } var ts = Array.from(new Set(v.map(function (x) { return tsType(x, key); }))); return ts.length === 1 ? ts[0] + '[]' : '(' + ts.join(' | ') + ')[]'; }
      if (typeof v === 'object') return obj(v, key);
      return typeof v;
    }
    function singular(k) { k = String(k || 'Item'); return /ies$/.test(k) ? k.slice(0, -3) + 'y' : /s$/.test(k) ? k.slice(0, -1) : k + 'Item'; }
    function obj(v, key, optFn) { var n = pascal(key); var body = Object.keys(v).map(function (k) { var safe = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k); return '  ' + safe + (o.opt || (optFn && optFn(k)) ? '?' : '') + ': ' + tsType(v[k], k) + ';'; }).join('\n'); defs.push((o.exp ? 'export ' : '') + (o.kind === 'type' ? 'type ' + n + ' = {\n' + body + '\n};' : 'interface ' + n + ' {\n' + body + '\n}')); return n; }
    var v = parseJSON(s), root = tsType(v, o.root || 'Root');
    if (!/^[A-Z]/.test(root) || Array.isArray(v)) defs.push((o.exp ? 'export ' : '') + 'type ' + (o.root || 'Root') + 'Data = ' + root + ';');
    return defs.join('\n\n');
  }, sample: JSON_SAMPLE, dl: 'types.ts' });

  /* ---------- YAML, TOML, XML */
  T('yaml-json', 'YAML ⇄ JSON Converter', 'Convert YAML to JSON and JSON to YAML', { type: 'text', feat: 1, libs: ['yaml'], kw: 'yaml json convert yml', alias: ['json-to-yaml-converter', 'yaml-to-json-converter'], opts: ['dir|Direction|g|auto|auto=Auto-detect,y2j=YAML → JSON,j2y=JSON → YAML', 'ind|Indent|g|2|2=2,4=4'], fn: function (s, o) {
    var y = window.jsyaml, toJson = o.dir === 'y2j' || (o.dir === 'auto' && !/^\s*[\[{]/.test(s));
    if (toJson) { var docs = y.loadAll(s); return JSON.stringify(docs.length === 1 ? docs[0] : docs, null, +o.ind); }
    return y.dump(parseJSON(s), { indent: +o.ind, lineWidth: 120, noRefs: true });
  }, sample: 'service: dart-tools\nversion: 31\nfeatures:\n  - offline\n  - private\nowner:\n  name: Dart\n  url: https://dartbrowser.com' });
  function tomlParse(src) {
    var root = {}, cur = root, i = 0, s = src.replace(/\r\n/g, '\n'), line = 1;
    function err(m) { throw new Error('TOML line ' + s.slice(0, i).split('\n').length + ': ' + m); }
    function ws() { while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++; }
    function wsnl() { for (;;) { ws(); if (s[i] === '#') { while (i < s.length && s[i] !== '\n') i++; } if (s[i] === '\n') { i++; continue; } break; } }
    function key() { var parts = []; for (;;) { ws(); var k; if (s[i] === '"') k = str(); else if (s[i] === "'") k = lit(); else { var m = /^[A-Za-z0-9_-]+/.exec(s.slice(i)); if (!m) err('expected a key'); k = m[0]; i += k.length; } parts.push(k); ws(); if (s[i] === '.') { i++; continue; } return parts; } }
    function str() { if (s.slice(i, i + 3) === '"""') { i += 3; if (s[i] === '\n') i++; var e = s.indexOf('"""', i); var raw = s.slice(i, e); i = e + 3; return unesc(raw.replace(/\\\n\s*/g, '')); } i++; var out = ''; while (s[i] !== '"') { if (i >= s.length || s[i] === '\n') err('unterminated string'); if (s[i] === '\\') { out += s.slice(i, i + 2); if (s[i + 1] === 'u') { out += s.slice(i + 2, i + 6); i += 6; continue; } if (s[i + 1] === 'U') { out += s.slice(i + 2, i + 10); i += 10; continue; } i += 2; } else out += s[i++]; } i++; return unesc(out); }
    function unesc(x) { return x.replace(/\\(u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|.)/g, function (m, c) { if (c[0] === 'u' || c[0] === 'U') return String.fromCodePoint(parseInt(c.slice(1), 16)); return { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', '"': '"', '\\': '\\' }[c] || c; }); }
    function lit() { if (s.slice(i, i + 3) === "'''") { i += 3; if (s[i] === '\n') i++; var e = s.indexOf("'''", i); var r = s.slice(i, e); i = e + 3; return r; } i++; var e2 = s.indexOf("'", i); var r2 = s.slice(i, e2); i = e2 + 1; return r2; }
    function val() {
      ws(); var c = s[i];
      if (c === '"') return str(); if (c === "'") return lit();
      if (c === '[') { i++; var arr = []; for (;;) { wsnl(); if (s[i] === ']') { i++; return arr; } arr.push(val()); wsnl(); if (s[i] === ',') { i++; continue; } wsnl(); if (s[i] === ']') { i++; return arr; } err('expected , or ] in array'); } }
      if (c === '{') { i++; var o = {}; ws(); if (s[i] === '}') { i++; return o; } for (;;) { var k = key(); ws(); if (s[i] !== '=') err('expected ='); i++; setPath(o, k, val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return o; } err('expected , or } in inline table'); } }
      var m = /^(true|false)/.exec(s.slice(i)); if (m) { i += m[0].length; return m[0] === 'true'; }
      m = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?|^\d{2}:\d{2}:\d{2}(\.\d+)?/.exec(s.slice(i)); if (m) { i += m[0].length; return m[0]; }
      m = /^[+-]?(0x[0-9a-fA-F_]+|0o[0-7_]+|0b[01_]+|inf|nan|(\d[\d_]*)(\.\d[\d_]*)?([eE][+-]?\d+)?)/.exec(s.slice(i)); if (m) { i += m[0].length; var t = m[0].replace(/_/g, ''); if (/inf/.test(t)) return t[0] === '-' ? -Infinity : Infinity; if (/nan/.test(t)) return NaN; if (/^[+-]?0[xob]/.test(t)) return parseInt(t.replace(/^([+-]?)0([xob])/, '$1').replace(/^/, ''), { x: 16, o: 8, b: 2 }[t.replace(/^[+-]/, '')[1]]); return Number(t); }
      err('unexpected “' + (c || 'end of file') + '”');
    }
    function setPath(o, ks, v) { for (var k = 0; k < ks.length - 1; k++) { if (o[ks[k]] == null) o[ks[k]] = {}; o = o[ks[k]]; } if (ks[ks.length - 1] in o) err('duplicate key ' + ks.join('.')); o[ks[ks.length - 1]] = v; }
    for (;;) {
      wsnl(); if (i >= s.length) break;
      if (s[i] === '[') { var aot = s[i + 1] === '['; i += aot ? 2 : 1; var ks = key(); ws(); i += aot ? 2 : 1; cur = root; for (var k = 0; k < ks.length; k++) { var last = k === ks.length - 1; if (last && aot) { if (!Array.isArray(cur[ks[k]])) cur[ks[k]] = []; var t = {}; cur[ks[k]].push(t); cur = t; } else { if (cur[ks[k]] == null) cur[ks[k]] = {}; cur = Array.isArray(cur[ks[k]]) ? cur[ks[k]][cur[ks[k]].length - 1] : cur[ks[k]]; } } continue; }
      var kk = key(); ws(); if (s[i] !== '=') err('expected = after key'); i++; setPath(cur, kk, val()); ws(); if (s[i] === '#') while (i < s.length && s[i] !== '\n') i++; if (i < s.length && s[i] !== '\n') err('expected end of line');
    }
    return root;
  }
  function tomlStr(o) {
    var out = [];
    function k(x) { return /^[A-Za-z0-9_-]+$/.test(x) ? x : JSON.stringify(x); }
    function v(x) { if (typeof x === 'string') return /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/.test(x) ? x : JSON.stringify(x); if (Array.isArray(x)) return '[' + x.map(v).join(', ') + ']'; if (x && typeof x === 'object') return '{ ' + Object.keys(x).map(function (y) { return k(y) + ' = ' + v(x[y]); }).join(', ') + ' }'; if (x === null) return '""'; return String(x); }
    function isTbl(x) { return x && typeof x === 'object' && !Array.isArray(x); }
    function isAot(x) { return Array.isArray(x) && x.length && x.every(isTbl); }
    function emit(obj, path) {
      var simple = Object.keys(obj).filter(function (x) { return !isTbl(obj[x]) && !isAot(obj[x]); });
      if (path.length && (simple.length || !Object.keys(obj).length)) out.push('', '[' + path.map(k).join('.') + ']');
      simple.forEach(function (x) { out.push(k(x) + ' = ' + v(obj[x])); });
      Object.keys(obj).filter(function (x) { return isTbl(obj[x]); }).forEach(function (x) { emit(obj[x], path.concat(x)); });
      Object.keys(obj).filter(function (x) { return isAot(obj[x]); }).forEach(function (x) { obj[x].forEach(function (t) { out.push('', '[[' + path.concat(x).map(k).join('.') + ']]'); Object.keys(t).forEach(function (y) { if (isTbl(t[y])) out.push(k(y) + ' = ' + v(t[y])); else out.push(k(y) + ' = ' + v(t[y])); }); }); });
    }
    emit(o, []); return out.join('\n').trim();
  }
  T('toml-converter', 'TOML Converter', 'Convert between TOML, JSON and YAML', { type: 'text', libs: ['yaml'], kw: 'toml json yaml cargo pyproject', alias: ['toml-to-json', 'toml-to-yaml', 'yaml-to-toml'], opts: ['from|From|g|toml|toml=TOML,json=JSON,yaml=YAML', 'to|To|g|json|json=JSON,yaml=YAML,toml=TOML'], fn: function (s, o) {
    var v = o.from === 'toml' ? tomlParse(s) : o.from === 'json' ? parseJSON(s) : window.jsyaml.load(s);
    return o.to === 'json' ? JSON.stringify(v, null, 2) : o.to === 'yaml' ? window.jsyaml.dump(v) : tomlStr(v);
  }, sample: '[package]\nname = "dart-tools"\nversion = "31.0.0"\nedition = "2021"\n\n[dependencies]\nserde = { version = "1.0", features = ["derive"] }\n\n[[bin]]\nname = "cli"\npath = "src/main.rs"' });
  T('json-to-toml', 'JSON to TOML', 'Convert JSON objects into TOML configuration', { type: 'text', fn: function (s) { return tomlStr(parseJSON(s)); }, sample: '{"title":"Dart","owner":{"name":"Dart Browser","since":"2026-01-01"},"servers":[{"ip":"10.0.0.1","role":"primary"},{"ip":"10.0.0.2","role":"backup"}]}', dl: 'config.toml' });
  function xmlToObj(node, o) {
    var obj = {};
    if (node.attributes) Array.prototype.forEach.call(node.attributes, function (a) { obj[o.pre + a.name] = a.value; });
    var kids = Array.prototype.filter.call(node.childNodes, function (c) { return c.nodeType === 1 || ((c.nodeType === 3 || c.nodeType === 4) && c.nodeValue.trim()); });
    if (kids.length === 1 && kids[0].nodeType !== 1 && !Object.keys(obj).length) return conv(kids[0].nodeValue.trim(), o);
    kids.forEach(function (c) {
      if (c.nodeType !== 1) { obj['#text'] = conv(c.nodeValue.trim(), o); return; }
      var v = xmlToObj(c, o);
      if (c.nodeName in obj) { if (!Array.isArray(obj[c.nodeName])) obj[c.nodeName] = [obj[c.nodeName]]; obj[c.nodeName].push(v); } else obj[c.nodeName] = v;
    });
    return obj;
  }
  function conv(v, o) { if (!o.types) return v; if (/^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v)) return Number(v); if (v === 'true' || v === 'false') return v === 'true'; return v; }
  T('xml-to-json', 'XML to JSON', 'Convert XML documents to JSON (attributes, text and repeated elements handled)', { type: 'text', kw: 'xml json convert', opts: ['pre|Attribute prefix|t|@', 'types|Convert numbers and booleans|c|1'], fn: function (s, o) { var d = new DOMParser().parseFromString(s, 'application/xml'); var e = d.querySelector('parsererror'); if (e) throw new Error(e.textContent.replace(/\s+/g, ' ').slice(0, 240)); var r = {}; r[d.documentElement.nodeName] = xmlToObj(d.documentElement, o); return JSON.stringify(r, null, 2); }, sample: '<catalog><book id="b1" lang="en"><title>Local-first</title><price>0</price></book><book id="b2"><title>Privacy</title><price>12.5</price></book></catalog>' });
  T('json-to-xml', 'JSON to XML', 'Convert JSON into well-formed XML', { type: 'text', kw: 'json xml convert', opts: ['root|Root element (if needed)|t|root', 'pre|Attribute prefix|t|@', 'decl|XML declaration|c|1'], fn: function (s, o) {
    var v = parseJSON(s), out = [];
    function tag(n) { return String(n).replace(/[^\w.-]/g, '_').replace(/^(\d)/, '_$1'); }
    function emit(name, val, ind) {
      var p = '  '.repeat(ind);
      if (Array.isArray(val)) { val.forEach(function (x) { emit(name, x, ind); }); return; }
      if (val && typeof val === 'object') {
        var attrs = Object.keys(val).filter(function (k) { return k.indexOf(o.pre) === 0 && o.pre; }).map(function (k) { return ' ' + tag(k.slice(o.pre.length)) + '="' + u.esc(val[k]) + '"'; }).join('');
        var kids = Object.keys(val).filter(function (k) { return !(o.pre && k.indexOf(o.pre) === 0) && k !== '#text'; });
        if (!kids.length) { out.push(p + '<' + tag(name) + attrs + (val['#text'] != null ? '>' + u.esc(val['#text']) + '</' + tag(name) + '>' : '/>')); return; }
        out.push(p + '<' + tag(name) + attrs + '>'); kids.forEach(function (k) { emit(k, val[k], ind + 1); }); out.push(p + '</' + tag(name) + '>'); return;
      }
      out.push(p + '<' + tag(name) + '>' + u.esc(val == null ? '' : val) + '</' + tag(name) + '>');
    }
    var keys = v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : [];
    if (keys.length === 1 && !Array.isArray(v[keys[0]])) emit(keys[0], v[keys[0]], 0); else emit(o.root || 'root', v, 0);
    return (o.decl ? '<?xml version="1.0" encoding="UTF-8"?>\n' : '') + J(out);
  }, sample: JSON_SAMPLE, dl: 'data.xml' });

  /* ---------- CSV conversions */
  function toCsvRows(v) {
    var arr = Array.isArray(v) ? v : [v], cols = [];
    arr = arr.map(function (r) { return r && typeof r === 'object' && !Array.isArray(r) ? flatten(r, '.', 'idx') : Array.isArray(r) ? r.reduce(function (a, x, i) { a[i] = x; return a; }, {}) : { value: r }; });
    arr.forEach(function (r) { Object.keys(r).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
    return [cols].concat(arr.map(function (r) { return cols.map(function (c) { var x = r[c]; return x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : x; }); }));
  }
  T('json-to-csv', 'JSON to CSV', 'Convert a JSON array of objects to CSV (nested keys are flattened)', { type: 'text', feat: 1, kw: 'json csv excel spreadsheet export', opts: ['delim|Delimiter|g|comma|comma=Comma,semi=Semicolon,tab=Tab,pipe=Pipe'], fn: function (s, o) { var v = parseJSON(s); if (!Array.isArray(v)) { var arrKey = Object.keys(v || {}).find(function (k) { return Array.isArray(v[k]); }); if (arrKey) v = v[arrKey]; } return u.csvStringify(toCsvRows(v), DELIM[o.delim]); }, sample: '[{"name":"Ada","age":36,"address":{"city":"London"}},{"name":"Grace","age":85,"address":{"city":"New York"},"tags":["navy"]}]', dl: 'data.csv' });
  function typed(x) { if (x === '') return null; if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(x) && !/^-?0\d/.test(x)) return Number(x); if (/^(true|false)$/i.test(x)) return x.toLowerCase() === 'true'; if (/^null$/i.test(x)) return null; return x; }
  T('csv-to-json', 'CSV to JSON', 'Convert CSV (with a header row) to a JSON array, with type detection', { type: 'text', feat: 1, kw: 'csv json convert excel', opts: ['types|Detect numbers & booleans|c|1', 'shape|Output|g|objects|objects=Array of objects,arrays=Array of arrays,keyed=Keyed by first column', 'ind|Indent|g|2|2=Pretty,0=Minified'], fn: function (s, o) {
    var d = u.csvObjects(s), f = o.types ? typed : function (x) { return x; };
    var out = o.shape === 'arrays' ? [d.head].concat(d.rows.map(function (r) { return r.map(f); })) : o.shape === 'keyed' ? d.objs.reduce(function (a, r) { var k = r[d.head[0]], c = {}; d.head.slice(1).forEach(function (hh) { c[hh] = f(r[hh]); }); a[k] = c; return a; }, {}) : d.objs.map(function (r) { var c = {}; d.head.forEach(function (hh) { c[hh] = f(r[hh]); }); return c; });
    return JSON.stringify(out, null, +o.ind);
  }, sample: CSV_SAMPLE, dl: 'data.json' });
  T('tsv-to-csv', 'TSV to CSV', 'Convert tab-separated values (e.g. copied from a spreadsheet) to CSV', { type: 'text', fn: function (s) { return u.csvStringify(u.csvParse(s, '\t')); } });
  T('csv-to-tsv', 'CSV to TSV', 'Convert CSV to tab-separated values for pasting into spreadsheets', { type: 'text', fn: function (s) { return u.csvParse(s).map(function (r) { return r.map(function (c) { return c.replace(/[\t\n\r]+/g, ' '); }).join('\t'); }).join('\n'); }, sample: CSV_SAMPLE });
  T('csv-delimiter-converter', 'CSV Delimiter Converter', 'Change CSV delimiters between comma, semicolon, tab and pipe', { type: 'text', opts: ['from|From|s|auto|auto=Auto-detect,comma=Comma,semi=Semicolon,tab=Tab,pipe=Pipe', 'to|To|s|semi|comma=Comma,semi=Semicolon,tab=Tab,pipe=Pipe'], fn: function (s, o) { return u.csvStringify(u.csvParse(s, o.from === 'auto' ? null : DELIM[o.from]), DELIM[o.to]); }, sample: CSV_SAMPLE });
  T('csv-validator', 'CSV Validator', 'Find rows with the wrong number of columns, empty headers and other CSV problems', { type: 'text', kw: 'csv lint check', fn: function (s) {
    var rows = u.csvParse(s), head = rows[0] || [], issues = [];
    head.forEach(function (x, i) { if (!x.trim()) issues.push(['Header', 'Column ' + (i + 1) + ' has no name']); });
    var dup = head.filter(function (x, i) { return head.indexOf(x) !== i; }); if (dup.length) issues.push(['Header', 'Duplicate column names: ' + dup.join(', ')]);
    rows.slice(1).forEach(function (r, i) { if (r.length === 1 && r[0] === '') return; if (r.length !== head.length) issues.push(['Row ' + (i + 2), r.length + ' fields, expected ' + head.length]); });
    if (/"[^"]*$/.test(s.split('\n').pop())) issues.push(['File', 'Possibly unclosed quote at the end']);
    return issues.length ? { note: issues.length + ' problem(s) found · delimiter “' + (rows.delim === '\t' ? 'tab' : rows.delim) + '”', head: ['Where', 'Problem'], table: issues } : { cards: [['✓ CSV looks valid', rows.length - 1 + ' data rows × ' + head.length + ' columns']] };
  }, sample: CSV_SAMPLE + '\nBroken,row' });
  T('csv-formatter', 'CSV to Table', 'Turn CSV into a Markdown table, aligned ASCII table or HTML table', { type: 'text', feat: 0, kw: 'csv markdown table ascii html pretty', opts: ['fmt|Format|g|md|md=Markdown,ascii=ASCII box,html=HTML,aligned=Aligned CSV'], fn: function (s, o) {
    var r = u.csvParse(s).filter(function (x) { return x.length > 1 || x[0]; }), n = Math.max.apply(null, r.map(function (x) { return x.length; }));
    r = r.map(function (x) { while (x.length < n) x.push(''); return x; });
    var w = []; for (var c = 0; c < n; c++) w[c] = Math.max.apply(null, r.map(function (x) { return Array.from(x[c]).length; }).concat(3));
    var pad = function (x, c) { return x + ' '.repeat(w[c] - Array.from(x).length); };
    if (o.fmt === 'html') return '<table>\n  <thead>\n    <tr>' + r[0].map(function (x) { return '<th>' + u.esc(x) + '</th>'; }).join('') + '</tr>\n  </thead>\n  <tbody>\n' + r.slice(1).map(function (x) { return '    <tr>' + x.map(function (y) { return '<td>' + u.esc(y) + '</td>'; }).join('') + '</tr>'; }).join('\n') + '\n  </tbody>\n</table>';
    if (o.fmt === 'ascii') { var line = '+' + w.map(function (x) { return '-'.repeat(x + 2); }).join('+') + '+'; return J([line, '| ' + r[0].map(pad).join(' | ') + ' |', line.replace(/-/g, '=')].concat(r.slice(1).map(function (x) { return '| ' + x.map(pad).join(' | ') + ' |'; }), [line])); }
    if (o.fmt === 'aligned') return J(r.map(function (x) { return x.map(function (y, c) { return pad(u.csvCell(y), c); }).join(', ').trimEnd(); }));
    return J(['| ' + r[0].map(pad).join(' | ') + ' |', '|' + w.map(function (x) { return ' ' + '-'.repeat(x) + ' '; }).join('|') + '|'].concat(r.slice(1).map(function (x) { return '| ' + x.map(pad).join(' | ') + ' |'; })));
  }, sample: CSV_SAMPLE });
  function sqlVal(x) { if (x == null || x === '') return 'NULL'; if (typeof x === 'number' || /^-?\d+(\.\d+)?$/.test(x) && !/^0\d/.test(x)) return String(x); if (typeof x === 'boolean') return x ? 'TRUE' : 'FALSE'; if (typeof x === 'object') x = JSON.stringify(x); return "'" + String(x).replace(/'/g, "''") + "'"; }
  function sqlType(vals) { if (vals.every(function (x) { return x === '' || x == null || /^-?\d+$/.test(x); })) return 'INTEGER'; if (vals.every(function (x) { return x === '' || x == null || /^-?\d*\.?\d+$/.test(x); })) return 'NUMERIC'; if (vals.every(function (x) { return x === '' || x == null || /^\d{4}-\d{2}-\d{2}$/.test(x); })) return 'DATE'; if (vals.every(function (x) { return x === '' || x == null || /^(true|false)$/i.test(x); })) return 'BOOLEAN'; return 'TEXT'; }
  function toSql(head, rows, o) {
    var t = o.table || 'my_table', q = function (c) { return '"' + c.replace(/"/g, '""') + '"'; }, out = [];
    if (o.create) out.push('CREATE TABLE ' + q(t) + ' (\n' + head.map(function (c, i) { return '  ' + q(c) + ' ' + sqlType(rows.map(function (r) { return r[i]; })); }).join(',\n') + '\n);\n');
    var vals = rows.map(function (r) { return '(' + head.map(function (_, i) { return sqlVal(r[i]); }).join(', ') + ')'; });
    var n = +o.batch || 500; for (var i = 0; i < vals.length; i += n) out.push('INSERT INTO ' + q(t) + ' (' + head.map(q).join(', ') + ') VALUES\n  ' + vals.slice(i, i + n).join(',\n  ') + ';');
    return J(out);
  }
  T('csv-to-sql', 'CSV to SQL', 'Generate CREATE TABLE and INSERT statements from CSV', { type: 'text', kw: 'csv sql insert import database', opts: ['table|Table name|t|people', 'create|Include CREATE TABLE|c|1', 'batch|Rows per INSERT|n|500|1,5000,1'], fn: function (s, o) { var d = u.csvObjects(s); return toSql(d.head, d.rows, o); }, sample: CSV_SAMPLE, dl: 'data.sql' });
  T('json-to-sql', 'JSON to SQL', 'Generate CREATE TABLE and INSERT statements from a JSON array', { type: 'text', kw: 'json sql insert database', opts: ['table|Table name|t|items', 'create|Include CREATE TABLE|c|1', 'batch|Rows per INSERT|n|500|1,5000,1'], fn: function (s, o) { var rows = toCsvRows(parseJSON(s)); return toSql(rows[0], rows.slice(1).map(function (r) { return r.map(String); }), o); }, sample: '[{"id":1,"name":"Ada","active":true},{"id":2,"name":"Grace","active":false}]', dl: 'data.sql' });

  /* ---------- CSV operations */
  function csvOp(slug, name, desc, opts, fn, extra) { T(slug, name, desc, Object.assign({ type: 'text', opts: opts, fn: function (s, o) { var rows = u.csvParse(s).filter(function (r) { return r.length > 1 || r[0] !== ''; }); var d = rows.delim; var r = fn(rows, o); return typeof r === 'string' || (r && !Array.isArray(r)) ? r : u.csvStringify(r, d === '\t' ? '\t' : d); }, sample: CSV_SAMPLE, dl: 'output.csv' }, extra || {})); }
  function colIdx(head, name) { if (name === '' || name == null) return 0; var i = head.indexOf(name); if (i < 0 && /^\d+$/.test(name)) i = +name - 1; if (i < 0) i = head.map(function (x) { return x.toLowerCase(); }).indexOf(String(name).toLowerCase()); if (i < 0) throw new Error('No column named “' + name + '”. Columns: ' + head.join(', ')); return i; }
  csvOp('csv-cleaner', 'CSV Cleaner', 'Trim cells, drop empty rows and columns, fix headers and remove duplicates', ['trim|Trim cells|c|1', 'empty|Remove empty rows|c|1', 'ecol|Remove empty columns|c|1', 'dupe|Remove duplicate rows|c|0', 'hdr|Tidy headers|s|keep|keep=Keep,snake=snake_case,lower=lower case,title=Title Case'], function (rows, o) {
    if (o.trim) rows = rows.map(function (r) { return r.map(function (c) { return c.trim().replace(/\s+/g, ' '); }); });
    if (o.empty) rows = rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
    if (o.ecol && rows.length) { var keep = rows[0].map(function (_, i) { return rows.slice(1).some(function (r) { return (r[i] || '') !== ''; }) || rows[0][i]; }); rows = rows.map(function (r) { return r.filter(function (_, i) { return keep[i]; }); }); }
    if (o.dupe) { var seen = new Set(); rows = rows.filter(function (r) { var k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; }); }
    if (o.hdr !== 'keep' && rows[0]) rows[0] = rows[0].map(function (c) { var w = u.words(c); return o.hdr === 'snake' ? w.join('_').toLowerCase() : o.hdr === 'lower' ? c.toLowerCase() : u.title(c); });
    return rows;
  }, { feat: 1, kw: 'clean csv tidy normalize' });
  csvOp('csv-duplicates', 'CSV Duplicate Finder', 'Find or remove duplicate rows, optionally by key columns', ['cols|Compare columns (comma list, blank = whole row)|t|', 'mode|Action|g|remove|remove=Remove duplicates,show=Show duplicates only', 'ci|Ignore case|c|1'], function (rows, o) {
    var head = rows[0], idx = o.cols ? o.cols.split(',').map(function (c) { return colIdx(head, c.trim()); }) : null, seen = {}, out = [head], dupes = [head];
    rows.slice(1).forEach(function (r) { var k = JSON.stringify(idx ? idx.map(function (i) { return r[i]; }) : r); if (o.ci) k = k.toLowerCase(); if (seen[k]) dupes.push(r); else { seen[k] = 1; out.push(r); } });
    return o.mode === 'show' ? dupes : out;
  });
  csvOp('csv-missing', 'CSV Missing Values', 'Report empty cells per column, then fill or drop them', ['mode|Action|g|report|report=Report,fill=Fill blanks,drop=Drop rows with blanks', 'fill|Fill with|t|N/A|mode=fill'], function (rows, o) {
    var head = rows[0], data = rows.slice(1), isE = function (c) { return c == null || String(c).trim() === '' || /^(null|na|n\/a|nan|-)$/i.test(String(c).trim()); };
    if (o.mode === 'report') return { head: ['Column', 'Missing', '% missing'], table: head.map(function (c, i) { var m = data.filter(function (r) { return isE(r[i]); }).length; return [c, m, (m / Math.max(1, data.length) * 100).toFixed(1) + '%']; }), note: data.length + ' rows checked' };
    if (o.mode === 'drop') return [head].concat(data.filter(function (r) { return head.every(function (_, i) { return !isE(r[i]); }); }));
    return [head].concat(data.map(function (r) { return head.map(function (_, i) { return isE(r[i]) ? o.fill : r[i]; }); }));
  });
  csvOp('csv-split-column', 'CSV Split Column', 'Split one column into several using a delimiter', ['col|Column name or number|t|name', 'sep|Split on|t| ', 'names|New column names (comma list)|t|first_name,last_name', 'keep|Keep original column|c|0'], function (rows, o) {
    var i = colIdx(rows[0], o.col), names = o.names.split(',').map(function (x) { return x.trim(); }).filter(Boolean), n = names.length || Math.max.apply(null, rows.slice(1).map(function (r) { return (r[i] || '').split(o.sep).length; }));
    if (!names.length) names = Array.from({ length: n }, function (_, k) { return rows[0][i] + '_' + (k + 1); });
    return rows.map(function (r, ri) { var parts = ri === 0 ? names : (function () { var p = (r[i] || '').split(o.sep); if (p.length > n) p = p.slice(0, n - 1).concat(p.slice(n - 1).join(o.sep)); while (p.length < n) p.push(''); return p; })(); var base = r.slice(); if (!o.keep) base.splice(i, 1); base.splice(o.keep ? i + 1 : i, 0, ...parts); return base; });
  });
  csvOp('csv-merge-columns', 'CSV Merge Columns', 'Combine two or more columns into one with a separator', ['cols|Columns to merge (comma list)|t|name,city', 'sep|Separator|t| — ', 'name|New column name|t|name_city', 'keep|Keep original columns|c|0'], function (rows, o) {
    var idx = o.cols.split(',').map(function (c) { return colIdx(rows[0], c.trim()); });
    return rows.map(function (r, ri) { var v = ri === 0 ? o.name : idx.map(function (i) { return r[i] || ''; }).filter(Boolean).join(o.sep); var base = o.keep ? r.slice() : r.filter(function (_, i) { return idx.indexOf(i) < 0; }); base.push(v); return base; });
  });
  csvOp('csv-sort-filter', 'CSV Sort & Filter', 'Sort rows by any column and keep rows that match a filter', ['sort|Sort by column|t|age', 'dir|Order|g|asc|asc=Ascending,desc=Descending', 'fcol|Filter column (blank = any)|t|', 'fop|Filter|s|contains|contains=contains,eq=equals,neq=does not equal,gt=>,lt=<,empty=is empty,nempty=is not empty', 'fval|Filter value|t|'], function (rows, o) {
    var head = rows[0], data = rows.slice(1), fi = o.fcol ? colIdx(head, o.fcol) : -1;
    if (o.fval !== '' || /empty/.test(o.fop)) data = data.filter(function (r) { var cells = fi >= 0 ? [r[fi] || ''] : r; return cells.some(function (c) { var a = String(c).toLowerCase(), b = o.fval.toLowerCase(); switch (o.fop) { case 'contains': return a.indexOf(b) >= 0; case 'eq': return a === b; case 'neq': return a !== b; case 'gt': return u.parseNum(c) > u.parseNum(o.fval); case 'lt': return u.parseNum(c) < u.parseNum(o.fval); case 'empty': return !a.trim(); case 'nempty': return !!a.trim(); } }); });
    if (o.sort) { var si = colIdx(head, o.sort), coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }); data.sort(function (a, b) { var x = a[si] || '', y = b[si] || '', nx = u.parseNum(x), ny = u.parseNum(y); var c = !isNaN(nx) && !isNaN(ny) ? nx - ny : coll.compare(x, y); return o.dir === 'desc' ? -c : c; }); }
    return [head].concat(data);
  });

  /* ---------- CSV analysis */
  function colStats(head, data) {
    return head.map(function (c, i) {
      var vals = data.map(function (r) { return r[i] == null ? '' : r[i]; }), filled = vals.filter(function (v) { return String(v).trim() !== ''; }), nums = filled.map(u.parseNum).filter(function (n) { return !isNaN(n); });
      var type = !filled.length ? 'empty' : nums.length === filled.length ? 'number' : filled.every(function (v) { return !isNaN(Date.parse(v)) && /\d{4}|\d{1,2}[\/.-]\d{1,2}/.test(v); }) ? 'date' : filled.every(function (v) { return /^(true|false|yes|no|0|1)$/i.test(v); }) ? 'boolean' : 'text';
      var uniq = new Set(filled).size, mean = nums.length ? nums.reduce(function (a, b) { return a + b; }, 0) / nums.length : null;
      var freq = {}; filled.forEach(function (v) { freq[v] = (freq[v] || 0) + 1; }); var top = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; })[0];
      return [c, type, filled.length, vals.length - filled.length, uniq, type === 'number' ? u.fmt(Math.min.apply(null, nums), 4) : '', type === 'number' ? u.fmt(Math.max.apply(null, nums), 4) : '', type === 'number' ? u.fmt(mean, 4) : '', top != null ? top + ' (' + freq[top] + '×)' : ''];
    });
  }
  T('csv-analyzer', 'CSV Analyzer', 'Profile a CSV: column types, blanks, unique values, min, max and mean', { type: 'text', feat: 1, kw: 'csv profile summary statistics columns', fn: function (s) { var d = u.csvObjects(s); return { note: d.rows.length + ' rows × ' + d.head.length + ' columns', head: ['Column', 'Type', 'Filled', 'Empty', 'Unique', 'Min', 'Max', 'Mean', 'Most common'], table: colStats(d.head, d.rows) }; }, sample: CSV_SAMPLE });
  T('csv-studio', 'CSV Studio', 'Open, edit, sort, filter and export CSV files in a spreadsheet-style grid', { type: 'custom', feat: 1, kw: 'csv editor spreadsheet excel viewer', mount: function (el) {
    var data = u.csvParse(u.store.get('csv-studio', CSV_SAMPLE)), sortCol = -1, sortDir = 1, q = '';
    var file = h('input', { type: 'file', accept: '.csv,.tsv,.txt,text/csv', hidden: true, onchange: function () { var f = file.files[0]; if (f) u.readText(f).then(function (t) { data = u.csvParse(t).filter(function (r) { return r.length > 1 || r[0]; }); save(); draw(); }); } });
    var filter = h('input', { type: 'search', class: 'dt-filter', placeholder: 'Filter rows…', oninput: u.debounce(function () { q = filter.value.toLowerCase(); draw(); }, 120) });
    var info = h('span', { class: 'dt-muted' }), wrap = h('div', { class: 'dt-table-w', style: { maxHeight: '640px' } });
    function save() { u.store.set('csv-studio', u.csvStringify(data)); }
    function draw() {
      var head = data[0] || [], rows = data.slice(1).map(function (r, i) { return [r, i + 1]; });
      if (q) rows = rows.filter(function (x) { return x[0].join(' ').toLowerCase().indexOf(q) >= 0; });
      if (sortCol >= 0) { var coll = new Intl.Collator(undefined, { numeric: true }); rows.sort(function (a, b) { return coll.compare(a[0][sortCol] || '', b[0][sortCol] || '') * sortDir; }); }
      var t = h('table', { class: 'dt-table' }), tr = h('tr', null, h('th', { style: { width: '40px' } }, '#'));
      head.forEach(function (c, ci) { tr.appendChild(h('th', null, h('div', { style: { display: 'flex', gap: '4px', alignItems: 'center' } }, h('span', { contenteditable: 'true', spellcheck: 'false', style: { outline: 'none', minWidth: '30px' }, onblur: function () { data[0][ci] = this.textContent; save(); } }, c), h('button', { type: 'button', class: 'dt-ibtn sm', title: 'Sort', onclick: function () { sortDir = sortCol === ci ? -sortDir : 1; sortCol = ci; draw(); } }, sortCol === ci ? (sortDir > 0 ? '▲' : '▼') : '↕'), h('button', { type: 'button', class: 'dt-ibtn sm', title: 'Delete column', onclick: function () { if (!confirm('Delete column “' + c + '”?')) return; data.forEach(function (r) { r.splice(ci, 1); }); save(); draw(); } }, '×')))); });
      t.appendChild(h('thead', null, tr));
      var tb = h('tbody');
      rows.slice(0, 3000).forEach(function (x) { var r = x[0], ri = x[1]; tb.appendChild(h('tr', null, h('td', { class: 'dt-muted' }, h('button', { type: 'button', class: 'dt-ibtn sm', title: 'Delete row', onclick: function () { data.splice(ri, 1); save(); draw(); } }, '×'), ri), head.map(function (_, ci) { return h('td', { contenteditable: 'true', spellcheck: 'false', onblur: function () { while (data[ri].length <= ci) data[ri].push(''); data[ri][ci] = this.textContent; save(); } }, r[ci] == null ? '' : r[ci]); }))); });
      t.appendChild(tb); wrap.innerHTML = ''; wrap.appendChild(t);
      info.textContent = (data.length - 1) + ' rows × ' + head.length + ' columns' + (q ? ' · ' + rows.length + ' shown' : '') + (rows.length > 3000 ? ' · first 3000 displayed' : '');
    }
    var ex = function (fmt) { var d = data; if (fmt === 'json') { var hh = d[0]; u.dl(JSON.stringify(d.slice(1).map(function (r) { var o = {}; hh.forEach(function (k, i) { o[k] = typed(r[i] == null ? '' : r[i]); }); return o; }), null, 2), 'data.json', 'application/json'); } else u.dl(u.csvStringify(d, fmt === 'tsv' ? '\t' : ','), 'data.' + fmt, 'text/csv'); };
    u.add(el, [file, h('div', { class: 'dt-row', style: { marginBottom: '12px' } }, ui.btn('Open CSV', function () { file.click(); }, 'primary', 'folder-open'), ui.btn('Add row', function () { data.push((data[0] || ['']).map(function () { return ''; })); save(); draw(); wrap.scrollTop = 1e9; }, '', 'plus'), ui.btn('Add column', function () { var n = prompt('Column name', 'new_column'); if (n == null) return; data.forEach(function (r, i) { r.push(i ? '' : n); }); save(); draw(); }, '', 'plus'), filter, h('span', { style: { flex: 1 } }), ui.btn('CSV', function () { ex('csv'); }, 'sm', 'download'), ui.btn('TSV', function () { ex('tsv'); }, 'sm', 'download'), ui.btn('JSON', function () { ex('json'); }, 'sm', 'download'), ui.btn('New', function () { if (confirm('Start a new empty sheet?')) { data = [['column_1', 'column_2', 'column_3'], ['', '', '']]; save(); draw(); } }, 'ghost sm')), info, wrap, h('p', { class: 'dt-note' }, 'Click any cell to edit. Changes are kept in this browser until you open another file.')]);
    var pend = DT.takeFiles(); if (pend && pend[0]) u.readText(pend[0]).then(function (t) { data = u.csvParse(t).filter(function (r) { return r.length > 1 || r[0]; }); save(); draw(); }); else draw();
    filter.style.maxWidth = '240px';
  } });
  T('csv-chart', 'CSV to Chart', 'Make bar, line, area or pie charts from CSV and download them as PNG', { type: 'custom', feat: 1, kw: 'chart graph plot csv visualize', mount: function (el) {
    var vals = { x: '', y: '', kind: 'bar', agg: 'sum', title: '' }, raw = u.store.get('csv-chart', 'month,visitors,signups\nJan,1200,80\nFeb,1650,96\nMar,2100,150\nApr,1900,140\nMay,2600,210\nJun,3100,260');
    var ta = ui.ta({ rows: 8, value: raw }), cv = h('canvas', { class: 'dt-cv', style: { background: 'var(--card)' } }), side = h('div');
    function build() {
      var d = u.csvObjects(ta.value); if (!d.head.length) return;
      if (d.head.indexOf(vals.x) < 0) vals.x = d.head[0]; if (d.head.indexOf(vals.y) < 0) vals.y = d.head.filter(function (c) { return c !== vals.x; })[0] || d.head[0];
      side.innerHTML = '';
      side.appendChild(ui.opts([{ key: 'x', label: 'Labels (X)', type: 's', options: d.head }, { key: 'y', label: 'Values (Y)', type: 's', options: d.head.concat(['(count rows)']) }, 'kind|Chart|g|bar|bar=Bar,hbar=Horizontal,line=Line,area=Area,pie=Pie,donut=Donut', 'agg|Combine duplicate labels|s|sum|sum=Sum,avg=Average,max=Max,min=Min,count=Count', 'title|Title|t|'], vals, function () { draw(); }));
      draw();
    }
    var PAL = ['#4B55DB', '#E0607E', '#2FA36B', '#E8A33D', '#7C5CD6', '#2B9AC4', '#D0603A', '#8A8F3C', '#B45BB0', '#4E7D8C'];
    function draw() {
      u.store.set('csv-chart', ta.value);
      var d = u.csvObjects(ta.value), groups = {}, order = [];
      d.objs.forEach(function (r) { var k = r[vals.x]; if (!(k in groups)) { groups[k] = []; order.push(k); } groups[k].push(vals.y === '(count rows)' ? 1 : u.parseNum(r[vals.y])); });
      var pts = order.slice(0, 60).map(function (k) { var a = groups[k].filter(function (n) { return !isNaN(n); }); var v = vals.agg === 'avg' ? a.reduce(function (x, y) { return x + y; }, 0) / (a.length || 1) : vals.agg === 'max' ? Math.max.apply(null, a) : vals.agg === 'min' ? Math.min.apply(null, a) : vals.agg === 'count' ? groups[k].length : a.reduce(function (x, y) { return x + y; }, 0); return [k, isFinite(v) ? v : 0]; });
      var W = 1000, H = 560, S = 2, dark = document.documentElement.classList.contains('dark');
      cv.width = W * S; cv.height = H * S; var x = cv.getContext('2d'); x.scale(S, S);
      var ink = dark ? '#ddd' : '#1f1f1f', mute = dark ? '#888' : '#777', grid = dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)';
      x.fillStyle = dark ? '#1a1a1a' : '#fff'; x.fillRect(0, 0, W, H);
      x.fillStyle = ink; x.font = '600 20px "Inter Tight", system-ui, sans-serif'; x.fillText(vals.title || (vals.y + ' by ' + vals.x), 28, 40);
      if (!pts.length) return;
      if (vals.kind === 'pie' || vals.kind === 'donut') {
        var tot = pts.reduce(function (a, p) { return a + Math.max(0, p[1]); }, 0) || 1, a0 = -Math.PI / 2, cx = 330, cy = 300, R = 200;
        pts.forEach(function (p, i) { var a1 = a0 + Math.max(0, p[1]) / tot * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a0, a1); x.closePath(); x.fillStyle = PAL[i % PAL.length]; x.fill(); x.strokeStyle = dark ? '#1a1a1a' : '#fff'; x.lineWidth = 2; x.stroke(); a0 = a1; });
        if (vals.kind === 'donut') { x.beginPath(); x.arc(cx, cy, R * 0.55, 0, 7); x.fillStyle = dark ? '#1a1a1a' : '#fff'; x.fill(); x.fillStyle = ink; x.font = '600 26px "Inter Tight", sans-serif'; x.textAlign = 'center'; x.fillText(u.fmt(tot, 2), cx, cy + 8); x.textAlign = 'left'; }
        x.font = '14px "Inter Tight", sans-serif'; pts.slice(0, 16).forEach(function (p, i) { var y = 110 + i * 26; x.fillStyle = PAL[i % PAL.length]; x.fillRect(600, y - 11, 14, 14); x.fillStyle = ink; x.fillText(String(p[0]).slice(0, 26) + '  ' + u.fmt(p[1], 2) + '  (' + (Math.max(0, p[1]) / tot * 100).toFixed(1) + '%)', 622, y); });
        return;
      }
      var hz = vals.kind === 'hbar', L0 = hz ? 160 : 70, T0 = 70, R0 = 30, B0 = hz ? 40 : 80, pw = W - L0 - R0, ph = H - T0 - B0;
      var max = Math.max.apply(null, pts.map(function (p) { return p[1]; }).concat(0)), min = Math.min.apply(null, pts.map(function (p) { return p[1]; }).concat(0));
      var step = niceStep((max - min) / 5), top = Math.ceil(max / step) * step, bot = Math.floor(min / step) * step, span = (top - bot) || 1;
      x.font = '12px "DM Mono", monospace'; x.strokeStyle = grid; x.fillStyle = mute; x.lineWidth = 1;
      for (var v = bot; v <= top + 1e-9; v += step) { if (hz) { var gx = L0 + (v - bot) / span * pw; x.beginPath(); x.moveTo(gx, T0); x.lineTo(gx, T0 + ph); x.stroke(); x.textAlign = 'center'; x.fillText(short(v), gx, T0 + ph + 20); } else { var gy = T0 + ph - (v - bot) / span * ph; x.beginPath(); x.moveTo(L0, gy); x.lineTo(L0 + pw, gy); x.stroke(); x.textAlign = 'right'; x.fillText(short(v), L0 - 10, gy + 4); } }
      x.textAlign = 'left';
      var n = pts.length, band = (hz ? ph : pw) / n;
      if (vals.kind === 'bar' || hz) {
        pts.forEach(function (p, i) { x.fillStyle = PAL[0]; var bw = band * 0.68, off = band * 0.16; if (hz) { var y0 = T0 + i * band + off, w = (p[1] - Math.max(bot, 0)) / span * pw; x.fillRect(L0 + (Math.max(bot, 0) - bot) / span * pw, y0, w, bw); x.fillStyle = ink; x.textAlign = 'right'; x.fillText(String(p[0]).slice(0, 20), L0 - 10, y0 + bw / 2 + 4); x.textAlign = 'left'; } else { var zero = T0 + ph - (Math.max(bot, 0) - bot) / span * ph, yv = T0 + ph - (p[1] - bot) / span * ph; x.fillRect(L0 + i * band + off, Math.min(zero, yv), bw, Math.abs(zero - yv)); } });
      } else {
        var P = pts.map(function (p, i) { return [L0 + i * band + band / 2, T0 + ph - (p[1] - bot) / span * ph]; });
        if (vals.kind === 'area') { x.beginPath(); x.moveTo(P[0][0], T0 + ph); P.forEach(function (q) { x.lineTo(q[0], q[1]); }); x.lineTo(P[P.length - 1][0], T0 + ph); x.closePath(); x.fillStyle = 'rgba(75,85,219,.18)'; x.fill(); }
        x.beginPath(); P.forEach(function (q, i) { i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.strokeStyle = PAL[0]; x.lineWidth = 2.5; x.stroke();
        P.forEach(function (q) { x.beginPath(); x.arc(q[0], q[1], 3.5, 0, 7); x.fillStyle = PAL[0]; x.fill(); });
      }
      if (!hz) { x.fillStyle = mute; x.textAlign = 'center'; var every = Math.ceil(n / 20); pts.forEach(function (p, i) { if (i % every) return; x.save(); x.translate(L0 + i * band + band / 2, T0 + ph + 16); if (n > 10) { x.rotate(-0.6); x.textAlign = 'right'; } x.fillText(String(p[0]).slice(0, 14), 0, 4); x.restore(); }); x.textAlign = 'left'; }
    }
    function niceStep(r) { if (!r) return 1; var p = Math.pow(10, Math.floor(Math.log10(r))), f = r / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
    function short(v) { var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : a >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : u.fmt(v, 2); }
    ta.addEventListener('input', u.debounce(build, 300));
    var file = h('input', { type: 'file', accept: '.csv,.tsv,.txt', hidden: true, onchange: function () { if (file.files[0]) u.readText(file.files[0]).then(function (t) { ta.value = t; build(); }); } });
    u.add(el, [file, h('div', { class: 'dt-split3' }, h('div', { class: 'dt-side-panel' }, side, h('div', { class: 'dt-actions' }, ui.btn('Download PNG', function () { u.toBlob(cv).then(function (b) { u.dl(b, 'chart.png'); }); }, 'primary', 'download'), ui.btn('Open CSV', function () { file.click(); }, '', 'folder-open'))), h('div', null, h('div', { class: 'dt-preview', style: { background: 'none', padding: 0 } }, cv), h('div', { class: 'dt-pane', style: { marginTop: '12px' } }, h('div', { class: 'dt-pane-h' }, h('span', { class: 'dt-pane-t' }, 'CSV data')), ta)))]);
    var pend = DT.takeFiles(); if (pend && pend[0]) u.readText(pend[0]).then(function (t) { ta.value = t; build(); }); else build();
  } });

  /* ---------- statistics */
  function nums(s) { return (s.match(/-?\d*\.?\d+(?:[eE][+-]?\d+)?/g) || []).map(Number); }
  function pctl(sorted, p) { if (!sorted.length) return NaN; var i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }
  function describe(a) {
    var n = a.length, s = a.slice().sort(function (x, y) { return x - y; }), sum = a.reduce(function (x, y) { return x + y; }, 0), mean = sum / n;
    var ss = a.reduce(function (x, y) { return x + (y - mean) * (y - mean); }, 0), vp = ss / n, vs = n > 1 ? ss / (n - 1) : NaN;
    var f = {}; a.forEach(function (v) { f[v] = (f[v] || 0) + 1; }); var mx = Math.max.apply(null, Object.values(f)), modes = Object.keys(f).filter(function (k) { return f[k] === mx; });
    var sd = Math.sqrt(vp), skew = sd ? a.reduce(function (x, y) { return x + Math.pow((y - mean) / sd, 3); }, 0) / n : NaN, kurt = sd ? a.reduce(function (x, y) { return x + Math.pow((y - mean) / sd, 4); }, 0) / n - 3 : NaN;
    return { n: n, s: s, sum: sum, mean: mean, median: pctl(s, 0.5), modes: mx > 1 ? modes.slice(0, 10).join(', ') : 'none', min: s[0], max: s[n - 1], vp: vp, vs: vs, sdp: sd, sds: Math.sqrt(vs), q1: pctl(s, 0.25), q3: pctl(s, 0.75), skew: skew, kurt: kurt, gm: a.every(function (v) { return v > 0; }) ? Math.exp(a.reduce(function (x, y) { return x + Math.log(y); }, 0) / n) : NaN, hm: a.every(function (v) { return v > 0; }) ? n / a.reduce(function (x, y) { return x + 1 / y; }, 0) : NaN };
  }
  T('statistics-calculator', 'Statistics Calculator', 'Mean, median, mode, standard deviation, quartiles and more from a list of numbers', { type: 'text', cat: 'data', feat: 1, kw: 'mean median mode variance quartile descriptive', in: 'Numbers (any separator)', fn: function (s) {
    var a = nums(s); if (!a.length) return '';
    var d = describe(a), f = function (v) { return u.fmt(v, 6); };
    return { cards: [['Mean', f(d.mean)], ['Median', f(d.median)], ['Mode', d.modes], ['Std. deviation (sample)', f(d.sds)], ['Count', d.n], ['Sum', f(d.sum)], ['Min', f(d.min)], ['Max', f(d.max)], ['Range', f(d.max - d.min)], ['Variance (sample)', f(d.vs)], ['Variance (population)', f(d.vp)], ['Std. dev. (population)', f(d.sdp)], ['Q1', f(d.q1)], ['Q3', f(d.q3)], ['IQR', f(d.q3 - d.q1)], ['Skewness', f(d.skew)], ['Excess kurtosis', f(d.kurt)], ['Geometric mean', f(d.gm)], ['Harmonic mean', f(d.hm)], ['Std. error of mean', f(d.sds / Math.sqrt(d.n))]] };
  }, sample: '12, 15, 15, 18, 21, 22, 22, 22, 25, 30, 41', stats: false });
  T('standard-deviation', 'Standard Deviation Calculator', 'Sample and population standard deviation with the working shown', { type: 'text', kw: 'stdev variance sigma', in: 'Numbers', fn: function (s) {
    var a = nums(s); if (a.length < 2) return { note: 'Enter at least two numbers.' }; var d = describe(a);
    return { cards: [['Sample std. deviation (s)', u.fmt(d.sds, 6)], ['Population std. deviation (σ)', u.fmt(d.sdp, 6)], ['Mean', u.fmt(d.mean, 6)], ['Sample variance', u.fmt(d.vs, 6)], ['Population variance', u.fmt(d.vp, 6)], ['Count', d.n]],
      head: ['x', 'x − mean', '(x − mean)²'], table: a.slice(0, 500).map(function (v) { return [v, u.fmt(v - d.mean, 4), u.fmt(Math.pow(v - d.mean, 2), 4)]; }) };
  }, sample: '2 4 4 4 5 5 7 9', stats: false });
  T('percentile-calculator', 'Percentile Calculator', 'Find any percentile of a dataset, or the percentile rank of a value', { type: 'text', in: 'Numbers', opts: ['p|Percentile (0–100)|n|90|0,100,0.1', 'v|Percentile rank of value (optional)|t|'], fn: function (s, o) {
    var a = nums(s); if (!a.length) return ''; var sorted = a.slice().sort(function (x, y) { return x - y; });
    var res = [['P' + o.p, u.fmt(pctl(sorted, (+o.p || 0) / 100), 6)], ['P25', u.fmt(pctl(sorted, 0.25), 6)], ['P50 (median)', u.fmt(pctl(sorted, 0.5), 6)], ['P75', u.fmt(pctl(sorted, 0.75), 6)], ['P95', u.fmt(pctl(sorted, 0.95), 6)], ['P99', u.fmt(pctl(sorted, 0.99), 6)]];
    if (o.v !== '') { var v = +o.v, below = sorted.filter(function (x) { return x < v; }).length, eq = sorted.filter(function (x) { return x === v; }).length; res.push(['Rank of ' + v, u.fmt((below + 0.5 * eq) / sorted.length * 100, 2) + 'th percentile']); }
    return { cards: res };
  }, sample: '42 55 61 63 70 72 75 78 81 85 88 90 94 97', stats: false });

  /* ---------- mock data */
  var FN = 'Aarav Aditi Alex Amara Ana Arjun Ava Ben Carlos Chen Chloe Daniel Diego Elena Emma Ethan Fatima Grace Hana Hiro Ines Isaac Ivy Jack Jamal Julia Kai Kavya Leo Liam Lina Lucas Maya Mei Mia Mohammed Nadia Noah Nora Olivia Omar Priya Rahul Rosa Ryan Sara Sofia Tariq Theo Uma Victor Wei Yara Yusuf Zara Zoe'.split(' ');
  var LN = 'Abbott Ahmed Andersen Bauer Becker Brown Castillo Chen Costa Das Dubois Evans Fischer Garcia Gupta Haddad Hansen Ito Ivanov Jensen Johnson Kaur Kim Kowalski Kumar Larsen Lee Lopez Martin Meyer Moreau Mueller Nakamura Nguyen Novak Okafor Olsen Patel Perez Rossi Sato Schmidt Silva Singh Smith Suzuki Tanaka Taylor Torres Wagner Walker Wang Williams Yamamoto Zhang'.split(' ');
  var CITY = 'Amsterdam,Austin,Bangalore,Barcelona,Berlin,Bogotá,Boston,Cairo,Cape Town,Chicago,Copenhagen,Delhi,Dubai,Dublin,Helsinki,Hong Kong,Istanbul,Jakarta,Lagos,Lisbon,London,Los Angeles,Madrid,Melbourne,Mexico City,Milan,Montreal,Mumbai,Nairobi,New York,Oslo,Paris,Prague,Seoul,Singapore,Stockholm,Sydney,Tokyo,Toronto,Vienna,Warsaw,Zurich'.split(',');
  var COUNTRY = 'Australia,Brazil,Canada,Denmark,Egypt,Finland,France,Germany,India,Indonesia,Ireland,Italy,Japan,Kenya,Mexico,Netherlands,Nigeria,Norway,Poland,Portugal,Singapore,South Africa,South Korea,Spain,Sweden,Switzerland,Turkey,United Kingdom,United States'.split(',');
  var CO1 = 'Blue Bright Cloud Data Delta Echo Green Hyper Iron Lumen Matrix Nova Orbit Pixel Quantum Red Silver Solar Spark Summit True Vertex Wave Zen'.split(' '), CO2 = 'Labs Systems Works Dynamics Logic Soft Networks Analytics Ventures Studio Partners Foods Health Energy Robotics Media Finance'.split(' ');
  var STREET = 'Maple Oak Pine Cedar Elm Lake Hill River Park Sunset Main High Church Station Mill Bridge Garden Rose'.split(' '), ST = 'Street Avenue Road Lane Drive Way Boulevard Court Place'.split(' ');
  var JOB = 'Software Engineer,Product Manager,Designer,Data Analyst,Marketing Lead,Accountant,Nurse,Teacher,Sales Manager,Support Specialist,DevOps Engineer,Researcher,Architect,Consultant,Writer'.split(',');
  var DEPT = 'Engineering,Sales,Marketing,Finance,Support,Operations,Design,HR,Legal,Research'.split(',');
  var FIELDS = { id: function (i) { return i + 1; }, uuid: function () { return u.uuid(); }, first_name: function () { return u.pick(FN); }, last_name: function () { return u.pick(LN); }, full_name: function () { return u.pick(FN) + ' ' + u.pick(LN); }, email: function (i, r) { return ((r.first_name || u.pick(FN)) + '.' + (r.last_name || u.pick(LN))).toLowerCase().normalize('NFD').replace(/[^\w.]/g, '') + (u.rand(90) + 10) + '@' + u.pick(['example.com', 'mail.test', 'demo.org', 'sample.net']); }, phone: function () { return '+1-' + u.randInt(200, 989) + '-' + u.randInt(200, 999) + '-' + u.pad(u.rand(10000), 4); }, username: function (i, r) { return ((r.first_name || u.pick(FN)).toLowerCase() + '_' + u.rand(1000)).normalize('NFD').replace(/[^\w]/g, ''); }, password: function () { return u.randBytes(9).reduce(function (a, b) { return a + 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%'[b % 62]; }, ''); },
    company: function () { return u.pick(CO1) + ' ' + u.pick(CO2); }, job_title: function () { return u.pick(JOB); }, department: function () { return u.pick(DEPT); }, street: function () { return u.randInt(1, 999) + ' ' + u.pick(STREET) + ' ' + u.pick(ST); }, city: function () { return u.pick(CITY); }, country: function () { return u.pick(COUNTRY); }, zip: function () { return u.pad(u.rand(100000), 5); }, latitude: function () { return +(Math.random() * 180 - 90).toFixed(5); }, longitude: function () { return +(Math.random() * 360 - 180).toFixed(5); },
    age: function () { return u.randInt(18, 85); }, date: function () { return new Date(Date.now() - u.rand(3 * 365 * 864e5)).toISOString().slice(0, 10); }, datetime: function () { return new Date(Date.now() - u.rand(365 * 864e5)).toISOString(); }, price: function () { return +(Math.random() * 500 + 1).toFixed(2); }, quantity: function () { return u.randInt(1, 50); }, rating: function () { return +(Math.random() * 4 + 1).toFixed(1); }, boolean: function () { return u.rand(2) === 1; }, status: function () { return u.pick(['active', 'pending', 'inactive', 'banned']); }, color: function () { return '#' + u.hex(u.randBytes(3)); }, ip: function () { return [u.randInt(1, 223), u.rand(256), u.rand(256), u.randInt(1, 254)].join('.'); }, url: function () { return 'https://' + u.pick(CO1).toLowerCase() + u.pick(CO2).toLowerCase() + '.example/' + u.pick(['about', 'shop', 'blog', 'pricing']); }, sentence: function () { return u.pick(['Fast and reliable.', 'Works offline.', 'Loved by teams.', 'Privacy first.', 'Ships next week.', 'Needs review.', 'Great value for money.']); }, iban: function () { return 'DE' + u.pad(u.rand(100), 2) + ' ' + Array.from({ length: 4 }, function () { return u.pad(u.rand(10000), 4); }).join(' ') + ' ' + u.pad(u.rand(100), 2); }, credit_card: function () { return '4' + Array.from({ length: 15 }, function () { return u.rand(10); }).join(''); } };
  function mockRows(o) { var fields = o.fields.split(',').map(function (f) { return f.trim(); }).filter(function (f) { return FIELDS[f]; }); var rows = []; for (var i = 0; i < Math.min(10000, +o.n || 10); i++) { var r = {}; fields.forEach(function (f) { r[f] = FIELDS[f](i, r); }); rows.push(r); } return { fields: fields, rows: rows }; }
  var FIELD_HINT = 'Available: ' + Object.keys(FIELDS).join(', ');
  T('mock-data-generator', 'Mock Data Generator', 'Generate realistic fake people, companies, addresses and more as CSV, JSON or SQL', { type: 'gen', feat: 1, kw: 'fake data test seed faker dummy', opts: ['n|Rows|n|20|1,10000,1', 'fields|Fields (comma list)|a|id,full_name,email,company,city,country,date,price', 'fmt|Format|g|json|json=JSON,csv=CSV,sql=SQL,ndjson=NDJSON', 'table|SQL table|t|people|fmt=sql'], fn: function (o) {
    var d = mockRows(o);
    if (!d.fields.length) throw new Error('No known fields. ' + FIELD_HINT);
    if (o.fmt === 'csv') return u.csvStringify([d.fields].concat(d.rows.map(function (r) { return d.fields.map(function (f) { return r[f]; }); })));
    if (o.fmt === 'sql') return toSql(d.fields, d.rows.map(function (r) { return d.fields.map(function (f) { return r[f]; }); }), { table: o.table, create: true, batch: 500 });
    if (o.fmt === 'ndjson') return J(d.rows.map(function (r) { return JSON.stringify(r); }));
    return JSON.stringify(d.rows, null, 2);
  }, foot: FIELD_HINT });
  T('mock-json', 'Mock JSON Generator', 'Generate an array of fake JSON records for testing APIs', { type: 'gen', kw: 'fake json api fixture', opts: ['n|Records|n|10|1,5000,1', 'fields|Fields|a|id,uuid,full_name,email,status,rating,datetime'], fn: function (o) { return JSON.stringify(mockRows(o).rows, null, 2); }, dl: 'mock.json' });
  T('mock-csv', 'Mock CSV Generator', 'Generate a CSV file full of realistic fake rows', { type: 'gen', kw: 'fake csv test data', opts: ['n|Rows|n|100|1,10000,1', 'fields|Fields|a|id,first_name,last_name,email,phone,city,country,age'], fn: function (o) { var d = mockRows(o); return u.csvStringify([d.fields].concat(d.rows.map(function (r) { return d.fields.map(function (f) { return r[f]; }); }))); }, dl: 'mock.csv' });
  T('json-studio', 'JSON Studio', 'Edit, format, validate, explore and query JSON in one workspace', { type: 'custom', feat: 1, kw: 'json editor viewer tree query', mount: function (el) {
    var ta = ui.ta({ rows: 24, value: u.store.get('json-studio', JSON.stringify(JSON.parse(JSON_SAMPLE), null, 2)) });
    var status = h('div', { class: 'dt-row', style: { marginBottom: '10px' } }), view = h('div', { class: 'dt-box', style: { minHeight: '520px', overflow: 'auto' } }), q = h('input', { type: 'text', placeholder: 'JSONPath, e.g. $.versions[*].v', style: { flex: 1, padding: '8px 10px', border: '1px solid var(--line-2)', borderRadius: '9px', fontFamily: 'var(--mono)', background: 'var(--card)' } });
    var mode = 'tree';
    function go() {
      u.store.set('json-studio', ta.value); status.innerHTML = ''; view.innerHTML = '';
      var v; try { v = parseJSON(ta.value); } catch (e) { status.appendChild(h('span', { class: 'dt-chip err' }, '✗ ' + e.message)); return; }
      status.appendChild(h('span', { class: 'dt-chip ok' }, '✓ Valid JSON')); status.appendChild(h('span', { class: 'dt-chip' }, u.bytes(u.enc(ta.value).length)));
      if (q.value.trim()) { try { var r = jsonPath(v, q.value); view.appendChild(h('pre', { class: 'dt-pre' }, JSON.stringify(r, null, 2))); status.appendChild(h('span', { class: 'dt-chip' }, r.length + ' result(s)')); } catch (e) { view.appendChild(h('div', { class: 'dt-alert is-err' }, e.message)); } return; }
      if (mode === 'tree') view.appendChild(tree(v, null, 0)); else if (mode === 'ts') view.appendChild(h('pre', { class: 'dt-pre' }, DT.impl['json-to-typescript'].fn(ta.value, { root: 'Root', kind: 'interface', exp: true }))); else view.appendChild(h('pre', { class: 'dt-pre' }, u.csvStringify(toCsvRows(Array.isArray(v) ? v : [v]))));
    }
    ta.addEventListener('input', u.debounce(go, 250)); q.addEventListener('input', u.debounce(go, 200));
    var tabs = h('div', { class: 'dt-seg' }, [['tree', 'Tree'], ['ts', 'TypeScript'], ['csv', 'CSV']].map(function (m) { return h('button', { type: 'button', class: m[0] === mode ? 'on' : '', onclick: function () { mode = m[0]; u.$$('button', tabs).forEach(function (b) { b.className = ''; }); this.className = 'on'; go(); } }, m[1]); }));
    var file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: function () { if (file.files[0]) u.readText(file.files[0]).then(function (t) { ta.value = t; go(); }); } });
    u.add(el, [file, h('div', { class: 'dt-row', style: { marginBottom: '12px' } }, ui.btn('Open', function () { file.click(); }, '', 'folder-open'), ui.btn('Format', function () { try { ta.value = JSON.stringify(parseJSON(ta.value), null, 2); go(); } catch (e) { u.toast(e.message, 'err'); } }, 'primary sm'), ui.btn('Minify', function () { try { ta.value = JSON.stringify(parseJSON(ta.value)); go(); } catch (e) { u.toast(e.message, 'err'); } }, 'sm'), ui.btn('Sort keys', function () { try { ta.value = JSON.stringify(sortKeys(parseJSON(ta.value)), null, 2); go(); } catch (e) { u.toast(e.message, 'err'); } }, 'sm'), ui.btn('Download', function () { u.dl(ta.value, 'data.json', 'application/json'); }, 'sm', 'download'), h('span', { style: { flex: 1 } }), tabs), status,
      h('div', { class: 'dt-split' }, h('div', { class: 'dt-pane' }, ta), h('div', null, h('div', { class: 'dt-row', style: { marginBottom: '8px' } }, q), view))]);
    var pend = DT.takeFiles(); if (pend && pend[0]) u.readText(pend[0]).then(function (t) { ta.value = t; go(); }); else { var pt = DT.takeText(); if (pt) ta.value = pt; go(); }
  } });
  DT.toCsvRows = toCsvRows; DT.flattenObj = flatten; DT.jsonPath = jsonPath; DT.describe = describe;
});
