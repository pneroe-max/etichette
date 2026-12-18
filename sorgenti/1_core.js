/* Etichette - stampa libera su Honeywell PM45 via USB dal telefono */
'use strict';
var VER = '1.0';

/* ---------------- memoria ---------------- */
var K = { mod: 'eti.modelli', cor: 'eti.corrente', st: 'eti.stampante' };
function leggi(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

var ST_DEF = { lingua: '', fpFeed: false, dpi: 203, larg: 100, alt: 150, rotO: 90, rot180: false, offX: 0, offY: 0, nome: '' };
function caricaSt() {
  var s = leggi(K.st, {}), o = {};
  Object.keys(ST_DEF).forEach(function (k) { o[k] = (s && s[k] !== undefined) ? s[k] : ST_DEF[k]; });
  if ([203, 300].indexOf(+o.dpi) < 0) o.dpi = 203;
  o.dpi = +o.dpi;
  if (['', 'fp', 'zpl', 'pdf'].indexOf(o.lingua) < 0) o.lingua = '';
  if (!(o.larg >= 20 && o.larg <= 104)) o.larg = 100;
  if (!(o.alt >= 20 && o.alt <= 300)) o.alt = 150;
  if ([90, 270].indexOf(+o.rotO) < 0) o.rotO = 90;
  o.rotO = +o.rotO;
  o.offX = numOk(o.offX, -10, 10) ? +o.offX : 0;
  o.offY = numOk(o.offY, -10, 10) ? +o.offY : 0;
  return o;
}
function numOk(v, a, b) { var n = +v; return v !== '' && v !== null && isFinite(n) && n >= a && n <= b; }
var ST = caricaSt();

/* ---------------- modello ---------------- */
var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
function nuovoModello() { return { id: uid(), nome: 'Nuova etichetta', orient: 'V', prossimoN: 1, cifreN: 0, el: [] }; }
function dimMod(m) { return m.orient === 'O' ? { w: ST.alt, h: ST.larg } : { w: ST.larg, h: ST.alt }; }

var DEF = {
  testo: function () { return { t: 'testo', x: 10, y: 10, w: 80, h: 20, testo: 'TESTO', size: 10, bold: true, align: 'c', rot: 0, inv: false, adatta: true, font: 'sans' }; },
  barre: function () { return { t: 'barre', x: 10, y: 40, w: 80, h: 25, valore: '123456', sotto: true }; },
  qr: function () { return { t: 'qr', x: 30, y: 40, w: 40, h: 40, valore: 'TESTO' }; },
  img: function () { return { t: 'img', x: 20, y: 20, w: 60, h: 60, src: '', metodo: 'dither', soglia: 128, inv: false, rw: 1, rh: 1 }; },
  box: function () { return { t: 'box', x: 5, y: 5, w: 90, h: 40, sp: 0.8, pieno: false }; },
  linea: function () { return { t: 'linea', x: 5, y: 50, w: 90, h: 0, sp: 0.8, vert: false }; }
};
/* ripulisce un elemento letto dalla memoria o da un file */
function sanaEl(e) {
  if (!e || !DEF[e.t]) return null;
  var d = DEF[e.t](), o = {};
  Object.keys(d).forEach(function (k) { o[k] = (e[k] === undefined || e[k] === null) ? d[k] : e[k]; if (typeof d[k] === 'number') { o[k] = +o[k]; if (!isFinite(o[k])) o[k] = d[k]; } if (typeof d[k] === 'boolean') o[k] = !!o[k]; if (typeof d[k] === 'string') o[k] = String(o[k]); });
  if (o.t === 'img' && !/^data:image\//.test(o.src)) o.src = '';
  return o;
}
function sanaMod(m) {
  if (!m || typeof m !== 'object') return null;
  var o = nuovoModello();
  o.id = typeof m.id === 'string' ? m.id : uid();
  o.nome = typeof m.nome === 'string' && m.nome.trim() ? m.nome.trim().slice(0, 60) : 'Etichetta';
  o.orient = m.orient === 'O' ? 'O' : 'V';
  o.prossimoN = (m.prossimoN >= 0 && isFinite(+m.prossimoN)) ? Math.floor(+m.prossimoN) : 1;
  o.cifreN = (m.cifreN >= 0 && m.cifreN <= 8) ? Math.floor(+m.cifreN) : 0;
  o.el = Array.isArray(m.el) ? m.el.map(sanaEl).filter(Boolean) : [];
  return o;
}

/* ---------------- campi automatici ---------------- */
/* {DATA} {ORA} {N} e {1}..{20} per le colonne del lotto */
function z2(n) { return (n < 10 ? '0' : '') + n; }
function compila(s, ctx) {
  return String(s).replace(/\{(DATA|ORA|N|\d{1,2})\}/g, function (all, k) {
    if (k === 'DATA') { var d = ctx.ora; return z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear(); }
    if (k === 'ORA') { var o = ctx.ora; return z2(o.getHours()) + ':' + z2(o.getMinutes()); }
    if (k === 'N') { var n = String(ctx.n); while (n.length < ctx.cifre) n = '0' + n; return n; }
    var i = +k; if (i >= 1 && ctx.col) return ctx.col[i - 1] !== undefined ? ctx.col[i - 1] : '';
    return all;
  });
}
function usaN(m) { return m.el.some(function (e) { return /\{N\}/.test(e.testo || e.valore || ''); }); }
function ctxBase(m, n, col) { return { ora: new Date(), n: n === undefined ? m.prossimoN : n, cifre: m.cifreN || 0, col: col || null }; }

/* ---------------- Code 128 ---------------- */
var C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232').split(' ');
var C128_STOP = '2331112';
/* restituisce la sequenza di moduli (true = barra) o null se il testo non si puo' codificare */
function code128(txt) {
  var s = String(txt);
  if (!s.length) return null;
  for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c < 32 || c > 126) return null; }
  var codes = [];
  if (/^\d+$/.test(s) && s.length >= 4 && s.length % 2 === 0) {
    codes.push(105);
    for (var j = 0; j < s.length; j += 2) codes.push(+s.substr(j, 2));
  } else {
    codes.push(104);
    for (var k = 0; k < s.length; k++) codes.push(s.charCodeAt(k) - 32);
  }
  var sum = codes[0];
  for (var q = 1; q < codes.length; q++) sum += codes[q] * q;
  codes.push(sum % 103);
  var mod = [];
  codes.forEach(function (cd) { var p = C128[cd]; for (var x = 0; x < p.length; x++) for (var r = 0; r < +p[x]; r++) mod.push(x % 2 === 0); });
  for (var y = 0; y < C128_STOP.length; y++) for (var r2 = 0; r2 < +C128_STOP[y]; r2++) mod.push(y % 2 === 0);
  return mod;
}

