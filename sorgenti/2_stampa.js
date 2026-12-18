/* ---------------- codifiche per la stampante ---------------- */
var enc = new TextEncoder();
function unisci(parti) {
  var n = 0; parti.forEach(function (p) { n += p.length; });
  var o = new Uint8Array(n), k = 0;
  parti.forEach(function (p) { o.set(p, k); k += p.length; });
  return o;
}
function asc(s) { return enc.encode(s); }

/* ZPL: ^GFA in esadecimale (1 = nero) */
function zplImmagine(r) {
  var n = r.bpr * r.h, hex = new Array(n), H = '0123456789ABCDEF';
  for (var i = 0; i < n; i++) { var b = r.bits[i]; hex[i] = H[b >> 4] + H[b & 15]; }
  return asc('^XA^PW' + r.w + '^LL' + r.h + '^LH0,0^FO0,0^GFA,' + n + ',' + n + ',' + r.bpr + ',' + hex.join('') + '^FS^XZ\r\n');
}
/* BMP monocromatico: tavolozza 0 = bianco, 1 = nero; righe dal basso, allineate a 4 byte */
function bmp1(r) {
  var row = Math.ceil(r.w / 32) * 4, dati = row * r.h, tot = 14 + 40 + 8 + dati;
  var b = new Uint8Array(tot), v = new DataView(b.buffer);
  b[0] = 66; b[1] = 77; v.setUint32(2, tot, true); v.setUint32(10, 62, true);
  v.setUint32(14, 40, true); v.setInt32(18, r.w, true); v.setInt32(22, r.h, true); v.setUint16(26, 1, true); v.setUint16(28, 1, true);
  v.setUint32(30, 0, true); v.setUint32(34, dati, true); v.setInt32(38, 8000, true); v.setInt32(42, 8000, true); v.setUint32(46, 2, true); v.setUint32(50, 2, true);
  b[54] = 255; b[55] = 255; b[56] = 255; b[57] = 0; b[58] = 0; b[59] = 0; b[60] = 0; b[61] = 0;
  for (var y = 0; y < r.h; y++) {
    var src = y * r.bpr, dst = 62 + (r.h - 1 - y) * row;
    for (var x = 0; x < r.bpr; x++) b[dst + x] = r.bits[src + x];
  }
  return b;
}
/* Fingerprint / Direct Protocol: PRBUF con i byte del BMP */
function fpImmagine(r, feed) {
  var img = bmp1(r);
  return unisci([asc('CLL\r\nPRPOS 0,0\r\nPRBUF ' + img.length + '\r\n'), img, asc(feed ? '\r\nPRINTFEED\r\n' : '\r\n')]);
}
/* PDF di una pagina con l'immagine in scala di grigi a 1 bit (1 = bianco) */
function pdfDa(oggettiContenuto, wpt, hpt, immagine) {
  var parti = [], off = [], pos = 0;
  function add(x) { var u = typeof x === 'string' ? asc(x) : x; parti.push(u); pos += u.length; }
  function obj(n, corpo) { off[n] = pos; add(n + ' 0 obj\n'); corpo(); add('\nendobj\n'); }
  add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
  var res = immagine ? '/XObject << /Im0 5 0 R >>' : '/Font << /F1 5 0 R >>';
  obj(1, function () { add('<< /Type /Catalog /Pages 2 0 R >>'); });
  obj(2, function () { add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); });
  obj(3, function () { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wpt.toFixed(2) + ' ' + hpt.toFixed(2) + '] /Resources << ' + res + ' >> /Contents 4 0 R >>'); });
  var cont = asc(oggettiContenuto);
  obj(4, function () { add('<< /Length ' + cont.length + ' >>\nstream\n'); add(cont); add('\nendstream'); });
  if (immagine) {
    var r = immagine, inv = new Uint8Array(r.bits.length);
    for (var i = 0; i < inv.length; i++) inv[i] = r.bits[i] ^ 255;
    obj(5, function () { add('<< /Type /XObject /Subtype /Image /Width ' + r.w + ' /Height ' + r.h + ' /ColorSpace /DeviceGray /BitsPerComponent 1 /Length ' + inv.length + ' >>\nstream\n'); add(inv); add('\nendstream'); });
  } else obj(5, function () { add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'); });
  var xref = pos, n = 6;
  add('xref\n0 ' + n + '\n0000000000 65535 f \n');
  for (var k = 1; k < n; k++) add(('0000000000' + off[k]).slice(-10) + ' 00000 n \n');
  add('trailer\n<< /Size ' + n + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return unisci(parti);
}
function mm2pt(mm) { return mm * 72 / 25.4; }
function pdfImmagine(r) {
  var w = mm2pt(ST.larg), h = mm2pt(ST.alt);
  return pdfDa('q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' 0 0 cm /Im0 Do Q', w, h, r);
}
function codifica(r, lingua) {
  if (lingua === 'zpl') return zplImmagine(r);
  if (lingua === 'fp') return fpImmagine(r, ST.fpFeed);
  if (lingua === 'pdf') return pdfImmagine(r);
  throw new Error('linguaggio non scelto');
}
/* prove di testo: una per linguaggio */
var PROVE = {
  fp: { nome: 'Fingerprint / Direct Protocol', dati: function () { return asc('CLL\r\nPRPOS 60,600\r\nDIR 1\r\nALIGN 1\r\nFONT "Univers",20\r\nPRTXT "PROVA FP-DP"\r\nPRINTFEED\r\n'); } },
  zpl: { nome: 'ZSim / ZPL', dati: function () { return asc('^XA^FO60,120^A0N,60,60^FDPROVA ZPL^FS^XZ\r\n'); } },
  pdf: { nome: 'PDF diretto', dati: function () { var w = mm2pt(ST.larg), h = mm2pt(ST.alt); return pdfDa('BT /F1 26 Tf 30 ' + (h - 80).toFixed(1) + ' Td (PROVA PDF) Tj ET', w, h, null); } }
};

/* ---------------- USB (WebUSB) ---------------- */
var USB = { dev: null, ep: 0, iface: -1, stato: 'off', msg: '' };
var FILTRI = [{ classCode: 7 }, { vendorId: 0x067e }, { vendorId: 0x0c2e }];
function usbSupportato() { return !!(navigator.usb && navigator.usb.requestDevice); }
async function usbApri(dev) {
  if (!dev.opened) await dev.open();
  if (!dev.configuration) await dev.selectConfiguration(1);
  var scelta = null;
  dev.configuration.interfaces.forEach(function (itf) {
    var alt = itf.alternates[0]; if (!alt) return;
    var out = alt.endpoints.filter(function (e) { return e.direction === 'out' && e.type === 'bulk'; })[0];
    if (!out) return;
    if (!scelta || (alt.interfaceClass === 7 && scelta.cls !== 7)) scelta = { n: itf.interfaceNumber, ep: out.endpointNumber, cls: alt.interfaceClass };
  });
  if (!scelta) throw new Error('la stampante non ha un canale di uscita USB');
  await dev.claimInterface(scelta.n);
  USB.dev = dev; USB.ep = scelta.ep; USB.iface = scelta.n; USB.stato = 'on'; USB.msg = (dev.productName || 'Stampante USB');
  if (!ST.nome || ST.nome !== USB.msg) { ST.nome = USB.msg; scrivi(K.st, ST); }
}
async function usbCollega(tutti) {
  var dev = await navigator.usb.requestDevice({ filters: tutti ? [] : FILTRI });
  await usbApri(dev);
}
async function usbRiprendi() {
  if (!usbSupportato()) return;
  try {
    var ds = await navigator.usb.getDevices();
    if (ds.length) await usbApri(ds[0]);
  } catch (e) { USB.stato = 'err'; USB.msg = e.message; }
}
async function usbInvia(bytes) {
  if (!USB.dev || USB.stato !== 'on') throw new Error('stampante non collegata');
  var PEZZO = 16384;
  for (var i = 0; i < bytes.length; i += PEZZO) {
    var r = await USB.dev.transferOut(USB.ep, bytes.subarray(i, Math.min(i + PEZZO, bytes.length)));
    if (r.status !== 'ok') {
      if (r.status === 'stall') { try { await USB.dev.clearHalt('out', USB.ep); } catch (e) { } }
      throw new Error('trasferimento USB non riuscito (' + r.status + ')');
    }
  }
}
