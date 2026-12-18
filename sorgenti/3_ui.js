/* ---------------- stato dell'editor ---------------- */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
var MODELLI = (leggi(K.mod, []) || []).map(sanaMod).filter(Boolean);
var M = sanaMod(leggi(K.cor, null)) || nuovoModello();
var sel = -1, storia = [], inStampa = false, fermaStampa = false;

function salvaTutto() {
  var ok = scrivi(K.cor, M);
  var i = MODELLI.findIndex(function (x) { return x.id === M.id; });
  if (i >= 0) { MODELLI[i] = JSON.parse(JSON.stringify(M)); ok = scrivi(K.mod, MODELLI) && ok; }
  if (!ok) avviso('Memoria del telefono piena: togli qualche foto dai modelli o esportali.');
  return ok;
}
var tSalva = 0;
function salvaPoi() { clearTimeout(tSalva); tSalva = setTimeout(salvaTutto, 300); }
var tStoria = 0, ultimaFoto = '';
function memo(subito) {
  /* fotografia prima della modifica, raggruppando le battute vicine */
  var f = JSON.stringify(M);
  if (f === ultimaFoto) return;
  if (subito || !tStoria) { storia.push(f); if (storia.length > 40) storia.shift(); }
  clearTimeout(tStoria); tStoria = setTimeout(function () { tStoria = 0; }, 800);
  ultimaFoto = f;
}
function annulla() {
  if (inStampa || !storia.length) return;
  var f = storia.pop(), n = M.prossimoN, id = M.id, r = sanaMod(JSON.parse(f));
  if (r) { M = r; if (M.id === id) M.prossimoN = n; } ultimaFoto = '';
  if (sel >= M.el.length) sel = -1;
  salvaPoi(); tutto();
}
function cambia(fn) { memo(); fn(); salvaPoi(); ridisegna(); }