/* problema di un codice a barre gia' compilato: '' se va bene */
function problemaBarre(e, val, dpm) {
  if (!val) return 'vuoto';
  var mod = code128(val);
  if (!mod) return 'caratteri non ammessi (solo lettere senza accenti, cifre e simboli comuni)';
  if (Math.round(e.w * dpm) / (mod.length + 20) < 2) return 'troppo lungo per la larghezza: allarga il riquadro o accorcia il valore';
  return '';
}

/* ---------------- QR ---------------- */
function qrMatrice(txt) {
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    var q = qrcode(0, 'M'); q.addData(String(txt), 'Byte'); q.make();
    var n = q.getModuleCount(), m = [];
    for (var r = 0; r < n; r++) { var row = []; for (var c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); }
    return m;
  } catch (e) { return null; }
}

/* ---------------- immagini ---------------- */
var cacheImg = {};      /* src -> HTMLImageElement caricata */
var cacheDith = {};     /* chiave -> canvas gia' in bianco e nero */
function immagine(src, pronta) {
  if (!src) return null;
  var c = cacheImg[src];
  if (c) return c.complete && c.naturalWidth ? c : null;
  c = new Image(); c.onload = function () { pronta && pronta(); }; c.src = src; cacheImg[src] = c;
  return null;
}
/* disegna l'immagine adattata (contain) nel riquadro w x h (punti), gia' in bianco/nero */
function imgBN(e, img, w, h) {
  var key = [e.src.length, e.src.slice(-40), w, h, e.metodo, e.soglia, e.inv].join('|');
  if (cacheDith[key]) return cacheDith[key];
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  var g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  var r = Math.min(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * r, ih = img.naturalHeight * r;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  var d = g.getImageData(0, 0, w, h), p = d.data, L = new Float32Array(w * h);
  for (var i = 0, j = 0; i < p.length; i += 4, j++) {
    var a = p[i + 3] / 255; /* trasparente = bianco */
    L[j] = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) * a + 255 * (1 - a);
    if (e.inv) L[j] = 255 - L[j];
  }
  var s = +e.soglia;
  if (e.metodo === 'dither') {
    /* Floyd-Steinberg: la soglia sposta la luminosita' */
    var bias = 128 - s;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var k = y * w + x, old = L[k] + bias, nw = old < 128 ? 0 : 255, err = old - nw;
      L[k] = nw - bias;
      p[k * 4] = p[k * 4 + 1] = p[k * 4 + 2] = nw; p[k * 4 + 3] = 255;
      if (x + 1 < w) L[k + 1] += err * 7 / 16;
      if (y + 1 < h) { if (x > 0) L[k + w - 1] += err * 3 / 16; L[k + w] += err * 5 / 16; if (x + 1 < w) L[k + w + 1] += err / 16; }
    }
  } else {
    for (var q = 0; q < w * h; q++) { var v = L[q] < s ? 0 : 255; p[q * 4] = p[q * 4 + 1] = p[q * 4 + 2] = v; p[q * 4 + 3] = 255; }
  }
  g.putImageData(d, 0, 0);
  var ks = Object.keys(cacheDith); if (ks.length > 30) delete cacheDith[ks[0]];
  cacheDith[key] = cv;
  return cv;
}

