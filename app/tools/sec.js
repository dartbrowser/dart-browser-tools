// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Security tools: passwords, keys, encryption, certificates, metadata */
DT.module('security', 'sec', function (T, u, ui, DT) {
  var h = u.h;
  var L = function (s) { return u.lines(s); };
  var J = function (a) { return a.join('\n'); };

  /* ---------- passwords */
  var SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', num: '0123456789', sym: '!@#$%^&*()-_=+[]{};:,.?/~' };
  function genPassword(o) {
    var sets = ['upper', 'lower', 'num', 'sym'].filter(function (k) { return o[k]; }).map(function (k) { var s = SETS[k]; if (o.nolook) s = s.replace(/[0OoIl1|]/g, ''); if (k === 'sym' && o.symset) s = o.symset; return s; });
    if (!sets.length) throw new Error('Choose at least one character type.');
    var all = sets.join(''), len = Math.max(sets.length, Math.min(256, +o.len || 16)), pw = sets.map(function (s) { return s[u.rand(s.length)]; });
    while (pw.length < len) pw.push(all[u.rand(all.length)]);
    return { pw: u.shuffle(pw).join(''), bits: Math.round(len * Math.log2(all.length)) };
  }
  function strengthLabel(bits) { return bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong'; }
  T('password-generator', 'Password Generator', 'Generate strong, random passwords with the Web Crypto API', { type: 'gen', feat: 1, kw: 'random secure password create', opts: ['len|Length|r|20|6,128,1', 'n|How many|n|1|1,100,1', 'upper|Uppercase (A–Z)|c|1', 'lower|Lowercase (a–z)|c|1', 'num|Numbers (0–9)|c|1', 'sym|Symbols|c|1', 'nolook|Avoid look-alike characters|c|0', 'symset|Allowed symbols|t|!@#$%^&*()-_=+[]{};:,.?/~|sym'], fn: function (o) {
    var r = Array.from({ length: Math.min(100, +o.n || 1) }, function () { return genPassword(o); });
    return { cards: [[r.length === 1 ? 'Password' : r.length + ' passwords', r.length === 1 ? r[0].pw : '', r[0].bits + ' bits of entropy · ' + strengthLabel(r[0].bits)]], text: J(r.map(function (x) { return x.pw; })) };
  }, out: 'Password' });
  var WORDS = null;
  function words() { return WORDS ? Promise.resolve(WORDS) : DT.text('data/bip39-english.txt').then(function (t) { WORDS = t.trim().split(/\s+/); return WORDS; }); }
  T('passphrase-generator', 'Passphrase Generator', 'Create memorable diceware-style passphrases from a 2,048-word list', { type: 'gen', kw: 'diceware words memorable password', opts: ['n|Words|r|5|3,12,1', 'sep|Separator|s|-|-=Hyphen ( - ),space=Space,.=Dot,_=Underscore,none=None', 'cap|Capitalize words|c|1', 'num|Add a number|c|1', 'sym|Add a symbol|c|0', 'count|How many|n|5|1,50,1'], fn: function (o) {
    return words().then(function (W) {
      var sep = o.sep === 'space' ? ' ' : o.sep === 'none' ? '' : o.sep;
      var list = Array.from({ length: +o.count || 1 }, function () {
        var w = Array.from({ length: +o.n || 5 }, function () { var x = W[u.rand(W.length)]; return o.cap ? x[0].toUpperCase() + x.slice(1) : x; });
        if (o.num) w[u.rand(w.length)] += u.rand(10); if (o.sym) w[u.rand(w.length)] += '!@#$%&*?'[u.rand(8)];
        return w.join(sep);
      });
      var bits = Math.round((+o.n || 5) * 11 + (o.num ? 3.3 : 0) + (o.sym ? 3 : 0));
      return { cards: [['Entropy', bits + ' bits', strengthLabel(bits)]], text: J(list) };
    });
  } });
  var COMMON = 'password 123456 123456789 12345678 12345 qwerty abc123 password1 111111 iloveyou admin welcome monkey dragon letmein football baseball sunshine princess master shadow superman trustno1 login starwars whatever qazwsx 1q2w3e4r passw0rd zaq12wsx michael jennifer hunter ashley 654321 000000 charlie donald freedom'.split(' ');
  function analyse(pw) {
    var len = Array.from(pw).length, pool = (/[a-z]/.test(pw) ? 26 : 0) + (/[A-Z]/.test(pw) ? 26 : 0) + (/\d/.test(pw) ? 10 : 0) + (/[^\w\s]/.test(pw) ? 32 : 0) + (/\s/.test(pw) ? 1 : 0) + (/[^\x00-\x7F]/.test(pw) ? 100 : 0);
    var bits = len * Math.log2(Math.max(pool, 1)), issues = [];
    var low = pw.toLowerCase();
    if (COMMON.indexOf(low.replace(/[^a-z0-9]/g, '')) >= 0 || COMMON.some(function (c) { return c.length > 5 && low.indexOf(c) >= 0; })) { issues.push('Contains a very common password'); bits = Math.min(bits, 10); }
    if (/(.)\1{2,}/.test(pw)) { issues.push('Repeated characters (aaa)'); bits -= 6; }
    if (/(abc|bcd|cde|def|123|234|345|456|567|678|789|qwe|wer|ert|asd|sdf|zxc)/i.test(pw)) { issues.push('Keyboard or alphabet sequence'); bits -= 8; }
    if (/(19|20)\d{2}/.test(pw)) { issues.push('Looks like it contains a year'); bits -= 5; }
    if (len < 12) issues.push('Shorter than 12 characters');
    if (pool <= 26) issues.push('Uses only one kind of character');
    bits = Math.max(0, bits);
    return { bits: bits, issues: issues, len: len, pool: pool };
  }
  function crack(bits, rate) { var s = Math.pow(2, bits) / 2 / rate; if (s < 1) return 'instantly'; var U = [[31536000 * 1e9, 'billion years'], [31536000 * 1e6, 'million years'], [31536000 * 1000, 'thousand years'], [31536000, 'years'], [2592000, 'months'], [86400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds']]; for (var i = 0; i < U.length; i++) if (s >= U[i][0]) return (s / U[i][0] > 1e6 ? 'centuries+' : u.fmt(s / U[i][0], 0) + ' ' + U[i][1]); return 'instantly'; }
  T('password-strength', 'Password Strength Checker', 'Estimate entropy and crack time, and spot weak patterns — offline', { type: 'text', mono: true, kw: 'password strength test entropy crack time', alias: ['password-strength-analyser'], in: 'Password (never leaves this page)', ph: 'Type a password…', fn: function (s) {
    var a = analyse(s);
    return { cards: [[strengthLabel(a.bits), Math.round(a.bits) + ' bits of entropy', a.len + ' characters from a pool of ' + a.pool], ['Online attack (100/hour)', crack(a.bits, 100 / 3600)], ['Offline, slow hash (10k/s)', crack(a.bits, 1e4)], ['Offline, fast hash (10B/s)', crack(a.bits, 1e10)]], kv: a.issues.length ? ['Weaknesses'].concat(a.issues.map(function (x, i) { return [String(i + 1), x]; })) : null };
  }, stats: false, rows: 3 });
  T('pin-generator', 'PIN Generator', 'Generate random numeric PINs, avoiding easy patterns', { type: 'gen', kw: 'pin code numeric random', opts: ['len|Digits|n|6|3,16,1', 'n|How many|n|10|1,500,1', 'safe|Avoid repeats & sequences (1111, 1234)|c|1'], fn: function (o) {
    return J(Array.from({ length: Math.min(500, +o.n || 1) }, function () { var p; do { p = Array.from({ length: +o.len || 6 }, function () { return u.rand(10); }).join(''); } while (o.safe && (/(\d)\1{2,}/.test(p) || '0123456789012'.indexOf(p) >= 0 || '9876543210987'.indexOf(p) >= 0 || /^(19|20)\d\d$/.test(p))); return p; }));
  } });
  T('random-hex', 'Random Hex Generator', 'Generate cryptographically random hexadecimal strings', { type: 'gen', kw: 'hex random bytes key', opts: ['bytes|Bytes|n|32|1,1024,1', 'n|How many|n|5|1,200,1', 'up|Uppercase|c|0', 'pre|0x prefix|c|0'], fn: function (o) { return J(Array.from({ length: +o.n || 1 }, function () { var x = u.hex(u.randBytes(+o.bytes || 32)); if (o.up) x = x.toUpperCase(); return (o.pre ? '0x' : '') + x; })); } });
  T('random-base64', 'Random Base64 Generator', 'Generate random Base64 or Base64URL strings from secure random bytes', { type: 'gen', kw: 'base64 random secret token', opts: ['bytes|Bytes|n|32|1,1024,1', 'n|How many|n|5|1,200,1', 'url|URL-safe (no padding)|c|0'], fn: function (o) { return J(Array.from({ length: +o.n || 1 }, function () { var x = u.b64(u.randBytes(+o.bytes || 32)); return o.url ? x.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : x; })); } });
  T('secret-generator', 'Secret Key Generator', 'Generate API keys, JWT secrets, session secrets and encryption keys', { type: 'gen', kw: 'api key jwt secret django laravel app key', opts: ['kind|For|s|jwt|jwt=JWT / HMAC secret (256-bit),aes=AES-256 key (hex),api=API key (prefixed),django=Django SECRET_KEY,laravel=Laravel APP_KEY,rails=Rails secret_key_base,uuid=UUID token', 'prefix|API key prefix|t|sk_live_|kind=api'], fn: function (o) {
    switch (o.kind) {
      case 'jwt': return u.b64(u.randBytes(32)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      case 'aes': return u.hex(u.randBytes(32));
      case 'api': return o.prefix + Array.from(u.randBytes(32)).map(function (b) { return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[b % 62]; }).join('');
      case 'django': var cs = 'abcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*(-_=+)'; return Array.from({ length: 50 }, function () { return cs[u.rand(cs.length)]; }).join('');
      case 'laravel': return 'base64:' + u.b64(u.randBytes(32));
      case 'rails': return u.hex(u.randBytes(64));
      default: return u.uuid().replace(/-/g, '') + u.uuid().replace(/-/g, '');
    }
  } });

  /* ---------- encryption (AES-256-GCM + PBKDF2) */
  var MAGIC = u.enc('DTE1'), ITER = 250000;
  function deriveKey(pass, salt) { return crypto.subtle.importKey('raw', u.enc(pass), 'PBKDF2', false, ['deriveKey']).then(function (k) { return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: ITER, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }); }
  function encrypt(bytes, pass) { var salt = u.randBytes(16), iv = u.randBytes(12); return deriveKey(pass, salt).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, bytes); }).then(function (ct) { var out = new Uint8Array(4 + 16 + 12 + ct.byteLength); out.set(MAGIC); out.set(salt, 4); out.set(iv, 20); out.set(new Uint8Array(ct), 32); return out; }); }
  function decrypt(bytes, pass) { if (u.dec(bytes.slice(0, 4)) !== 'DTE1') return Promise.reject(new Error('This was not encrypted with Dart Browser Tools (missing DTE1 header).')); return deriveKey(pass, bytes.slice(4, 20)).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(20, 32) }, k, bytes.slice(32)); }).then(function (p) { return new Uint8Array(p); }, function () { throw new Error('Wrong password, or the data was changed.'); }); }
  DT.aes = { encrypt: encrypt, decrypt: decrypt };
  var ENC_NOTE = 'AES-256-GCM with a PBKDF2-SHA-256 key (250,000 iterations). Only someone with the password can decrypt it.';
  T('encrypt-text', 'Encrypt Text', 'Encrypt a message with a password using AES-256-GCM', { type: 'text', feat: 1, kw: 'aes encrypt password cipher secret message', alias: ['encryption', 'cypher'], opts: ['pass|Password|pw|'], live: false, btn: 'Encrypt', fn: function (s, o) { if (!o.pass) throw new Error('Enter a password first.'); return encrypt(u.enc(s), o.pass).then(function (b) { return { note: ENC_NOTE, text: u.b64(b) }; }); } });
  T('decrypt-text', 'Decrypt Text', 'Decrypt a message encrypted with the Encrypt Text tool', { type: 'text', kw: 'aes decrypt password', opts: ['pass|Password|pw|'], live: false, btn: 'Decrypt', fn: function (s, o) { return decrypt(u.unb64(s.trim()), o.pass).then(function (b) { return u.dec(b); }); } });
  T('encrypt-file', 'Encrypt File', 'Password-protect any file with AES-256-GCM before you share or store it', { type: 'files', cat: 'files', multi: true, order: false, kw: 'encrypt file password protect aes', opts: ['pass|Password|pw|', 'pass2|Confirm password|pw|'], btn: 'Encrypt', btnIcon: 'lock', fn: function (fs, o, ctx) {
    if (!o.pass) throw new Error('Enter a password.'); if (o.pass !== o.pass2) throw new Error('The passwords do not match.');
    var out = [];
    return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length, 'Encrypting ' + f.name); return u.readBuf(f).then(function (b) { var nm = u.enc(f.name), payload = new Uint8Array(2 + nm.length + b.length); payload[0] = nm.length >> 8; payload[1] = nm.length & 255; payload.set(nm, 2); payload.set(b, 2 + nm.length); return encrypt(payload, o.pass); }).then(function (e) { out.push({ name: f.name + '.dtenc', blob: new Blob([e], { type: 'application/octet-stream' }) }); }); }); }, Promise.resolve()).then(function () { return { note: ENC_NOTE + ' Decrypt with the Decrypt File tool.', files: out }; });
  } });
  T('decrypt-file', 'Decrypt File', 'Decrypt .dtenc files made with Encrypt File', { type: 'files', cat: 'files', multi: true, order: false, accept: '.dtenc', kw: 'decrypt file password', opts: ['pass|Password|pw|'], btn: 'Decrypt', btnIcon: 'lock-open', fn: function (fs, o, ctx) {
    var out = [];
    return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length, 'Decrypting ' + f.name); return u.readBuf(f).then(function (b) { return decrypt(b, o.pass); }).then(function (d) { var n = (d[0] << 8) | d[1], name = u.dec(d.slice(2, 2 + n)); out.push({ name: name, blob: new Blob([d.slice(2 + n)]) }); }); }); }, Promise.resolve()).then(function () { return { files: out }; });
  } });

  /* ---------- bcrypt, htpasswd */
  T('bcrypt', 'Bcrypt Hash Generator & Checker', 'Hash passwords with bcrypt, or check a password against a bcrypt hash', { type: 'form', manual: true, libs: ['bcrypt'], kw: 'bcrypt hash verify password', opts: ['pw|Password|t|', 'cost|Cost factor|r|10|4,14,1', 'hash|Hash to check against (optional)|t|'], btn: 'Hash', fn: function (o) {
    var b = DT.lib('bcrypt');
    return b.then(function (bc) {
      if (!o.pw) return { note: 'Type a password, then press Hash.' };
      var t0 = performance.now(), hash = bc.hashSync(o.pw, bc.genSaltSync(+o.cost)), ms = Math.round(performance.now() - t0);
      var res = { kv: [['Hash', hash], ['Cost', o.cost + '  (' + Math.pow(2, +o.cost) + ' rounds, ' + ms + ' ms here)']] };
      if (o.hash) res.kv.push(['Matches given hash', bc.compareSync(o.pw, o.hash.trim()) ? '✓ Yes' : '✗ No']);
      return res;
    });
  } });
  function apr1(pw, salt) {
    var P = u.enc(pw), S = u.enc(salt), magic = u.enc('$apr1$'), cat = function () { var n = 0; for (var i = 0; i < arguments.length; i++) n += arguments[i].length; var o = new Uint8Array(n), k = 0; for (i = 0; i < arguments.length; i++) { o.set(arguments[i], k); k += arguments[i].length; } return o; };
    var md = function (b) { return u.unhex(u.md5(b)); };
    var fin = md(cat(P, S, P)), ctx = cat(P, magic, S);
    for (var pl = P.length; pl > 0; pl -= 16) ctx = cat(ctx, fin.slice(0, Math.min(16, pl)));
    for (var i = P.length; i; i >>= 1) ctx = cat(ctx, i & 1 ? new Uint8Array(1) : P.slice(0, 1));
    fin = md(ctx);
    for (i = 0; i < 1000; i++) { var c = i & 1 ? P : fin; if (i % 3) c = cat(c, S); if (i % 7) c = cat(c, P); c = cat(c, i & 1 ? fin : P); fin = md(c); }
    var it = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', out = '';
    function to64(v, n) { var s = ''; while (n-- > 0) { s += it[v & 0x3f]; v >>= 6; } return s; }
    out += to64((fin[0] << 16) | (fin[6] << 8) | fin[12], 4) + to64((fin[1] << 16) | (fin[7] << 8) | fin[13], 4) + to64((fin[2] << 16) | (fin[8] << 8) | fin[14], 4) + to64((fin[3] << 16) | (fin[9] << 8) | fin[15], 4) + to64((fin[4] << 16) | (fin[10] << 8) | fin[5], 4) + to64(fin[11], 2);
    return '$apr1$' + salt + '$' + out;
  }
  T('htpasswd-generator', 'htpasswd Generator', 'Create .htpasswd entries for Apache and Nginx basic auth (bcrypt, APR1-MD5, SHA-1)', { type: 'form', manual: true, libs: ['bcrypt'], kw: 'htpasswd apache nginx basic auth', opts: ['user|Username|t|admin', 'pw|Password|pw|', 'alg|Algorithm|g|bcrypt|bcrypt=bcrypt (recommended),apr1=APR1-MD5,sha=SHA-1'], btn: 'Generate', fn: function (o) {
    if (!o.pw) return { note: 'Enter a username and password.' };
    if (o.alg === 'sha') return u.sha('SHA-1', o.pw).then(function (hx) { return { text: o.user + ':{SHA}' + u.b64(u.unhex(hx)) }; });
    if (o.alg === 'apr1') { var salt = Array.from(u.randBytes(8)).map(function (b) { return './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[b % 64]; }).join(''); return { text: o.user + ':' + apr1(o.pw, salt) }; }
    return DT.lib('bcrypt').then(function (bc) { return { text: o.user + ':' + bc.hashSync(o.pw, bc.genSaltSync(10)).replace(/^\$2a\$/, '$2y$') }; });
  } });
  T('hash-identifier', 'Hash Identifier', 'Guess which algorithm produced a hash (MD5, SHA-*, bcrypt, Argon2, NTLM…)', { type: 'text', kw: 'identify hash type crack', fn: function (s) {
    return { kv: L(s).filter(function (x) { return x.trim(); }).map(function (x) {
      var t = x.trim(), g = [];
      if (/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(t)) g.push('bcrypt'); else if (/^\$argon2(id|i|d)\$/.test(t)) g.push('Argon2'); else if (/^\$6\$/.test(t)) g.push('SHA-512 crypt'); else if (/^\$5\$/.test(t)) g.push('SHA-256 crypt'); else if (/^\$1\$/.test(t)) g.push('MD5 crypt'); else if (/^\$apr1\$/.test(t)) g.push('Apache APR1-MD5'); else if (/^\$y\$/.test(t)) g.push('yescrypt'); else if (/^pbkdf2_sha256\$/.test(t)) g.push('Django PBKDF2-SHA256'); else if (/^\{SHA\}/.test(t)) g.push('SHA-1 (LDAP/htpasswd)'); else if (/^\{SSHA\}/.test(t)) g.push('Salted SHA-1 (LDAP)'); else if (/^scrypt:/.test(t)) g.push('scrypt');
      else if (/^[0-9a-f]+$/i.test(t)) { var n = t.length; g = ({ 8: ['CRC32', 'Adler-32'], 16: ['MySQL 3.x', 'Half MD5'], 32: ['MD5', 'NTLM', 'MD4', 'LM'], 40: ['SHA-1', 'RIPEMD-160', 'MySQL 4.1+ (without *)'], 56: ['SHA-224', 'SHA3-224'], 64: ['SHA-256', 'SHA3-256', 'BLAKE2s', 'Keccak-256'], 96: ['SHA-384', 'SHA3-384'], 128: ['SHA-512', 'SHA3-512', 'BLAKE2b', 'Whirlpool'] })[n] || ['Unknown hex hash (' + n + ' chars)']; }
      else if (/^\*[0-9A-F]{40}$/.test(t)) g.push('MySQL 4.1+ PASSWORD()'); else if (/^[A-Za-z0-9+/]{43}=$/.test(t)) g.push('SHA-256 (Base64)'); else if (/^[A-Za-z0-9+/]{27}=$/.test(t)) g.push('SHA-1 (Base64)'); else if (/^[A-Za-z0-9+/]{22}==$/.test(t)) g.push('MD5 (Base64)'); else g.push('Not recognised');
      return [t.length > 40 ? t.slice(0, 40) + '…' : t, g.join(' · ')];
    }) };
  }, sample: '5f4dcc3b5aa765d61d8327deb882cf99\n$2b$12$KIX6Jt0yPq9cMBNJ5Nzd0uJcFvQz7m3kQdZf8xWlI0sUeW1J2b8Rq\ne3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' });
  T('sri-hash-generator', 'SRI Hash Generator', 'Create Subresource Integrity hashes for scripts and stylesheets', { type: 'files', anyType: true, auto: true, kw: 'integrity sha384 cdn script', accept: '.js,.css,.mjs', fn: function (f) {
    return u.readBuf(f).then(function (b) { return Promise.all(['SHA-256', 'SHA-384', 'SHA-512'].map(function (a) { return u.sha(a, b); })).then(function (r) {
      var i384 = 'sha384-' + u.b64(u.unhex(r[1]));
      var tag = /\.css$/i.test(f.name) ? '<link rel="stylesheet" href="' + f.name + '" integrity="' + i384 + '" crossorigin="anonymous">' : '<script src="' + f.name + '" integrity="' + i384 + '" crossorigin="anonymous"></script>';
      return { kv: [['sha256', 'sha256-' + u.b64(u.unhex(r[0]))], ['sha384', i384], ['sha512', 'sha512-' + u.b64(u.unhex(r[2]))]], text: tag };
    }); });
  } });

  /* ---------- TOTP */
  function b32dec(s) { var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', t = s.toUpperCase().replace(/[\s=-]/g, ''), out = [], bits = 0, v = 0; for (var i = 0; i < t.length; i++) { var k = A.indexOf(t[i]); if (k < 0) throw new Error('Secret must be Base32 (A–Z, 2–7).'); v = (v << 5) | k; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); }
  function b32enc(b) { var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', out = '', bits = 0, v = 0; for (var i = 0; i < b.length; i++) { v = (v << 8) | b[i]; bits += 8; while (bits >= 5) { out += A[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += A[(v << (5 - bits)) & 31]; return out; }
  function totp(secret, step, digits, alg, t) { var c = Math.floor((t || Date.now()) / 1000 / step), msg = new Uint8Array(8); for (var i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); } return u.hmac(alg, b32dec(secret), msg).then(function (hm) { var off = hm[hm.length - 1] & 15, bin = ((hm[off] & 0x7f) << 24) | (hm[off + 1] << 16) | (hm[off + 2] << 8) | hm[off + 3]; return u.pad(bin % Math.pow(10, digits), digits); }); }
  T('totp-generator', 'TOTP / 2FA Code Generator', 'Generate time-based one-time passwords (Google Authenticator compatible) and setup QR codes', { type: 'custom', kw: 'otp 2fa authenticator mfa totp google', alias: ['otp-generator'], mount: function (el) {
    var vals = { secret: b32enc(u.randBytes(20)), issuer: 'Dart', account: 'you@example.com', digits: '6', period: 30, alg: 'SHA-1' };
    var opts = ui.opts(['secret|Secret (Base32)|t|', 'issuer|Issuer|t|', 'account|Account|t|', 'digits|Digits|g|6|6,8', 'period|Period (seconds)|n|30|10,120,1', 'alg|Algorithm|g|SHA-1|SHA-1,SHA-256,SHA-512'], vals, function () { tick(true); });
    var code = h('div', { class: 'dt-big', style: { fontFamily: 'var(--mono)', letterSpacing: '.08em' } }, '······'), next = h('div', { class: 'dt-muted' }), bar = h('div', { class: 'dt-bar', style: { marginTop: '12px' } }, h('i')), qr = h('div', { style: { marginTop: '14px' } }), uri = h('div', { class: 'dt-pre', style: { fontSize: '12px' } });
    var timer, lastUri = '';
    function tick(force) {
      if (!document.body.contains(el)) { clearInterval(timer); return; }
      var p = +vals.period || 30, rem = p - Math.floor(Date.now() / 1000) % p;
      bar.firstChild.style.width = (rem / p * 100) + '%';
      totp(vals.secret, p, +vals.digits, vals.alg).then(function (c) { code.textContent = c.replace(/(\d{3})(?=\d)/g, '$1 '); next.textContent = 'Refreshes in ' + rem + ' s'; code.onclick = function () { u.copy(c); }; }, function (e) { code.textContent = '—'; next.textContent = e.message; });
      var s = 'otpauth://totp/' + encodeURIComponent(vals.issuer + ':' + vals.account) + '?secret=' + vals.secret.replace(/\s/g, '') + '&issuer=' + encodeURIComponent(vals.issuer) + (vals.alg !== 'SHA-1' ? '&algorithm=' + vals.alg.replace('-', '') : '') + (vals.digits !== '6' ? '&digits=' + vals.digits : '') + (+vals.period !== 30 ? '&period=' + vals.period : '');
      if (force || s !== lastUri) { lastUri = s; uri.textContent = s; DT.lib('qrcode').then(function (q) { var g = q(0, 'M'); g.addData(s); g.make(); qr.innerHTML = g.createSvgTag({ cellSize: 4, margin: 2 }); }); }
    }
    timer = setInterval(tick, 1000); DT.cleanup = function () { clearInterval(timer); };
    u.add(el, [h('div', { class: 'dt-gen' }, h('div', { class: 'dt-side-panel' }, opts, h('div', { class: 'dt-actions' }, ui.btn('New secret', function () { vals.secret = b32enc(u.randBytes(20)); u.$('input', opts).value = vals.secret; tick(true); }, '', 'refresh-cw'))),
      h('div', { class: 'dt-box' }, h('div', { class: 'dt-muted' }, 'Current code — click to copy'), code, next, bar, qr, h('div', { class: 'dt-muted', style: { margin: '10px 0 6px' } }, 'Scan the QR code with an authenticator app, or add this URI:'), uri))]);
    tick(true);
  } });

  /* ---------- keys */
  function pem(label, buf) { return '-----BEGIN ' + label + '-----\n' + u.b64(new Uint8Array(buf)).replace(/(.{64})/g, '$1\n').replace(/\n$/, '') + '\n-----END ' + label + '-----'; }
  function sshStr(b) { b = u.toU8(b); var o = new Uint8Array(4 + b.length); new DataView(o.buffer).setUint32(0, b.length); o.set(b, 4); return o; }
  function mpint(b) { b = u.toU8(b); var i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) { var c = new Uint8Array(b.length + 1); c.set(b, 1); b = c; } return sshStr(b); }
  function cat() { var n = 0, i, k = 0; for (i = 0; i < arguments.length; i++) n += arguments[i].length; var o = new Uint8Array(n); for (i = 0; i < arguments.length; i++) { o.set(arguments[i], k); k += arguments[i].length; } return o; }
  function b64u(s) { return u.unb64(s); }
  function genKeys(alg, bits) {
    var a = alg === 'rsa' ? { name: 'RSASSA-PKCS1-v1_5', modulusLength: +bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } : alg === 'rsa-oaep' ? { name: 'RSA-OAEP', modulusLength: +bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } : alg === 'ed25519' ? { name: 'Ed25519' } : alg === 'x25519' ? { name: 'X25519' } : { name: 'ECDSA', namedCurve: alg };
    var usage = alg === 'rsa-oaep' ? ['encrypt', 'decrypt'] : alg === 'x25519' ? ['deriveBits'] : ['sign', 'verify'];
    return crypto.subtle.generateKey(a, true, usage).catch(function () { throw new Error(alg + ' keys are not supported by this browser yet.'); });
  }
  function sshPublic(alg, kp, comment) {
    return crypto.subtle.exportKey('jwk', kp.publicKey).then(function (j) {
      var blob, type;
      if (alg === 'ed25519') { type = 'ssh-ed25519'; blob = cat(sshStr('ssh-ed25519'), sshStr(b64u(j.x))); }
      else if (/^rsa/.test(alg)) { type = 'ssh-rsa'; blob = cat(sshStr('ssh-rsa'), mpint(b64u(j.e)), mpint(b64u(j.n))); }
      else { var c = { 'P-256': 'nistp256', 'P-384': 'nistp384', 'P-521': 'nistp521' }[alg]; type = 'ecdsa-sha2-' + c; blob = cat(sshStr(type), sshStr(c), sshStr(cat(new Uint8Array([4]), b64u(j.x), b64u(j.y)))); }
      return { line: type + ' ' + u.b64(blob) + (comment ? ' ' + comment : ''), blob: blob };
    });
  }
  function opensshEd25519Private(kp, pubBlob, comment) {
    return Promise.all([crypto.subtle.exportKey('pkcs8', kp.privateKey), crypto.subtle.exportKey('raw', kp.publicKey)]).then(function (r) {
      var seed = new Uint8Array(r[0]).slice(-32), pub = new Uint8Array(r[1]), chk = u.randBytes(4);
      var priv = cat(chk, chk, sshStr('ssh-ed25519'), sshStr(pub), sshStr(cat(seed, pub)), sshStr(comment || ''));
      var padn = (8 - priv.length % 8) % 8, pad = new Uint8Array(padn); for (var i = 0; i < padn; i++) pad[i] = i + 1;
      var body = cat(u.enc('openssh-key-v1\0'), sshStr('none'), sshStr('none'), sshStr(new Uint8Array(0)), new Uint8Array([0, 0, 0, 1]), sshStr(pubBlob), sshStr(cat(priv, pad)));
      return '-----BEGIN OPENSSH PRIVATE KEY-----\n' + u.b64(body).replace(/(.{70})/g, '$1\n').replace(/\n$/, '') + '\n-----END OPENSSH PRIVATE KEY-----\n';
    });
  }
  function fingerprint(blob) { return u.sha('SHA-256', blob).then(function (hx) { return 'SHA256:' + u.b64(u.unhex(hx)).replace(/=+$/, ''); }); }
  T('ssh-key-generator', 'SSH Key Generator', 'Generate Ed25519, ECDSA or RSA SSH key pairs in OpenSSH format — offline', { type: 'gen', manual: true, kw: 'ssh-keygen ed25519 rsa authorized_keys', opts: ['alg|Key type|s|ed25519|ed25519=Ed25519 (recommended),P-256=ECDSA P-256,P-384=ECDSA P-384,rsa=RSA', 'bits|RSA size|g|4096|2048,3072,4096|alg=rsa', 'comment|Comment|t|you@laptop'], btn: 'Generate key pair', btnIcon: 'key', fn: function (o) {
    return genKeys(o.alg, o.bits).then(function (kp) {
      return sshPublic(o.alg, kp, o.comment).then(function (pub) {
        var privP = o.alg === 'ed25519' ? opensshEd25519Private(kp, pub.blob, o.comment) : crypto.subtle.exportKey('pkcs8', kp.privateKey).then(function (b) { return pem('PRIVATE KEY', b) + '\n'; });
        return Promise.all([privP, fingerprint(pub.blob)]).then(function (r) {
          var name = o.alg === 'ed25519' ? 'id_ed25519' : /^P-/.test(o.alg) ? 'id_ecdsa' : 'id_rsa';
          return { note: 'Keys were generated on this device. Save the private key somewhere safe and run chmod 600 on it.', kv: [['Fingerprint', r[1]], ['Public key (' + name + '.pub)', pub.line]], text: r[0], files: [{ name: name, blob: new Blob([r[0]]) }, { name: name + '.pub', blob: new Blob([pub.line + '\n']) }] };
        });
      });
    });
  } });
  T('rsa-key-generator', 'RSA Key Pair Generator', 'Generate RSA public/private key pairs (PEM, PKCS#8 / SPKI) in your browser', { type: 'gen', manual: true, kw: 'rsa pem private public key', alias: ['rsa-key-pair-generator'], opts: ['bits|Key size|g|2048|2048,3072,4096', 'use|Use|g|rsa|rsa=Signing (RS256),rsa-oaep=Encryption (OAEP)'], btn: 'Generate', btnIcon: 'key', fn: function (o) {
    return genKeys(o.use, o.bits).then(function (kp) { return Promise.all([crypto.subtle.exportKey('spki', kp.publicKey), crypto.subtle.exportKey('pkcs8', kp.privateKey), crypto.subtle.exportKey('jwk', kp.publicKey)]); }).then(function (r) {
      var pub = pem('PUBLIC KEY', r[0]), priv = pem('PRIVATE KEY', r[1]);
      return { kv: [['Public key (SPKI)', pub], ['Public JWK', JSON.stringify(r[2])]], text: priv, files: [{ name: 'private.pem', blob: new Blob([priv + '\n']) }, { name: 'public.pem', blob: new Blob([pub + '\n']) }] };
    });
  } });
  T('key-pair-generator', 'Key Pair Generator', 'Generate ECDSA, Ed25519, X25519 and RSA keys as PEM and JWK', { type: 'gen', manual: true, kw: 'ecdsa ed25519 jwk pem keys', opts: ['alg|Algorithm|s|P-256|P-256=ECDSA P-256 (ES256),P-384=ECDSA P-384 (ES384),P-521=ECDSA P-521 (ES512),ed25519=Ed25519 (EdDSA),x25519=X25519 (ECDH),rsa=RSA 2048 (RS256)'], btn: 'Generate', btnIcon: 'key', fn: function (o) {
    return genKeys(o.alg, 2048).then(function (kp) { return Promise.all([crypto.subtle.exportKey('spki', kp.publicKey), crypto.subtle.exportKey('pkcs8', kp.privateKey), crypto.subtle.exportKey('jwk', kp.publicKey), crypto.subtle.exportKey('jwk', kp.privateKey)]); }).then(function (r) {
      return { kv: [['Public key (PEM)', pem('PUBLIC KEY', r[0])], ['Public JWK', JSON.stringify(r[2])], ['Private JWK', JSON.stringify(r[3])]], text: pem('PRIVATE KEY', r[1]) };
    });
  } });
  T('bip39-generator', 'BIP39 Mnemonic Generator', 'Generate and validate BIP39 seed phrases (12–24 words) and derive the seed', { type: 'gen', manual: true, kw: 'bip39 mnemonic seed phrase crypto wallet', opts: ['n|Words|g|12|12,15,18,21,24', 'check|Or validate this phrase|a|', 'pass|Passphrase for seed (optional)|t|'], btn: 'Generate', fn: function (o) {
    return words().then(function (W) {
      var phrase;
      return (o.check.trim() ? validate(o.check.trim(), W).then(function (ok) { phrase = o.check.trim().toLowerCase().split(/\s+/).join(' '); if (!ok) throw new Error('Invalid mnemonic: a word is not in the list or the checksum does not match.'); }) : (function () { var ent = u.randBytes((+o.n / 3) * 4); return u.sha('SHA-256', ent).then(function (hx) { var bits = Array.from(ent).map(function (b) { return u.pad(b.toString(2), 8); }).join('') + u.pad(parseInt(hx.slice(0, 2), 16).toString(2), 8).slice(0, ent.length * 8 / 32); phrase = bits.match(/.{11}/g).map(function (b) { return W[parseInt(b, 2)]; }).join(' '); }); })())
        .then(function () { return crypto.subtle.importKey('raw', u.enc(phrase.normalize('NFKD')), 'PBKDF2', false, ['deriveBits']); })
        .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: u.enc(('mnemonic' + o.pass).normalize('NFKD')), iterations: 2048, hash: 'SHA-512' }, k, 512); })
        .then(function (seed) { return { note: o.check.trim() ? '✓ Valid BIP39 phrase.' : 'Generated with crypto.getRandomValues on this device. Never type a real wallet phrase into a website you do not control.', kv: [['Words', phrase.split(' ').length], ['Seed (hex, 512-bit)', u.hex(new Uint8Array(seed))]], text: phrase }; });
    });
    function validate(p, W) { var ws = p.toLowerCase().split(/\s+/); if ([12, 15, 18, 21, 24].indexOf(ws.length) < 0) return Promise.resolve(false); var idx = ws.map(function (w) { return W.indexOf(w); }); if (idx.some(function (i) { return i < 0; })) return Promise.resolve(false); var bits = idx.map(function (i) { return u.pad(i.toString(2), 11); }).join(''), cs = ws.length / 3, eb = bits.slice(0, bits.length - cs), ent = new Uint8Array(eb.match(/.{8}/g).map(function (b) { return parseInt(b, 2); })); return u.sha('SHA-256', ent).then(function (hx) { return u.pad(parseInt(hx.slice(0, 2), 16).toString(2), 8).slice(0, cs) === bits.slice(-cs); }); }
  } });

  /* ---------- JWT inspector */
  T('jwt-inspect', 'JWT Security Inspector', 'Audit a JWT for risky algorithms, missing claims, long lifetimes and leaked data', { type: 'text', kw: 'jwt audit security alg none', fn: function (s) {
    var p = s.trim().replace(/^Bearer\s+/i, '').split('.'); if (p.length < 2) throw new Error('Not a JWT.');
    var hd = JSON.parse(u.dec(u.unb64(p[0]))), pl = JSON.parse(u.dec(u.unb64(p[1]))), now = Date.now() / 1000, f = [];
    var add = function (lvl, m) { f.push([lvl, m]); };
    if (!hd.alg || /^none$/i.test(hd.alg)) add('🔴 High', 'alg is “none” — the token is unsigned and can be forged.');
    if (/^HS/.test(hd.alg)) add('🟡 Note', 'Symmetric ' + hd.alg + ': every service that verifies it can also mint tokens. Use a long random secret.');
    if (hd.jku || hd.x5u) add('🔴 High', 'Header references a remote key (' + (hd.jku ? 'jku' : 'x5u') + '). Make sure the URL is allow-listed.');
    if (hd.kid && /[\/\\.;'"]/.test(hd.kid)) add('🟠 Medium', 'kid contains path or SQL characters — check for injection.');
    if (!pl.exp) add('🟠 Medium', 'No exp claim: the token never expires.'); else if (pl.exp < now) add('🟡 Note', 'Token expired ' + new Date(pl.exp * 1000).toISOString()); else if (pl.exp - (pl.iat || now) > 86400 * 7) add('🟡 Note', 'Lifetime is ' + Math.round((pl.exp - (pl.iat || now)) / 86400) + ' days; consider shorter-lived tokens.');
    if (!pl.iss) add('🟡 Note', 'No iss (issuer) claim.'); if (!pl.aud) add('🟡 Note', 'No aud (audience) claim — the token could be replayed against another service.');
    if (pl.nbf && pl.nbf > now) add('🟡 Note', 'Not valid before ' + new Date(pl.nbf * 1000).toISOString());
    var sens = Object.keys(pl).filter(function (k) { return /pass|secret|ssn|card|cvv|token|private/i.test(k); }); if (sens.length) add('🔴 High', 'Payload contains sensitive-looking claims: ' + sens.join(', ') + '. JWT payloads are only encoded, not encrypted.');
    if (!p[2]) add('🔴 High', 'Signature part is empty.');
    if (!f.length) add('🟢 OK', 'No obvious problems found.');
    return { head: ['Severity', 'Finding'], table: f, kv: [['Algorithm', hd.alg], ['Type', hd.typ || '—'], ['Claims', Object.keys(pl).join(', ')]] };
  } });

  /* ---------- certificates (ASN.1) */
  function asn1(b, off, end) {
    var out = []; end = end == null ? b.length : end;
    while (off < end) {
      var tag = b[off], len = b[off + 1], hl = 2;
      if (len & 0x80) { var n = len & 0x7f; len = 0; for (var i = 0; i < n; i++) len = len * 256 + b[off + 2 + i]; hl = 2 + n; }
      var node = { tag: tag, start: off, hl: hl, len: len, val: b.subarray(off + hl, off + hl + len) };
      if (tag & 0x20) node.kids = asn1(b, off + hl, off + hl + len);
      else if (tag === 0x03 && len > 1 && b[off + hl] === 0) { try { var k = asn1(b, off + hl + 1, off + hl + len); if (k.length && k[k.length - 1].start + k[k.length - 1].hl + k[k.length - 1].len === off + hl + len) node.kids = k; } catch (e) {} }
      else if (tag === 0x04) { try { var k2 = asn1(b, off + hl, off + hl + len); if (k2.length && k2[0].tag === 0x30) node.kids = k2; } catch (e) {} }
      out.push(node); off += hl + len;
    }
    return out;
  }
  function oid(v) { var a = [Math.floor(v[0] / 40), v[0] % 40], n = 0; for (var i = 1; i < v.length; i++) { n = n * 128 + (v[i] & 0x7f); if (!(v[i] & 0x80)) { a.push(n); n = 0; } } return a.join('.'); }
  var OIDS = { '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.5': 'serialNumber', '1.2.840.113549.1.9.1': 'emailAddress', '1.2.840.113549.1.1.1': 'RSA', '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption', '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption', '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption', '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption', '1.2.840.113549.1.1.10': 'RSASSA-PSS', '1.2.840.10045.2.1': 'EC', '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256', '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384', '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512', '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521', '1.3.101.112': 'Ed25519', '2.5.29.17': 'Subject Alternative Name', '2.5.29.19': 'Basic Constraints', '2.5.29.15': 'Key Usage', '2.5.29.37': 'Extended Key Usage', '2.5.29.14': 'Subject Key Identifier', '2.5.29.35': 'Authority Key Identifier', '2.5.29.31': 'CRL Distribution Points', '2.5.29.32': 'Certificate Policies', '1.3.6.1.5.5.7.1.1': 'Authority Info Access', '1.3.6.1.4.1.11129.2.4.2': 'SCT List', '1.3.6.1.5.5.7.3.1': 'TLS Web Server Authentication', '1.3.6.1.5.5.7.3.2': 'TLS Web Client Authentication', '1.3.6.1.5.5.7.3.3': 'Code Signing', '1.3.6.1.5.5.7.3.4': 'Email Protection' };
  function str(n) { if (!n) return ''; if (n.tag === 0x06) { var o = oid(n.val); return OIDS[o] || o; } if (n.tag === 0x17 || n.tag === 0x18) { var t = u.dec(n.val); var y = n.tag === 0x17 ? (+t.slice(0, 2) < 50 ? '20' : '19') + t.slice(0, 2) : t.slice(0, 4), r = n.tag === 0x17 ? t.slice(2) : t.slice(4); return new Date(Date.UTC(+y, +r.slice(0, 2) - 1, +r.slice(2, 4), +r.slice(4, 6), +r.slice(6, 8), +r.slice(8, 10) || 0)); } if (n.tag === 0x02) return u.hex(n.val, ':').toUpperCase(); return u.dec(n.val); }
  function dn(n) { return (n.kids || []).map(function (set) { var a = set.kids[0].kids; return str(a[0]) + '=' + str(a[1]); }).join(', '); }
  T('certificate-decoder', 'Certificate Decoder', 'Decode PEM X.509 certificates and CSRs: subject, issuer, validity, SANs, key and fingerprints', { type: 'text', kw: 'x509 ssl tls pem csr cert decode openssl', fn: function (s) {
    var m = /-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/.exec(s); if (!m) throw new Error('Paste a PEM block that starts with -----BEGIN CERTIFICATE----- (or CERTIFICATE REQUEST).');
    var der = u.unb64(m[2].replace(/[^A-Za-z0-9+/=]/g, '')), root = asn1(der, 0)[0], isCsr = /REQUEST/.test(m[1]);
    var tbs = root.kids[0].kids, rows = [], i = 0;
    if (isCsr) { rows.push(['Type', 'Certificate signing request'], ['Subject', dn(tbs[1])]); var spki = tbs[2]; rows.push(['Public key', keyDesc(spki)]); return { kv: rows }; }
    if (tbs[0].tag === 0xa0) i = 1;
    var ver = i ? tbs[0].kids[0].val[0] + 1 : 1, serial = str(tbs[i]), sig = str(tbs[i + 1].kids[0]), issuer = dn(tbs[i + 2]), validity = tbs[i + 3].kids, subject = dn(tbs[i + 4]), spk = tbs[i + 5];
    var nb = str(validity[0]), na = str(validity[1]), now = new Date(), days = Math.round((na - now) / 864e5);
    rows.push(['Subject', subject], ['Issuer', issuer], ['Valid from', nb.toISOString()], ['Valid until', na.toISOString() + (days < 0 ? '  — EXPIRED ' + (-days) + ' days ago' : '  (' + days + ' days left)')], ['Serial number', serial], ['Version', 'v' + ver], ['Signature algorithm', sig], ['Public key', keyDesc(spk)], ['Self-signed', subject === issuer ? 'Yes' : 'No']);
    var ext = tbs.filter(function (n) { return n.tag === 0xa3; })[0];
    if (ext) ext.kids[0].kids.forEach(function (e) {
      var id = str(e.kids[0]), crit = e.kids[1].tag === 0x01, val = e.kids[crit ? 2 : 1], txt = '';
      try {
        if (id === 'Subject Alternative Name') txt = val.kids[0].kids.map(function (g) { return g.tag === 0x82 ? 'DNS:' + u.dec(g.val) : g.tag === 0x87 ? 'IP:' + Array.from(g.val).join('.') : g.tag === 0x81 ? 'email:' + u.dec(g.val) : g.tag === 0x86 ? 'URI:' + u.dec(g.val) : '?'; }).join(', ');
        else if (id === 'Basic Constraints') txt = (val.kids[0].kids || []).some(function (k) { return k.tag === 0x01 && k.val[0]; }) ? 'CA: true' : 'CA: false';
        else if (id === 'Extended Key Usage') txt = val.kids[0].kids.map(str).join(', ');
        else if (id === 'Key Usage') { var bits = val.kids[0].val, b = bits[1] | ((bits[2] || 0) << 8); txt = ['Digital Signature', 'Non Repudiation', 'Key Encipherment', 'Data Encipherment', 'Key Agreement', 'Certificate Sign', 'CRL Sign', 'Encipher Only', 'Decipher Only'].filter(function (_, k) { return k < 8 ? (bits[1] >> (7 - k)) & 1 : (bits[2] >> 7) & 1; }).join(', '); }
        else if (id === 'Subject Key Identifier') txt = u.hex(val.kids[0].val, ':').toUpperCase();
        else txt = u.bytes(val.len);
      } catch (er) { txt = '(could not decode)'; }
      rows.push([id + (crit ? ' (critical)' : ''), txt]);
    });
    return Promise.all([u.sha('SHA-256', der), u.sha('SHA-1', der)]).then(function (fp) { rows.push('Fingerprints', ['SHA-256', fp[0].toUpperCase().match(/../g).join(':')], ['SHA-1', fp[1].toUpperCase().match(/../g).join(':')]); return { kv: rows }; });
  } });
  function keyDesc(spki) { var alg = spki.kids[0].kids, name = str(alg[0]); if (name === 'RSA') { var rsa = spki.kids[1].kids[0].kids, n = rsa[0].val, bits = (n.length - (n[0] === 0 ? 1 : 0)) * 8; return 'RSA ' + bits + '-bit'; } if (name === 'EC') return 'EC ' + str(alg[1]); return name; }

  /* ---------- CSP & headers */
  T('csp-generator', 'Content Security Policy Generator', 'Build a Content-Security-Policy header directive by directive', { type: 'form', kw: 'csp header security policy xss', opts: ['def|default-src|t|\'self\'', 'script|script-src|t|\'self\'', 'style|style-src|t|\'self\' \'unsafe-inline\'', 'img|img-src|t|\'self\' data: https:', 'font|font-src|t|\'self\'', 'connect|connect-src|t|\'self\'', 'frame|frame-src|t|', 'anc|frame-ancestors|t|\'none\'', 'obj|object-src|t|\'none\'', 'base|base-uri|t|\'self\'', 'form|form-action|t|\'self\'', 'up|upgrade-insecure-requests|c|1', 'ro|Report-only|c|0', 'report|report-uri|t|'], fn: function (o) {
    var d = [['default-src', o.def], ['script-src', o.script], ['style-src', o.style], ['img-src', o.img], ['font-src', o.font], ['connect-src', o.connect], ['frame-src', o.frame], ['frame-ancestors', o.anc], ['object-src', o.obj], ['base-uri', o.base], ['form-action', o.form], ['report-uri', o.report]].filter(function (x) { return x[1].trim(); }).map(function (x) { return x[0] + ' ' + x[1].trim(); });
    if (o.up) d.push('upgrade-insecure-requests');
    var v = d.join('; '), name = o.ro ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
    var warn = []; if (/unsafe-inline/.test(o.script)) warn.push("script-src allows 'unsafe-inline', which weakens XSS protection."); if (/unsafe-eval/.test(o.script)) warn.push("script-src allows 'unsafe-eval'."); if (/\*/.test(o.script)) warn.push('script-src uses a wildcard.');
    return { note: warn.join(' ') || null, kv: [['HTTP header', name + ': ' + v], ['Meta tag', '<meta http-equiv="Content-Security-Policy" content="' + v.replace(/"/g, '&quot;') + '">'], ['Netlify _headers', '/*\n  ' + name + ': ' + v], ['Nginx', 'add_header ' + name + ' "' + v + '" always;']] };
  } });
  T('security-headers-checker', 'Security Headers Checker', 'Paste response headers and get a grade with fixes for missing protections', { type: 'text', kw: 'hsts csp x-frame-options headers audit', in: 'Response headers (e.g. from DevTools or curl -I)', fn: function (s) {
    var hd = {}; L(s).forEach(function (l) { var i = l.indexOf(':'); if (i > 0) hd[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
    var checks = [['strict-transport-security', 'HSTS forces HTTPS', 'Strict-Transport-Security: max-age=31536000; includeSubDomains', function (v) { return /max-age=(\d+)/.test(v) && +RegExp.$1 >= 15552000; }], ['content-security-policy', 'Limits what the page can load (XSS defence)', "Content-Security-Policy: default-src 'self'", function (v) { return !/unsafe-inline.*script|script-src[^;]*\*/.test(v); }], ['x-content-type-options', 'Stops MIME sniffing', 'X-Content-Type-Options: nosniff', function (v) { return /nosniff/i.test(v); }], ['x-frame-options', 'Clickjacking protection (or CSP frame-ancestors)', 'X-Frame-Options: DENY', function (v) { return /deny|sameorigin/i.test(v); }], ['referrer-policy', 'Controls referrer leakage', 'Referrer-Policy: strict-origin-when-cross-origin', function () { return true; }], ['permissions-policy', 'Disables unused powerful features', 'Permissions-Policy: camera=(), microphone=(), geolocation=()', function () { return true; }], ['cross-origin-opener-policy', 'Isolates the browsing context', 'Cross-Origin-Opener-Policy: same-origin', function () { return true; }]];
    var score = 0, rows = checks.map(function (c) { var v = hd[c[0]]; var ok = v != null && c[3](v); if (c[0] === 'x-frame-options' && !v && /frame-ancestors/.test(hd['content-security-policy'] || '')) ok = true; if (ok) score++; return [ok ? '✓' : '✗', c[0], ok ? v || 'via CSP frame-ancestors' : 'Add: ' + c[2], c[1]]; });
    var leak = ['server', 'x-powered-by', 'x-aspnet-version'].filter(function (k) { return hd[k]; }).map(function (k) { return ['!', k, hd[k], 'Reveals server software; consider removing']; });
    var grade = ['F', 'F', 'E', 'D', 'C', 'B', 'A', 'A+'][score];
    return { cards: [['Grade ' + grade, score + ' of ' + checks.length + ' protections present']], head: ['', 'Header', 'Value / fix', 'Why'], table: rows.concat(leak) };
  }, sample: 'HTTP/2 200\ncontent-type: text/html\nserver: nginx/1.25.3\nx-powered-by: PHP/8.2\nstrict-transport-security: max-age=63072000\nx-content-type-options: nosniff' });
  T('credit-card-validator', 'Credit Card Validator', 'Check card numbers with the Luhn algorithm and detect the brand (offline)', { type: 'text', kw: 'luhn card number check visa mastercard', fn: function (s) {
    var brands = [[/^4/, 'Visa', [13, 16, 19]], [/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/, 'Mastercard', [16]], [/^3[47]/, 'American Express', [15]], [/^(6011|65|64[4-9]|622)/, 'Discover', [16, 19]], [/^35(2[89]|[3-8])/, 'JCB', [16, 19]], [/^3(0[0-5]|[68])/, 'Diners Club', [14, 16]], [/^(60|65|81|82|508)/, 'RuPay', [16]], [/^62/, 'UnionPay', [16, 17, 18, 19]], [/^(5018|5020|5038|6304|6759|676[1-3])/, 'Maestro', [12, 13, 14, 15, 16, 17, 18, 19]]];
    return { head: ['Number', 'Brand', 'Length', 'Luhn', 'Result'], table: L(s).filter(function (x) { return x.trim(); }).map(function (x) {
      var d = x.replace(/\D/g, ''), sum = 0; for (var i = 0; i < d.length; i++) { var n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; }
      var b = brands.filter(function (y) { return y[0].test(d); })[0], luhn = d.length > 11 && sum % 10 === 0, lenOk = b ? b[2].indexOf(d.length) >= 0 : d.length >= 12;
      return [d.replace(/(\d{4})(?=\d)/g, '$1 ').replace(/^(\d{4} )(\d{4} \d{4} )/, '$1•••• •••• '), b ? b[1] : 'Unknown', d.length, luhn ? '✓' : '✗', luhn && lenOk ? 'Valid format' : 'Invalid'];
    }), note: 'Only the format is checked. Nothing is sent anywhere.' };
  }, sample: '4111 1111 1111 1111\n5500 0000 0000 0004\n3782 822463 10005\n4111 1111 1111 1112' });

  /* ---------- EXIF / metadata */
  var EXIF_TAGS = { 0x010F: 'Make', 0x0110: 'Model', 0x0112: 'Orientation', 0x011A: 'XResolution', 0x011B: 'YResolution', 0x0128: 'ResolutionUnit', 0x0131: 'Software', 0x0132: 'DateTime', 0x013B: 'Artist', 0x8298: 'Copyright', 0x010E: 'ImageDescription', 0x8769: 'ExifIFD', 0x8825: 'GPSIFD', 0x829A: 'ExposureTime', 0x829D: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISO', 0x9000: 'ExifVersion', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized', 0x9010: 'OffsetTime', 0x9011: 'OffsetTimeOriginal', 0x9201: 'ShutterSpeedValue', 0x9202: 'ApertureValue', 0x9204: 'ExposureBias', 0x9207: 'MeteringMode', 0x9209: 'Flash', 0x920A: 'FocalLength', 0x927C: 'MakerNote', 0x9286: 'UserComment', 0xA001: 'ColorSpace', 0xA002: 'PixelXDimension', 0xA003: 'PixelYDimension', 0xA402: 'ExposureMode', 0xA403: 'WhiteBalance', 0xA405: 'FocalLengthIn35mm', 0xA406: 'SceneCaptureType', 0xA420: 'ImageUniqueID', 0xA430: 'CameraOwnerName', 0xA431: 'BodySerialNumber', 0xA433: 'LensMake', 0xA434: 'LensModel', 0xA435: 'LensSerialNumber' };
  var GPS_TAGS = { 0: 'GPSVersionID', 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude', 5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 12: 'GPSSpeedRef', 13: 'GPSSpeed', 16: 'GPSImgDirectionRef', 17: 'GPSImgDirection', 29: 'GPSDateStamp' };
  function readTiff(b, start) {
    var dv = new DataView(b.buffer, b.byteOffset + start), le = dv.getUint16(0) === 0x4949, out = {}, gps = {};
    var g16 = function (o) { return dv.getUint16(o, le); }, g32 = function (o) { return dv.getUint32(o, le); };
    function val(type, count, off) {
      var size = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8][type] || 1, p = size * count > 4 ? g32(off) : off, r = [];
      for (var i = 0; i < Math.min(count, 256); i++) {
        var q = p + i * size;
        if (q + size > dv.byteLength) break;
        switch (type) { case 1: case 7: r.push(dv.getUint8(q)); break; case 2: r.push(dv.getUint8(q)); break; case 3: r.push(g16(q)); break; case 4: r.push(g32(q)); break; case 5: r.push(g32(q) / (g32(q + 4) || 1)); break; case 9: r.push(dv.getInt32(q, le)); break; case 10: r.push(dv.getInt32(q, le) / (dv.getInt32(q + 4, le) || 1)); break; default: r.push(dv.getUint8(q)); }
      }
      if (type === 2) return String.fromCharCode.apply(null, r).replace(/\0+$/, '');
      if (type === 7 && count > 8) return '(' + count + ' bytes)';
      return r.length === 1 ? r[0] : r;
    }
    function ifd(off, tags, into) { if (off + 2 > dv.byteLength) return 0; var n = g16(off); for (var i = 0; i < n; i++) { var e = off + 2 + i * 12; if (e + 12 > dv.byteLength) break; var tag = g16(e), name = tags[tag] || ('0x' + tag.toString(16).toUpperCase()); var v = val(g16(e + 2), g32(e + 4), e + 8); into[name] = v; } return off + 2 + n * 12 + 4 <= dv.byteLength ? g32(off + 2 + n * 12) : 0; }
    ifd(g32(4), EXIF_TAGS, out);
    if (out.ExifIFD) ifd(out.ExifIFD, EXIF_TAGS, out);
    if (out.GPSIFD) ifd(out.GPSIFD, GPS_TAGS, gps);
    delete out.ExifIFD; delete out.GPSIFD; delete out.MakerNote;
    return { tags: out, gps: gps };
  }
  function parseMeta(b) {
    var res = { format: '', tags: {}, gps: {}, other: [] };
    if (b[0] === 0xFF && b[1] === 0xD8) {
      res.format = 'JPEG'; var o = 2;
      while (o + 4 < b.length) {
        if (b[o] !== 0xFF) break; var m = b[o + 1], len = (b[o + 2] << 8) | b[o + 3];
        if (m === 0xDA) break;
        if (m === 0xE1 && u.dec(b.subarray(o + 4, o + 8)) === 'Exif') { var t = readTiff(b, o + 10); res.tags = t.tags; res.gps = t.gps; }
        else if (m === 0xE1 && /^http:\/\/ns\.adobe\.com\/xap/.test(u.dec(b.subarray(o + 4, o + 33)))) res.other.push(['XMP metadata', u.bytes(len)]);
        else if (m === 0xE2 && u.dec(b.subarray(o + 4, o + 15)) === 'ICC_PROFILE') res.other.push(['ICC colour profile', u.bytes(len)]);
        else if (m === 0xED) res.other.push(['IPTC / Photoshop', u.bytes(len)]);
        else if (m === 0xFE) res.other.push(['Comment', u.dec(b.subarray(o + 4, o + 2 + len))]);
        else if (m >= 0xC0 && m <= 0xC3) { res.tags.Height = (b[o + 5] << 8) | b[o + 6]; res.tags.Width = (b[o + 7] << 8) | b[o + 8]; }
        o += 2 + len;
      }
    } else if (b[0] === 0x89 && b[1] === 0x50) {
      res.format = 'PNG'; var p = 8;
      while (p + 8 < b.length) { var ln = (b[p] << 24 | b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3]) >>> 0, ty = u.dec(b.subarray(p + 4, p + 8)), d = b.subarray(p + 8, p + 8 + ln);
        if (ty === 'IHDR') { res.tags.Width = (d[0] << 24 | d[1] << 16 | d[2] << 8 | d[3]) >>> 0; res.tags.Height = (d[4] << 24 | d[5] << 16 | d[6] << 8 | d[7]) >>> 0; res.tags.BitDepth = d[8]; }
        else if (ty === 'tEXt' || ty === 'iTXt' || ty === 'zTXt') { var z = d.indexOf(0); res.other.push([ty + ': ' + u.dec(d.subarray(0, z)), ty === 'tEXt' ? u.dec(d.subarray(z + 1)).slice(0, 300) : u.bytes(ln)]); }
        else if (ty === 'eXIf') { var t2 = readTiff(b, p + 8); res.tags = Object.assign(res.tags, t2.tags); res.gps = t2.gps; }
        else if (ty === 'iCCP' || ty === 'tIME' || ty === 'pHYs' || ty === 'gAMA' || ty === 'sRGB') res.other.push([ty + ' chunk', u.bytes(ln)]);
        p += 12 + ln; }
    } else if (u.dec(b.subarray(0, 4)) === 'RIFF' && u.dec(b.subarray(8, 12)) === 'WEBP') {
      res.format = 'WebP'; var q = 12; while (q + 8 < b.length) { var cid = u.dec(b.subarray(q, q + 4)), cl = b[q + 4] | b[q + 5] << 8 | b[q + 6] << 16 | b[q + 7] << 24; if (cid === 'EXIF') { var st = q + 8 + (u.dec(b.subarray(q + 8, q + 12)) === 'Exif' ? 6 : 0); var t3 = readTiff(b, st); res.tags = t3.tags; res.gps = t3.gps; } else if (cid === 'XMP ') res.other.push(['XMP metadata', u.bytes(cl)]); else if (cid === 'ICCP') res.other.push(['ICC colour profile', u.bytes(cl)]); q += 8 + cl + (cl & 1); }
    } else if (u.dec(b.subarray(0, 3)) === 'GIF') res.format = 'GIF';
    else if (/^(II\*|MM\0\*)/.test(u.dec(b.subarray(0, 4)))) { res.format = 'TIFF'; var t4 = readTiff(b, 0); res.tags = t4.tags; res.gps = t4.gps; }
    return res;
  }
  function gpsDeg(v, ref) { if (!Array.isArray(v)) return null; var d = v[0] + v[1] / 60 + v[2] / 3600; return (ref === 'S' || ref === 'W') ? -d : d; }
  DT.parseMeta = parseMeta;
  function metaView(f) {
    return u.readBuf(f).then(function (b) {
      var m = parseMeta(b), rows = [['File', f.name], ['Format', m.format || f.type || 'unknown'], ['Size', u.bytes(f.size)]], lat = gpsDeg(m.gps.GPSLatitude, m.gps.GPSLatitudeRef), lon = gpsDeg(m.gps.GPSLongitude, m.gps.GPSLongitudeRef);
      var fmt = function (k, v) { if (k === 'ExposureTime' && v < 1) return '1/' + Math.round(1 / v) + ' s'; if (k === 'FNumber') return 'f/' + u.round(v, 1); if (k === 'FocalLength') return u.round(v, 1) + ' mm'; if (k === 'Orientation') return ['', 'Normal', 'Mirrored', 'Rotated 180°', 'Flipped', 'Mirrored + 90° CCW', 'Rotated 90° CW', 'Mirrored + 90° CW', 'Rotated 90° CCW'][v] || v; if (Array.isArray(v)) return v.map(function (x) { return typeof x === 'number' ? u.round(x, 4) : x; }).join(', '); return typeof v === 'number' ? u.round(v, 4) : v; };
      var keys = Object.keys(m.tags);
      if (keys.length) { rows.push('Camera & image'); keys.forEach(function (k) { rows.push([k, String(fmt(k, m.tags[k]))]); }); }
      if (lat != null) { rows.push('Location (GPS)'); rows.push(['Coordinates', lat.toFixed(6) + ', ' + lon.toFixed(6)], ['Map link', 'https://www.openstreetmap.org/?mlat=' + lat.toFixed(6) + '&mlon=' + lon.toFixed(6) + '#map=16/' + lat.toFixed(5) + '/' + lon.toFixed(5)]); Object.keys(m.gps).forEach(function (k) { if (!/Latitude|Longitude/.test(k)) rows.push([k, String(fmt(k, m.gps[k]))]); }); }
      if (m.other.length) { rows.push('Other metadata'); rows = rows.concat(m.other); }
      var priv = lat != null ? '⚠ This photo contains GPS coordinates that reveal where it was taken.' : keys.some(function (k) { return /Serial|Owner|Artist/.test(k); }) ? 'Contains identifying fields (owner or serial number).' : keys.length ? 'No location data found.' : 'No EXIF metadata found.';
      return { note: priv, kv: rows };
    });
  }
  T('exif-viewer', 'EXIF Viewer', 'See the hidden metadata in photos: camera, settings, date and GPS location', { type: 'files', auto: true, accept: 'image/*,.heic,.tif,.tiff', kw: 'exif metadata gps location photo camera', sub: 'JPEG, PNG, WebP or TIFF — read on your device', fn: metaView });
  T('image-metadata', 'Image Metadata Viewer', 'Inspect dimensions, EXIF, GPS, colour profiles and text chunks in any image', { type: 'files', cat: 'images', auto: true, accept: 'image/*', kw: 'metadata exif image info', fn: metaView });
  function stripMeta(f, o) {
    return u.readBuf(f).then(function (b) {
      var out = null, removed = [];
      if (b[0] === 0xFF && b[1] === 0xD8) {
        var parts = [b.subarray(0, 2)], p = 2;
        while (p + 4 < b.length && b[p] === 0xFF) { var m = b[p + 1], len = (b[p + 2] << 8) | b[p + 3]; if (m === 0xDA) break; var keep = !((m >= 0xE1 && m <= 0xEF) || m === 0xFE) || (o.icc && m === 0xE2 && u.dec(b.subarray(p + 4, p + 15)) === 'ICC_PROFILE'); if (keep) parts.push(b.subarray(p, p + 2 + len)); else removed.push('APP' + (m - 0xE0) + (m === 0xFE ? ' (comment)' : '')); p += 2 + len; }
        parts.push(b.subarray(p)); out = new Blob(parts, { type: 'image/jpeg' });
      } else if (b[0] === 0x89 && b[1] === 0x50) {
        var ps = [b.subarray(0, 8)], q = 8;
        while (q + 8 <= b.length) { var ln = (b[q] << 24 | b[q + 1] << 16 | b[q + 2] << 8 | b[q + 3]) >>> 0, ty = u.dec(b.subarray(q + 4, q + 8)); if (/^(tEXt|iTXt|zTXt|eXIf|tIME)$/.test(ty) || (ty === 'iCCP' && !o.icc)) removed.push(ty); else ps.push(b.subarray(q, q + 12 + ln)); q += 12 + ln; }
        out = new Blob(ps, { type: 'image/png' });
      }
      if (out && !o.reencode) return { name: f.name, blob: out, info: removed.length ? 'removed ' + removed.join(', ') : 'no metadata found' };
      return u.loadImg(f).then(function (img) { var c = u.draw(img); var mt = /png|gif/.test(f.type) ? 'image/png' : /webp/.test(f.type) ? 'image/webp' : 'image/jpeg'; return u.toBlob(c, mt, 0.95).then(function (bl) { return { name: u.baseName(f.name) + '.' + u.mimeExt(mt), blob: bl, info: 're-encoded, all metadata removed' }; }); });
    });
  }
  var stripOpts = ['reencode|Re-encode instead of lossless strip (also bakes in rotation)|c|0', 'icc|Keep colour profile (ICC)|c|1'];
  T('exif-remover', 'EXIF Remover', 'Remove GPS location, camera details and other metadata from photos before sharing', { type: 'files', feat: 1, multi: true, order: false, accept: 'image/*', kw: 'remove exif strip metadata gps privacy', opts: stripOpts, btn: 'Remove metadata', btnIcon: 'eraser', fn: function (fs, o, ctx) { var out = []; return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length, 'Cleaning ' + f.name); return stripMeta(f, o).then(function (r) { out.push(r); }); }); }, Promise.resolve()).then(function () { return { note: 'JPEG and PNG files are cleaned losslessly (pixels untouched). Other formats are re-encoded.', files: out }; }); }, zip: 'clean-images' });
  T('remove-metadata', 'Remove Image Metadata', 'Strip EXIF, XMP, IPTC and text chunks from JPEG and PNG images without recompressing', { type: 'files', cat: 'images', multi: true, order: false, accept: 'image/*', kw: 'metadata strip privacy', opts: stripOpts, btn: 'Remove metadata', btnIcon: 'eraser', fn: function (fs, o, ctx) { var out = []; return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length); return stripMeta(f, o).then(function (r) { out.push(r); }); }); }, Promise.resolve()).then(function () { return { files: out }; }); } });
});
