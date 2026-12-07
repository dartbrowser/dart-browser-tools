// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Dart Browser. Part of Dart Browser Tools: https://github.com/dartbrowser/dart-browser-tools
/* Audio tools: decode, edit, encode (WAV/MP3), analyse, generate */
DT.module('media', 'media', function (T, u, ui, DT) {
  var h = u.h;
  var M = DT.media = {};
  var AUDIO = 'audio/*,video/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.webm,.mp4,.mov,.mkv,.weba';
  M.AUDIO = AUDIO;
  var liveCtx = null;
  M.ctx = function () { if (!liveCtx) liveCtx = new (window.AudioContext || window.webkitAudioContext)(); if (liveCtx.state === 'suspended') liveCtx.resume(); return liveCtx; };

  /* ---------- header sniffing (sample rate, tags) */
  function sniffRate(b) {
    var s = u.dec(b.subarray(0, 12), 'latin1');
    if (s.slice(0, 4) === 'RIFF' && s.slice(8, 12) === 'WAVE') { var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), p = 12; while (p + 8 < b.length) { var id = u.dec(b.subarray(p, p + 4), 'latin1'), sz = dv.getUint32(p + 4, true); if (id === 'fmt ') return { rate: dv.getUint32(p + 12, true), ch: dv.getUint16(p + 10, true), bits: dv.getUint16(p + 22, true), fmt: 'WAV (' + (dv.getUint16(p + 8, true) === 3 ? 'float' : 'PCM') + ')' }; p += 8 + sz + (sz & 1); } }
    if (s.slice(0, 4) === 'fLaC') { var q = b.subarray(18, 21); return { rate: (q[0] << 12) | (q[1] << 4) | (q[2] >> 4), ch: ((q[2] >> 1) & 7) + 1, bits: (((q[2] & 1) << 4) | (b[21] >> 4)) + 1, fmt: 'FLAC' }; }
    if (s.slice(0, 4) === 'OggS') { var t = u.dec(b.subarray(0, 200), 'latin1'); if (t.indexOf('OpusHead') >= 0) return { rate: 48000, fmt: 'Ogg Opus' }; var i = t.indexOf('vorbis'); if (i >= 0) { var dv2 = new DataView(b.buffer, b.byteOffset + i + 6); return { ch: b[i + 10], rate: dv2.getUint32(5, true), fmt: 'Ogg Vorbis' }; } }
    var o = 0; if (s.slice(0, 3) === 'ID3') o = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127));
    for (var k = o; k < Math.min(b.length - 4, o + 8192); k++) if (b[k] === 0xFF && (b[k + 1] & 0xE0) === 0xE0 && (b[k + 1] & 0x06)) { var ver = (b[k + 1] >> 3) & 3, lay = (b[k + 1] >> 1) & 3, br = (b[k + 2] >> 4) & 15, sr = (b[k + 2] >> 2) & 3; if (sr === 3 || br === 15 || br === 0 || ver === 1) continue; var rates = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }[ver]; var BR = ver === 3 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]; if (lay === 1) { var vbr = /Xing|Info|VBRI/.test(u.dec(b.subarray(k, k + 200), 'latin1')); return { rate: rates[sr], ch: ((b[k + 3] >> 6) === 3) ? 1 : 2, kbps: vbr ? null : BR[br], fmt: 'MP3' + (vbr ? ' (LAME/Xing header)' : '') }; } break; }
    if (s.slice(4, 8) === 'ftyp') return { fmt: 'MP4/M4A (' + s.slice(8, 12).trim() + ')' };
    if (b[0] === 0x1A && b[1] === 0x45) return { fmt: 'WebM / Matroska' };
    return {};
  }
  function id3(b) {
    if (u.dec(b.subarray(0, 3), 'latin1') !== 'ID3') return null;
    var ver = b[3], size = (b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127), p = 10, end = 10 + size, tags = {};
    if (b[5] & 0x40) p += ver === 4 ? ((b[10] & 127) << 21 | (b[11] & 127) << 14 | (b[12] & 127) << 7 | (b[13] & 127)) : (b[10] << 24 | b[11] << 16 | b[12] << 8 | b[13]) + 4;
    function txt(d) { var e = d[0], body = d.subarray(1); try { return (e === 1 ? new TextDecoder('utf-16') : e === 2 ? new TextDecoder('utf-16be') : e === 3 ? new TextDecoder('utf-8') : new TextDecoder('latin1')).decode(body).replace(/\0+$/, '').replace(/\0/g, ' / '); } catch (er) { return ''; } }
    while (p + 10 < end) { var id = u.dec(b.subarray(p, p + 4), 'latin1'); if (!/^[A-Z0-9]{4}$/.test(id)) break; var fs = ver === 4 ? ((b[p + 4] & 127) << 21 | (b[p + 5] & 127) << 14 | (b[p + 6] & 127) << 7 | (b[p + 7] & 127)) : (b[p + 4] << 24 | b[p + 5] << 16 | b[p + 6] << 8 | b[p + 7]), d = b.subarray(p + 10, p + 10 + fs);
      if (id[0] === 'T' && id !== 'TXXX') tags[id] = txt(d); else if (id === 'COMM') tags.COMM = txt(new Uint8Array([d[0]].concat(Array.from(d.subarray(4))))).replace(/^[^/]*\/\s*/, ''); else if (id === 'APIC') { var q = 1; while (d[q]) q++; var mime = u.dec(d.subarray(1, q), 'latin1'); q += 2; if (d[0] === 1 || d[0] === 2) { while (q < d.length - 1 && !(d[q] === 0 && d[q + 1] === 0)) q += 2; q += 2; } else { while (d[q]) q++; q++; } tags.APIC = new Blob([d.subarray(q)], { type: mime || 'image/jpeg' }); }
      p += 10 + fs; }
    return tags;
  }
  M.sniff = sniffRate; M.id3 = id3;

  /* ---------- decode */
  M.decode = function (f) {
    return u.readBuf(f).then(function (b) {
      var info = sniffRate(b), rate = info.rate >= 8000 && info.rate <= 96000 ? info.rate : 44100;
      var ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, rate);
      return new Promise(function (res, rej) { ctx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), res, function () { rej(new Error((f.name ? f.name + ': ' : '') + 'your browser could not decode this audio. Try WAV, MP3, OGG, M4A or FLAC.')); }); }).then(function (buf) { buf.__info = info; buf.__bytes = b; return buf; });
    });
  };
  M.make = function (ch, len, rate) { return new AudioBuffer({ numberOfChannels: ch, length: Math.max(1, len), sampleRate: rate }); };
  M.chans = function (buf) { var a = []; for (var c = 0; c < buf.numberOfChannels; c++) a.push(buf.getChannelData(c)); return a; };
  M.fromChans = function (chs, rate) { var b = M.make(chs.length, chs[0].length, rate); chs.forEach(function (d, i) { b.copyToChannel(d, i); }); return b; };
  M.slice = function (buf, s, e) { var a = Math.max(0, Math.floor(s * buf.sampleRate)), z = Math.min(buf.length, Math.ceil(e * buf.sampleRate)); return M.fromChans(M.chans(buf).map(function (d) { return d.slice(a, Math.max(a + 1, z)); }), buf.sampleRate); };
  M.offline = function (buf, build, opts) {
    opts = opts || {}; var rate = opts.rate || buf.sampleRate, ch = opts.ch || buf.numberOfChannels, len = opts.len || Math.ceil(buf.length * rate / buf.sampleRate / (opts.speed || 1));
    var ctx = new OfflineAudioContext(ch, Math.max(1, len), rate), src = ctx.createBufferSource(); src.buffer = buf; if (opts.speed) src.playbackRate.value = opts.speed;
    var last = build ? build(ctx, src) : src; (last || src).connect(ctx.destination); src.start(0); return ctx.startRendering();
  };
  M.resample = function (buf, rate, ch) { return M.offline(buf, null, { rate: rate, ch: ch || buf.numberOfChannels }); };
  M.fmtTime = function (s, ms) { s = Math.max(0, s); var m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + (ms ? r.toFixed(2) : Math.floor(r)); };
  M.parseTime = function (v) { if (typeof v === 'number') return v; var p = String(v).trim().split(':').map(Number); return p.reduce(function (a, x) { return a * 60 + (x || 0); }, 0); };

  /* ---------- encode */
  M.wav = function (buf, bits) {
    bits = bits || 16; var ch = buf.numberOfChannels, n = buf.length, bps = bits / 8, data = M.chans(buf), out = new ArrayBuffer(44 + n * ch * bps), v = new DataView(out);
    function w(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n * ch * bps, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, bits === 32 ? 3 : 1, true); v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * bps, true); v.setUint16(32, ch * bps, true); v.setUint16(34, bits, true); w(36, 'data'); v.setUint32(40, n * ch * bps, true);
    var o = 44; for (var i = 0; i < n; i++) for (var c = 0; c < ch; c++) { var s = Math.max(-1, Math.min(1, data[c][i])); if (bits === 16) v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true); else if (bits === 24) { var x = Math.round(s < 0 ? s * 0x800000 : s * 0x7FFFFF); v.setUint8(o, x & 255); v.setUint8(o + 1, (x >> 8) & 255); v.setUint8(o + 2, (x >> 16) & 255); } else if (bits === 32) v.setFloat32(o, s, true); else v.setUint8(o, (s + 1) * 127.5); o += bps; }
    return new Blob([out], { type: 'audio/wav' });
  };
  M.mp3 = function (buf, kbps, progress) {
    var rate = buf.sampleRate, ok = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
    var pre = ok.indexOf(rate) >= 0 && buf.numberOfChannels <= 2 ? Promise.resolve(buf) : M.resample(buf, rate > 48000 ? 48000 : 44100, Math.min(2, buf.numberOfChannels));
    return Promise.all([DT.lib('lame'), pre]).then(function (r) {
      var L = r[0], b = r[1], ch = b.numberOfChannels, enc = new L.Mp3Encoder(ch, b.sampleRate, +kbps || 192), d = M.chans(b), n = b.length, block = 1152 * 40, parts = [], i = 0;
      function i16(a, s, e) { var o = new Int16Array(e - s); for (var k = s; k < e; k++) { var x = Math.max(-1, Math.min(1, a[k])); o[k - s] = x < 0 ? x * 0x8000 : x * 0x7FFF; } return o; }
      return new Promise(function (res) { (function step() { var t0 = performance.now(); while (i < n && performance.now() - t0 < 30) { var e = Math.min(n, i + block), l = i16(d[0], i, e), out = ch > 1 ? enc.encodeBuffer(l, i16(d[1], i, e)) : enc.encodeBuffer(l); if (out.length) parts.push(new Uint8Array(out)); i = e; } if (progress) progress(i / n, 'Encoding MP3… ' + Math.round(i / n * 100) + '%'); if (i < n) setTimeout(step, 0); else { var f = enc.flush(); if (f.length) parts.push(new Uint8Array(f)); res(new Blob(parts, { type: 'audio/mpeg' })); } })(); });
    });
  };
  M.encode = function (buf, o, progress) { return o.fmt === 'wav' ? Promise.resolve(M.wav(buf, +o.bits || 16)) : M.mp3(buf, o.kbps, progress); };
  M.player = function (blob) { var url = URL.createObjectURL(blob); return h('audio', { controls: true, src: url, style: { width: '100%', marginBottom: '10px' } }); };
  M.result = function (buf, f, suffix, o, ctx, note) {
    return M.encode(buf, o, ctx && ctx.progress).then(function (blob) { var ext = o.fmt === 'wav' ? 'wav' : 'mp3'; return { note: note, node: h('div', null, M.player(blob), M.wave(buf, { h: 90 })), files: [{ name: u.baseName(f.name || 'audio') + (suffix || '') + '.' + ext, blob: blob, info: M.fmtTime(buf.duration, true) + ' · ' + u.bytes(blob.size) }] }; });
  };
  var OUT = ['fmt|Save as|g|mp3|mp3=MP3,wav=WAV', 'kbps|MP3 quality|s|192|96=96 kbps (small),128=128 kbps,192=192 kbps (good),256=256 kbps,320=320 kbps (best)|fmt=mp3', 'bits|WAV bit depth|g|16|16=16-bit,24=24-bit,32=32-bit float|fmt=wav'];
  M.OUT = OUT;

  /* ---------- analysis helpers */
  M.peaks = function (buf, n, norm) { var d = M.chans(buf), len = buf.length, step = len / n, out = new Float32Array(n * 2), top = 0; for (var i = 0; i < n; i++) { var a = Math.floor(i * step), b = Math.min(len, Math.floor((i + 1) * step)), mn = 0, mx = 0; for (var c = 0; c < d.length; c++) for (var k = a; k < b; k += Math.max(1, Math.floor((b - a) / 200))) { var v = d[c][k]; if (v < mn) mn = v; if (v > mx) mx = v; } out[i * 2] = mn; out[i * 2 + 1] = mx; top = Math.max(top, -mn, mx); } if (norm !== false && top > 0 && top < 0.9) { var g = 0.9 / top; for (i = 0; i < out.length; i++) out[i] *= g; } return out; };
  M.wave = function (buf, o) { o = o || {}; var W = o.w || 900, H = o.h || 120, c = u.canvas(W * 2, H * 2), x = u.ctx(c), p = M.peaks(buf, W * 2), mid = H; c.style.width = '100%'; c.style.height = H + 'px'; c.style.display = 'block'; x.fillStyle = o.bg || 'transparent'; if (o.bg) x.fillRect(0, 0, c.width, c.height); x.fillStyle = o.color || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#E0607E'; for (var i = 0; i < W * 2; i++) { var y1 = mid - p[i * 2 + 1] * mid * 0.95, y2 = mid - p[i * 2] * mid * 0.95; x.fillRect(i, y1, 1, Math.max(1, y2 - y1)); } return c; };
  M.stats = function (buf) { var d = M.chans(buf), peak = 0, sum = 0, n = 0, clip = 0, dc = 0; d.forEach(function (a) { for (var i = 0; i < a.length; i++) { var v = a[i], av = Math.abs(v); if (av > peak) peak = av; if (av >= 0.999) clip++; sum += v * v; dc += v; n++; } }); return { peak: peak, peakDb: 20 * Math.log10(peak || 1e-9), rms: Math.sqrt(sum / n), rmsDb: 10 * Math.log10(sum / n || 1e-12), clip: clip, dc: dc / n }; };
  /* integrated loudness (ITU-R BS.1770 simplified, K-weighted, gated) */
  M.lufs = function (buf) {
    return M.offline(buf, function (ctx, src) { var hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 1681; hs.gain.value = 4; var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.5; src.connect(hs); hs.connect(hp); return hp; }).then(function (k) {
      var d = M.chans(k), rate = k.sampleRate, blk = Math.round(rate * 0.4), hop = Math.round(rate * 0.1), L = [];
      for (var s = 0; s + blk <= k.length; s += hop) { var z = 0; d.forEach(function (a) { var e = 0; for (var i = s; i < s + blk; i++) e += a[i] * a[i]; z += e / blk; }); L.push(z); }
      if (!L.length) return -70; var lk = function (z) { return -0.691 + 10 * Math.log10(z || 1e-12); }, abs = L.filter(function (z) { return lk(z) > -70; }); if (!abs.length) return -70; var m = abs.reduce(function (a, b) { return a + b; }, 0) / abs.length, rel = lk(m) - 10, g = abs.filter(function (z) { return lk(z) > rel; }); return lk(g.reduce(function (a, b) { return a + b; }, 0) / g.length);
    });
  };
  /* WSOLA time-stretch: factor > 1 = longer/slower */
  M.stretch = function (buf, factor) {
    if (Math.abs(factor - 1) < 1e-3) return buf;
    var rate = buf.sampleRate, N = Math.round(rate * 0.046) & ~1, Hs = N / 2, Ha = Hs / factor, tol = Math.round(N / 4), d = M.chans(buf), len = buf.length, outLen = Math.ceil(len * factor) + N, outs = d.map(function () { return new Float32Array(outLen); }), wsum = new Float32Array(outLen), win = new Float32Array(N);
    for (var i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    var mono = d.length === 1 ? d[0] : (function () { var m = new Float32Array(len); for (var k = 0; k < len; k++) { var s = 0; for (var c = 0; c < d.length; c++) s += d[c][k]; m[k] = s / d.length; } return m; })();
    var prevIn = 0, delta = 0;
    for (var o = 0, f = 0; o + N < outLen; o += Hs, f++) {
      var center = Math.round(f * Ha), best = 0;
      if (f > 0) { var nat = prevIn + delta + Hs, bestC = -Infinity; for (var t = -tol; t <= tol; t += 2) { var st = center + t; if (st < 0 || st + N / 2 >= len) continue; var cc = 0; for (var j = 0; j < N / 2; j += 4) cc += mono[st + j] * (mono[nat + j] || 0); if (cc > bestC) { bestC = cc; best = t; } } }
      var start = Math.max(0, center + best); if (start >= len) break;
      for (var c2 = 0; c2 < d.length; c2++) { var src = d[c2], dst = outs[c2]; for (var j2 = 0; j2 < N && start + j2 < len; j2++) dst[o + j2] += src[start + j2] * win[j2]; }
      for (var j3 = 0; j3 < N; j3++) wsum[o + j3] += win[j3];
      prevIn = center; delta = best;
    }
    var finalLen = Math.round(len * factor);
    outs = outs.map(function (a) { var r = new Float32Array(finalLen); for (var k = 0; k < finalLen; k++) r[k] = wsum[k] > 1e-3 ? a[k] / wsum[k] : a[k]; return r; });
    return M.fromChans(outs, rate);
  };
  function linResample(buf, factor) { /* factor <1 = shorter (higher pitch) */ var d = M.chans(buf), n = Math.max(1, Math.round(buf.length * factor)); return M.fromChans(d.map(function (a) { var o = new Float32Array(n); for (var i = 0; i < n; i++) { var p = i / factor, k = Math.floor(p), fr = p - k; o[i] = (a[k] || 0) * (1 - fr) + (a[k + 1] || 0) * fr; } return o; }), buf.sampleRate); }
  M.linResample = linResample;

  /* ---------- simple file → audio tools */
  function audioTool(slug, name, desc, kw, opts, proc, extra) {
    T(slug, name, desc, Object.assign({ type: 'files', accept: AUDIO, kw: kw, opts: (opts || []).concat(OUT), btn: extra && extra.btn || 'Apply', btnIcon: extra && extra.btnIcon || 'audio-lines', autoDl: false, fn: function (f, o, ctx) {
      ctx.progress(0.05, 'Decoding audio…');
      return M.decode(f).then(function (buf) { ctx.progress(0.3, 'Processing…'); return Promise.resolve(proc(buf, o, ctx)); }).then(function (r) { var buf = r.buffer || r; return M.result(buf, f, extra && extra.suffix || '-' + slug.replace(/^audio-/, ''), o, ctx, r.note); });
    } }, extra || {}));
  }
  M.audioTool = audioTool;
  T('audio-converter', 'Audio Converter', 'Convert MP3, WAV, OGG, M4A, FLAC, WebM or video soundtracks to MP3 or WAV', { type: 'files', feat: 1, multi: true, accept: AUDIO, kw: 'convert audio mp3 wav ogg m4a flac aac to mp3', opts: OUT.concat(['rate|Sample rate|s|keep|keep=Keep original,48000=48 kHz,44100=44.1 kHz,32000=32 kHz,22050=22.05 kHz,16000=16 kHz (speech)', 'ch|Channels|g|keep|keep=Keep,1=Mono,2=Stereo']), btn: 'Convert', btnIcon: 'refresh-cw', autoDl: false, zip: 'converted-audio', fn: function (fs, o, ctx) {
    var out = []; return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length, 'Decoding ' + f.name); return M.decode(f).then(function (buf) { return o.rate !== 'keep' || o.ch !== 'keep' ? M.resample(buf, o.rate === 'keep' ? buf.sampleRate : +o.rate, o.ch === 'keep' ? buf.numberOfChannels : +o.ch) : buf; }).then(function (buf) { return M.encode(buf, o, function (x, m) { ctx.progress((i + x) / fs.length, f.name + ': ' + m); }).then(function (b) { out.push({ name: u.baseName(f.name) + '.' + (o.fmt === 'wav' ? 'wav' : 'mp3'), blob: b, info: u.bytes(f.size) + ' → ' + u.bytes(b.size) + ' · ' + M.fmtTime(buf.duration) }); }); }); }); }, Promise.resolve()).then(function () { var r = { files: out }; if (out.length === 1) r.node = M.player(out[0].blob); return r; });
  } });
  T('extract-audio', 'Extract Audio from Video', 'Save the soundtrack of an MP4, MOV, WebM or MKV video as MP3 or WAV', { type: 'files', feat: 1, accept: 'video/*,.mp4,.mov,.webm,.mkv,.m4v', kw: 'video to mp3 extract audio soundtrack rip', alias: ['video-to-mp3', 'mp4-to-mp3', 'video-to-audio'], opts: OUT, btn: 'Extract audio', btnIcon: 'music', autoDl: false, fn: function (f, o, ctx) { ctx.progress(0.05, 'Decoding soundtrack…'); return M.decode(f).catch(function () { throw new Error('No audio track could be decoded from this video (it may be silent, or use a codec your browser can’t decode).'); }).then(function (buf) { return M.result(buf, f, '', o, ctx); }); } });
  audioTool('audio-volume', 'Change Audio Volume', 'Make audio louder or quieter by a set number of decibels', 'volume louder quieter gain boost db amplify', ['db|Change (dB)|r|6|-30,30,0.5', 'limit|Prevent clipping (soft limiter)|c|1'], function (buf, o) { var g = Math.pow(10, o.db / 20); return M.fromChans(M.chans(buf).map(function (a) { var r = new Float32Array(a.length); for (var i = 0; i < a.length; i++) { var v = a[i] * g; r[i] = o.limit ? (Math.abs(v) > 0.9 ? Math.sign(v) * (0.9 + 0.1 * Math.tanh((Math.abs(v) - 0.9) / 0.1)) : v) : v; } return r; }), buf.sampleRate); }, { suffix: '-volume', feat: 1 });
  audioTool('normalize-audio', 'Normalize Audio', 'Even out volume to a target loudness (LUFS) or peak level', 'normalize loudness lufs peak volume level podcast', ['mode|Target|g|lufs|lufs=Loudness (LUFS),peak=Peak', 'lufs|Loudness|s|-14|-14=-14 LUFS (Spotify / YouTube),-16=-16 LUFS (Apple / podcasts),-19=-19 LUFS (mono podcasts),-23=-23 LUFS (broadcast EBU R128)|mode=lufs', 'peak|Peak level (dBFS)|r|-1|-12,0,0.1|mode=peak'], function (buf, o) {
    var st = M.stats(buf); return (o.mode === 'lufs' ? M.lufs(buf) : Promise.resolve(null)).then(function (lu) { var gainDb = o.mode === 'lufs' ? +o.lufs - lu : +o.peak - st.peakDb, g = Math.pow(10, gainDb / 20), ceil = Math.pow(10, -1 / 20), out = M.fromChans(M.chans(buf).map(function (a) { var r = new Float32Array(a.length); for (var i = 0; i < a.length; i++) { var v = a[i] * g, av = Math.abs(v), knee = ceil * 0.85; r[i] = av > knee ? Math.sign(v) * (knee + (ceil - knee) * Math.tanh((av - knee) / (ceil - knee))) : v; } return r; }), buf.sampleRate); return { buffer: out, note: (lu != null ? 'Measured ' + lu.toFixed(1) + ' LUFS, peak ' + st.peakDb.toFixed(1) + ' dBFS. ' : 'Peak was ' + st.peakDb.toFixed(1) + ' dBFS. ') + 'Applied ' + (gainDb >= 0 ? '+' : '') + gainDb.toFixed(1) + ' dB' + (o.mode === 'lufs' ? ' with a −1 dBFS peak limit.' : '.') }; });
  }, { suffix: '-normalized', feat: 1 });
  audioTool('audio-fade', 'Fade In & Fade Out', 'Add smooth fade-ins and fade-outs to the start and end of audio', 'fade in fade out audio smooth', ['fin|Fade in (seconds)|n|2|0,600,0.1', 'fout|Fade out (seconds)|n|3|0,600,0.1', 'curve|Curve|g|exp|lin=Linear,exp=Smooth (equal power),log=Logarithmic'], function (buf, o) { var r = buf.sampleRate, fi = Math.min(buf.length, Math.round(o.fin * r)), fo = Math.min(buf.length, Math.round(o.fout * r)), cv = function (x) { return o.curve === 'lin' ? x : o.curve === 'exp' ? Math.sin(x * Math.PI / 2) : x * x; }; return M.fromChans(M.chans(buf).map(function (a) { var b = a.slice(); for (var i = 0; i < fi; i++) b[i] *= cv(i / fi); for (var j = 0; j < fo; j++) b[b.length - 1 - j] *= cv(j / fo); return b; }), r); }, { suffix: '-faded' });
  audioTool('reverse-audio', 'Reverse Audio', 'Play audio backwards — for effects, sound design or hidden messages', 'reverse backwards audio', [], function (buf) { return M.fromChans(M.chans(buf).map(function (a) { return a.slice().reverse(); }), buf.sampleRate); }, { suffix: '-reversed', btn: 'Reverse' });
  audioTool('audio-speed', 'Change Audio Speed', 'Speed up or slow down audio, keeping the pitch natural or changing it like a record', 'speed up slow down tempo audio playback rate', ['speed|Speed|r|1.25|0.25,4,0.05', 'pitch|Keep original pitch|c|1'], function (buf, o) { return o.pitch ? M.stretch(buf, 1 / o.speed) : linResample(buf, 1 / o.speed); }, { suffix: '-speed' });
  audioTool('audio-pitch', 'Change Audio Pitch', 'Shift pitch up or down by semitones without changing the tempo', 'pitch shift semitones key change transpose voice', ['semi|Semitones|r|3|-12,12,0.5'], function (buf, o) { var f = Math.pow(2, o.semi / 12), st = M.stretch(buf, f); return linResample(st, 1 / f); }, { suffix: '-pitch' });
  audioTool('remove-silence', 'Remove Silence from Audio', 'Cut out silent gaps automatically — great for podcasts and voice notes', 'remove silence trim gaps podcast dead air', ['th|Silence threshold (dB)|r|-45|-80,-10,1', 'min|Shortest gap to remove (seconds)|n|0.6|0.05,30,0.05', 'keep|Leave this much pause (seconds)|n|0.15|0,5,0.05'], function (buf, o) {
    var r = buf.sampleRate, d = M.chans(buf), win = Math.round(r * 0.01), th = Math.pow(10, o.th / 20), n = Math.ceil(buf.length / win), loud = new Uint8Array(n);
    for (var w = 0; w < n; w++) { var mx = 0; for (var c = 0; c < d.length; c++) for (var i = w * win; i < Math.min(buf.length, (w + 1) * win); i++) { var v = Math.abs(d[c][i]); if (v > mx) mx = v; } loud[w] = mx > th ? 1 : 0; }
    var keepW = Math.round(o.keep / 0.01), minW = Math.round(o.min / 0.01), segs = [], s = null, quiet = 0;
    for (w = 0; w < n; w++) { if (loud[w]) { if (s == null) s = Math.max(0, w - keepW); quiet = 0; } else if (s != null) { quiet++; if (quiet >= minW) { segs.push([s, w - quiet + 1 + keepW]); s = null; quiet = 0; } } }
    if (s != null) segs.push([s, n]);
    if (!segs.length) throw new Error('Everything is below the threshold — lower the threshold.');
    var total = segs.reduce(function (a, g) { return a + (Math.min(n, g[1]) - g[0]) * win; }, 0), outs = d.map(function () { return new Float32Array(Math.min(total, buf.length)); }), p = 0;
    segs.forEach(function (g) { var a = g[0] * win, b = Math.min(buf.length, Math.min(n, g[1]) * win); for (var c2 = 0; c2 < d.length; c2++) outs[c2].set(d[c2].subarray(a, b), p); p += b - a; });
    var res = M.fromChans(outs.map(function (x) { return x.subarray(0, p); }), r); return { buffer: res, note: 'Removed ' + M.fmtTime(buf.duration - res.duration, true) + ' of silence (' + M.fmtTime(buf.duration) + ' → ' + M.fmtTime(res.duration) + ').' };
  }, { suffix: '-trimmed', feat: 1 });
  audioTool('audio-channels', 'Stereo to Mono & Channel Tools', 'Convert stereo to mono, mono to stereo, swap left/right or keep one side', 'stereo mono channels left right swap', ['op|Operation|s|mono|mono=Stereo → mono (mix),stereo=Mono → stereo,swap=Swap left and right,left=Keep left only,right=Keep right only,invert=Remove centre (karaoke)'], function (buf, o) { var d = M.chans(buf), L = d[0], R = d[1] || d[0], n = buf.length, mk = function (f) { var a = new Float32Array(n); for (var i = 0; i < n; i++) a[i] = f(i); return a; }; switch (o.op) { case 'mono': return M.fromChans([mk(function (i) { return (L[i] + R[i]) / 2; })], buf.sampleRate); case 'stereo': return M.fromChans([L.slice(), L.slice()], buf.sampleRate); case 'swap': return M.fromChans([R.slice(), L.slice()], buf.sampleRate); case 'left': return M.fromChans([L.slice()], buf.sampleRate); case 'right': return M.fromChans([R.slice()], buf.sampleRate); default: var x = mk(function (i) { return (L[i] - R[i]) / 2; }); return M.fromChans([x, x.slice()], buf.sampleRate); } }, { suffix: '-channels' });
  audioTool('audio-equalizer', 'Audio Equalizer', 'Adjust bass, mids and treble, or apply a quick EQ preset', 'equalizer eq bass boost treble mids filter', ['preset|Preset|s|custom|custom=Custom,bass=Bass boost,voice=Voice clarity,phone=Telephone,radio=Old radio,bright=Brighten', 'bass|Bass (dB)|r|4|-20,20,0.5|preset=custom', 'mid|Mids (dB)|r|0|-20,20,0.5|preset=custom', 'treble|Treble (dB)|r|2|-20,20,0.5|preset=custom', 'hp|Low cut (Hz, 0 = off)|n|0|0,2000,1|preset=custom'], function (buf, o) {
    var P = { bass: [8, 0, 0, 0], voice: [-3, 3, 2, 90], phone: [0, 4, -12, 400], radio: [-6, 6, -8, 250], bright: [0, 0, 5, 0] }[o.preset] || [+o.bass, +o.mid, +o.treble, +o.hp];
    return M.offline(buf, function (ctx, src) { var last = src; function f(type, fq, g, q) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = fq; if (g != null) b.gain.value = g; if (q) b.Q.value = q; last.connect(b); last = b; } f('lowshelf', 200, P[0]); f('peaking', 1200, P[1], 0.8); f('highshelf', 4000, P[2]); if (P[3]) f('highpass', P[3], null, 0.7); if (o.preset === 'phone') f('lowpass', 3400, null, 0.7); if (o.preset === 'radio') f('lowpass', 4500, null, 0.9); return last; });
  }, { suffix: '-eq' });
  audioTool('audio-effects', 'Audio Effects', 'Add echo, reverb, robot voice, lo-fi or underwater effects to audio', 'echo reverb robot voice effect lofi underwater', ['fx|Effect|s|reverb|reverb=Reverb (hall),room=Reverb (small room),echo=Echo,robot=Robot voice,lofi=Lo-fi / bitcrush,underwater=Underwater,chorus=Chorus', 'mix|Effect amount|r|0.4|0,1,0.05'], function (buf, o) {
    var tail = /reverb|room|echo/.test(o.fx) ? 3 : 0, len = buf.length + tail * buf.sampleRate;
    if (o.fx === 'lofi') { var bits = 6, step = 4; return M.fromChans(M.chans(buf).map(function (a) { var r = new Float32Array(a.length), hold = 0; for (var i = 0; i < a.length; i++) { if (i % step === 0) hold = Math.round(a[i] * (1 << bits)) / (1 << bits); r[i] = a[i] * (1 - o.mix) + hold * o.mix; } return r; }), buf.sampleRate); }
    return M.offline(buf, function (ctx, src) {
      var dry = ctx.createGain(), wet = ctx.createGain(), out = ctx.createGain(); dry.gain.value = 1 - o.mix * 0.5; wet.gain.value = o.mix; src.connect(dry); dry.connect(out); wet.connect(out);
      if (o.fx === 'reverb' || o.fx === 'room') { var secs = o.fx === 'room' ? 0.8 : 2.8, n = Math.round(ctx.sampleRate * secs), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (var c = 0; c < 2; c++) { var d = ir.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, o.fx === 'room' ? 4 : 2.5); } var cv = ctx.createConvolver(); cv.buffer = ir; src.connect(cv); cv.connect(wet); }
      else if (o.fx === 'echo') { var dl = ctx.createDelay(2), fb = ctx.createGain(); dl.delayTime.value = 0.35; fb.gain.value = 0.45; src.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); }
      else if (o.fx === 'robot') { var osc = ctx.createOscillator(), rm = ctx.createGain(); osc.frequency.value = 50; osc.type = 'square'; rm.gain.value = 0; osc.connect(rm.gain); src.connect(rm); rm.connect(wet); osc.start(0); dry.gain.value = 1 - o.mix; }
      else if (o.fx === 'underwater') { var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 6; src.connect(lp); lp.connect(wet); dry.gain.value = 1 - o.mix; }
      else if (o.fx === 'chorus') { [0.012, 0.019, 0.027].forEach(function (t, k) { var dd = ctx.createDelay(0.1), lfo = ctx.createOscillator(), lg = ctx.createGain(); dd.delayTime.value = t; lfo.frequency.value = 0.6 + k * 0.35; lg.gain.value = 0.003; lfo.connect(lg); lg.connect(dd.delayTime); lfo.start(0); src.connect(dd); dd.connect(wet); }); wet.gain.value = o.mix * 0.6; }
      return out;
    }, { len: len });
  }, { suffix: '-fx' });
  T('audio-joiner', 'Audio Joiner', 'Join several audio files into one track, with optional crossfades or gaps', { type: 'files', feat: 1, multi: true, min: 2, accept: AUDIO, kw: 'join merge combine audio mp3 files concatenate', opts: ['gap|Gap between tracks (seconds)|n|0|0,60,0.1', 'xf|Crossfade (seconds)|n|0|0,20,0.1'].concat(OUT), btn: 'Join', btnIcon: 'merge', autoDl: false, fn: function (fs, o, ctx) {
    var bufs = []; return fs.reduce(function (p, f, i) { return p.then(function () { ctx.progress(i / fs.length * 0.5, 'Decoding ' + f.name); return M.decode(f).then(function (b) { bufs.push(b); }); }); }, Promise.resolve()).then(function () {
      var rate = bufs[0].sampleRate, ch = Math.max.apply(null, bufs.map(function (b) { return b.numberOfChannels; })); return Promise.all(bufs.map(function (b) { return b.sampleRate === rate && b.numberOfChannels === ch ? b : M.resample(b, rate, ch); }));
    }).then(function (bs) { var rate = bs[0].sampleRate, ch = bs[0].numberOfChannels, xf = Math.round(o.xf * rate), gap = xf ? 0 : Math.round(o.gap * rate), total = bs.reduce(function (a, b) { return a + b.length; }, 0) + gap * (bs.length - 1) - xf * (bs.length - 1), outs = []; for (var c = 0; c < ch; c++) outs.push(new Float32Array(Math.max(1, total)));
      var pos = 0; bs.forEach(function (b, k) { for (var c2 = 0; c2 < ch; c2++) { var src = b.getChannelData(c2), dst = outs[c2]; for (var i = 0; i < src.length; i++) { var g = 1; if (xf && k > 0 && i < xf) g = Math.sin(i / xf * Math.PI / 2); if (xf && k < bs.length - 1 && i >= src.length - xf) g *= Math.cos((i - (src.length - xf)) / xf * Math.PI / 2); if (pos + i < dst.length) dst[pos + i] += src[i] * g; } } pos += b.length + gap - xf; });
      return M.result(M.fromChans(outs, rate), { name: 'joined' }, '', o, ctx, bs.length + ' tracks joined · ' + M.fmtTime(total / rate));
    });
  } });

  /* ---------- trimmer / cutter with waveform */
  function trimmer(el, cfg) {
    var buf = null, file = null, sel = [0, 0], dragging = null, src = null, playStart = 0, raf;
    var cv = h('canvas', { style: { width: '100%', height: '150px', display: 'block', cursor: 'crosshair', borderRadius: '10px', background: 'var(--paper-2)', touchAction: 'none' } });
    var sIn = h('input', { type: 'text', class: 'dt-filter', style: { width: '110px' } }), eIn = h('input', { type: 'text', class: 'dt-filter', style: { width: '110px' } }), lenL = h('span', { class: 'dt-muted' });
    var vals = {}, opts = ui.opts(['mode|Selection|g|keep|keep=Keep selection,cut=Remove selection', 'fin|Fade in (s)|n|0|0,30,0.1', 'fout|Fade out (s)|n|0|0,30,0.1'].concat(OUT), vals);
    var peaks = null;
    function draw() { var W = cv.clientWidth * 2 || 1800, H = 300; cv.width = W; cv.height = H; var x = cv.getContext('2d'), acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#E0607E'; if (!peaks || peaks.length !== W * 2) peaks = M.peaks(buf, W); var a = sel[0] / buf.duration * W, b = sel[1] / buf.duration * W; x.fillStyle = 'rgba(224,96,126,.14)'; x.fillRect(a, 0, b - a, H); for (var i = 0; i < W; i++) { var inSel = i >= a && i <= b; x.fillStyle = (vals.mode === 'cut' ? !inSel : inSel) ? acc : 'rgba(128,128,128,.45)'; var y1 = H / 2 - peaks[i * 2 + 1] * H / 2 * 0.95, y2 = H / 2 - peaks[i * 2] * H / 2 * 0.95; x.fillRect(i, y1, 1, Math.max(1, y2 - y1)); } x.fillStyle = acc; x.fillRect(a - 2, 0, 4, H); x.fillRect(b - 2, 0, 4, H); if (src) { var t = sel[0] + (M.ctx().currentTime - playStart); x.fillStyle = '#111'; x.fillRect(t / buf.duration * W, 0, 2, H); } sIn.value = M.fmtTime(sel[0], true); eIn.value = M.fmtTime(sel[1], true); lenL.textContent = 'Selection ' + M.fmtTime(sel[1] - sel[0], true) + ' of ' + M.fmtTime(buf.duration, true); }
    function tAt(e) { var r = cv.getBoundingClientRect(); return Math.max(0, Math.min(buf.duration, (e.clientX - r.left) / r.width * buf.duration)); }
    cv.addEventListener('pointerdown', function (e) { if (!buf) return; var t = tAt(e), tol = buf.duration * 0.015; dragging = Math.abs(t - sel[0]) < tol ? 0 : Math.abs(t - sel[1]) < tol ? 1 : 'new'; if (dragging === 'new') { sel = [t, t]; dragging = 1; } cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) { if (dragging == null) return; var t = tAt(e); sel[dragging] = t; if (sel[0] > sel[1]) { sel.reverse(); dragging = 1 - dragging; } draw(); });
    cv.addEventListener('pointerup', function () { dragging = null; if (sel[1] - sel[0] < 0.01) sel = [0, buf.duration]; draw(); });
    [sIn, eIn].forEach(function (inp, k) { inp.addEventListener('change', function () { var t = M.parseTime(inp.value); if (!isNaN(t)) { sel[k] = Math.max(0, Math.min(buf.duration, t)); if (sel[0] > sel[1]) sel.reverse(); draw(); } }); });
    function stop() { if (src) { try { src.stop(); } catch (e) {} src = null; } cancelAnimationFrame(raf); if (buf) draw(); }
    function play() { stop(); var c = M.ctx(); src = c.createBufferSource(); src.buffer = buf; src.connect(c.destination); playStart = c.currentTime; src.start(0, sel[0], sel[1] - sel[0]); src.onended = function () { src = null; draw(); }; (function tick() { if (!src) return; draw(); raf = requestAnimationFrame(tick); })(); }
    function build() { var r = buf.sampleRate, a = Math.round(sel[0] * r), b = Math.round(sel[1] * r), d = M.chans(buf), outs = d.map(function (x) { return vals.mode === 'cut' ? (function () { var o = new Float32Array(x.length - (b - a)); o.set(x.subarray(0, a)); o.set(x.subarray(b), a); return o; })() : x.slice(a, b); }); var fi = Math.round(vals.fin * r), fo = Math.round(vals.fout * r); outs.forEach(function (o) { for (var i = 0; i < fi && i < o.length; i++) o[i] *= i / fi; for (var j = 0; j < fo && j < o.length; j++) o[o.length - 1 - j] *= j / fo; }); return M.fromChans(outs, r); }
    var out = ui.output({ label: 'Result', zipName: 'audio' }); out.el.hidden = true;
    function save() { stop(); DT.status('Encoding…', 'busy'); var res = build(); M.encode(res, vals, function (x, m) { DT.status(m, 'busy'); }).then(function (blob) { out.el.hidden = false; out.set({ node: M.player(blob), files: [{ name: u.baseName(file.name) + (vals.mode === 'cut' ? '-cut' : '-trimmed') + '.' + (vals.fmt === 'wav' ? 'wav' : 'mp3'), blob: blob, info: M.fmtTime(res.duration, true) + ' · ' + u.bytes(blob.size) }] }); DT.status('Done', 'ok'); }, function (e) { u.toast(e.message, 'err'); DT.status('Error', 'err'); }); }
    var drop = ui.dropzone({ accept: AUDIO, label: cfg.drop, sub: 'MP3, WAV, OGG, M4A, FLAC — or a video’s soundtrack', icon: 'scissors', onFiles: function (fs) { file = fs[0]; DT.status('Decoding…', 'busy'); M.decode(file).then(function (b) { buf = b; peaks = null; sel = [0, b.duration]; if (cfg.max && b.duration > cfg.max) sel = [0, cfg.max]; drop.hidden = true; work.hidden = false; requestAnimationFrame(draw); DT.status('Ready'); }, function (e) { u.toast(e.message, 'err'); DT.status('Error', 'err'); }); } });
    var work = h('div', { hidden: true }, h('p', { class: 'dt-note', style: { marginTop: 0 } }, 'Drag across the waveform to select, or drag the edges. Times accept seconds or m:ss.'), cv, h('div', { class: 'dt-row', style: { margin: '12px 0' } }, ui.btn('Play selection', play, 'sm', 'play'), ui.btn('Stop', stop, 'sm', 'square'), h('label', { class: 'dt-muted' }, 'Start '), sIn, h('label', { class: 'dt-muted' }, 'End '), eIn, lenL, ui.btn('Select all', function () { sel = [0, buf.duration]; draw(); }, 'ghost sm')), h('div', { class: 'dt-optbar' }, opts), h('div', { class: 'dt-actions' }, ui.btn(cfg.btn, save, 'primary', 'scissors'), ui.btn('Open another', function () { stop(); work.hidden = true; drop.hidden = false; out.el.hidden = true; }, 'ghost')), out.el);
    opts.addEventListener('click', function () { if (buf) setTimeout(draw, 0); });
    window.addEventListener('resize', function () { if (buf && document.body.contains(cv)) { peaks = null; draw(); } });
    DT.cleanup = stop;
    u.add(el, [drop, work]); var pend = DT.takeFiles(); if (pend) drop.take(pend);
  }
  T('audio-trimmer', 'Audio Trimmer & Cutter', 'Cut MP3 or WAV files on a waveform — keep or remove a section, with fades', { type: 'custom', feat: 1, kw: 'trim cut audio mp3 cutter ringtone clip', alias: ['audio-cutter'], mount: function (el) { trimmer(el, { drop: 'Drop audio to trim', btn: 'Save audio' }); } });
  T('ringtone-maker', 'Ringtone Maker', 'Pick the best 30 seconds of a song and save it as a ringtone with fades', { type: 'custom', kw: 'ringtone maker phone mp3 clip 30 seconds', mount: function (el) { trimmer(el, { drop: 'Drop a song', btn: 'Save ringtone', max: 30 }); } });

  /* ---------- inspect & visualise */
  T('audio-inspector', 'Audio File Inspector', 'Duration, format, sample rate, bitrate, loudness, clipping and ID3 tags of any audio file', { type: 'files', feat: 1, accept: AUDIO, auto: true, kw: 'audio info metadata id3 tags bitrate sample rate loudness', alias: ['id3-tag-viewer'], fn: function (f, o, ctx) {
    ctx.progress(0.1, 'Decoding…');
    return M.decode(f).then(function (buf) { var inf = buf.__info || {}, st = M.stats(buf), tags = id3(buf.__bytes) || {}; return M.lufs(buf).then(function (lu) {
      var names = { TIT2: 'Title', TPE1: 'Artist', TALB: 'Album', TPE2: 'Album artist', TYER: 'Year', TDRC: 'Year', TCON: 'Genre', TRCK: 'Track', TCOM: 'Composer', TBPM: 'BPM', TKEY: 'Key', TSSE: 'Encoder', COMM: 'Comment' };
      var res = { cards: [['Duration', M.fmtTime(buf.duration, true)], ['Format', inf.fmt || f.type || '—'], ['Sample rate', (inf.rate || buf.sampleRate) + ' Hz'], ['Channels', inf.ch || buf.numberOfChannels], ['Bitrate', inf.kbps ? inf.kbps + ' kbps' : Math.round(f.size * 8 / buf.duration / 1000) + ' kbps avg'], ['Loudness', lu.toFixed(1) + ' LUFS']],
        kv: ['Levels', ['Peak', st.peakDb.toFixed(2) + ' dBFS'], ['RMS', st.rmsDb.toFixed(2) + ' dBFS'], ['Integrated loudness', lu.toFixed(1) + ' LUFS (≈ BS.1770)'], ['Clipped samples', st.clip ? '⚠ ' + st.clip.toLocaleString() : 'none'], ['DC offset', (st.dc * 100).toFixed(3) + '%'], inf.bits ? ['Bit depth', inf.bits + '-bit'] : null, ['File size', u.bytes(f.size)]].concat(Object.keys(tags).filter(function (k) { return names[k]; }).length ? ['Tags'].concat(Object.keys(tags).filter(function (k) { return names[k] && tags[k]; }).map(function (k) { return [names[k], tags[k]]; })) : []),
        node: h('div', { style: { marginBottom: '12px' } }, M.wave(buf, { h: 100 })) };
      if (tags.APIC) res.img = h('img', { src: URL.createObjectURL(tags.APIC), style: { maxWidth: '220px', borderRadius: '10px' }, alt: 'Cover art' });
      return res; }); });
  } });
  T('audio-waveform', 'Audio Waveform Image', 'Turn audio into a waveform image (PNG or SVG) for podcasts, videos and social posts', { type: 'files', accept: AUDIO, kw: 'waveform image png svg soundwave visualize podcast', opts: ['style|Style|g|bars|bars=Bars,line=Line,mirror=Filled', 'w|Width|n|1600|200,8000,10', 'h|Height|n|300|40,2000,10', 'color|Wave colour|col|#E0607E', 'bg|Background|col|#FFFFFF', 'transp|Transparent background|c|0', 'bars|Bar count|n|160|20,2000,1|style=bars', 'round|Rounded bars|c|1|style=bars', 'fmt|Format|g|png|png=PNG,svg=SVG'], btn: 'Create waveform', btnIcon: 'audio-waveform', autoDl: false, fn: function (f, o) {
    return M.decode(f).then(function (buf) { var W = +o.w, H = +o.h, n = o.style === 'bars' ? +o.bars : W, p = M.peaks(buf, n), mx = 0; for (var i = 0; i < p.length; i++) mx = Math.max(mx, Math.abs(p[i])); mx = mx || 1; var svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">'], mid = H / 2; if (!o.transp) svg.push('<rect width="100%" height="100%" fill="' + o.bg + '"/>');
      if (o.style === 'bars') { var bw = W / n, g = bw * 0.3; for (i = 0; i < n; i++) { var a = Math.max(Math.abs(p[i * 2]), Math.abs(p[i * 2 + 1])) / mx, bh = Math.max(2, a * H * 0.92); svg.push('<rect x="' + (i * bw + g / 2).toFixed(2) + '" y="' + (mid - bh / 2).toFixed(2) + '" width="' + (bw - g).toFixed(2) + '" height="' + bh.toFixed(2) + '"' + (o.round ? ' rx="' + ((bw - g) / 2).toFixed(2) + '"' : '') + ' fill="' + o.color + '"/>'); } }
      else if (o.style === 'line') { var d = 'M0 ' + mid; for (i = 0; i < n; i++) d += ' L' + i + ' ' + (mid - p[i * 2 + 1] / mx * mid * 0.95).toFixed(1) + ' L' + i + ' ' + (mid - p[i * 2] / mx * mid * 0.95).toFixed(1); svg.push('<path d="' + d + '" stroke="' + o.color + '" stroke-width="1" fill="none"/>'); }
      else { var top = [], bot = []; for (i = 0; i < n; i++) { var v = Math.max(Math.abs(p[i * 2]), Math.abs(p[i * 2 + 1])) / mx; top.push(i + ' ' + (mid - v * mid * 0.95).toFixed(1)); bot.unshift(i + ' ' + (mid + v * mid * 0.95).toFixed(1)); } svg.push('<path d="M' + top.join(' L') + ' L' + bot.join(' L') + ' Z" fill="' + o.color + '"/>'); }
      svg.push('</svg>'); var s = svg.join(''), sb = new Blob([s], { type: 'image/svg+xml' });
      if (o.fmt === 'svg') return { img: h('img', { src: URL.createObjectURL(sb), style: { maxWidth: '100%', border: '1px solid var(--line)' } }), files: [{ name: u.baseName(f.name) + '-waveform.svg', blob: sb }] };
      return u.loadImg(sb).then(function (img) { var c = u.canvas(W, H); u.ctx(c).drawImage(img, 0, 0, W, H); return u.toBlob(c, 'image/png'); }).then(function (pb) { return { img: h('img', { src: URL.createObjectURL(pb), style: { maxWidth: '100%', border: '1px solid var(--line)' } }), files: [{ name: u.baseName(f.name) + '-waveform.png', blob: pb }] }; });
    });
  } });
  /* FFT */
  function fft(re, im) { var n = re.length; for (var i = 1, j = 0; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (var len = 2; len <= n; len <<= 1) { var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (i = 0; i < n; i += len) { var cr = 1, ci = 0; for (var k = 0; k < len / 2; k++) { var ar = re[i + k], ai = im[i + k], br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ar + br; im[i + k] = ai + bi; re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi; var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } } }
  M.fft = fft;
  function cmap(v, name) { v = Math.max(0, Math.min(1, v)); var stops = name === 'gray' ? [[0, 0, 0], [255, 255, 255]] : name === 'heat' ? [[0, 0, 0], [120, 0, 0], [230, 60, 0], [255, 200, 0], [255, 255, 220]] : [[0, 0, 4], [60, 15, 110], [150, 40, 120], [230, 90, 70], [252, 200, 60], [252, 255, 164]]; var p = v * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)), f = p - i, a = stops[i], b = stops[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  T('audio-spectrogram', 'Audio Spectrogram', 'See the frequencies in audio over time as a high-resolution spectrogram image', { type: 'files', accept: AUDIO, kw: 'spectrogram spectrum frequency analysis fft sonogram', opts: ['w|Width (px)|n|1600|200,6000,10', 'h|Height (px)|n|600|100,3000,10', 'fft|FFT size|s|2048|512=512,1024=1024,2048=2048,4096=4096,8192=8192', 'scale|Frequency scale|g|log|log=Logarithmic,lin=Linear', 'cm|Colours|g|magma|magma=Magma,heat=Heat,gray=Greyscale', 'range|Dynamic range (dB)|r|90|40,140,5'], btn: 'Render spectrogram', btnIcon: 'chart-spline', autoDl: false, fn: function (f, o, ctx) {
    return M.decode(f).then(function (buf) { var W = +o.w, H = +o.h, N = +o.fft, d = M.chans(buf), n = buf.length, mono = new Float32Array(n); d.forEach(function (a) { for (var i = 0; i < n; i++) mono[i] += a[i] / d.length; }); var c = u.canvas(W, H), x = u.ctx(c), img = x.createImageData(W, H), win = new Float32Array(N), re = new Float64Array(N), im = new Float64Array(N), nyq = buf.sampleRate / 2, fmin = 20; for (var i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
      var rowBin = new Float32Array(H); for (var y = 0; y < H; y++) { var fr = 1 - y / (H - 1), hz = o.scale === 'log' ? fmin * Math.pow(nyq / fmin, fr) : fr * nyq; rowBin[y] = Math.min(N / 2 - 1, hz / nyq * (N / 2)); }
      return new Promise(function (res) { var col = 0; (function step() { var t0 = performance.now(); for (; col < W && performance.now() - t0 < 40; col++) { var st = Math.floor(col / W * Math.max(1, n - N)); for (var k = 0; k < N; k++) { re[k] = (mono[st + k] || 0) * win[k]; im[k] = 0; } fft(re, im); var mag = new Float32Array(N / 2); for (k = 0; k < N / 2; k++) mag[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / N * 2 + 1e-12); for (var yy = 0; yy < H; yy++) { var b = rowBin[yy], bi = Math.floor(b), v = mag[bi] + (mag[bi + 1] - mag[bi]) * (b - bi) || mag[bi], t = (v + o.range) / o.range, rgb = cmap(t, o.cm), p = (yy * W + col) * 4; img.data[p] = rgb[0]; img.data[p + 1] = rgb[1]; img.data[p + 2] = rgb[2]; img.data[p + 3] = 255; } } ctx.progress(col / W, 'Rendering ' + Math.round(col / W * 100) + '%'); if (col < W) setTimeout(step, 0); else res(); })(); }).then(function () { x.putImageData(img, 0, 0); x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '12px sans-serif'; [100, 1000, 5000, 10000, 20000].forEach(function (hz) { if (hz >= nyq) return; var fr = o.scale === 'log' ? Math.log(hz / fmin) / Math.log(nyq / fmin) : hz / nyq, yy = (1 - fr) * (H - 1); x.fillRect(0, yy, 8, 1); x.fillText(hz >= 1000 ? hz / 1000 + ' kHz' : hz + ' Hz', 10, yy + 4); }); return u.toBlob(c, 'image/png'); }).then(function (pb) { return { img: h('img', { src: URL.createObjectURL(pb), style: { maxWidth: '100%' } }), files: [{ name: u.baseName(f.name) + '-spectrogram.png', blob: pb, info: W + '×' + H }] }; });
    });
  } });
  T('bpm-detector', 'BPM Detector', 'Find the tempo (beats per minute) of a song from its audio file', { type: 'files', accept: AUDIO, auto: true, kw: 'bpm tempo detect beats per minute song dj', fn: function (f, o, ctx) {
    ctx.progress(0.1, 'Decoding…');
    return M.decode(f).then(function (buf) { var seg = buf.duration > 90 ? M.slice(buf, buf.duration / 2 - 40, buf.duration / 2 + 40) : buf; return M.offline(seg, function (c, s) { var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; s.connect(lp); return lp; }, { ch: 1 }).then(function (low) { return [low, seg]; }); }).then(function (r) {
      var a = r[0].getChannelData(0), rate = r[0].sampleRate, hop = Math.round(rate / 200), env = []; for (var i = 0; i + hop < a.length; i += hop) { var e = 0; for (var k = i; k < i + hop; k++) e += a[k] * a[k]; env.push(Math.sqrt(e / hop)); }
      var on = env.map(function (v, i) { return Math.max(0, v - (env[i - 1] || 0)); }), best = 0, bestL = 0, scores = [];
      for (var bpm = 60; bpm <= 200; bpm += 0.5) { var lag = 200 * 60 / bpm, s = 0; for (i = 0; i + lag * 4 < on.length; i++) { var l = Math.round(lag); s += on[i] * (on[i + l] + 0.5 * on[i + 2 * l]); } scores.push([bpm, s]); if (s > best) { best = s; bestL = bpm; } }
      var alt = bestL < 90 ? bestL * 2 : bestL > 160 ? bestL / 2 : null, conf = best / (scores.reduce(function (x, y) { return x + y[1]; }, 0) / scores.length);
      return { cards: [['Tempo', Math.round(bestL) + ' BPM', alt ? 'or ' + Math.round(alt) + ' BPM (half/double time)' : ''], ['Confidence', conf > 1.6 ? 'High' : conf > 1.25 ? 'Medium' : 'Low'], ['Analysed', M.fmtTime(r[1].duration)]], note: 'Detection works best on music with a steady beat. Use the Tap Tempo tool to double-check by ear.' };
    });
  } });
});