/* ---------------- disegno ---------------- */
var FONT = { sans: 'Roboto, Arial, Helvetica, sans-serif', mono: '"Roboto Mono", "DejaVu Sans Mono", monospace', stretto: '"Roboto Condensed", "Arial Narrow", sans-serif-condensed, sans-serif' };
function righeTesto(g, testo, maxW) {
  var out = [];
  String(testo).split('\n').forEach(function (par) {
    var parole = par.split(' '), cur = '';
    parole.forEach(function (p) {
      var prova = cur ? cur + ' ' + p : p;
      if (g.measureText(prova).width <= maxW || !cur) cur = prova;
      else { out.push(cur); cur = p; }
    });
    out.push(cur);
  });
  return out;
}
/* disegna un elemento; dpm = punti per mm; ctx = campi automatici */
function disegnaEl(g, e, dpm, ctx, ridisegna) {
  var X = Math.round(e.x * dpm), Y = Math.round(e.y * dpm), W = Math.max(1, Math.round(e.w * dpm)), H = Math.max(1, Math.round(e.h * dpm));
  g.save();
  g.fillStyle = '#000'; g.strokeStyle = '#000';
  if (e.t === 'box') {
    var sp = Math.max(1, Math.round(e.sp * dpm));
    if (e.pieno) g.fillRect(X, Y, W, H);
    else { g.fillRect(X, Y, W, sp); g.fillRect(X, Y + H - sp, W, sp); g.fillRect(X, Y, sp, H); g.fillRect(X + W - sp, Y, sp, H); }
  } else if (e.t === 'linea') {
    var s2 = Math.max(1, Math.round(e.sp * dpm));
    if (e.vert) g.fillRect(X, Y, s2, H); else g.fillRect(X, Y, W, s2);
  } else if (e.t === 'testo') {
    var txt = compila(e.testo, ctx);
    var ruota = e.rot === 90 || e.rot === 270, bw = ruota ? H : W, bh = ruota ? W : H;
    g.translate(X + W / 2, Y + H / 2); g.rotate(e.rot * Math.PI / 180);
    if (e.inv) { g.fillRect(-bw / 2, -bh / 2, bw, bh); g.fillStyle = '#fff'; }
    var pad = e.inv ? Math.round(1 * dpm) : 0, px = Math.max(4, e.size * dpm), righe, lh;
    var fam = FONT[e.font] || FONT.sans;
    for (var tent = 0; tent < 60; tent++) {
      g.font = (e.bold ? '700 ' : '400 ') + px + 'px ' + fam;
      righe = righeTesto(g, txt, bw - 2 * pad); lh = px * 1.15;
      var largo = Math.max.apply(null, righe.map(function (r) { return g.measureText(r).width; }));
      if (!e.adatta || (righe.length * lh <= bh - 2 * pad && largo <= bw - 2 * pad) || px <= 4) break;
      px = px * 0.93;
    }
    g.textBaseline = 'middle';
    g.textAlign = e.align === 'l' ? 'left' : e.align === 'r' ? 'right' : 'center';
    var ax = e.align === 'l' ? -bw / 2 + pad : e.align === 'r' ? bw / 2 - pad : 0;
    var y0 = -(righe.length - 1) * lh / 2;
    g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    righe.forEach(function (r, i) { g.fillText(r, ax, y0 + i * lh); });
  } else if (e.t === 'barre') {
    var val = compila(e.valore, ctx), mod = code128(val);
    var th = e.sotto ? Math.round(Math.min(H * 0.25, 3.2 * dpm)) : 0;
    if (!mod) { g.font = '700 ' + Math.round(3 * dpm) + 'px ' + FONT.sans; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(val ? 'CODICE NON VALIDO' : 'CODICE VUOTO', X + W / 2, Y + H / 2); g.strokeRect(X, Y, W, H); }
    else {
      var tot = mod.length + 20, mw = Math.max(1, Math.floor(W / tot)), bwid = mod.length * mw, x0 = X + Math.floor((W - bwid) / 2);
      g.beginPath(); g.rect(X, Y, W, H); g.clip();
      var bh2 = H - th;
      for (var i = 0; i < mod.length; i++) if (mod[i]) g.fillRect(x0 + i * mw, Y, mw, bh2);
      if (e.sotto) { g.font = '400 ' + Math.round(th * 0.9) + 'px ' + FONT.mono; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(val, X + W / 2, Y + H); }
    }
  } else if (e.t === 'qr') {
    var val2 = compila(e.valore, ctx), m = val2 ? qrMatrice(val2) : null;
    if (!m) { g.font = '700 ' + Math.round(3 * dpm) + 'px ' + FONT.sans; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('QR VUOTO', X + W / 2, Y + H / 2); g.strokeRect(X, Y, W, H); }
    else {
      var n = m.length + 2, lato = Math.min(W, H), ms = Math.max(1, Math.floor(lato / n)), qx = X + Math.floor((W - ms * m.length) / 2), qy = Y + Math.floor((H - ms * m.length) / 2);
      for (var r = 0; r < m.length; r++) for (var c = 0; c < m.length; c++) if (m[r][c]) g.fillRect(qx + c * ms, qy + r * ms, ms, ms);
    }
  } else if (e.t === 'img') {
    var im = immagine(e.src, ridisegna);
    if (im) g.drawImage(imgBN(e, im, W, H), X, Y);
    else { g.setLineDash([Math.round(2 * dpm), Math.round(2 * dpm)]); g.lineWidth = Math.max(1, Math.round(0.3 * dpm)); g.strokeRect(X, Y, W, H); g.font = '400 ' + Math.round(3 * dpm) + 'px ' + FONT.sans; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.src ? 'Carico…' : 'Tocca «Scegli foto»', X + W / 2, Y + H / 2); }
  }
  g.restore();
}
/* tutta l'etichetta, nell'orientamento del progetto */
function disegnaMod(cv, m, dpm, ctx, ridisegna) {
  var d = dimMod(m), w = Math.round(d.w * dpm), h = Math.round(d.h * dpm);
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  var g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  m.el.forEach(function (e) { disegnaEl(g, e, dpm, ctx, ridisegna); });
  return g;
}
function dpmSt() { return ST.dpi === 300 ? 300 / 25.4 : 8; }