/* ---------------- anteprima ---------------- */
var tela = $('tela'), scala = 1;
function ridisegna() {
  var dpm = dpmSt();
  /* se c'e' un elenco nel lotto, l'anteprima usa la sua prima riga */
  var L1 = LOTTO.testo ? statoLotto().righe[0] : null;
  disegnaMod(tela, M, dpm, ctxBase(M, undefined, L1), ridisegna);
  var g = tela.getContext('2d'), w = tela.width, h = tela.height;
  /* come uscira': solo bianco e nero (non mentre si trascina, per essere svelti) */
  if (!tocco) {
    var d = g.getImageData(0, 0, w, h), p = d.data;
    for (var i = 0; i < p.length; i += 4) { var v = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) < 128 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
    g.putImageData(d, 0, 0);
  }
  /* margine di sicurezza 2 mm */
  g.save(); g.strokeStyle = 'rgba(160,150,135,.6)'; g.setLineDash([6, 6]); g.lineWidth = 2;
  g.strokeRect(2 * dpm, 2 * dpm, w - 4 * dpm, h - 4 * dpm); g.restore();
  if (sel >= 0 && M.el[sel]) {
    var e = M.el[sel], bb = bbox(e);
    g.save(); g.strokeStyle = '#e2620f'; g.lineWidth = Math.max(3, Math.round(w / 260)); g.setLineDash([]);
    g.strokeRect(bb.x * dpm, bb.y * dpm, bb.w * dpm, bb.h * dpm);
    var hx = (bb.x + bb.w) * dpm, hy = (bb.y + bb.h) * dpm, r = Math.round(w / 45);
    g.fillStyle = '#e2620f'; g.beginPath(); g.arc(hx, hy, r, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  adatta();
}
function adatta() {
  var box = $('telaBox'), bw = box.clientWidth - 24, bh = box.clientHeight - 24;
  var d = dimMod(M), s = Math.min(bw / d.w, bh / d.h);
  tela.style.width = Math.floor(d.w * s) + 'px'; tela.style.height = Math.floor(d.h * s) + 'px';
  scala = s; /* pixel dello schermo per mm */
}
window.addEventListener('resize', function () { adatta(); });

/* riquadro toccabile (le linee sottili si allargano) */
function bbox(e) {
  if (e.t === 'linea') return e.vert ? { x: e.x, y: e.y, w: Math.max(e.sp, 0.3), h: e.h } : { x: e.x, y: e.y, w: e.w, h: Math.max(e.sp, 0.3) };
  return { x: e.x, y: e.y, w: e.w, h: e.h };
}
function mmDa(ev) { var r = tela.getBoundingClientRect(), d = dimMod(M); return { x: (ev.clientX - r.left) / r.width * d.w, y: (ev.clientY - r.top) / r.height * d.h }; }
var tocco = null;
function arr(v) { return Math.round(v * 2) / 2; }
tela.addEventListener('pointerdown', function (ev) {
  if (inStampa) return;
  var p = mmDa(ev), tol = 14 / scala;
  if (sel >= 0 && M.el[sel]) {
    var b = bbox(M.el[sel]);
    if (Math.abs(p.x - (b.x + b.w)) < tol * 1.6 && Math.abs(p.y - (b.y + b.h)) < tol * 1.6) {
      tocco = { modo: 'res', p0: p, e0: JSON.parse(JSON.stringify(M.el[sel])), mosso: false }; tela.setPointerCapture(ev.pointerId); return;
    }
  }
  var trovato = -1;
  for (var i = M.el.length - 1; i >= 0; i--) {
    var bb = bbox(M.el[i]), t = (M.el[i].t === 'linea') ? tol : 0;
    if (p.x >= bb.x - t && p.x <= bb.x + bb.w + t && p.y >= bb.y - t && p.y <= bb.y + bb.h + t) { trovato = i; break; }
  }
  if (trovato !== sel) { sel = trovato; tutto(); }
  if (trovato >= 0) { tocco = { modo: 'mov', p0: p, e0: JSON.parse(JSON.stringify(M.el[trovato])), mosso: false }; tela.setPointerCapture(ev.pointerId); }
});
tela.addEventListener('pointermove', function (ev) {
  if (!tocco || sel < 0) return;
  var p = mmDa(ev), e = M.el[sel], e0 = tocco.e0, dx = p.x - tocco.p0.x, dy = p.y - tocco.p0.y, d = dimMod(M);
  if (!tocco.mosso) {
    if (tocco.modo === 'mov' && Math.abs(dx) + Math.abs(dy) < 1) return;
    /* fotografia per annulla solo quando si muove davvero, con l'elemento com'era */
    var ora = JSON.stringify(e); M.el[sel] = JSON.parse(JSON.stringify(e0)); memo(true); M.el[sel] = JSON.parse(ora); e = M.el[sel];
    tocco.mosso = true;
  }
  if (tocco.modo === 'mov') {
    var b0 = bbox(e0);
    e.x = Math.min(Math.max(arr(e0.x + dx), -b0.w + 2), d.w - 2);
    e.y = Math.min(Math.max(arr(e0.y + dy), -b0.h + 2), d.h - 2);
  } else {
    if (e.t === 'linea') { if (e.vert) e.h = Math.max(2, arr(e0.h + dy)); else e.w = Math.max(2, arr(e0.w + dx)); }
    else if (e.t === 'qr') { var s = Math.max(5, arr(Math.max(e0.w + dx, e0.h + dy))); e.w = s; e.h = s; }
    else { e.w = Math.max(2, arr(e0.w + dx)); e.h = Math.max(2, arr(e0.h + dy)); }
  }
  ridisegna(); aggiornaPos(); if (M.el[sel] && M.el[sel].t === 'barre') controllaBarre();
});
function fineTocco() { if (tocco) { var m = tocco.mosso; tocco = null; if (m) salvaPoi(); ridisegna(); } }
tela.addEventListener('pointerup', fineTocco);
tela.addEventListener('pointercancel', fineTocco);

/* ---------------- pannello proprieta' ---------------- */
var NOMI = { testo: 'Testo', barre: 'Codice a barre', qr: 'QR', img: 'Foto', box: 'Riquadro', linea: 'Linea' };
function campoNum(lab, k, min, max, step, cls) {
  return '<div class="campo ' + (cls || '') + '"><label for="f_' + k + '">' + lab + '</label><input id="f_' + k + '" data-k="' + k + '" data-num="1" data-min="' + min + '" data-max="' + max + '" inputmode="decimal" step="' + (step || 0.5) + '"></div>';
}
function seg(k, opz) {
  return '<div class="seg" data-seg="' + k + '">' + opz.map(function (o) { return '<button type="button" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
}
function interr(k, lab) { return seg(k, [['0', lab + ': no'], ['1', lab + ': sì']]); }
function segnaposti() {
  return '<div class="chips" id="chips"><button class="chip" data-ins="{DATA}">Data</button><button class="chip" data-ins="{ORA}">Ora</button><button class="chip" data-ins="{N}">N° progressivo</button><button class="chip" data-ins="{1}">Colonna 1</button><button class="chip" data-ins="{2}">Colonna 2</button><button class="chip" data-ins="{3}">Colonna 3</button></div>';
}
function disegnaProp() {
  var P = $('prop');
  if (sel < 0 || !M.el[sel]) {
    var d = dimMod(M);
    P.innerHTML =
      '<h3>Etichetta</h3>' +
      '<div class="riga"><div class="campo"><span class="lab">Orientamento</span>' + seg('orient', [['V', 'Verticale ' + ST.larg + '×' + ST.alt], ['O', 'Orizzontale ' + ST.alt + '×' + ST.larg]]) + '</div></div>' +
      '<h3>Numero progressivo {N}</h3>' +
      '<div class="riga">' + campoNum('Prossimo numero', 'prossimoN', 0, 99999999, 1) + campoNum('Cifre (0 = libere)', 'cifreN', 0, 8, 1, 's') + '</div>' +
      '<p class="v">Il numero sale di 1 a ogni etichetta stampata (le copie hanno lo stesso numero). Data e ora si prendono al momento della stampa.</p>' +
      '<h3>Elementi</h3>' +
      (M.el.length ? '<div class="lista">' + M.el.map(function (e, i) {
        var tt = e.t === 'testo' ? e.testo : (e.valore || '');
        return '<button class="mod" data-sel="' + i + '" style="text-align:left"><span class="t"><b>' + esc(NOMI[e.t]) + '</b><span>' + esc(String(tt).slice(0, 40)) + '</span></span></button>';
      }).join('') + '</div>' : '<p class="v">Vuota. Aggiungi un elemento con i bottoni qui sopra.</p>') +
      '<div class="az"><button id="pNuova">Nuova etichetta vuota</button></div>' +
      '<p class="v">Tocca un elemento sull\'anteprima per sceglierlo, trascinalo per spostarlo, usa il pallino arancione per allargarlo. Etichette v' + VER + '.</p>';
    leggiCampi(M, P);
    P.querySelectorAll('[data-sel]').forEach(function (b) { b.onclick = function () { sel = +b.getAttribute('data-sel'); tutto(); }; });
    $('pNuova').onclick = function () { conferma('Iniziare un\'etichetta nuova? Quella di adesso ' + (MODELLI.some(function (x) { return x.id === M.id; }) ? 'resta tra i modelli.' : 'non è tra i modelli e si perde.'), 'Nuova etichetta', !MODELLI.some(function (x) { return x.id === M.id; }), function () { memo(true); M = nuovoModello(); sel = -1; salvaTutto(); tutto(); }); };
    return;
  }
  var e = M.el[sel], h = '<h3>' + esc(NOMI[e.t]) + '</h3>';
  if (e.t === 'testo') {
    h += '<div class="campo" style="margin-bottom:8px"><label for="f_testo">Testo (anche su più righe)</label><textarea id="f_testo" data-k="testo" rows="2"></textarea></div>' + segnaposti() +
      '<div class="riga">' + campoNum('Grandezza (mm)', 'size', 1, 120, 0.5) + '<div class="campo"><span class="lab">Carattere</span>' + seg('font', [['sans', 'Normale'], ['stretto', 'Stretto'], ['mono', 'Fisso']]) + '</div></div>' +
      '<div class="riga"><div class="campo"><span class="lab">Allineamento</span>' + seg('align', [['l', 'Sinistra'], ['c', 'Centro'], ['r', 'Destra']]) + '</div></div>' +
      '<div class="riga"><div class="campo"><span class="lab">Rotazione</span>' + seg('rot', [['0', '0°'], ['90', '90°'], ['180', '180°'], ['270', '270°']]) + '</div></div>' +
      '<div class="riga"><div class="campo">' + interr('bold', 'Grassetto') + '</div><div class="campo">' + interr('inv', 'Bianco su nero') + '</div></div>' +
      '<div class="riga"><div class="campo">' + interr('adatta', 'Rimpicciolisci se non sta') + '</div></div>';
  } else if (e.t === 'barre') {
    h += '<div class="campo" style="margin-bottom:8px"><label for="f_valore">Valore (Code 128)</label><input id="f_valore" data-k="valore" autocomplete="off"></div>' + segnaposti() +
      '<div class="riga"><div class="campo">' + interr('sotto', 'Testo sotto') + '</div></div><div id="errBar"></div>';
  } else if (e.t === 'qr') {
    h += '<div class="campo" style="margin-bottom:8px"><label for="f_valore">Contenuto del QR</label><textarea id="f_valore" data-k="valore" rows="2"></textarea></div>' + segnaposti();
  } else if (e.t === 'img') {
    h += '<div class="az"><button class="pr" id="pFoto">' + (e.src ? 'Cambia foto' : 'Scegli foto') + '</button></div>' +
      '<div class="riga"><div class="campo"><span class="lab">Conversione</span>' + seg('metodo', [['dither', 'Puntini (foto)'], ['soglia', 'Netto (loghi, scritte)']]) + '</div></div>' +
      '<div class="riga"><div class="campo"><label for="f_soglia">Chiaro / scuro</label><input type="range" id="f_soglia" data-k="soglia" data-num="1" data-min="20" data-max="235" min="20" max="235" step="1"></div></div>' +
      '<div class="riga"><div class="campo">' + interr('inv', 'Negativo') + '</div></div>' +
      '<div class="az"><button id="pProp">Riquadro con le proporzioni della foto</button></div>';
  } else if (e.t === 'box') {
    h += '<div class="riga">' + campoNum('Spessore bordo (mm)', 'sp', 0.2, 20, 0.1) + '<div class="campo"><span class="lab">&nbsp;</span>' + interr('pieno', 'Pieno') + '</div></div>';
  } else if (e.t === 'linea') {
    h += '<div class="riga">' + campoNum('Spessore (mm)', 'sp', 0.2, 20, 0.1) + '<div class="campo"><span class="lab">Direzione</span>' + seg('vert', [['0', 'Orizzontale'], ['1', 'Verticale']]) + '</div></div>';
  }
  h += '<h3>Posizione (mm)</h3><div class="riga">' + campoNum('X', 'x', -200, 400, 0.5, 's') + campoNum('Y', 'y', -200, 400, 0.5, 's') + campoNum('Largh.', 'w', 1, 400, 0.5, 's') + campoNum('Alt.', 'h', 0, 400, 0.5, 's') + '</div>' +
    '<div class="riga"><div class="sposta"><span class="c"></span><button data-mv="0,-0.5" aria-label="Su">↑</button><span class="c"></span><button data-mv="-0.5,0" aria-label="Sinistra">←</button><button data-mv="c" aria-label="Centra">⊕</button><button data-mv="0.5,0" aria-label="Destra">→</button><span class="c"></span><button data-mv="0,0.5" aria-label="Giù">↓</button><span class="c"></span></div>' +
    '<div class="campo"><span class="v">Le frecce spostano di mezzo millimetro, ⊕ centra in larghezza.</span></div></div>' +
    '<div class="az"><button id="pDup">Duplica</button><button id="pSu">Porta sopra</button><button id="pGiu">Porta sotto</button><button id="pFatto">Fatto</button><button class="pe" id="pDel">Elimina</button></div>';
  P.innerHTML = h;
  leggiCampi(e, P);
  if (e.t === 'barre') controllaBarre();
  var cc = $('chips');
  if (cc) cc.onclick = function (ev) {
    var b = ev.target.closest('[data-ins]'); if (!b) return;
    var inp = $('f_testo') || $('f_valore'), k = inp.getAttribute('data-k'), t = b.getAttribute('data-ins');
    var a = inp.selectionStart == null ? inp.value.length : inp.selectionStart, z = inp.selectionEnd == null ? a : inp.selectionEnd;
    inp.value = inp.value.slice(0, a) + t + inp.value.slice(z);
    cambia(function () { e[k] = inp.value; });
    inp.focus(); inp.setSelectionRange(a + t.length, a + t.length);
    if (e.t === 'barre') controllaBarre();
  };
  P.querySelectorAll('[data-mv]').forEach(function (b) {
    b.onclick = function () {
      var v = b.getAttribute('data-mv');
      cambia(function () {
        if (v === 'c') { var bb = bbox(e); e.x = arr((dimMod(M).w - bb.w) / 2); }
        else { var p = v.split(','); e.x = arr(e.x + +p[0]); e.y = arr(e.y + +p[1]); }
      });
      aggiornaPos();
    };
  });
  $('pDup').onclick = function () { cambia(function () { var c = JSON.parse(JSON.stringify(e)); c.x = arr(c.x + 3); c.y = arr(c.y + 3); M.el.push(c); sel = M.el.length - 1; }); disegnaProp(); };
  $('pSu').onclick = function () { if (sel < M.el.length - 1) cambia(function () { M.el.splice(sel, 1); M.el.push(e); sel = M.el.length - 1; }); };
  $('pGiu').onclick = function () { if (sel > 0) cambia(function () { M.el.splice(sel, 1); M.el.unshift(e); sel = 0; }); };
  $('pFatto').onclick = function () { sel = -1; tutto(); };
  $('pDel').onclick = function () { cambia(function () { M.el.splice(sel, 1); sel = -1; }); disegnaProp(); avviso('Elemento eliminato. ↶ per rimetterlo.'); };
  if ($('pFoto')) $('pFoto').onclick = function () { $('fileImg').click(); };
  if ($('pProp')) $('pProp').onclick = function () { cambia(function () { e.h = Math.max(2, arr(e.w * e.rh / e.rw)); }); aggiornaPos(); };
}
function controllaBarre() {
  var e = M.el[sel], v = compila(e.valore, ctxBase(M)), el = $('errBar'); if (!el) return;
  var pr = problemaBarre(e, v, dpmSt());
  el.innerHTML = !pr ? '' : '<p class="' + (pr === 'vuoto' ? 'k' : 'e') + '">Codice ' + esc(pr) + '.</p>';
}
/* collega i campi del pannello all'oggetto o (elemento o modello) */
function leggiCampi(o, P) {
  P.querySelectorAll('[data-k]').forEach(function (inp) {
    var k = inp.getAttribute('data-k');
    inp.value = o[k];
    inp.addEventListener('input', function () {
      if (inp.getAttribute('data-num')) {
        var t = inp.value.replace(',', '.').trim(), mn = +inp.getAttribute('data-min'), mx = +inp.getAttribute('data-max');
        if (t === '' || t === '-' || isNaN(+t)) return; /* aspetta che finisca di scrivere */
        var n = +t;
        if (n < mn || n > mx) { inp.setCustomValidity('da ' + mn + ' a ' + mx); inp.style.borderColor = 'var(--rosso)'; return; }
        inp.setCustomValidity(''); inp.style.borderColor = '';
        if (k === 'prossimoN' || k === 'cifreN') n = Math.floor(n);
        cambia(function () { o[k] = n; });
      } else {
        cambia(function () { o[k] = inp.value; });
        if (o.t === 'barre') controllaBarre();
      }
      if (o === M && k !== 'prossimoN' && k !== 'cifreN') disegnaProp();
    });
    inp.addEventListener('blur', function () { if (inp.getAttribute('data-num') && (inp.value.trim() === '' || inp.style.borderColor)) { inp.value = o[k]; inp.style.borderColor = ''; } });
  });
  P.querySelectorAll('[data-seg]').forEach(function (s) {
    var k = s.getAttribute('data-seg');
    function segna() { s.querySelectorAll('button').forEach(function (b) { var v = b.getAttribute('data-v'), cur = typeof o[k] === 'boolean' ? (o[k] ? '1' : '0') : String(o[k]); b.classList.toggle('on', v === cur); }); }
    segna();
    s.onclick = function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var v = b.getAttribute('data-v');
      cambia(function () {
        if (typeof o[k] === 'boolean') o[k] = v === '1';
        else if (typeof o[k] === 'number') o[k] = +v;
        else o[k] = v;
        if (o === M && k === 'orient') sel = -1;
        if (o.t === 'linea' && k === 'vert') { var L = Math.max(o.w, o.h); if (o.vert) { o.h = L; o.w = 0; } else { o.w = L; o.h = 0; } }
      });
      segna(); if (o === M) tutto(); else aggiornaPos();
    };
  });
}
function aggiornaPos() {
  if (sel < 0) return; var e = M.el[sel];
  ['x', 'y', 'w', 'h'].forEach(function (k) { var i = $('f_' + k); if (i && document.activeElement !== i) i.value = e[k]; });
}

/* ---------------- aggiunta elementi ---------------- */
$('barAgg').onclick = function (ev) {
  var b = ev.target.closest('[data-add]'); if (!b || inStampa) return;
  var t = b.getAttribute('data-add'), e = DEF[t](), d = dimMod(M);
  /* al centro dell'etichetta */
  var bb = bbox(e); e.x = arr((d.w - bb.w) / 2); e.y = arr((d.h - bb.h) / 2);
  cambia(function () { M.el.push(e); sel = M.el.length - 1; });
  disegnaProp();
  if (t === 'img') $('fileImg').click();
  else if (t === 'testo') { var f = $('f_testo'); if (f) { f.focus(); f.select(); } }
};
$('fileImg').onchange = function () {
  var f = this.files && this.files[0]; this.value = '';
  if (!f || sel < 0 || M.el[sel].t !== 'img') return;
  var rd = new FileReader();
  rd.onload = function () {
    var im = new Image();
    im.onload = function () {
      var max = 1400, r = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      var cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * r); cv.height = Math.round(im.naturalHeight * r);
      var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
      var src = cv.toDataURL('image/jpeg', 0.85), e = M.el[sel];
      cambia(function () { e.src = src; e.rw = cv.width; e.rh = cv.height; e.h = Math.max(2, arr(e.w * cv.height / cv.width)); });
      disegnaProp();
    };
    im.onerror = function () { avviso('Questa immagine non si apre.'); };
    im.src = rd.result;
  };
  rd.readAsDataURL(f);
};

/* ---------------- finestrelle ---------------- */
function finestra(html, dopo) {
  var D = $('dlg'); D.innerHTML = '<div class="bx">' + html + '</div>'; D.hidden = false;
  function chiudi() { D.hidden = true; D.innerHTML = ''; }
  dopo(D, chiudi);
}
function conferma(testo, si, pericolo, fn) {
  finestra('<p>' + esc(testo) + '</p><div class="az"><button id="dNo">Annulla</button><button id="dSi" class="' + (pericolo ? 'pe' : 'pr') + '">' + esc(si) + '</button></div>', function (D, chiudi) {
    $('dNo').onclick = chiudi; $('dSi').onclick = function () { chiudi(); fn(); };
  });
}
function chiedi(lab, val, si, fn) {
  finestra('<div class="campo" style="margin-bottom:12px"><label for="dIn">' + esc(lab) + '</label><input id="dIn" autocomplete="off"></div><div class="az"><button id="dNo">Annulla</button><button id="dSi" class="pr">' + esc(si) + '</button></div>', function (D, chiudi) {
    var i = $('dIn'); i.value = val; i.focus(); i.select();
    $('dNo').onclick = chiudi; $('dSi').onclick = function () { var v = i.value; chiudi(); fn(v); };
    i.onkeydown = function (ev) { if (ev.key === 'Enter') $('dSi').click(); };
  });
}
var tAvv = 0;
function avviso(t) { var a = $('toast'); a.textContent = t; a.hidden = false; clearTimeout(tAvv); tAvv = setTimeout(function () { a.hidden = true; }, 3500); }

/* ---------------- viste ---------------- */
var vista = 'editor';
function mostra(v) {
  vista = v;
  ['vEditor', 'vModelli', 'vLotto', 'vStampante'].forEach(function (id) { $(id).hidden = id !== 'v' + v[0].toUpperCase() + v.slice(1); });
  $('bMenu').textContent = v === 'editor' ? '☰' : '←';
  $('bMenu').setAttribute('aria-label', v === 'editor' ? 'Modelli' : 'Torna all\'etichetta');
  if (v === 'editor') { tutto(); }
  if (v === 'modelli') disegnaModelli();
  if (v === 'lotto') disegnaLotto();
  if (v === 'stampante') disegnaStampante();
  piede();
}
$('bMenu').onclick = function () { if (inStampa) return; mostra(vista === 'editor' ? 'modelli' : 'editor'); };
$('bUsb').onclick = function () { if (!inStampa) mostra('stampante'); };
$('bNome').onclick = function () { if (!inStampa) chiedi('Nome dell\'etichetta', M.nome, 'Rinomina', function (v) { v = v.trim(); if (v) cambia(function () { M.nome = v.slice(0, 60); }); tutto(); }); };
$('bLotto').onclick = function () { if (!inStampa) mostra(vista === 'lotto' ? 'editor' : 'lotto'); };
$('bAnnulla').onclick = annulla;
function tutto() { $('nomeMod').textContent = M.nome; if (vista === 'editor') { ridisegna(); disegnaProp(); } statoUsb(); piede(); }
function statoUsb() {
  var b = $('bUsb'); b.classList.toggle('on', USB.stato === 'on'); b.classList.toggle('err', USB.stato === 'err');
  $('usbTxt').textContent = USB.stato === 'on' ? (ST.lingua ? 'Collegata' : 'Da provare') : 'Stampante';
}

/* ---------------- copie e piede ---------------- */
function copie() { var t = $('copie').value.trim(); if (t === '') return 1; if (!/^\d+$/.test(t)) return null; var n = +t; return n >= 1 && n <= 99 ? n : null; }
$('cpMeno').onclick = function () { var n = copie() || 1; $('copie').value = Math.max(1, n - 1); piede(); };
$('cpPiu').onclick = function () { var n = copie() || 1; $('copie').value = Math.min(99, n + 1); piede(); };
$('copie').oninput = piede;
$('copie').onblur = function () { if (copie() === null) { $('copie').value = '1'; avviso('Copie: da 1 a 99.'); } piede(); };
function piede() {
  var b = $('bStampa'), n = copie();
  $('bAnnulla').disabled = inStampa || !storia.length;
  if (inStampa) { b.disabled = false; return; }
  b.disabled = vista === 'stampante' || vista === 'modelli' || n === null;
  if (vista === 'lotto') { var L = statoLotto(); b.textContent = L.righe.length ? 'Stampa ' + (L.righe.length * (n || 1)) + ' etichette' : 'Stampa'; b.disabled = b.disabled || !L.righe.length || L.errori.length > 0; }
  else b.textContent = n > 1 ? 'Stampa ' + n + ' copie' : 'Stampa';
  $('bLotto').textContent = vista === 'lotto' ? 'Etichetta' : 'Lotto';
}
