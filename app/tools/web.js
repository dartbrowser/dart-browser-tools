// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Developer tools: web, HTTP, git, SQL, formatters, playgrounds, networking */
DT.module('developer', 'web', function (T, u, ui, DT) {
  var h = u.h;
  var L = function (s) { return u.lines(s); };
  var J = function (a) { return a.join('\n'); };

  /* ---------- URLs */
  T('url-parser', 'URL Parser', 'Break a URL into protocol, host, path, query parameters and fragment', { type: 'text', feat: 1, kw: 'parse url query params', fn: function (s) {
    var x = new URL(s.trim()), q = Array.from(x.searchParams.entries());
    return { kv: [['Protocol', x.protocol], ['Username', x.username || '—'], ['Password', x.password ? '••••' : '—'], ['Host', x.host], ['Hostname', x.hostname], ['Port', x.port || '(default)'], ['Path', x.pathname], ['Query', x.search || '—'], ['Fragment', x.hash || '—'], ['Origin', x.origin]].concat(q.length ? ['Query parameters (' + q.length + ')'] : [], q.map(function (p) { return [p[0], p[1]]; })),
      text: JSON.stringify({ protocol: x.protocol, host: x.host, path: x.pathname, query: Object.fromEntries(q), hash: x.hash }, null, 2) };
  }, sample: 'https://user@shop.example.com:8443/products/shoes?color=red&size=42&utm_source=news#reviews' });
  var TRACK = /^(utm_\w+|fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|yclid|_hsenc|_hsmi|__hssc|__hstc|__hsfp|hsCtaTracking|mkt_tok|igshid|igsh|si|ref_src|ref_url|s_kwcid|ttclid|twclid|li_fat_id|vero_conv|vero_id|oly_anon_id|oly_enc_id|rb_clickid|epik|pk_\w+|piwik_\w+|matomo_\w+|cmpid|wt_mc|spm|scm|_ga|_gl|trk|trkCampaign|sc_campaign|sc_channel|sc_content|sc_medium|sc_outcome|sc_geo|sc_country)$/i;
  T('url-cleaner', 'URL Cleaner', 'Strip tracking parameters (utm, fbclid, gclid…) from links', { type: 'text', kw: 'remove tracking clean link privacy', opts: ['hash|Also remove #fragment|c|0', 'all|Remove all query parameters|c|0'], fn: function (s, o) {
    var removed = 0;
    var out = s.replace(/https?:\/\/[^\s<>"']+/g, function (url) { try { var x = new URL(url); Array.from(x.searchParams.keys()).forEach(function (k) { if (o.all || TRACK.test(k)) { x.searchParams.delete(k); removed++; } }); if (o.hash) x.hash = ''; return x.toString().replace(/\?$/, ''); } catch (e) { return url; } });
    return { note: removed + ' tracking parameter(s) removed', text: out };
  } });
  T('utm-cleaner', 'UTM Cleaner', 'Remove only utm_* campaign parameters from URLs', { type: 'text', fn: function (s) { var n = 0; return { text: s.replace(/https?:\/\/[^\s<>"']+/g, function (url) { try { var x = new URL(url); Array.from(x.searchParams.keys()).forEach(function (k) { if (/^utm_/i.test(k)) { x.searchParams.delete(k); n++; } }); return x.toString().replace(/\?$/, ''); } catch (e) { return url; } }), note: n + ' utm parameter(s) removed' }; } });
  T('utm-builder', 'UTM Builder', 'Build campaign URLs with utm_source, utm_medium, utm_campaign and more', { type: 'form', kw: 'campaign tracking analytics link', opts: ['url|Website URL|url|https://dartbrowser.com/', 'src|Campaign source (utm_source)|t|newsletter', 'med|Campaign medium (utm_medium)|t|email', 'camp|Campaign name (utm_campaign)|t|winter_launch', 'term|Campaign term (utm_term)|t|', 'cont|Campaign content (utm_content)|t|', 'id|Campaign ID (utm_id)|t|'], fn: function (o) {
    var x = new URL(o.url); [['utm_source', o.src], ['utm_medium', o.med], ['utm_campaign', o.camp], ['utm_term', o.term], ['utm_content', o.cont], ['utm_id', o.id]].forEach(function (p) { if (p[1]) x.searchParams.set(p[0], p[1].trim().replace(/\s+/g, '_')); });
    return { text: x.toString() };
  } });
  T('query-string-parser', 'Query String Parser', 'Turn a query string into a readable table and JSON', { type: 'text', kw: 'search params decode', fn: function (s) {
    var q = s.trim(); var i = q.indexOf('?'); if (i >= 0) q = q.slice(i + 1); q = q.replace(/#.*$/, '');
    var p = new URLSearchParams(q), obj = {};
    p.forEach(function (v, k) { if (k in obj) obj[k] = [].concat(obj[k], v); else obj[k] = v; });
    return { head: ['Key', 'Value'], table: Array.from(p.entries()), text: JSON.stringify(obj, null, 2) };
  }, sample: '?q=dart+browser&page=2&tags=privacy&tags=local&empty=' });
  T('query-string-builder', 'Query String Builder', 'Build an encoded query string from key=value lines or JSON', { type: 'text', in: 'key=value per line, or JSON', opts: ['base|Base URL (optional)|t|https://example.com/search'], fn: function (s, o) {
    var p = new URLSearchParams(), t = s.trim();
    if (/^\{/.test(t)) { var obj = JSON.parse(t); Object.keys(obj).forEach(function (k) { [].concat(obj[k]).forEach(function (v) { p.append(k, v); }); }); }
    else L(t).forEach(function (l) { if (!l.trim()) return; var m = /^([^=:]+)[=:]\s?(.*)$/.exec(l); if (m) p.append(m[1].trim(), m[2]); else p.append(l.trim(), ''); });
    var qs = p.toString(); return o.base ? o.base.replace(/\?.*$/, '') + (qs ? '?' + qs : '') : qs;
  }, sample: 'q=dart browser\npage=2\ntag=privacy & local' });
  T('safelink-decoder', 'Safelink & Redirect Decoder', 'Reveal the real destination of Outlook Safe Links, Google and Facebook redirect URLs', { type: 'text', kw: 'outlook safelinks redirect unwrap', fn: function (s) {
    return J(L(s).map(function (l) { l = l.trim(); if (!l) return ''; try { var x = new URL(l), i = 0; while (i++ < 5) { var p = x.searchParams; var t = p.get('url') || p.get('u') || p.get('q') || p.get('target') || p.get('dest') || p.get('redirect') || p.get('to'); if (!t || !/^https?:/i.test(t)) { if (t && /^https?%3A/i.test(t)) t = decodeURIComponent(t); else break; } x = new URL(t); } return x.toString(); } catch (e) { return l; } }));
  }, sample: 'https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fdartbrowser.com%2Fbrowser.html&data=05%7C01&reserved=0' });
  T('github-url-parser', 'GitHub URL Parser', 'Parse GitHub links into owner, repo, branch and path — plus raw, API and clone URLs', { type: 'text', kw: 'github raw url clone api', fn: function (s) {
    var x = new URL(s.trim().replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '')), p = x.pathname.split('/').filter(Boolean);
    if (x.hostname === 'raw.githubusercontent.com') p = [p[0], p[1], 'blob'].concat(p.slice(2));
    var owner = p[0], repo = p[1], kind = p[2], ref = p[3], path = p.slice(4).join('/');
    var rows = [['Owner', owner], ['Repository', repo], ['Type', kind || 'repository'], ['Branch / ref', ref || '(default)'], ['Path', path || '—'], 'Handy URLs', ['Repository', 'https://github.com/' + owner + '/' + repo], ['Clone (HTTPS)', 'https://github.com/' + owner + '/' + repo + '.git'], ['Clone (SSH)', 'git@github.com:' + owner + '/' + repo + '.git'], ['API', 'https://api.github.com/repos/' + owner + '/' + repo]];
    if (path && (kind === 'blob' || kind === 'raw')) rows.push(['Raw file', 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + ref + '/' + path], ['jsDelivr CDN', 'https://cdn.jsdelivr.net/gh/' + owner + '/' + repo + '@' + ref + '/' + path]);
    if (kind === 'pull' || kind === 'issues') rows.push(['Number', ref]);
    return { kv: rows };
  }, sample: 'https://github.com/mozilla/pdf.js/blob/master/src/display/api.js' });

  /* ---------- HTTP */
  var STATUS = [[100, 'Continue', 'Informational', 'Client should continue the request.'], [101, 'Switching Protocols', 'Informational', 'Server is switching protocols (e.g. WebSocket).'], [102, 'Processing', 'Informational', 'WebDAV: request received, still processing.'], [103, 'Early Hints', 'Informational', 'Preload hints sent before the final response.'],
    [200, 'OK', 'Success', 'Standard success response.'], [201, 'Created', 'Success', 'A new resource was created.'], [202, 'Accepted', 'Success', 'Accepted for processing, not completed.'], [203, 'Non-Authoritative Information', 'Success', 'Response modified by a proxy.'], [204, 'No Content', 'Success', 'Success with no body.'], [205, 'Reset Content', 'Success', 'Client should reset the document view.'], [206, 'Partial Content', 'Success', 'Range request served.'], [207, 'Multi-Status', 'Success', 'WebDAV multiple status values.'], [208, 'Already Reported', 'Success', 'WebDAV members already enumerated.'], [226, 'IM Used', 'Success', 'Delta encoding applied.'],
    [300, 'Multiple Choices', 'Redirect', 'Several representations available.'], [301, 'Moved Permanently', 'Redirect', 'Resource has a new permanent URL.'], [302, 'Found', 'Redirect', 'Temporary redirect (method may change to GET).'], [303, 'See Other', 'Redirect', 'Redirect to another resource with GET.'], [304, 'Not Modified', 'Redirect', 'Cached version is still valid.'], [307, 'Temporary Redirect', 'Redirect', 'Temporary redirect, method preserved.'], [308, 'Permanent Redirect', 'Redirect', 'Permanent redirect, method preserved.'],
    [400, 'Bad Request', 'Client error', 'Malformed request syntax or invalid data.'], [401, 'Unauthorized', 'Client error', 'Authentication is required.'], [402, 'Payment Required', 'Client error', 'Reserved; used by some payment APIs.'], [403, 'Forbidden', 'Client error', 'Authenticated but not allowed.'], [404, 'Not Found', 'Client error', 'Resource does not exist.'], [405, 'Method Not Allowed', 'Client error', 'HTTP method not supported for this resource.'], [406, 'Not Acceptable', 'Client error', 'No representation matches the Accept headers.'], [407, 'Proxy Authentication Required', 'Client error', 'Authenticate with the proxy first.'], [408, 'Request Timeout', 'Client error', 'Server timed out waiting for the request.'], [409, 'Conflict', 'Client error', 'Request conflicts with current state.'], [410, 'Gone', 'Client error', 'Resource was removed permanently.'], [411, 'Length Required', 'Client error', 'Content-Length header required.'], [412, 'Precondition Failed', 'Client error', 'A conditional header did not match.'], [413, 'Content Too Large', 'Client error', 'Request body is too large.'], [414, 'URI Too Long', 'Client error', 'URL is longer than the server allows.'], [415, 'Unsupported Media Type', 'Client error', 'Content-Type not supported.'], [416, 'Range Not Satisfiable', 'Client error', 'Requested range is invalid.'], [417, 'Expectation Failed', 'Client error', 'Expect header cannot be met.'], [418, "I'm a teapot", 'Client error', 'April Fools’ joke from RFC 2324.'], [421, 'Misdirected Request', 'Client error', 'Request sent to the wrong server.'], [422, 'Unprocessable Content', 'Client error', 'Well-formed but semantically invalid.'], [423, 'Locked', 'Client error', 'WebDAV resource is locked.'], [424, 'Failed Dependency', 'Client error', 'WebDAV dependency failed.'], [425, 'Too Early', 'Client error', 'Server will not risk a replayed request.'], [426, 'Upgrade Required', 'Client error', 'Switch to another protocol.'], [428, 'Precondition Required', 'Client error', 'Request must be conditional.'], [429, 'Too Many Requests', 'Client error', 'Rate limit exceeded.'], [431, 'Request Header Fields Too Large', 'Client error', 'Headers are too large.'], [451, 'Unavailable For Legal Reasons', 'Client error', 'Blocked for legal reasons.'],
    [500, 'Internal Server Error', 'Server error', 'Generic server failure.'], [501, 'Not Implemented', 'Server error', 'Server does not support the functionality.'], [502, 'Bad Gateway', 'Server error', 'Invalid response from an upstream server.'], [503, 'Service Unavailable', 'Server error', 'Overloaded or down for maintenance.'], [504, 'Gateway Timeout', 'Server error', 'Upstream server did not respond in time.'], [505, 'HTTP Version Not Supported', 'Server error', 'HTTP version not supported.'], [506, 'Variant Also Negotiates', 'Server error', 'Content negotiation loop.'], [507, 'Insufficient Storage', 'Server error', 'WebDAV: cannot store the representation.'], [508, 'Loop Detected', 'Server error', 'WebDAV: infinite loop.'], [510, 'Not Extended', 'Server error', 'Further extensions required.'], [511, 'Network Authentication Required', 'Server error', 'Captive portal login required.']];
  T('http-status', 'HTTP Status Codes', 'Every HTTP status code with its meaning, searchable', { type: 'ref', kw: 'http codes 404 500 reference', alias: ['http-status-codes'], head: ['Code', 'Name', 'Class', 'Meaning'], rows: STATUS });
  var MIME = [['html htm', 'text/html'], ['css', 'text/css'], ['js mjs', 'text/javascript'], ['json', 'application/json'], ['jsonld', 'application/ld+json'], ['xml', 'application/xml'], ['txt', 'text/plain'], ['csv', 'text/csv'], ['tsv', 'text/tab-separated-values'], ['md', 'text/markdown'], ['ics', 'text/calendar'], ['vcf', 'text/vcard'], ['yaml yml', 'application/yaml'], ['toml', 'application/toml'], ['pdf', 'application/pdf'], ['zip', 'application/zip'], ['gz', 'application/gzip'], ['tar', 'application/x-tar'], ['7z', 'application/x-7z-compressed'], ['rar', 'application/vnd.rar'], ['wasm', 'application/wasm'], ['webmanifest', 'application/manifest+json'], ['rtf', 'application/rtf'],
    ['doc', 'application/msword'], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], ['xls', 'application/vnd.ms-excel'], ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], ['ppt', 'application/vnd.ms-powerpoint'], ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'], ['odt', 'application/vnd.oasis.opendocument.text'], ['ods', 'application/vnd.oasis.opendocument.spreadsheet'], ['epub', 'application/epub+zip'], ['apk', 'application/vnd.android.package-archive'], ['exe', 'application/vnd.microsoft.portable-executable'], ['bin', 'application/octet-stream'], ['sh', 'application/x-sh'], ['sql', 'application/sql'], ['swf', 'application/x-shockwave-flash'],
    ['jpg jpeg', 'image/jpeg'], ['png', 'image/png'], ['gif', 'image/gif'], ['webp', 'image/webp'], ['avif', 'image/avif'], ['svg', 'image/svg+xml'], ['ico', 'image/vnd.microsoft.icon'], ['bmp', 'image/bmp'], ['tif tiff', 'image/tiff'], ['heic', 'image/heic'], ['heif', 'image/heif'], ['jxl', 'image/jxl'], ['psd', 'image/vnd.adobe.photoshop'],
    ['mp3', 'audio/mpeg'], ['wav', 'audio/wav'], ['ogg oga', 'audio/ogg'], ['opus', 'audio/opus'], ['flac', 'audio/flac'], ['aac', 'audio/aac'], ['m4a', 'audio/mp4'], ['weba', 'audio/webm'], ['mid midi', 'audio/midi'],
    ['mp4 m4v', 'video/mp4'], ['webm', 'video/webm'], ['ogv', 'video/ogg'], ['mov', 'video/quicktime'], ['avi', 'video/x-msvideo'], ['mkv', 'video/x-matroska'], ['mpeg mpg', 'video/mpeg'], ['ts', 'video/mp2t'], ['3gp', 'video/3gpp'],
    ['woff', 'font/woff'], ['woff2', 'font/woff2'], ['ttf', 'font/ttf'], ['otf', 'font/otf'], ['eot', 'application/vnd.ms-fontobject']];
  T('mime-lookup', 'MIME Type Lookup', 'Find the MIME type for a file extension, or the extension for a MIME type', { type: 'ref', kw: 'content-type extension media type', alias: ['mime-types'], head: ['MIME type', 'Extensions'], rows: MIME.map(function (m) { return [m[1], m[0].split(' ').map(function (e) { return '.' + e; }).join(' ')]; }) });
  var HEADERS = [['Accept', 'Request', 'Media types the client can handle'], ['Accept-Encoding', 'Request', 'Compression the client supports (gzip, br, zstd)'], ['Accept-Language', 'Request', 'Preferred languages'], ['Authorization', 'Request', 'Credentials, e.g. Bearer <token> or Basic <base64>'], ['Cache-Control', 'Both', 'Caching directives: max-age, no-cache, no-store, immutable'], ['Connection', 'Both', 'keep-alive or close'], ['Content-Disposition', 'Response', 'inline or attachment; filename="…"'], ['Content-Encoding', 'Both', 'Compression applied to the body'], ['Content-Length', 'Both', 'Body size in bytes'], ['Content-Security-Policy', 'Response', 'Restricts which resources a page may load'], ['Content-Type', 'Both', 'Media type of the body'], ['Cookie', 'Request', 'Cookies previously set by the server'], ['Cross-Origin-Opener-Policy', 'Response', 'Isolates browsing context (same-origin)'], ['Cross-Origin-Embedder-Policy', 'Response', 'require-corp for cross-origin isolation'], ['Cross-Origin-Resource-Policy', 'Response', 'Who may load this resource'],
    ['Access-Control-Allow-Origin', 'Response', 'CORS: which origins may read the response'], ['Access-Control-Allow-Methods', 'Response', 'CORS: allowed methods for preflight'], ['Access-Control-Allow-Headers', 'Response', 'CORS: allowed request headers'], ['Access-Control-Allow-Credentials', 'Response', 'CORS: whether cookies may be sent'], ['Access-Control-Max-Age', 'Response', 'CORS: how long a preflight is cached'], ['Origin', 'Request', 'Origin of the requesting page'], ['ETag', 'Response', 'Version identifier for caching'], ['Expires', 'Response', 'Date after which the response is stale'], ['Host', 'Request', 'Target host and port'], ['If-Modified-Since', 'Request', 'Conditional GET by date'], ['If-None-Match', 'Request', 'Conditional GET by ETag'], ['Last-Modified', 'Response', 'When the resource last changed'], ['Location', 'Response', 'Redirect target or created resource URL'], ['Permissions-Policy', 'Response', 'Enable/disable browser features (camera, geolocation…)'], ['Range', 'Request', 'Request part of a resource: bytes=0-1023'], ['Referer', 'Request', 'Address of the previous page'], ['Referrer-Policy', 'Response', 'How much referrer info to send'], ['Retry-After', 'Response', 'When to retry after 429/503'], ['Server', 'Response', 'Server software'], ['Set-Cookie', 'Response', 'Store a cookie: name=value; Secure; HttpOnly; SameSite'], ['Strict-Transport-Security', 'Response', 'HSTS: force HTTPS for a period'], ['Transfer-Encoding', 'Both', 'chunked, etc.'], ['Upgrade', 'Both', 'Ask to switch protocol (websocket)'], ['User-Agent', 'Request', 'Client software identification'], ['Vary', 'Response', 'Request headers that affect the cached response'], ['WWW-Authenticate', 'Response', 'Authentication scheme required'], ['X-Content-Type-Options', 'Response', 'nosniff: disable MIME sniffing'], ['X-Frame-Options', 'Response', 'DENY / SAMEORIGIN: clickjacking protection'], ['X-Forwarded-For', 'Request', 'Original client IP behind proxies'], ['X-Forwarded-Proto', 'Request', 'Original protocol behind proxies'], ['X-Request-ID', 'Both', 'Correlation ID for tracing'], ['Sec-Fetch-Site', 'Request', 'Relationship of request initiator to target'], ['Sec-Fetch-Mode', 'Request', 'navigate, cors, no-cors, same-origin'], ['Sec-CH-UA', 'Request', 'Client hint: browser brand and version']];
  T('http-headers-reference', 'HTTP Headers Reference', 'Common HTTP request and response headers explained', { type: 'ref', kw: 'cors cache headers', head: ['Header', 'Used in', 'What it does'], rows: HEADERS });

  /* request generators */
  var REQ_OPTS = ['method|Method|s|GET|GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS', 'url|URL|url|https://api.example.com/v1/items', 'headers|Headers (one per line, Name: value)|a|Accept: application/json\nAuthorization: Bearer YOUR_TOKEN', 'body|Body|a||method=POST/PUT/PATCH/DELETE', 'json|Body is JSON|c|1|method=POST/PUT/PATCH/DELETE'];
  function parseHeaders(s) { var o = []; L(s || '').forEach(function (l) { var i = l.indexOf(':'); if (i > 0) o.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); }); return o; }
  function req(o) { var hd = parseHeaders(o.headers), hasBody = o.body && !/GET|HEAD/.test(o.method); if (hasBody && o.json && !hd.some(function (x) { return /^content-type$/i.test(x[0]); })) hd.push(['Content-Type', 'application/json']); return { m: o.method, url: o.url, hd: hd, body: hasBody ? o.body : '' }; }
  var sq = function (s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; };
  var GEN = {
    curl: function (r) { var p = ['curl']; if (r.m !== 'GET') p.push('-X ' + r.m); p.push(sq(r.url)); r.hd.forEach(function (x) { p.push('-H ' + sq(x[0] + ': ' + x[1])); }); if (r.body) p.push('--data-raw ' + sq(r.body)); return p.join(' \\\n  '); },
    fetch: function (r) { var o = ['  method: ' + JSON.stringify(r.m)]; if (r.hd.length) o.push('  headers: {\n' + r.hd.map(function (x) { return '    ' + JSON.stringify(x[0]) + ': ' + JSON.stringify(x[1]); }).join(',\n') + '\n  }'); if (r.body) o.push('  body: ' + (isJson(r.body) ? 'JSON.stringify(' + JSON.stringify(JSON.parse(r.body), null, 2).replace(/\n/g, '\n  ') + ')' : JSON.stringify(r.body))); return 'const res = await fetch(' + JSON.stringify(r.url) + ', {\n' + o.join(',\n') + '\n});\nconst data = await res.json();\nconsole.log(res.status, data);'; },
    axios: function (r) { var o = ['  method: ' + JSON.stringify(r.m.toLowerCase()), '  url: ' + JSON.stringify(r.url)]; if (r.hd.length) o.push('  headers: {\n' + r.hd.map(function (x) { return '    ' + JSON.stringify(x[0]) + ': ' + JSON.stringify(x[1]); }).join(',\n') + '\n  }'); if (r.body) o.push('  data: ' + (isJson(r.body) ? JSON.stringify(JSON.parse(r.body), null, 2).replace(/\n/g, '\n  ') : JSON.stringify(r.body))); return "import axios from 'axios';\n\nconst { data, status } = await axios({\n" + o.join(',\n') + '\n});\nconsole.log(status, data);'; },
    httpie: function (r) { var p = ['http', r.m, sq(r.url)]; r.hd.forEach(function (x) { p.push(sq(x[0] + ':' + x[1])); }); var c = p.join(' '); return r.body ? 'echo ' + sq(r.body) + ' | ' + c : c; },
    python: function (r) { var s = 'import requests\n\n'; s += 'response = requests.request(\n    ' + JSON.stringify(r.m) + ',\n    ' + JSON.stringify(r.url); if (r.hd.length) s += ',\n    headers={' + r.hd.map(function (x) { return JSON.stringify(x[0]) + ': ' + JSON.stringify(x[1]); }).join(', ') + '}'; if (r.body) s += isJson(r.body) ? ',\n    json=' + pyLit(JSON.parse(r.body)) : ',\n    data=' + JSON.stringify(r.body); return s + ',\n)\nprint(response.status_code, response.text)'; },
    wget: function (r) { var p = ['wget', '-qO-', '--method=' + r.m]; r.hd.forEach(function (x) { p.push('--header=' + sq(x[0] + ': ' + x[1])); }); if (r.body) p.push('--body-data=' + sq(r.body)); p.push(sq(r.url)); return p.join(' \\\n  '); },
    node: function (r) { return "// Node 18+ has fetch built in\n" + GEN.fetch(r); },
    php: function (r) { var s = "<?php\n$ch = curl_init(" + JSON.stringify(r.url) + ");\ncurl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\ncurl_setopt($ch, CURLOPT_CUSTOMREQUEST, " + JSON.stringify(r.m) + ");\n"; if (r.hd.length) s += 'curl_setopt($ch, CURLOPT_HTTPHEADER, [' + r.hd.map(function (x) { return JSON.stringify(x[0] + ': ' + x[1]); }).join(', ') + ']);\n'; if (r.body) s += 'curl_setopt($ch, CURLOPT_POSTFIELDS, ' + JSON.stringify(r.body) + ');\n'; return s + '$response = curl_exec($ch);\ncurl_close($ch);\necho $response;'; },
    go: function (r) { return 'package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"\n' + (r.body ? '\t"strings"\n' : '') + ')\n\nfunc main() {\n\treq, _ := http.NewRequest(' + JSON.stringify(r.m) + ', ' + JSON.stringify(r.url) + ', ' + (r.body ? 'strings.NewReader(' + JSON.stringify(r.body) + ')' : 'nil') + ')\n' + r.hd.map(function (x) { return '\treq.Header.Set(' + JSON.stringify(x[0]) + ', ' + JSON.stringify(x[1]) + ')\n'; }).join('') + '\tres, err := http.DefaultClient.Do(req)\n\tif err != nil {\n\t\tpanic(err)\n\t}\n\tdefer res.Body.Close()\n\tbody, _ := io.ReadAll(res.Body)\n\tfmt.Println(res.Status, string(body))\n}'; }
  };
  function isJson(s) { try { JSON.parse(s); return /^\s*[\[{]/.test(s); } catch (e) { return false; } }
  function pyLit(v) { return JSON.stringify(v, null, 4).replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None').replace(/\n/g, '\n    '); }
  [['curl-generator', 'cURL Command Generator', 'Build a curl command from a method, URL, headers and body', 'curl'], ['fetch-generator', 'Fetch Code Generator', 'Generate JavaScript fetch() code for any HTTP request', 'fetch'], ['axios-generator', 'Axios Code Generator', 'Generate axios request code with headers and body', 'axios'], ['httpie-generator', 'HTTPie Command Generator', 'Generate HTTPie (http) commands for API calls', 'httpie'], ['python-requests-generator', 'Python Requests Generator', 'Generate Python requests code for any HTTP call', 'python']].forEach(function (x) {
    T(x[0], x[1], x[2], { type: 'form', kw: 'http request code api', opts: REQ_OPTS, out: 'Code', fn: function (o) { return { text: GEN[x[3]](req(o)) }; } });
  });
  function parseCurl(cmd) {
    var toks = [], re = /'((?:[^']|'\\'')*)'|"((?:[^"\\]|\\.)*)"|(\S+)/g, m;
    cmd = cmd.replace(/\\\r?\n/g, ' ');
    while ((m = re.exec(cmd))) toks.push(m[1] != null ? m[1].replace(/'\\''/g, "'") : m[2] != null ? m[2].replace(/\\(.)/g, '$1') : m[3]);
    var r = { m: '', url: '', hd: [], body: '' };
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (t === 'curl') continue;
      if (t === '-X' || t === '--request') r.m = toks[++i].toUpperCase();
      else if (t === '-H' || t === '--header') { var hv = toks[++i], k = hv.indexOf(':'); r.hd.push([hv.slice(0, k).trim(), hv.slice(k + 1).trim()]); }
      else if (/^(-d|--data|--data-raw|--data-binary|--data-ascii|--json)$/.test(t)) { r.body = (r.body ? r.body + '&' : '') + toks[++i]; if (t === '--json') r.hd.push(['Content-Type', 'application/json']); }
      else if (t === '--data-urlencode') { r.body = (r.body ? r.body + '&' : '') + toks[++i]; }
      else if (t === '-u' || t === '--user') r.hd.push(['Authorization', 'Basic ' + u.b64(toks[++i])]);
      else if (t === '-A' || t === '--user-agent') r.hd.push(['User-Agent', toks[++i]]);
      else if (t === '-b' || t === '--cookie') r.hd.push(['Cookie', toks[++i]]);
      else if (t === '-e' || t === '--referer') r.hd.push(['Referer', toks[++i]]);
      else if (t === '--url') r.url = toks[++i];
      else if (/^-(o|w|m|-max-time|-connect-timeout|-output)$/.test(t)) i++;
      else if (t[0] !== '-' && !r.url) r.url = t;
    }
    if (!r.m) r.m = r.body ? 'POST' : 'GET';
    if (!r.url) throw new Error('No URL found in the curl command.');
    return r;
  }
  T('curl-converter', 'cURL Converter', 'Convert curl commands to fetch, axios, Python, Go, PHP, HTTPie or wget', { type: 'text', feat: 1, kw: 'curl to fetch python requests code', opts: ['to|Convert to|s|fetch|fetch=JavaScript fetch,axios=Axios,node=Node.js,python=Python requests,go=Go net/http,php=PHP cURL,httpie=HTTPie,wget=wget'], fn: function (s, o) { return GEN[o.to](parseCurl(s)); }, sample: "curl -X POST 'https://api.example.com/v1/items' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  --data-raw '{\"name\":\"Dart\",\"local\":true}'" });
  T('http-client', 'HTTP Client', 'Send HTTP requests from your browser and inspect status, headers and body', { type: 'custom', kw: 'rest api postman request tester', mount: function (el) {
    var vals = ui.defaults(REQ_OPTS); vals.url = 'https://httpbin.org/anything';
    var opts = ui.opts(REQ_OPTS, vals, function () {});
    var out = ui.output({ label: 'Response', dl: 'response.txt' }), meta = h('div', { class: 'dt-row', style: { marginBottom: '10px' } });
    var send = ui.btn('Send request', function () {
      var r = req(vals), t0 = performance.now(); send.disabled = true; meta.innerHTML = ''; out.set({ note: 'Sending…' });
      var init = { method: r.m, headers: r.hd.reduce(function (a, x) { a[x[0]] = x[1]; return a; }, {}) }; if (r.body) init.body = r.body;
      fetch(r.url, init).then(function (res) {
        var ms = Math.round(performance.now() - t0);
        return res.text().then(function (txt) {
          var pretty = txt; try { pretty = JSON.stringify(JSON.parse(txt), null, 2); } catch (e) {}
          u.add(meta, [h('span', { class: 'dt-chip ' + (res.ok ? 'ok' : 'err') }, res.status + ' ' + res.statusText), h('span', { class: 'dt-chip' }, ms + ' ms'), h('span', { class: 'dt-chip' }, u.bytes(txt.length))]);
          var hd = []; res.headers.forEach(function (v, k) { hd.push([k, v]); });
          out.set({ kv: ['Response headers (only CORS-exposed ones are visible)'].concat(hd), text: pretty });
        });
      }).catch(function (e) { out.set({ err: e.message + ' — the request was blocked. The server must allow cross-origin requests (CORS) for a browser to read the response.' }); })
        .then(function () { send.disabled = false; });
    }, 'primary', 'send');
    u.add(el, [h('div', { class: 'dt-gen' }, h('div', { class: 'dt-side-panel' }, opts, h('div', { class: 'dt-actions' }, send), h('p', { class: 'dt-note' }, 'Requests go straight from your browser to the server you name. Nothing passes through Dart.')), h('div', null, meta, out.el))]);
  } });
  T('basic-auth-generator', 'Basic Auth Header Generator', 'Create an HTTP Basic Authorization header from a username and password', { type: 'form', cat: 'security', kw: 'authorization header base64', opts: ['user|Username|t|admin', 'pass|Password|pw|'], fn: function (o) { var t = u.b64(o.user + ':' + o.pass); return { kv: [['Header', 'Authorization: Basic ' + t], ['Token', t], ['curl', 'curl -u ' + sq(o.user + ':' + o.pass) + ' https://example.com']] }; } });

  /* ---------- user agent & browser */
  function parseUA(ua) {
    var r = { browser: 'Unknown', version: '', engine: '', os: 'Unknown', osv: '', device: 'Desktop' }, m;
    var B = [[/Edg(?:e|A|iOS)?\/([\d.]+)/, 'Microsoft Edge'], [/OPR\/([\d.]+)/, 'Opera'], [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'], [/Vivaldi\/([\d.]+)/, 'Vivaldi'], [/YaBrowser\/([\d.]+)/, 'Yandex'], [/Firefox\/([\d.]+)/, 'Firefox'], [/FxiOS\/([\d.]+)/, 'Firefox (iOS)'], [/CriOS\/([\d.]+)/, 'Chrome (iOS)'], [/Chrome\/([\d.]+)/, 'Chrome'], [/Version\/([\d.]+).*Safari/, 'Safari'], [/MSIE ([\d.]+)/, 'Internet Explorer'], [/Trident\/.*rv:([\d.]+)/, 'Internet Explorer']];
    for (var i = 0; i < B.length; i++) if ((m = B[i][0].exec(ua))) { r.browser = B[i][1]; r.version = m[1]; break; }
    if (/bot|crawl|spider|slurp|bingpreview/i.test(ua)) { r.device = 'Bot'; m = /(\w*bot\w*)/i.exec(ua); if (m) r.browser = m[1]; }
    r.engine = /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? 'Gecko' : /AppleWebKit/.test(ua) ? (/Chrome|Edg|OPR/.test(ua) ? 'Blink' : 'WebKit') : /Trident/.test(ua) ? 'Trident' : '';
    if ((m = /Windows NT ([\d.]+)/.exec(ua))) { r.os = 'Windows'; r.osv = { '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' }[m[1]] || m[1]; }
    else if ((m = /Android ([\d.]+)/.exec(ua))) { r.os = 'Android'; r.osv = m[1]; r.device = /Mobile/.test(ua) ? 'Phone' : 'Tablet'; }
    else if ((m = /(iPhone|iPad|iPod).*OS ([\d_]+)/.exec(ua))) { r.os = m[1] === 'iPad' ? 'iPadOS' : 'iOS'; r.osv = m[2].replace(/_/g, '.'); r.device = m[1] === 'iPad' ? 'Tablet' : 'Phone'; }
    else if ((m = /Mac OS X ([\d_.]+)/.exec(ua))) { r.os = 'macOS'; r.osv = m[1].replace(/_/g, '.'); }
    else if (/CrOS/.test(ua)) r.os = 'ChromeOS'; else if (/Linux/.test(ua)) r.os = 'Linux';
    return r;
  }
  T('user-agent', 'User Agent Parser', 'Identify browser, version, engine, OS and device from a user-agent string', { type: 'text', kw: 'ua parse browser detect', alias: ['user-agent-parser'], fn: function (s) { return { kv: L(s).filter(function (x) { return x.trim(); }).map(function (ua) { var r = parseUA(ua); return [ua.slice(0, 60) + (ua.length > 60 ? '…' : ''), r.browser + ' ' + r.version + ' · ' + r.engine + ' · ' + r.os + ' ' + r.osv + ' · ' + r.device]; }) }; }, sample: function () { return navigator.userAgent; } });
  T('browser-info', 'Browser & Device Info', 'See what your browser reports: screen, viewport, language, features and more', { type: 'custom', kw: 'what is my browser device screen resolution', alias: ['device-information'], mount: function (el) {
    var box = h('div');
    function go() {
      var n = navigator, s = screen, p = parseUA(n.userAgent);
      var feats = [['WebGL', !!document.createElement('canvas').getContext('webgl')], ['WebGPU', 'gpu' in n], ['Service workers', 'serviceWorker' in n], ['WebAssembly', typeof WebAssembly === 'object'], ['WebCodecs', 'VideoEncoder' in window], ['Web Share', 'share' in n], ['Clipboard API', !!n.clipboard], ['Bluetooth', 'bluetooth' in n], ['USB', 'usb' in n], ['File System Access', 'showOpenFilePicker' in window], ['Touch', 'ontouchstart' in window || n.maxTouchPoints > 0], ['Cookies enabled', n.cookieEnabled], ['Do Not Track', n.doNotTrack === '1'], ['Online', n.onLine]];
      box.innerHTML = '';
      box.appendChild(ui.kv(['Browser', ['Browser', p.browser + ' ' + p.version], ['Engine', p.engine], ['Operating system', p.os + ' ' + p.osv], ['Device', p.device], ['User agent', n.userAgent], ['Language', (n.languages || [n.language]).join(', ')], ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone], ['Platform', (n.userAgentData && n.userAgentData.platform) || n.platform || '—'],
        'Screen', ['Screen size', s.width + ' × ' + s.height], ['Available', s.availWidth + ' × ' + s.availHeight], ['Viewport', innerWidth + ' × ' + innerHeight], ['Pixel ratio', devicePixelRatio], ['Colour depth', s.colorDepth + '-bit'], ['Orientation', (s.orientation && s.orientation.type) || '—'], ['Dark mode preferred', matchMedia('(prefers-color-scheme: dark)').matches ? 'Yes' : 'No'], ['Reduced motion', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Yes' : 'No'],
        'Hardware', ['CPU threads', n.hardwareConcurrency || '—'], ['Memory (approx.)', n.deviceMemory ? n.deviceMemory + ' GB' : '—'], ['Touch points', n.maxTouchPoints], ['Connection', n.connection ? (n.connection.effectiveType + ' · ' + (n.connection.downlink || '?') + ' Mbps') : '—'],
        'Features'].concat(feats.map(function (f) { return [f[0], f[1] ? '✓ Yes' : '✗ No']; }))));
    }
    window.addEventListener('resize', u.debounce(go, 200)); DT.cleanup = function () { window.removeEventListener('resize', go); };
    el.appendChild(box); go();
  } });
  T('keyboard-tester', 'Keyboard Tester & Keycode Info', 'Press any key to see key, code, keyCode, location and modifiers — and test every key', { type: 'custom', kw: 'keycode event key code javascript', alias: ['keycode-info'], mount: function (el) {
    var big = h('div', { class: 'dt-big dt-center', style: { padding: '30px 0' } }, 'Press a key');
    var info = h('div'), seen = new Set(), seenEl = h('div', { class: 'dt-row' });
    var rows = [['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'], ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'], ['Tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'], ['CapsLock', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'Enter'], ['Shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'Shift'], ['Control', 'Meta', 'Alt', ' ', 'Alt', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']];
    var kb = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', overflowX: 'auto' } }, rows.map(function (r) { return h('div', { style: { display: 'flex', gap: '4px' } }, r.map(function (k) { return h('span', { 'data-k': k.toLowerCase(), style: { minWidth: k.length > 1 ? (k === ' ' ? '260px' : '64px') : '40px', height: '40px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--line-2)', borderRadius: '8px', background: 'var(--card)', font: '500 12px var(--mono)' } }, k === ' ' ? 'Space' : k.replace('Arrow', '')); })); }));
    function down(e) {
      if (!document.body.contains(el)) return;
      e.preventDefault();
      big.textContent = e.key === ' ' ? 'Space' : e.key;
      info.innerHTML = ''; info.appendChild(ui.kv([['event.key', JSON.stringify(e.key)], ['event.code', e.code], ['event.keyCode', e.keyCode], ['event.which', e.which], ['event.location', ['Standard', 'Left', 'Right', 'Numpad'][e.location]], ['Modifiers', ['Ctrl', 'Shift', 'Alt', 'Meta'].filter(function (m) { return e[m.toLowerCase() + 'Key']; }).join(' + ') || 'none'], ['event.repeat', e.repeat]]));
      u.$$('[data-k="' + CSS.escape(e.key.toLowerCase()) + '"]', kb).forEach(function (k) { k.style.background = 'var(--black)'; k.style.color = 'var(--paper)'; });
      if (!seen.has(e.code)) { seen.add(e.code); seenEl.appendChild(h('span', { class: 'dt-chip' }, e.code)); }
    }
    document.addEventListener('keydown', down); DT.cleanup = function () { document.removeEventListener('keydown', down); };
    u.add(el, [h('div', { class: 'dt-box' }, big, info), kb, h('h3', { style: { fontSize: '14px', margin: '18px 0 8px' } }, 'Keys pressed this session'), seenEl]);
  } });

  /* ---------- Git */
  var GIT = [['git init', 'Start a repository'], ['git clone <url>', 'Copy a remote repository'], ['git status', 'Show changed files'], ['git add <file>', 'Stage a file'], ['git add -p', 'Stage changes hunk by hunk'], ['git commit -m "msg"', 'Commit staged changes'], ['git commit --amend', 'Edit the last commit'], ['git log --oneline --graph --all', 'Compact history graph'], ['git diff', 'Unstaged changes'], ['git diff --staged', 'Staged changes'], ['git branch', 'List branches'], ['git switch -c <name>', 'Create and switch to a branch'], ['git switch <name>', 'Switch branch'], ['git merge <branch>', 'Merge a branch into the current one'], ['git rebase <branch>', 'Replay commits on top of another branch'], ['git rebase -i HEAD~3', 'Interactively edit the last 3 commits'], ['git cherry-pick <sha>', 'Apply a single commit'], ['git stash', 'Shelve changes'], ['git stash pop', 'Restore shelved changes'], ['git fetch --prune', 'Download remote refs and prune deleted ones'], ['git pull --rebase', 'Pull and rebase local commits'], ['git push -u origin <branch>', 'Push and set upstream'], ['git push --force-with-lease', 'Safely force-push'], ['git remote -v', 'List remotes'], ['git remote add origin <url>', 'Add a remote'], ['git tag -a v1.0 -m "msg"', 'Create an annotated tag'], ['git push --tags', 'Push tags'],
    ['git restore <file>', 'Discard working-tree changes'], ['git restore --staged <file>', 'Unstage a file'], ['git reset --soft HEAD~1', 'Undo last commit, keep changes staged'], ['git reset --hard HEAD', 'Discard all local changes (destructive)'], ['git revert <sha>', 'Create a commit that undoes another'], ['git reflog', 'History of HEAD — recover lost commits'], ['git blame <file>', 'Who changed each line'], ['git bisect start', 'Binary-search for a bad commit'], ['git clean -fd', 'Delete untracked files (destructive)'], ['git branch -d <name>', 'Delete a merged branch'], ['git push origin --delete <name>', 'Delete a remote branch'], ['git config --global user.name "Name"', 'Set your name'], ['git config --global user.email "you@x.com"', 'Set your email'], ['git log -p <file>', 'History of a file with diffs'], ['git show <sha>', 'Show a commit'], ['git shortlog -sn', 'Commit counts per author'], ['git worktree add ../dir <branch>', 'Check out a branch in another folder'], ['git submodule update --init --recursive', 'Fetch submodules'], ['git lfs track "*.psd"', 'Track large files with Git LFS']];
  T('git-commands', 'Git Cheat Sheet', 'The Git commands you actually use, with plain-English explanations', { type: 'ref', kw: 'git memo cheatsheet commands', alias: ['git-memo'], head: ['Command (click to copy)', 'What it does'], rows: GIT });
  T('conventional-commit', 'Conventional Commit Builder', 'Write commit messages that follow the Conventional Commits spec', { type: 'form', kw: 'commit message changelog semantic', opts: ['type|Type|s|feat|feat=feat: a new feature,fix=fix: a bug fix,docs=docs: documentation,style=style: formatting,refactor=refactor: code change,perf=perf: performance,test=test: tests,build=build: build system,ci=ci: CI config,chore=chore: maintenance,revert=revert: revert a commit', 'scope|Scope (optional)|t|parser', 'desc|Short description|t|add support for nested arrays', 'body|Body (optional)|a|', 'brk|Breaking change|c|0', 'brkd|Breaking change description|t||brk', 'issue|Closes issue (optional)|t|#123'], fn: function (o) {
    var head = o.type + (o.scope ? '(' + o.scope + ')' : '') + (o.brk ? '!' : '') + ': ' + o.desc.trim().replace(/\.$/, '');
    var parts = [head]; if (o.body.trim()) parts.push(o.body.trim()); var foot = []; if (o.brk && o.brkd) foot.push('BREAKING CHANGE: ' + o.brkd); if (o.issue) foot.push('Closes ' + o.issue); if (foot.length) parts.push(foot.join('\n'));
    var msg = parts.join('\n\n');
    return { note: head.length > 72 ? 'Subject is ' + head.length + ' characters; keep it under 72.' : null, text: msg, kv: [['git', 'git commit -m ' + sq(head) + (parts.length > 1 ? ' -m ' + sq(parts.slice(1).join('\n\n')) : '')]] };
  } });
  T('git-branch-name', 'Git Branch Name Generator', 'Turn a ticket title into a clean, conventional branch name', { type: 'text', kw: 'branch naming feature', opts: ['type|Prefix|s|feature|feature,fix,bugfix,hotfix,chore,docs,release,none', 'ticket|Ticket ID (optional)|t|DART-142', 'max|Max length|n|60|10,120,1'], fn: function (s, o) { return J(L(s).filter(function (x) { return x.trim(); }).map(function (l) { var slug = l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); var b = (o.type !== 'none' ? o.type + '/' : '') + (o.ticket ? o.ticket.toLowerCase() + '-' : '') + slug; return b.slice(0, +o.max || 60).replace(/-+$/, ''); })); }, sample: 'Fix crash when PDF has no pages' });
  var GI = {
    Node: 'node_modules/\nnpm-debug.log*\nyarn-debug.log*\nyarn-error.log*\npnpm-debug.log*\n.npm\n.pnpm-store/\ndist/\nbuild/\ncoverage/\n.env\n.env.*\n!.env.example\n.cache/\n.parcel-cache/\n.next/\n.nuxt/\n.vercel\n.turbo',
    Python: '__pycache__/\n*.py[cod]\n*.so\n.Python\nbuild/\ndist/\n*.egg-info/\n.eggs/\n.venv/\nvenv/\nenv/\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.coverage\nhtmlcov/\n.ipynb_checkpoints/\n.env',
    Java: '*.class\n*.jar\n*.war\n*.ear\ntarget/\nbuild/\n.gradle/\nout/\nhs_err_pid*\n*.log',
    Go: '/bin/\n*.exe\n*.exe~\n*.dll\n*.so\n*.dylib\n*.test\n*.out\nvendor/\ngo.work',
    Rust: '/target/\n**/*.rs.bk\n*.pdb',
    'C/C++': '*.o\n*.obj\n*.a\n*.lib\n*.so\n*.dll\n*.exe\n*.out\nbuild/\ncmake-build-*/\nCMakeFiles/\nCMakeCache.txt',
    '.NET': 'bin/\nobj/\n*.user\n*.suo\n.vs/\n*.nupkg\nTestResults/',
    Ruby: '*.gem\n.bundle/\nvendor/bundle/\nlog/\ntmp/\ncoverage/\n.env',
    PHP: '/vendor/\ncomposer.phar\n.phpunit.result.cache\n.env',
    Swift: '.build/\nDerivedData/\n*.xcuserstate\nxcuserdata/\nPods/\n*.ipa',
    Android: '*.apk\n*.aab\n.gradle/\nbuild/\nlocal.properties\n.idea/\n*.iml\ncaptures/\n.externalNativeBuild/\n.cxx/',
    Flutter: '.dart_tool/\n.flutter-plugins\n.flutter-plugins-dependencies\n.packages\nbuild/\n.pub-cache/',
    Unity: '/[Ll]ibrary/\n/[Tt]emp/\n/[Oo]bj/\n/[Bb]uild/\n/[Bb]uilds/\n/[Ll]ogs/\n/[Uu]ser[Ss]ettings/\n*.csproj\n*.sln',
    Terraform: '.terraform/\n*.tfstate\n*.tfstate.*\ncrash.log\n*.tfvars\noverride.tf\n.terraformrc',
    macOS: '.DS_Store\n.AppleDouble\n.LSOverride\n._*\n.Spotlight-V100\n.Trashes',
    Windows: 'Thumbs.db\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/\n*.lnk',
    Linux: '*~\n.fuse_hidden*\n.directory\n.Trash-*\n.nfs*',
    'VS Code': '.vscode/*\n!.vscode/settings.json\n!.vscode/tasks.json\n!.vscode/launch.json\n!.vscode/extensions.json\n*.code-workspace',
    JetBrains: '.idea/\n*.iml\n*.ipr\n*.iws\nout/',
    Vim: '[._]*.s[a-v][a-z]\n[._]*.sw[a-p]\nSession.vim\ntags',
    Logs: 'logs/\n*.log\n*.log.*'
  };
  T('gitignore-generator', '.gitignore Generator', 'Build a .gitignore for your languages, frameworks, editors and OS', { type: 'gen', kw: 'gitignore template', opts: Object.keys(GI).map(function (k) { return 'k' + k.replace(/\W/g, '') + '|' + k + '|c|' + (/Node|macOS|VS Code/.test(k) ? 1 : 0); }), fn: function (o) { return Object.keys(GI).filter(function (k) { return o['k' + k.replace(/\W/g, '')]; }).map(function (k) { return '### ' + k + ' ###\n' + GI[k]; }).join('\n\n') || '# Pick at least one template'; }, dl: '.gitignore', btn: 'Update' });

  /* ---------- semver */
  function sv(s) { var m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+([\w.-]+))?$/.exec(String(s).trim()); if (!m) throw new Error('“' + s + '” is not a valid semantic version (e.g. 1.4.2-beta.1).'); return { M: +m[1], m: +m[2], p: +m[3], pre: m[4] ? m[4].split('.') : [], build: m[5] || '' }; }
  function cmp(a, b) { a = typeof a === 'string' ? sv(a) : a; b = typeof b === 'string' ? sv(b) : b; if (a.M !== b.M) return a.M - b.M; if (a.m !== b.m) return a.m - b.m; if (a.p !== b.p) return a.p - b.p; if (!a.pre.length && b.pre.length) return 1; if (a.pre.length && !b.pre.length) return -1; for (var i = 0; i < Math.max(a.pre.length, b.pre.length); i++) { var x = a.pre[i], y = b.pre[i]; if (x == null) return -1; if (y == null) return 1; var nx = /^\d+$/.test(x), ny = /^\d+$/.test(y); if (nx && ny && +x !== +y) return +x - +y; if (nx !== ny) return nx ? -1 : 1; if (x !== y) return x < y ? -1 : 1; } return 0; }
  function str(v) { return v.M + '.' + v.m + '.' + v.p + (v.pre.length ? '-' + v.pre.join('.') : ''); }
  function satisfies(ver, range) {
    return range.split('||').some(function (alt) {
      return alt.trim().split(/\s+/).filter(Boolean).every(function (c) {
        var m = /^(\^|~|>=|<=|>|<|=)?v?(.+)$/.exec(c); if (!m) return false; var op = m[1] || '=', t = m[2];
        if (/[xX*]/.test(t) || t.split('.').length < 3) { var parts = t.split('.').filter(function (x) { return !/[xX*]/.test(x); }).map(Number); var v0 = sv(ver); if (parts.length === 0) return true; if (parts.length === 1) return v0.M === parts[0]; return v0.M === parts[0] && v0.m === parts[1]; }
        var c2 = cmp(ver, t), v = sv(t);
        switch (op) { case '=': return c2 === 0; case '>': return c2 > 0; case '<': return c2 < 0; case '>=': return c2 >= 0; case '<=': return c2 <= 0;
          case '~': return c2 >= 0 && cmp(ver, v.M + '.' + (v.m + 1) + '.0-0') < 0;
          case '^': var up = v.M > 0 ? (v.M + 1) + '.0.0-0' : v.m > 0 ? '0.' + (v.m + 1) + '.0-0' : '0.0.' + (v.p + 1) + '-0'; return c2 >= 0 && cmp(ver, up) < 0; }
      });
    });
  }
  T('semver-parser', 'Semver Parser', 'Parse semantic versions and sort a list of versions correctly', { type: 'text', kw: 'semantic version sort', fn: function (s) { var v = L(s).filter(function (x) { return x.trim(); }); var sorted = v.slice().sort(cmp); var p = sv(v[0]); return { kv: [['Major', p.M], ['Minor', p.m], ['Patch', p.p], ['Pre-release', p.pre.join('.') || '—'], ['Build metadata', p.build || '—'], ['Stable', p.pre.length || p.M === 0 ? 'No' : 'Yes']], text: 'Sorted (lowest → highest):\n' + J(sorted) }; }, sample: '1.4.2-beta.1\n1.10.0\n1.4.2\n1.4.2-alpha\n0.9.12\n2.0.0-rc.1' });
  T('semver-calculator', 'Semver Calculator', 'Bump versions, compare two versions and test ranges like ^1.2 or ~2.0', { type: 'form', kw: 'version bump range satisfies npm', opts: ['v|Version|t|1.4.2', 'other|Compare with|t|1.10.0', 'range|Range to test|t|^1.2.0', 'pre|Pre-release id|t|beta'], fn: function (o) {
    var v = sv(o.v), c = o.other ? cmp(o.v, o.other) : null;
    return { kv: ['Next versions', ['Patch', v.pre.length ? str({ M: v.M, m: v.m, p: v.p, pre: [] }) : v.M + '.' + v.m + '.' + (v.p + 1)], ['Minor', v.M + '.' + (v.m + 1) + '.0'], ['Major', (v.M + 1) + '.0.0'], ['Pre-patch', v.M + '.' + v.m + '.' + (v.p + 1) + '-' + o.pre + '.0'], ['Pre-release', v.pre.length ? str({ M: v.M, m: v.m, p: v.p, pre: v.pre.slice(0, -1).concat(/^\d+$/.test(v.pre[v.pre.length - 1]) ? String(+v.pre[v.pre.length - 1] + 1) : [v.pre[v.pre.length - 1], '0']) }) : v.M + '.' + v.m + '.' + (v.p + 1) + '-' + o.pre + '.0'],
      'Compare', ['Result', c == null ? '—' : o.v + (c > 0 ? ' > ' : c < 0 ? ' < ' : ' = ') + o.other], 'Range', ['Satisfies ' + o.range, o.range ? (satisfies(o.v, o.range) ? '✓ Yes' : '✗ No') : '—']] };
  } });

  /* ---------- SQL */
  var KW = 'SELECT|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|LIKE|ILIKE|BETWEEN|EXISTS|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|ON|USING|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|UNION|ALL|DISTINCT|AS|CASE|WHEN|THEN|ELSE|END|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|VIEW|INDEX|DROP|ALTER|ADD|COLUMN|PRIMARY|KEY|FOREIGN|REFERENCES|DEFAULT|CONSTRAINT|UNIQUE|CHECK|WITH|RECURSIVE|RETURNING|ASC|DESC|NULLS|FIRST|LAST|OVER|PARTITION|WINDOW|ROWS|RANGE|CAST|COUNT|SUM|AVG|MIN|MAX|COALESCE|TRUE|FALSE|BEGIN|COMMIT|ROLLBACK|TRANSACTION|IF|REPLACE|TRUNCATE|GRANT|REVOKE|EXCEPT|INTERSECT|FETCH|NEXT|ONLY|TOP|ON CONFLICT|DO|NOTHING|LATERAL'.split('|');
  function sqlTokens(s) { var re = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\])|(\d+(?:\.\d+)?)|([A-Za-z_][\w$]*)|(<=|>=|<>|!=|::|\|\||[(),;.*=<>+\-\/%])|(\s+)|(.)/g, m, t = []; while ((m = re.exec(s))) { if (m[6]) continue; t.push({ c: m[1] ? 'cm' : m[2] ? 'str' : m[3] ? 'num' : m[4] ? 'w' : 'op', v: m[0] }); } return t; }
  function sqlFormat(s, o) {
    var t = sqlTokens(s), out = '', ind = 0, IND = o.indent === 'tab' ? '\t' : ' '.repeat(+o.indent || 2), depth = [], line = function () { return '\n' + IND.repeat(Math.max(0, ind)); };
    var major = /^(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|UNION|UNION ALL|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|RETURNING|WITH|EXCEPT|INTERSECT)$/;
    for (var i = 0; i < t.length; i++) {
      var k = t[i], v = k.v, U = v.toUpperCase();
      if (k.c === 'w' && KW.indexOf(U) >= 0) v = o.upper ? U : v.toLowerCase();
      var two = k.c === 'w' && t[i + 1] ? (U + ' ' + t[i + 1].v.toUpperCase()) : '';
      if (k.c === 'w' && /^(GROUP BY|ORDER BY|UNION ALL|INSERT INTO|DELETE FROM|PARTITION BY)$/.test(two)) { out += (out ? line() : '') + (o.upper ? two : two.toLowerCase()); i++; if (two !== 'PARTITION BY') { out += line().replace(/\n/, '\n' + IND); } else out += ' '; continue; }
      if (k.c === 'w' && major.test(U)) { out += (out ? line() : '') + v; if (/^(SELECT|SET|VALUES|WHERE|FROM|HAVING|RETURNING)$/.test(U)) out += line() + IND; else out += ' '; continue; }
      if (k.c === 'w' && /^(LEFT|RIGHT|INNER|FULL|CROSS|JOIN)$/.test(U) && !/^(LEFT|RIGHT|INNER|FULL|CROSS|OUTER)$/i.test((t[i - 1] || {}).v || '')) { out += line() + v + ' '; continue; }
      if (k.c === 'w' && /^(AND|OR)$/.test(U) && !depth.length) { out += line() + IND + v + ' '; continue; }
      if (k.c === 'w' && /^ON$/.test(U)) { out += line() + IND + v + ' '; continue; }
      if (v === ',') { out = out.replace(/ $/, '') + ',' + (depth.length ? ' ' : line() + IND); continue; }
      if (v === '(') { var sub = t[i + 1] && /^SELECT$/i.test(t[i + 1].v); depth.push(sub); out += '('; if (sub) { ind += 2; out += line(); } continue; }
      if (v === ')') { var sb = depth.pop(); if (sb) { ind -= 2; out += line().replace(/ $/, '') + IND; } out = out.replace(/ $/, '') + ') '; continue; }
      if (v === ';') { out = out.replace(/ $/, '') + ';\n'; ind = 0; continue; }
      if (v === '.') { out = out.replace(/ $/, '') + '.'; continue; }
      if (k.c === 'cm') { out += v + (v.slice(0, 2) === '--' ? line() : ' '); continue; }
      if (/\.$/.test(out) || /\($/.test(out)) out += v; else out += v + ' ';
      if (/\.$/.test(v)) continue;
      out = out.replace(/(\S) $/, '$1 ');
    }
    return out.replace(/[ \t]+\n/g, '\n').replace(/\(\s+\)/g, '()').replace(/ +\)/g, ')').replace(/\n{3,}/g, '\n\n').trim();
  }
  T('sql-formatter', 'SQL Formatter', 'Pretty-print SQL queries with consistent keyword case and indentation', { type: 'text', feat: 1, kw: 'sql beautify prettify format query', alias: ['sql-prettify'], opts: ['upper|UPPERCASE keywords|c|1', 'indent|Indent|g|2|2=2 spaces,4=4 spaces,tab=Tab'], fn: sqlFormat, sample: "select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id and o.status = 'paid' where u.created_at >= '2026-01-01' and u.country in ('IN','US') group by u.id, u.name having count(o.id) > 2 order by orders desc limit 20;", dl: 'query.sql' });
  T('sql-minifier', 'SQL Minifier', 'Strip comments and collapse whitespace in SQL', { type: 'text', fn: function (s) { return sqlTokens(s).filter(function (t) { return t.c !== 'cm'; }).map(function (t) { return t.v; }).reduce(function (a, v) { return a + (/[\w'"`\]]$/.test(a) && /^[\w'"`\[]/.test(v) ? ' ' : '') + v; }, '').replace(/\s*([(),;=<>+*\/-])\s*/g, '$1'); } });
  T('sql-in-clause', 'SQL IN Clause Generator', "Turn a list of values into a quoted SQL IN ('a', 'b', 'c') clause", { type: 'text', kw: 'sql in list quote', opts: ['col|Column (optional)|t|id', 'quote|Quote values|g|auto|auto=Auto,yes=Always,no=Never', 'uniq|Remove duplicates|c|1', 'per|Values per line (0 = one line)|n|0|0,100,1'], fn: function (s, o) {
    var v = s.split(/[\n,\t]+/).map(function (x) { return x.trim(); }).filter(Boolean); if (o.uniq) v = Array.from(new Set(v));
    var q = v.map(function (x) { var num = /^-?\d+(\.\d+)?$/.test(x); return o.quote === 'no' || (o.quote === 'auto' && num) ? x : "'" + x.replace(/'/g, "''") + "'"; });
    var body = +o.per ? q.reduce(function (a, x, i) { return a + (i ? (i % o.per ? ', ' : ',\n  ') : '') + x; }, '') : q.join(', ');
    return (o.col ? o.col + ' IN (' : 'IN (') + (+o.per ? '\n  ' + body + '\n' : body) + ')';
  } });
  T('sql-insert-generator', 'SQL INSERT Generator', 'Generate INSERT statements from CSV with a header row', { type: 'text', kw: 'csv to sql insert', in: 'CSV with header', opts: ['table|Table name|t|my_table', 'batch|Rows per INSERT (0 = one statement)|n|0|0,1000,1', 'dial|Quote identifiers for|s|ansi|ansi=ANSI (\"col\"),mysql=MySQL (`col`),mssql=SQL Server ([col]),none=None'], fn: function (s, o) {
    var d = u.csvObjects(s), q = { ansi: ['"', '"'], mysql: ['`', '`'], mssql: ['[', ']'], none: ['', ''] }[o.dial];
    var cols = d.head.map(function (c) { return q[0] + c.trim() + q[1]; }).join(', ');
    var val = function (x) { if (x === '' || /^null$/i.test(x)) return 'NULL'; if (/^-?\d+(\.\d+)?$/.test(x) && !/^0\d/.test(x)) return x; if (/^(true|false)$/i.test(x)) return x.toUpperCase(); return "'" + x.replace(/'/g, "''") + "'"; };
    var rows = d.rows.map(function (r) { return '(' + d.head.map(function (_, i) { return val(r[i] == null ? '' : r[i]); }).join(', ') + ')'; });
    var n = +o.batch || rows.length || 1, out = [];
    for (var i = 0; i < rows.length; i += n) out.push('INSERT INTO ' + q[0] + o.table + q[1] + ' (' + cols + ') VALUES\n  ' + rows.slice(i, i + n).join(',\n  ') + ';');
    return J(out);
  }, sample: 'id,name,email,active\n1,Ada Lovelace,ada@example.com,true\n2,Alan Turing,alan@example.com,false', dl: 'insert.sql' });

  /* ---------- Formatters (Prettier) */
  function pfmt(slug, name, desc, parser, plugins, sample, extra) {
    T(slug, name, desc, Object.assign({ type: 'text', kw: 'beautify prettify format prettier', opts: ['tab|Indent|g|2|2=2 spaces,4=4 spaces,tab=Tab', 'width|Line width|n|80|20,200,1'].concat(extra || []), fn: function (s, o) { return DT.prettier(plugins).then(function (p) { return p.prettier.format(s, Object.assign({ parser: o.parser || parser, plugins: p.plugins, tabWidth: o.tab === 'tab' ? 2 : +o.tab, useTabs: o.tab === 'tab', printWidth: +o.width || 80 }, o.semi === false ? { semi: false } : {}, o.sq ? { singleQuote: true } : {})); }); }, sample: sample }, { delay: 400 }));
  }
  pfmt('html-formatter', 'HTML Formatter', 'Beautify HTML with consistent indentation (powered by Prettier)', 'html', ['html', 'postcss', 'babel', 'estree'], '<!DOCTYPE html><html><head><title>Hi</title><style>body{margin:0;color:#333}</style></head><body><div class="card"><h1>Hello</h1><p>Some <b>bold</b> text.</p><ul><li>One</li><li>Two</li></ul></div></body></html>');
  pfmt('css-formatter', 'CSS Formatter', 'Beautify CSS, SCSS and Less', 'css', ['postcss'], '.card{display:flex;gap:12px;padding:16px}.card h1{font:600 24px/1.2 Lora,serif;margin:0}@media (max-width:600px){.card{flex-direction:column}}', ['parser|Language|g|css|css=CSS,scss=SCSS,less=Less']);
  pfmt('javascript-formatter', 'JavaScript Formatter', 'Beautify JavaScript, TypeScript, JSX and Flow code', 'babel', ['babel', 'estree', 'typescript'], 'const add=(a,b)=>{return a+b};function greet(name){if(!name){return "Hi"}else{return `Hello, ${name}!`}}export default {add,greet}', ['parser|Language|g|babel|babel=JavaScript / JSX,typescript=TypeScript', 'semi|Semicolons|c|1', 'sq|Single quotes|c|0']);
  pfmt('graphql-formatter', 'GraphQL Formatter', 'Pretty-print GraphQL queries and schemas', 'graphql', ['graphql'], 'query GetUser($id:ID!){user(id:$id){id name posts(first:5){edges{node{id title}}}}}');
  pfmt('yaml-formatter', 'YAML Formatter', 'Format and validate YAML documents', 'yaml', ['yaml'], 'name:  dart-tools\nversion: 31\nfeatures: [offline,  private , fast]\nowner:\n    name: Dart\n    url: https://dartbrowser.com');
  T('html-minifier', 'HTML Minifier', 'Shrink HTML by removing comments and collapsing whitespace', { type: 'text', kw: 'compress minify html', opts: ['comments|Remove comments|c|1', 'attr|Remove optional attribute quotes|c|0'], fn: function (s, o) {
    var keep = []; s = s.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1>/gi, function (m) { keep.push(m); return '\u0000' + (keep.length - 1) + '\u0000'; });
    if (o.comments) s = s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
    s = s.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
    if (o.attr) s = s.replace(/=("|')([\w-]+)\1/g, '=$2');
    var before = s; s = s.replace(/\u0000(\d+)\u0000/g, function (_, i) { var b = keep[+i]; return /^<style/i.test(b) ? b.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};:,])\s*/g, '$1') : b; });
    return s;
  } });
  function cssMin(s) { return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};:,>+~])\s*/g, '$1').replace(/;}/g, '}').replace(/(:| |,)0(px|em|rem|%)/g, '$10').replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3\b/gi, '#$1$2$3').trim(); }
  T('css-minifier', 'CSS Minifier', 'Compress CSS by stripping comments, whitespace and redundant characters', { type: 'text', kw: 'compress minify css', fn: function (s) { var r = cssMin(s); return { note: 'Saved ' + Math.max(0, Math.round((1 - r.length / s.length) * 100)) + '% (' + u.bytes(s.length - r.length) + ')', text: r }; } });
  T('xml-validator', 'XML Validator', 'Check that XML is well-formed and see exactly where it breaks', { type: 'text', kw: 'xml validate well formed', fn: function (s) { var d = new DOMParser().parseFromString(s, 'application/xml'), e = d.querySelector('parsererror'); if (e) return { err: e.textContent.replace(/\s+/g, ' ').replace(/^This page contains the following errors:/, '').replace(/Below is a rendering.*$/, '').trim() }; var n = d.getElementsByTagName('*').length; return { cards: [['✓ Well-formed XML', 'Root element <' + d.documentElement.tagName + '> · ' + n + ' elements']] }; }, alias: [] });
  function xmlFormat(s, ind) {
    var d = new DOMParser().parseFromString(s, 'application/xml'), e = d.querySelector('parsererror'); if (e) throw new Error(e.textContent.replace(/\s+/g, ' ').slice(0, 300));
    var I = ind === 'tab' ? '\t' : ' '.repeat(+ind || 2), out = /^<\?xml[^>]*\?>/.test(s.trim()) ? s.trim().match(/^<\?xml[^>]*\?>/)[0] + '\n' : '';
    function attrs(n) { return Array.prototype.map.call(n.attributes, function (a) { return ' ' + a.name + '="' + u.esc(a.value) + '"'; }).join(''); }
    function walk(n, lv) {
      var p = I.repeat(lv);
      if (n.nodeType === 1) {
        var kids = Array.prototype.filter.call(n.childNodes, function (c) { return !(c.nodeType === 3 && !c.nodeValue.trim()); });
        if (!kids.length) return p + '<' + n.nodeName + attrs(n) + '/>\n';
        if (kids.length === 1 && kids[0].nodeType === 3) return p + '<' + n.nodeName + attrs(n) + '>' + u.esc(kids[0].nodeValue.trim()) + '</' + n.nodeName + '>\n';
        return p + '<' + n.nodeName + attrs(n) + '>\n' + kids.map(function (c) { return walk(c, lv + 1); }).join('') + p + '</' + n.nodeName + '>\n';
      }
      if (n.nodeType === 3) return p + u.esc(n.nodeValue.trim()) + '\n';
      if (n.nodeType === 4) return p + '<![CDATA[' + n.nodeValue + ']]>\n';
      if (n.nodeType === 8) return p + '<!--' + n.nodeValue + '-->\n';
      if (n.nodeType === 7) return p + '<?' + n.target + ' ' + n.data + '?>\n';
      return '';
    }
    Array.prototype.forEach.call(d.childNodes, function (c) { out += walk(c, 0); });
    return out.trim();
  }
  T('xml-formatter', 'XML Formatter', 'Pretty-print or minify XML with proper indentation', { type: 'text', feat: 0, kw: 'xml beautify prettify', opts: ['mode|Mode|g|pretty|pretty=Pretty,min=Minify', 'ind|Indent|g|2|2=2 spaces,4=4 spaces,tab=Tab'], fn: function (s, o) { return o.mode === 'min' ? xmlFormat(s, 0).replace(/>\s+</g, '><').replace(/\n\s*/g, '') : xmlFormat(s, o.ind); }, sample: '<?xml version="1.0"?><catalog><book id="b1"><title>Local-first software</title><price currency="EUR">0</price></book><book id="b2"><title>Privacy</title></book></catalog>' });

  /* ---------- Playgrounds */
  function playground(el, files, mode) {
    var st = u.store.get('pg-' + mode, files);
    var eds = {}, tabs = h('div', { class: 'dt-tabs' }), wrap = h('div');
    Object.keys(files).forEach(function (k, i) {
      eds[k] = ui.ta({ rows: 18, value: st[k] != null ? st[k] : files[k], hidden: i > 0 });
      eds[k].addEventListener('input', u.debounce(run, 400));
      eds[k].addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); var s = this.selectionStart; this.setRangeText('  ', s, this.selectionEnd, 'end'); } });
      tabs.appendChild(h('button', { type: 'button', class: i ? '' : 'on', onclick: function () { u.$$('button', tabs).forEach(function (b) { b.className = ''; }); this.className = 'on'; Object.keys(eds).forEach(function (x) { eds[x].hidden = x !== k; }); } }, k.toUpperCase()));
      wrap.appendChild(eds[k]);
    });
    var frame = h('iframe', { class: 'dt-iframe', sandbox: 'allow-scripts allow-modals', title: 'Preview', style: { minHeight: '460px' } });
    var con = h('div', { class: 'dt-pre', style: { minHeight: '80px', maxHeight: '220px', overflow: 'auto', marginTop: '10px' } });
    function onMsg(e) { if (e.source !== frame.contentWindow || !e.data || e.data.__dt !== 1) return; var line = h('div', { style: { color: e.data.t === 'error' ? 'var(--err)' : e.data.t === 'warn' ? 'var(--warn)' : 'inherit' } }, '› ' + e.data.m); con.appendChild(line); con.scrollTop = 1e9; }
    window.addEventListener('message', onMsg); DT.cleanup = function () { window.removeEventListener('message', onMsg); };
    function run() {
      var v = {}; Object.keys(eds).forEach(function (k) { v[k] = eds[k].value; }); u.store.set('pg-' + mode, v);
      con.innerHTML = '';
      var bridge = '<script>(function(){function s(t,a){try{parent.postMessage({__dt:1,t:t,m:Array.prototype.map.call(a,function(x){try{return typeof x==="object"?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ")},"*")}catch(e){}}["log","info","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){s(k,arguments);o.apply(console,arguments)}});window.onerror=function(m,src,l,c){s("error",[m+" (line "+l+")"])};window.addEventListener("unhandledrejection",function(e){s("error",["Unhandled rejection: "+e.reason])})})();<\/script>';
      frame.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8">' + bridge + '<style>' + (v.css || '') + '</style></head><body>' + (v.html || '') + '<script>' + (v.js || '').replace(/<\/script/gi, '<\\/script') + '<\/script></body></html>';
    }
    u.add(el, [h('div', { class: 'dt-row', style: { marginBottom: '10px' } }, ui.btn('Run', run, 'primary sm', 'play'), ui.btn('Reset', function () { Object.keys(files).forEach(function (k) { eds[k].value = files[k]; }); run(); }, 'ghost sm', 'rotate-ccw'), ui.btn('Download HTML', function () { var v = {}; Object.keys(eds).forEach(function (k) { v[k] = eds[k].value; }); u.dl('<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<style>\n' + (v.css || '') + '\n</style>\n</head>\n<body>\n' + (v.html || '') + '\n<script>\n' + (v.js || '') + '\n<\/script>\n</body>\n</html>', 'playground.html', 'text/html'); }, 'ghost sm', 'download'), h('span', { class: 'dt-muted' }, 'Runs in a sandboxed frame on this page.')),
      h('div', { class: 'dt-split' }, h('div', { class: 'dt-pane' }, tabs, wrap), h('div', null, frame, h('div', { class: 'dt-pane-t', style: { marginTop: '10px' } }, 'Console'), con))]);
    run();
  }
  T('html-playground', 'HTML Playground', 'Write HTML, CSS and JavaScript and see the result instantly', { type: 'custom', feat: 1, kw: 'codepen jsfiddle sandbox live editor', mount: function (el) { playground(el, { html: '<main class="card">\n  <h1>Hello, playground</h1>\n  <p>Edit the HTML, CSS and JS tabs.</p>\n  <button id="b">Click me</button>\n</main>', css: 'body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; background: #f7f7f7; }\n.card { background: #fff; padding: 28px 32px; border-radius: 16px; box-shadow: 0 8px 30px rgba(0,0,0,.08); }\nbutton { padding: 8px 14px; border-radius: 8px; border: 0; background: #141414; color: #fff; }', js: "document.getElementById('b').onclick = () => {\n  console.log('Clicked at', new Date().toLocaleTimeString());\n};" }, 'html'); } });
  T('css-playground', 'CSS Playground', 'Experiment with CSS against a sample page and see changes live', { type: 'custom', kw: 'css sandbox live', mount: function (el) { playground(el, { css: '.box {\n  width: 160px; height: 160px;\n  border-radius: 24px;\n  background: linear-gradient(135deg, #4B55DB, #FFC7EA);\n  animation: spin 4s ease-in-out infinite;\n}\n@keyframes spin { 50% { transform: rotate(180deg) scale(.8); border-radius: 50%; } }\nbody { display: grid; place-items: center; min-height: 90vh; margin: 0; }', html: '<div class="box"></div>' }, 'css'); } });
  T('javascript-playground', 'JavaScript Playground', 'Run JavaScript in a sandbox and see console output', { type: 'custom', kw: 'js console repl run code', mount: function (el) { playground(el, { js: "// console.log output appears below\nconst nums = [3, 1, 4, 1, 5, 9, 2, 6];\nconsole.log('sorted:', [...nums].sort((a, b) => a - b));\nconsole.log('sum:', nums.reduce((a, b) => a + b, 0));\nconsole.log({ when: new Date().toISOString() });", html: '' }, 'js'); } });
  T('benchmark-builder', 'JavaScript Benchmark', 'Compare the speed of two or more JavaScript snippets', { type: 'custom', kw: 'performance ops per second jsperf', mount: function (el) {
    var cases = [ui.ta({ rows: 4, value: "const a = [];\nfor (let i = 0; i < 1000; i++) a.push(i);" }), ui.ta({ rows: 4, value: 'const a = Array.from({ length: 1000 }, (_, i) => i);' })];
    var list = h('div', { style: { display: 'grid', gap: '10px' } }), out = h('div');
    function draw() { list.innerHTML = ''; cases.forEach(function (c, i) { list.appendChild(h('div', { class: 'dt-pane' }, h('div', { class: 'dt-pane-h' }, h('span', { class: 'dt-pane-t' }, 'Case ' + (i + 1)), cases.length > 1 ? ui.iconBtn('x', 'Remove', function () { cases.splice(i, 1); draw(); }) : null), c)); }); }
    var run = ui.btn('Run benchmark', function () {
      run.disabled = true; out.innerHTML = ''; out.appendChild(h('div', { class: 'dt-loading' }, h('span', { class: 'dt-spin' }), 'Running each case for about one second…'));
      var frame = h('iframe', { sandbox: 'allow-scripts', style: { display: 'none' } });
      var code = cases.map(function (c) { return c.value; });
      function onMsg(e) { if (e.source !== frame.contentWindow) return; window.removeEventListener('message', onMsg); frame.remove(); run.disabled = false; var r = e.data; out.innerHTML = ''; if (r.err) { out.appendChild(h('div', { class: 'dt-alert is-err' }, r.err)); return; } var best = Math.max.apply(null, r.map(function (x) { return x.ops; })); out.appendChild(ui.table(['Case', 'Ops/sec', 'Relative', ''], r.map(function (x, i) { return ['Case ' + (i + 1), u.fmt(x.ops, 0), x.ops === best ? 'fastest' : (100 - x.ops / best * 100).toFixed(1) + '% slower', h('div', { class: 'dt-bar', style: { width: '160px' } }, h('i', { style: { width: (x.ops / best * 100) + '%' } }))]; }))); }
      window.addEventListener('message', onMsg);
      frame.srcdoc = '<script>try{var C=' + JSON.stringify(code).replace(/<\//g, '<\\/') + ';var R=C.map(function(src){var f=new Function(src),n=0,t0=performance.now(),t;for(var w=0;w<5;w++)f();do{for(var k=0;k<20;k++)f();n+=20;t=performance.now()-t0}while(t<1000);return{ops:n/t*1000}});parent.postMessage(R,"*")}catch(e){parent.postMessage({err:String(e)},"*")}<\/script>';
      document.body.appendChild(frame);
    }, 'primary', 'play');
    u.add(el, [list, h('div', { class: 'dt-actions' }, ui.btn('Add case', function () { cases.push(ui.ta({ rows: 4, value: '' })); draw(); }, '', 'plus'), run), h('div', { style: { marginTop: '16px' } }, out)]); draw();
  } });

  /* ---------- Networking */
  function ip2n(ip) { var p = ip.trim().split('.'); if (p.length !== 4 || p.some(function (x) { return !/^\d+$/.test(x) || +x > 255; })) throw new Error('“' + ip + '” is not a valid IPv4 address.'); return ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3]; }
  function n2ip(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function bin32(n) { return u.pad((n >>> 0).toString(2), 32).replace(/(.{8})(?!$)/g, '$1.'); }
  function maskOf(p) { return p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0; }
  function parseCidr(s) { var m = /^\s*([\d.]+)\s*(?:\/\s*(\d+)|\s+([\d.]+))?\s*$/.exec(s); if (!m) throw new Error('Use CIDR notation, e.g. 192.168.1.0/24'); var ip = ip2n(m[1]), p = m[2] != null ? +m[2] : m[3] ? 32 - Math.log2((~ip2n(m[3]) >>> 0) + 1) : 32; if (p < 0 || p > 32 || p % 1) throw new Error('Prefix must be 0–32'); return { ip: ip, p: p }; }
  T('subnet-calculator', 'IPv4 Subnet Calculator', 'Network, broadcast, mask, wildcard and usable host range for any CIDR', { type: 'text', feat: 1, kw: 'cidr netmask ipv4 subnet calculator', alias: ['ipv4-subnet-calculator'], fn: function (s) {
    var c = parseCidr(s), mask = maskOf(c.p), net = (c.ip & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0, total = Math.pow(2, 32 - c.p), usable = c.p >= 31 ? total : total - 2;
    var first = c.p >= 31 ? net : net + 1, last = c.p >= 31 ? bc : bc - 1, a = net >>> 24;
    var cls = a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : a < 240 ? 'D (multicast)' : 'E (reserved)';
    var priv = (a === 10 || (a === 172 && ((net >>> 16) & 255) >= 16 && ((net >>> 16) & 255) < 32) || (a === 192 && ((net >>> 16) & 255) === 168)) ? 'Private (RFC 1918)' : a === 127 ? 'Loopback' : a === 169 && ((net >>> 16) & 255) === 254 ? 'Link-local' : a === 100 && ((net >>> 16) & 255) >= 64 && ((net >>> 16) & 255) < 128 ? 'CGNAT (RFC 6598)' : 'Public';
    return { kv: [['CIDR', n2ip(net) + '/' + c.p], ['Network address', n2ip(net)], ['Broadcast address', n2ip(bc)], ['Subnet mask', n2ip(mask)], ['Wildcard mask', n2ip(~mask >>> 0)], ['First usable host', n2ip(first)], ['Last usable host', n2ip(last)], ['Total addresses', u.fmt(total, 0)], ['Usable hosts', u.fmt(usable, 0)], ['Class', cls], ['Type', priv], ['Binary mask', bin32(mask)], ['Binary address', bin32(c.ip)], ['Hex', '0x' + u.pad(c.ip.toString(16), 8)], ['Reverse DNS', n2ip(net).split('.').reverse().slice(4 - Math.ceil(c.p / 8)).join('.') + '.in-addr.arpa']] };
  }, sample: '192.168.10.37/26' });
  T('cidr-splitter', 'CIDR Splitter', 'Split a network into equal subnets by count or by prefix length', { type: 'text', kw: 'subnetting divide network', opts: ['by|Split by|g|count|count=Number of subnets,prefix=New prefix', 'n|Subnets|n|4|2,4096,1|by=count', 'p|New prefix|n|26|1,32,1|by=prefix'], fn: function (s, o) {
    var c = parseCidr(s), np = o.by === 'count' ? c.p + Math.ceil(Math.log2(Math.max(2, +o.n))) : +o.p;
    if (np > 32 || np <= c.p) throw new Error('New prefix must be between /' + (c.p + 1) + ' and /32.');
    var count = Math.pow(2, np - c.p); if (count > 4096) throw new Error('That would create ' + count + ' subnets; please split into 4096 or fewer.');
    var net = (c.ip & maskOf(c.p)) >>> 0, size = Math.pow(2, 32 - np), rows = [];
    for (var i = 0; i < count; i++) { var n = net + i * size; rows.push([n2ip(n) + '/' + np, n2ip(np >= 31 ? n : n + 1) + ' – ' + n2ip(np >= 31 ? n + size - 1 : n + size - 2), n2ip(n + size - 1), u.fmt(np >= 31 ? size : size - 2, 0)]); }
    return { head: ['Subnet', 'Usable range', 'Broadcast', 'Hosts'], table: rows, text: J(rows.map(function (r) { return r[0]; })) };
  }, sample: '10.0.0.0/22' });
  function rangeToCidrs(a, b) { var out = []; while (a <= b) { var p = 32; while (p > 0) { var m = maskOf(p - 1); if ((a & m) >>> 0 !== a || (a | (~m >>> 0)) >>> 0 > b) break; p--; } out.push(n2ip(a) + '/' + p); a = a + Math.pow(2, 32 - p); if (a > 0xFFFFFFFF) break; } return out; }
  T('ip-range-to-cidr', 'IP Range ↔ CIDR', 'Convert an IP range to the smallest list of CIDR blocks, or expand a CIDR to its range', { type: 'text', kw: 'range expand ipv4 cidr', alias: ['ipv4-range-expander'], fn: function (s) {
    return J(L(s).filter(function (x) { return x.trim(); }).map(function (l) {
      if (l.indexOf('/') > 0) { var c = parseCidr(l), net = (c.ip & maskOf(c.p)) >>> 0, bc = (net | (~maskOf(c.p) >>> 0)) >>> 0; return l.trim() + '  →  ' + n2ip(net) + ' – ' + n2ip(bc) + '  (' + u.fmt(bc - net + 1, 0) + ' addresses)'; }
      var p = l.split(/\s*(?:-|–|to)\s*/); var a = ip2n(p[0]), b = ip2n(p[1]); if (a > b) { var t = a; a = b; b = t; }
      return l.trim() + '  →\n' + rangeToCidrs(a, b).map(function (x) { return '  ' + x; }).join('\n');
    }));
  }, sample: '192.168.1.10 - 192.168.1.200\n10.20.0.0/20' });
  T('ip-converter', 'IPv4 Address Converter', 'Convert IPv4 addresses to decimal, hex, binary, octal and IPv6-mapped forms', { type: 'text', kw: 'ip to decimal integer hex binary', alias: ['ipv4-address-converter'], fn: function (s) {
    var t = s.trim(), n;
    if (/^\d+$/.test(t)) n = +t >>> 0; else if (/^0x[0-9a-f]+$/i.test(t)) n = parseInt(t, 16) >>> 0; else if (/^[01.]{32,35}$/.test(t) && t.replace(/\./g, '').length === 32) n = parseInt(t.replace(/\./g, ''), 2) >>> 0; else n = ip2n(t);
    return { kv: [['Dotted decimal', n2ip(n)], ['Decimal (integer)', n], ['Hexadecimal', '0x' + u.pad(n.toString(16).toUpperCase(), 8)], ['Dotted hex', n2ip(n).split('.').map(function (x) { return '0x' + u.pad((+x).toString(16), 2); }).join('.')], ['Binary', bin32(n)], ['Octal', '0' + n.toString(8)], ['IPv6-mapped', '::ffff:' + n2ip(n)], ['IPv6-mapped (hex)', '::ffff:' + u.pad((n >>> 16).toString(16), 4) + ':' + u.pad((n & 0xffff).toString(16), 4)]] };
  }, sample: '192.168.1.1' });
  function v6parse(s) {
    s = s.trim().replace(/%.*$/, ''); var p = s.split('/'), addr = p[0], pre = p[1] != null ? +p[1] : 128;
    var v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(addr); if (v4) { var n = ip2n(v4[1]); addr = addr.replace(v4[1], (n >>> 16).toString(16) + ':' + (n & 0xffff).toString(16)); }
    var halves = addr.split('::'); if (halves.length > 2) throw new Error('Only one “::” is allowed.');
    var a = halves[0] ? halves[0].split(':') : [], b = halves[1] ? halves[1].split(':') : [];
    var fill = halves.length === 2 ? 8 - a.length - b.length : 0; if (halves.length === 1 && a.length !== 8) throw new Error('An IPv6 address has 8 groups.');
    var g = a.concat(Array(fill).fill('0'), b).map(function (x) { if (!/^[0-9a-f]{1,4}$/i.test(x)) throw new Error('Invalid group “' + x + '”.'); return parseInt(x, 16); });
    var big = g.reduce(function (acc, x) { return (acc << 16n) | BigInt(x); }, 0n);
    return { big: big, pre: pre };
  }
  function v6str(big, compress) {
    var g = []; for (var i = 7; i >= 0; i--) g.push(Number((big >> BigInt(i * 16)) & 0xffffn));
    if (!compress) return g.map(function (x) { return u.pad(x.toString(16), 4); }).join(':');
    var hx = g.map(function (x) { return x.toString(16); }), best = [-1, 0], cur = [-1, 0];
    hx.forEach(function (x, i) { if (x === '0') { if (cur[0] < 0) cur = [i, 1]; else cur[1]++; if (cur[1] > best[1]) best = cur.slice(); } else cur = [-1, 0]; });
    if (best[1] < 2) return hx.join(':');
    return hx.slice(0, best[0]).join(':') + '::' + hx.slice(best[0] + best[1]).join(':');
  }
  T('ipv6-calculator', 'IPv6 Calculator', 'Expand, compress and calculate IPv6 prefixes, ranges and address counts', { type: 'text', kw: 'ipv6 expand compress prefix subnet', fn: function (s) {
    var r = v6parse(s), mask = r.pre === 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - r.pre)) - 1n), net = r.big & mask, last = net | (((1n << 128n) - 1n) ^ mask);
    var first16 = Number(r.big >> 112n), type = first16 >= 0xfe80 && first16 <= 0xfebf ? 'Link-local' : (first16 & 0xfe00) === 0xfc00 ? 'Unique local (ULA)' : (first16 & 0xff00) === 0xff00 ? 'Multicast' : r.big === 1n ? 'Loopback' : (first16 & 0xe000) === 0x2000 ? 'Global unicast' : r.big === 0n ? 'Unspecified' : 'Other';
    return { kv: [['Compressed', v6str(r.big, true)], ['Expanded', v6str(r.big, false)], ['Prefix', '/' + r.pre], ['Network', v6str(net, true) + '/' + r.pre], ['First address', v6str(net, true)], ['Last address', v6str(last, true)], ['Addresses in prefix', r.pre >= 64 ? u.fmt(Number(1n << BigInt(128 - r.pre)), 0) : '2^' + (128 - r.pre)], ['/64 subnets in prefix', r.pre <= 64 ? (r.pre === 64 ? '1' : '2^' + (64 - r.pre)) : '—'], ['Type', type], ['Reverse DNS (ip6.arpa)', v6str(r.big, false).replace(/:/g, '').split('').reverse().join('.') + '.ip6.arpa']] };
  }, sample: '2001:db8:85a3::8a2e:370:7334/48' });
  T('ipv6-ula-generator', 'IPv6 ULA Generator', 'Generate a random IPv6 Unique Local Address /48 prefix (RFC 4193)', { type: 'gen', kw: 'ula private ipv6 fd00', opts: ['n|How many|n|3|1,50,1'], fn: function (o) { return J(Array.from({ length: +o.n || 1 }, function () { var b = u.randBytes(5); var p = 'fd' + u.hex(b.slice(0, 1)) + ':' + u.hex(b.slice(1, 3)) + ':' + u.hex(b.slice(3, 5)); return p + '::/48   (first /64: ' + p + ':0000::/64)'; })); } });
  T('mac-address-generator', 'MAC Address Generator', 'Generate random MAC addresses with your choice of format and prefix', { type: 'gen', kw: 'mac random ethernet', alias: ['mac-address-generator'], opts: ['n|How many|n|5|1,500,1', 'fmt|Separator|g|:|:=Colon,-=Hyphen,.=Cisco dots,none=None', 'case|Case|g|up|up=Upper,low=Lower', 'local|Locally administered, unicast|c|1', 'prefix|Fixed prefix (OUI, optional)|t|'], fn: function (o) {
    return J(Array.from({ length: Math.min(500, +o.n || 1) }, function () {
      var b = u.randBytes(6); if (o.local) b[0] = (b[0] & 0xfc) | 0x02; var pre = u.unhex(o.prefix.replace(/[^0-9a-f]/gi, '')); for (var i = 0; i < Math.min(pre.length, 6); i++) b[i] = pre[i];
      var hx = u.hex(b); if (o.case === 'up') hx = hx.toUpperCase();
      return o.fmt === '.' ? hx.match(/.{4}/g).join('.') : o.fmt === 'none' ? hx : hx.match(/.{2}/g).join(o.fmt);
    }));
  } });
  T('chmod-calculator', 'Chmod Calculator', 'Convert Unix permissions between checkboxes, octal (755) and symbolic (rwxr-xr-x)', { type: 'custom', kw: 'unix permissions octal symbolic', mount: function (el) {
    var bits = [true, true, true, true, false, true, true, false, true], special = [false, false, false];
    var oct = h('input', { type: 'text', class: 'dt-big-in', style: { width: '140px' } }), sym = h('div', { class: 'dt-big', style: { fontSize: '34px', fontFamily: 'var(--mono)' } }), cmd = h('div', { class: 'dt-pre' });
    var grid = h('table', { class: 'dt-table', style: { maxWidth: '520px' } });
    function draw() {
      grid.innerHTML = '';
      grid.appendChild(h('thead', null, h('tr', null, h('th'), h('th', null, 'Read'), h('th', null, 'Write'), h('th', null, 'Execute'))));
      ['Owner', 'Group', 'Others'].forEach(function (who, r) { grid.appendChild(h('tr', null, h('td', null, who), [0, 1, 2].map(function (c) { var i = r * 3 + c; return h('td', null, h('input', { type: 'checkbox', checked: bits[i], onchange: function () { bits[i] = this.checked; sync(); } })); }))); });
      grid.appendChild(h('tr', null, h('td', null, 'Special'), ['setuid', 'setgid', 'sticky'].map(function (n, i) { return h('td', null, h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', fontFamily: 'var(--sans)' } }, h('input', { type: 'checkbox', checked: special[i], onchange: function () { special[i] = this.checked; sync(); } }), n)); })));
    }
    function sync() {
      var o = [0, 1, 2].map(function (r) { return (bits[r * 3] ? 4 : 0) + (bits[r * 3 + 1] ? 2 : 0) + (bits[r * 3 + 2] ? 1 : 0); }), sp = (special[0] ? 4 : 0) + (special[1] ? 2 : 0) + (special[2] ? 1 : 0);
      oct.value = (sp ? sp : '') + o.join('');
      var s = bits.map(function (b, i) { return b ? 'rwx'[i % 3] : '-'; });
      if (special[0]) s[2] = bits[2] ? 's' : 'S'; if (special[1]) s[5] = bits[5] ? 's' : 'S'; if (special[2]) s[8] = bits[8] ? 't' : 'T';
      sym.textContent = s.join('');
      cmd.textContent = 'chmod ' + oct.value + ' file\nchmod u=' + s.slice(0, 3).join('').replace(/-/g, '') + ',g=' + s.slice(3, 6).join('').replace(/-/g, '') + ',o=' + s.slice(6).join('').replace(/-/g, '') + ' file';
    }
    oct.addEventListener('input', function () { var v = oct.value.replace(/[^0-7]/g, ''); if (v.length < 3) return; var d = v.slice(-3).split('').map(Number), sp = v.length > 3 ? +v[v.length - 4] : 0; for (var r = 0; r < 3; r++) { bits[r * 3] = !!(d[r] & 4); bits[r * 3 + 1] = !!(d[r] & 2); bits[r * 3 + 2] = !!(d[r] & 1); } special = [!!(sp & 4), !!(sp & 2), !!(sp & 1)]; draw(); var keep = oct.value; sync(); oct.value = keep; });
    u.add(el, [h('div', { class: 'dt-row', style: { gap: '24px', marginBottom: '16px' } }, ui.field('Octal', oct), ui.field('Symbolic', sym)), grid, h('h3', { style: { fontSize: '14px', margin: '18px 0 8px' } }, 'Command'), cmd]); draw(); sync();
  } });

  /* ---------- Docker, meta tags, misc */
  T('docker-run-to-compose', 'Docker Run to Compose', 'Convert a docker run command into a docker-compose.yml service', { type: 'text', kw: 'docker compose convert yaml', alias: ['docker-run-to-docker-compose-converter'], fn: function (s) {
    var toks = [], re = /'([^']*)'|"((?:[^"\\]|\\.)*)"|(\S+)/g, m; s = s.replace(/\\\r?\n/g, ' ');
    while ((m = re.exec(s))) toks.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]);
    var i = toks.indexOf('run'); if (i < 0) throw new Error('Paste a command that starts with “docker run”.');
    var svc = { ports: [], volumes: [], environment: [], networks: [], labels: [], cap_add: [], devices: [], extra: {} }, image = '', cmd = [];
    for (i = i + 1; i < toks.length; i++) {
      var t = toks[i], val = function () { var eq = t.indexOf('='); return eq > 0 && t[0] === '-' && t[1] === '-' ? t.slice(eq + 1) : toks[++i]; }, key = t.replace(/=.*$/, '');
      if (image) { cmd.push(t); continue; }
      switch (key) {
        case '-p': case '--publish': svc.ports.push(val()); break;
        case '-v': case '--volume': case '--mount': svc.volumes.push(val()); break;
        case '-e': case '--env': svc.environment.push(val()); break;
        case '--env-file': svc.extra.env_file = val(); break;
        case '--name': svc.name = val(); break;
        case '--restart': svc.extra.restart = val(); break;
        case '--network': case '--net': svc.networks.push(val()); break;
        case '-l': case '--label': svc.labels.push(val()); break;
        case '-w': case '--workdir': svc.extra.working_dir = val(); break;
        case '-u': case '--user': svc.extra.user = val(); break;
        case '-h': case '--hostname': svc.extra.hostname = val(); break;
        case '--entrypoint': svc.extra.entrypoint = val(); break;
        case '--cap-add': svc.cap_add.push(val()); break;
        case '--device': svc.devices.push(val()); break;
        case '--privileged': svc.extra.privileged = true; break;
        case '-it': case '-ti': svc.extra.stdin_open = true; svc.extra.tty = true; break;
        case '-i': case '--interactive': svc.extra.stdin_open = true; break;
        case '-t': case '--tty': svc.extra.tty = true; break;
        case '--gpus': svc.extra.gpus = val(); break;
        case '--memory': case '-m': svc.extra.mem_limit = val(); break;
        case '--cpus': svc.extra.cpus = val(); break;
        case '-d': case '--detach': case '--rm': break;
        default: if (t[0] === '-') { if (toks[i + 1] && toks[i + 1][0] !== '-' && t.indexOf('=') < 0 && !/^-[a-z]$/i.test(t)) i++; } else image = t;
      }
    }
    var name = svc.name || (image.split('/').pop().split(':')[0] || 'app').replace(/[^\w-]/g, '');
    var y = ['services:', '  ' + name + ':', '    image: ' + image]; if (svc.name) y.push('    container_name: ' + svc.name);
    Object.keys(svc.extra).forEach(function (k) { y.push('    ' + k + ': ' + (typeof svc.extra[k] === 'string' && /[:#\s]/.test(svc.extra[k]) ? JSON.stringify(svc.extra[k]) : svc.extra[k])); });
    if (cmd.length) y.push('    command: ' + JSON.stringify(cmd));
    [['ports', svc.ports], ['volumes', svc.volumes], ['environment', svc.environment], ['networks', svc.networks], ['labels', svc.labels], ['cap_add', svc.cap_add], ['devices', svc.devices]].forEach(function (p) { if (p[1].length) { y.push('    ' + p[0] + ':'); p[1].forEach(function (v) { y.push('      - ' + (/[:#]|^\d/.test(v) ? JSON.stringify(v) : v)); }); } });
    if (svc.networks.length) { y.push('', 'networks:'); svc.networks.forEach(function (n) { y.push('  ' + n + ':', '    external: true'); }); }
    var vols = svc.volumes.map(function (v) { return v.split(':')[0]; }).filter(function (v) { return /^[\w-]+$/.test(v); });
    if (vols.length) { y.push('', 'volumes:'); vols.forEach(function (v) { y.push('  ' + v + ':'); }); }
    return J(y);
  }, sample: 'docker run -d --name web --restart unless-stopped -p 8080:80 -v site-data:/usr/share/nginx/html -e TZ=Asia/Kolkata nginx:1.27-alpine', dl: 'docker-compose.yml' });
  T('meta-tag-generator', 'Meta Tag Generator', 'Generate SEO, Open Graph and Twitter Card meta tags for a page', { type: 'form', kw: 'seo og open graph twitter card meta', alias: ['og-meta-generator'], opts: ['title|Page title|t|Dart Browser Tools', 'desc|Description|a|500+ free tools that run in your browser.', 'url|Canonical URL|url|https://dartbrowser.com/', 'img|Share image URL|url|https://dartbrowser.com/og-tools.png', 'site|Site name|t|Dart Browser', 'tw|Twitter / X handle|t|@dartbrowser', 'type|og:type|s|website|website,article,product,profile', 'robots|Robots|s|index|index=index + follow,noindex=noindex + nofollow', 'color|Theme colour|col|#F7F7F7'], fn: function (o) {
    var e = u.esc, t = [];
    t.push('<title>' + e(o.title) + '</title>', '<meta name="description" content="' + e(o.desc) + '">', '<link rel="canonical" href="' + e(o.url) + '">', '<meta name="robots" content="' + (o.robots === 'index' ? 'index, follow' : 'noindex, nofollow') + '">', '<meta name="theme-color" content="' + e(o.color) + '">', '', '<!-- Open Graph -->', '<meta property="og:type" content="' + e(o.type) + '">', '<meta property="og:site_name" content="' + e(o.site) + '">', '<meta property="og:title" content="' + e(o.title) + '">', '<meta property="og:description" content="' + e(o.desc) + '">', '<meta property="og:url" content="' + e(o.url) + '">');
    if (o.img) t.push('<meta property="og:image" content="' + e(o.img) + '">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">');
    t.push('', '<!-- Twitter / X -->', '<meta name="twitter:card" content="' + (o.img ? 'summary_large_image' : 'summary') + '">', '<meta name="twitter:title" content="' + e(o.title) + '">', '<meta name="twitter:description" content="' + e(o.desc) + '">'); if (o.img) t.push('<meta name="twitter:image" content="' + e(o.img) + '">'); if (o.tw) t.push('<meta name="twitter:site" content="' + e(o.tw) + '">');
    return { note: (o.title.length > 60 ? 'Title is ' + o.title.length + ' chars (aim for ≤ 60). ' : '') + (o.desc.length > 160 ? 'Description is ' + o.desc.length + ' chars (aim for ≤ 160).' : '') || null, text: J(t) };
  } });
  T('html-wysiwyg-editor', 'HTML WYSIWYG Editor', 'Write rich text visually and copy clean HTML', { type: 'custom', kw: 'rich text editor contenteditable html', mount: function (el) {
    var ed = h('div', { contenteditable: 'true', class: 'dt-box dt-html', style: { minHeight: '320px', outline: 'none' }, html: u.store.get('wysiwyg', '<h2>Hello!</h2><p>Type here and use the toolbar. The HTML updates on the right.</p><ul><li>Bold, italic, lists</li><li>Links and headings</li></ul>') });
    var out = ui.output({ label: 'HTML', dl: 'content.html' });
    function sync() { u.store.set('wysiwyg', ed.innerHTML); out.set(ed.innerHTML.replace(/<(\/?)(p|h[1-6]|ul|ol|li|blockquote|div|pre)>/g, function (m, c, t) { return (c ? '' : '\n') + m; }).trim()); }
    function cmd(c, v) { document.execCommand(c, false, v); ed.focus(); sync(); }
    var bar = h('div', { class: 'dt-row', style: { marginBottom: '10px' } }, [['B', 'bold'], ['I', 'italic'], ['U', 'underline'], ['S', 'strikeThrough'], ['H1', 'formatBlock', 'h1'], ['H2', 'formatBlock', 'h2'], ['P', 'formatBlock', 'p'], ['Quote', 'formatBlock', 'blockquote'], ['• List', 'insertUnorderedList'], ['1. List', 'insertOrderedList'], ['Clear', 'removeFormat']].map(function (b) { return ui.btn(b[0], function () { cmd(b[1], b[2]); }, 'sm'); }).concat([ui.btn('Link', function () { var url = prompt('Link URL', 'https://'); if (url) cmd('createLink', url); }, 'sm', 'link')]));
    ed.addEventListener('input', u.debounce(sync, 150));
    u.add(el, [bar, h('div', { class: 'dt-split' }, ed, out.el)]); sync();
  } });
  T('code-to-image', 'Code to Image', 'Turn code snippets into beautiful, shareable images', { type: 'custom', feat: 1, kw: 'carbon screenshot code snippet png', mount: function (el) {
    var vals = { theme: 'dark', bg: 'grad1', pad: 48, title: 'app.js', win: true, ln: true, fs: 15 };
    var opts = ui.opts(['theme|Theme|g|dark|dark=Dark,light=Light', 'bg|Background|s|grad1|grad1=Indigo dusk,grad2=Peach,grad3=Mint,grad4=Mono,none=Transparent', 'pad|Padding|r|48|0,120,4', 'fs|Font size|r|15|10,24,1', 'title|Window title|t|app.js', 'win|Window controls|c|1', 'ln|Line numbers|c|1'], vals, function () { draw(); });
    var ta = ui.ta({ rows: 14, value: u.store.get('c2i', "function greet(name) {\n  // Everything runs locally\n  const msg = `Hello, ${name}!`;\n  return msg.toUpperCase();\n}\n\nconsole.log(greet('Dart'));") });
    var cv = h('canvas', { class: 'dt-cv' });
    ta.addEventListener('input', u.debounce(function () { u.store.set('c2i', ta.value); draw(); }, 150));
    var KWS = /\b(function|const|let|var|return|if|else|for|while|class|new|import|from|export|default|async|await|try|catch|throw|def|self|None|True|False|public|private|static|void|int|string|bool|fn|pub|use|struct|impl|match|package|func|type|interface|extends|implements|this|null|undefined|true|false|in|of|switch|case|break|continue)\b/;
    function tokenize(line) { var re = /(\/\/.*|#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+)|(.)/g, m, out = []; while ((m = re.exec(line))) { out.push([m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? (KWS.test(m[4]) ? 'k' : 'f') : m[5] ? (KWS.test(m[5]) ? 'k' : 'v') : m[6] ? 'w' : 'p', m[0]]); } return out; }
    var TH = { dark: { bg: '#16161d', fg: '#e6e6ef', c: '#6b7089', s: '#a6e3a1', n: '#fab387', k: '#cba6f7', f: '#89b4fa', v: '#e6e6ef', p: '#94a0c0', ln: '#4a4f66', bar: '#1f1f29' }, light: { bg: '#ffffff', fg: '#1f1f1f', c: '#8a8f98', s: '#22863a', n: '#d1640a', k: '#7c3aed', f: '#1d4fa8', v: '#1f1f1f', p: '#5a5a5a', ln: '#b8b8b8', bar: '#f3f3f3' } };
    var BG = { grad1: ['#4B55DB', '#C86DD7'], grad2: ['#FFB199', '#FF6A88'], grad3: ['#43E97B', '#38F9D7'], grad4: ['#3A3A3A', '#141414'] };
    function draw() {
      var th = TH[vals.theme], fs = +vals.fs, lh = Math.round(fs * 1.6), lines = ta.value.replace(/\t/g, '  ').split('\n'), font = fs + 'px "DM Mono", ui-monospace, monospace';
      var x0 = u.ctx(u.canvas(1, 1)); x0.font = font; var cw = x0.measureText('M').width;
      var gutter = vals.ln ? (String(lines.length).length + 2) * cw : 0, maxw = Math.max.apply(null, lines.map(function (l) { return l.length; })) * cw;
      var pad = +vals.pad, barH = vals.win ? 44 : 14, iw = Math.max(320, gutter + maxw + 44), ih = barH + lines.length * lh + 26, W = iw + pad * 2, H = ih + pad * 2, S = 2;
      cv.width = W * S; cv.height = H * S; var x = cv.getContext('2d'); x.scale(S, S);
      if (vals.bg !== 'none') { var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, BG[vals.bg][0]); g.addColorStop(1, BG[vals.bg][1]); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 40; x.shadowOffsetY = 16; x.fillStyle = th.bg; rr(x, pad, pad, iw, ih, 12); x.fill(); x.restore();
      if (vals.win) { [['#ff5f57', 0], ['#febc2e', 1], ['#28c840', 2]].forEach(function (c) { x.fillStyle = c[0]; x.beginPath(); x.arc(pad + 22 + c[1] * 20, pad + 22, 6, 0, 7); x.fill(); }); x.fillStyle = th.c; x.font = '500 13px "Inter Tight", system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(vals.title, pad + iw / 2, pad + 27); x.textAlign = 'left'; }
      x.font = font; x.textBaseline = 'alphabetic';
      lines.forEach(function (l, i) { var y = pad + barH + 14 + i * lh + fs; var cx = pad + 22; if (vals.ln) { x.fillStyle = th.ln; x.fillText(u.pad(i + 1, String(lines.length).length, ' '), cx, y); cx += gutter; } tokenize(l).forEach(function (t) { x.fillStyle = th[t[0]] || th.fg; x.fillText(t[1], cx, y); cx += x.measureText(t[1]).width; }); });
    }
    function rr(x, a, b, w, hh, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + hh, r); x.arcTo(a + w, b + hh, a, b + hh, r); x.arcTo(a, b + hh, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
    var dl = ui.btn('Download PNG', function () { u.toBlob(cv).then(function (b) { u.dl(b, (vals.title || 'code').replace(/\W+/g, '-') + '.png'); }); }, 'primary', 'download');
    var cp = ui.btn('Copy image', function () { u.toBlob(cv).then(function (b) { if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(function () { u.toast('Image copied'); }); else u.toast('Copying images is not supported here', 'err'); }); }, '', 'copy');
    u.add(el, [h('div', { class: 'dt-split3' }, h('div', { class: 'dt-side-panel' }, opts, h('div', { class: 'dt-actions' }, dl, cp)), h('div', null, h('div', { class: 'dt-pane', style: { marginBottom: '12px' } }, ta), h('div', { class: 'dt-preview' }, cv)))]);
    (document.fonts ? document.fonts.load('15px "DM Mono"') : Promise.resolve()).then(draw, draw);
  } });
});