/* bitmap da stampare: 1 bit per punto, 1 = nero, righe di (w/8) byte, nel verso della carta */
function rasterizza(m, ctx) {
  var dpm = dpmSt(), cv = document.createElement('canvas');
  disegnaMod(cv, m, dpm, ctx);
  var pw = Math.round(ST.larg * dpm), ph = Math.round(ST.alt * dpm);
  var out = document.createElement('canvas'); out.width = pw; out.height = ph;
  var g = out.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, pw, ph);
  g.save();
  /* lo spostamento e' sulla carta, prima della rotazione: vale uguale per verticali e orizzontali */
  g.translate(pw / 2 + Math.round(ST.offX * dpm), ph / 2 + Math.round(ST.offY * dpm));
  var rot = (m.orient === 'O' ? ST.rotO : 0) + (ST.rot180 ? 180 : 0);
  g.rotate(rot * Math.PI / 180);
  g.drawImage(cv, -cv.width / 2, -cv.height / 2);
  g.restore();
  var d = g.getImageData(0, 0, pw, ph).data, bpr = Math.ceil(pw / 8), bits = new Uint8Array(bpr * ph);
  for (var y = 0; y < ph; y++) for (var x = 0; x < pw; x++) {
    var i = (y * pw + x) * 4, l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (l < 128) bits[y * bpr + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return { w: pw, h: ph, bpr: bpr, bits: bits };
}
