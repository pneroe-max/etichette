/* ---------------- modelli ---------------- */
function miniatura(m, maxW) {
  var cv = document.createElement('canvas'), d = dimMod(m), dpm = maxW / Math.max(d.w, d.h);
  disegnaMod(cv, m, Math.max(0.5, dpm), ctxBase(m), function () { if (vista === 'modelli') disegnaModelli(); });
  return cv;
}
function disegnaModelli() {
  var V = $('vModelli'), qui = MODELLI.some(function (x) { return x.id === M.id; });
  V.innerHTML = '<h2>Modelli</h2>' +
    '<div class="az"><button class="pr" id="mSalva">' + (qui ? 'Salva come nuovo modello' : 'Salva questa etichetta') + '</button><button id="mNuovo">Nuova vuota</button></div>' +
    (qui ? '<p class="v">L\'etichetta aperta è il modello «' + esc(M.nome) + '»: ogni modifica si salva da sola.</p>' : '<p class="k">L\'etichetta aperta non è salvata tra i modelli.</p>') +
    '<h3>Salvati (' + MODELLI.length + ')</h3><div class="lista" id="mLista"></div>' +
    '<h3>Copia di sicurezza</h3><p class="v">I modelli stanno nella memoria di Chrome di questo telefono. Esportali in un file per non perderli se cancelli i dati di Chrome o cambi telefono.</p>' +
    '<div class="az"><button id="mEsporta">Esporta i modelli</button><button id="mImporta">Importa da file</button></div>';
  var L = $('mLista');
  if (!MODELLI.length) L.innerHTML = '<p class="v">Nessun modello salvato.</p>';
  MODELLI.forEach(function (m, i) {
    var r = document.createElement('div'); r.className = 'mod';
    r.appendChild(miniatura(m, 64));
    var t = document.createElement('div'); t.className = 't';
    t.innerHTML = '<b>' + esc(m.nome) + (m.id === M.id ? ' · aperto' : '') + '</b><span>' + (m.orient === 'O' ? 'Orizzontale' : 'Verticale') + ' · ' + m.el.length + ' elementi</span>';
    r.appendChild(t);
    r.insertAdjacentHTML('beforeend', '<button data-apri="' + i + '">Apri</button><button data-del="' + i + '" aria-label="Elimina">✕</button>');
    L.appendChild(r);
  });
  L.onclick = function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-apri')) {
      var m = MODELLI[+b.getAttribute('data-apri')]; if (!m) return;
      function apri() { storia = []; ultimaFoto = ''; M = sanaMod(JSON.parse(JSON.stringify(m))); sel = -1; salvaTutto(); mostra('editor'); }
      if (!qui && M.el.length && m.id !== M.id) conferma('L\'etichetta aperta non è salvata e si perde. Aprire «' + m.nome + '»?', 'Apri il modello', true, apri); else apri();
    }
    if (b.hasAttribute('data-del')) {
      var i = +b.getAttribute('data-del'), m2 = MODELLI[i];
      conferma('Eliminare il modello «' + m2.nome + '»?', 'Elimina', true, function () { MODELLI.splice(i, 1); if (!scrivi(K.mod, MODELLI)) avviso('Non riesco a salvare.'); disegnaModelli(); });
    }
  };
  $('mSalva').onclick = function () {
    chiedi('Nome del modello', qui ? M.nome + ' (copia)' : M.nome, 'Salva il modello', function (v) {
      v = v.trim(); if (!v) return;
      var c = sanaMod(JSON.parse(JSON.stringify(M))); c.id = uid(); c.nome = v.slice(0, 60);
      MODELLI.push(c);
      if (!scrivi(K.mod, MODELLI)) { MODELLI.pop(); avviso('Memoria piena: modello non salvato. Togli qualche foto o esporta i modelli.'); return; }
      M = c; salvaTutto(); avviso('Modello «' + c.nome + '» salvato.'); disegnaModelli(); $('nomeMod').textContent = M.nome;
    });
  };
  $('mNuovo').onclick = function () {
    function nuova() { storia = []; ultimaFoto = ''; M = nuovoModello(); sel = -1; salvaTutto(); mostra('editor'); }
    if (!qui && M.el.length) conferma('L\'etichetta aperta non è salvata e si perde. Iniziarne una nuova?', 'Nuova etichetta', true, nuova); else nuova();
  };
  $('mEsporta').onclick = function () {
    var d = new Date(), nome = 'etichette_modelli_' + d.getFullYear() + z2(d.getMonth() + 1) + z2(d.getDate()) + '.json';
    var blob = new Blob([JSON.stringify({ app: 'etichette', ver: VER, modelli: MODELLI, stampante: ST }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  };
  $('mImporta').onclick = function () { $('fileImport').click(); };
}
$('fileImport').onchange = function () {
  var f = this.files && this.files[0]; this.value = ''; if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    var j; try { j = JSON.parse(rd.result); } catch (e) { avviso('Il file non è un export di Etichette.'); return; }
    var nuovi = (j && Array.isArray(j.modelli) ? j.modelli : []).map(sanaMod).filter(Boolean);
    if (!nuovi.length) { avviso('Nel file non ci sono modelli.'); return; }
    var stessi = nuovi.filter(function (n) { return MODELLI.some(function (m) { return m.id === n.id; }); }).length;
    conferma('Importare ' + nuovi.length + ' modelli?' + (stessi ? ' ' + stessi + ' hanno lo stesso codice di modelli già presenti e li sostituiscono.' : ''), 'Importa ' + nuovi.length + ' modelli', false, function () {
      var prima = MODELLI.slice();
      nuovi.forEach(function (n) { var i = MODELLI.findIndex(function (m) { return m.id === n.id; }); if (i >= 0) MODELLI[i] = n; else MODELLI.push(n); });
      var aperto = nuovi.filter(function (n) { return n.id === M.id; })[0];
      if (aperto) { storia = []; ultimaFoto = ''; M = sanaMod(JSON.parse(JSON.stringify(aperto))); sel = -1; scrivi(K.cor, M); $('nomeMod').textContent = M.nome; }
      if (!scrivi(K.mod, MODELLI)) { MODELLI = prima; avviso('Memoria piena: import non fatto.'); return; }
      avviso('Importati ' + nuovi.length + ' modelli.'); disegnaModelli();
    });
  };
  rd.readAsText(f);
};

/* ---------------- lotto ---------------- */
var LOTTO = { testo: '', intest: false };
function tabella(testo) {
  var t = String(testo).replace(/\r\n?/g, '\n');
  var sep = t.indexOf('\t') >= 0 ? '\t' : ';';
  var righe = [], riga = [], cella = '', i = 0, inQ = false;
  while (i < t.length) {
    var ch = t[i];
    if (inQ) {
      if (ch === '"') { if (t[i + 1] === '"') { cella += '"'; i += 2; continue; } inQ = false; i++; continue; }
      cella += (ch === '\n' ? ' ' : ch); i++; continue;
    }
    if (ch === '"' && cella === '') { inQ = true; i++; continue; }
    if (ch === sep) { riga.push(cella); cella = ''; i++; continue; }
    if (ch === '\n') { riga.push(cella); righe.push(riga); riga = []; cella = ''; i++; continue; }
    cella += ch; i++;
  }
  riga.push(cella); righe.push(riga);
  return righe.map(function (r) { return r.map(function (c) { return c.trim(); }); }).filter(function (r) { return r.join('') !== ''; });
}
var MAX_LOTTO = 500;
function colonneUsate() {
  var s = {}; M.el.forEach(function (e) { String(e.testo || e.valore || '').replace(/\{(\d{1,2})\}/g, function (a, n) { s[+n] = 1; }); });
  return Object.keys(s).map(Number).sort(function (a, b) { return a - b; });
}
function statoLotto() {
  var righe = tabella(LOTTO.testo), intest = null, errori = [];
  if (LOTTO.intest && righe.length) intest = righe.shift();
  if (righe.length > MAX_LOTTO) errori.push('Troppe righe: ' + righe.length + ', il massimo è ' + MAX_LOTTO + '.');
  var usate = colonneUsate(), maxCol = usate.length ? usate[usate.length - 1] : 0;
  var dpm = dpmSt(), nErr = 0;
  righe.forEach(function (r, i) {
    var msg = '';
    if (maxCol && r.length < maxCol) msg = 'ha ' + r.length + ' colonne, l\'etichetta usa fino alla colonna ' + maxCol;
    else M.el.forEach(function (e) {
      if (msg) return;
      var c = ctxBase(M, M.prossimoN + i, r);
      if (e.t === 'barre') { var p = problemaBarre(e, compila(e.valore, c), dpm); if (p) msg = 'codice a barre ' + p; }
      if (e.t === 'qr' && !compila(e.valore, c)) msg = 'QR vuoto';
    });
    if (msg) { nErr++; if (errori.length < 5) errori.push('Riga ' + (i + 1) + ': ' + msg + '.'); }
  });
  if (nErr > 5) errori.push('… e altre ' + (nErr - 5) + ' righe con problemi.');
  return { righe: righe, intest: intest, errori: errori, usate: usate };
}
function disegnaLotto() {
  var V = $('vLotto'), usate = colonneUsate();
  V.innerHTML = '<h2>Lotto da elenco</h2>' +
    '<p class="v">Una riga dell\'elenco = un\'etichetta. Nei testi dell\'etichetta usa {1}, {2}, {3}… per la colonna 1, 2, 3…, con i chip «Colonna». Incolla da Excel o Fogli Google (colonne separate da tabulazione) oppure separate da punto e virgola.</p>' +
    (usate.length ? '<p class="ok">L\'etichetta «' + esc(M.nome) + '» usa le colonne: ' + usate.join(', ') + '.</p>' : '<p class="k">L\'etichetta «' + esc(M.nome) + '» non usa nessuna colonna: verrebbero tutte uguali.</p>') +
    '<div class="campo" style="margin-bottom:8px"><label for="lTesto">Elenco</label><textarea id="lTesto" rows="6" spellcheck="false" style="font-family:\'Roboto Mono\',monospace;font-size:14px"></textarea></div>' +
    '<div class="riga"><div class="campo">' + '<div class="seg" id="lInt"><button data-v="0">Prima riga: dati</button><button data-v="1">Prima riga: intestazione</button></div></div></div>' +
    '<div id="lEsito"></div><div class="ant" id="lAnt"></div><div id="lTab"></div>' +
    '<p class="v">Le copie del piede valgono per ogni riga. Il numero {N} sale di 1 a ogni riga.</p>' +
    '<div class="az"><button id="lSvuota">Svuota l\'elenco</button></div>';
  var T = $('lTesto'); T.value = LOTTO.testo;
  function segna() { $('lInt').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', (b.getAttribute('data-v') === '1') === LOTTO.intest); }); }
  segna();
  $('lInt').onclick = function (ev) { var b = ev.target.closest('button'); if (!b) return; LOTTO.intest = b.getAttribute('data-v') === '1'; segna(); esito(); };
  var tE = 0; T.oninput = function () { LOTTO.testo = T.value; clearTimeout(tE); tE = setTimeout(esito, 250); };
  $('lSvuota').onclick = function () { LOTTO.testo = ''; T.value = ''; esito(); };
  esito();
}
function esito() {
  var L = statoLotto(), E = $('lEsito'), A = $('lAnt'), TB = $('lTab'); if (!E) return;
  A.innerHTML = ''; TB.innerHTML = '';
  if (!L.righe.length) E.innerHTML = '<p class="v">Elenco vuoto.</p>';
  else if (L.errori.length) E.innerHTML = L.errori.map(function (x) { return '<p class="e">' + esc(x) + '</p>'; }).join('');
  else E.innerHTML = '<p class="ok">' + L.righe.length + ' righe pronte.</p>';
  var d = dimMod(M), dpm = 120 / Math.max(d.w, d.h);
  L.righe.slice(0, 3).forEach(function (r, i) {
    var c = document.createElement('canvas'); A.appendChild(c);
    disegnaMod(c, M, dpm, ctxBase(M, M.prossimoN + i, r), function () { if (vista === 'lotto') esito(); });
  });
  if (L.righe.length) {
    var nc = Math.max.apply(null, L.righe.map(function (r) { return r.length; }));
    var h = '<table class="tab"><tr><th>#</th>';
    for (var c = 0; c < Math.min(nc, 6); c++) h += '<th>{' + (c + 1) + '}' + (L.intest && L.intest[c] ? ' ' + esc(L.intest[c]) : '') + '</th>';
    h += '</tr>';
    L.righe.slice(0, 8).forEach(function (r, i) { h += '<tr><td>' + (i + 1) + '</td>'; for (var c2 = 0; c2 < Math.min(nc, 6); c2++) h += '<td>' + esc(r[c2] || '') + '</td>'; h += '</tr>'; });
    if (L.righe.length > 8) h += '<tr><td colspan="7" class="v">… e altre ' + (L.righe.length - 8) + '</td></tr>';
    TB.innerHTML = h + '</table>';
  }
  piede();
}

/* ---------------- stampante ---------------- */
var LOG = [];
function log(t, c) { var d = new Date(); LOG.push({ t: z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':' + z2(d.getSeconds()) + '  ' + t, c: c || '' }); if (LOG.length > 100) LOG.shift(); var el = $('sLog'); if (el) { el.innerHTML = LOG.map(function (r) { return '<div class="' + r.c + '">' + esc(r.t) + '</div>'; }).join(''); el.scrollTop = el.scrollHeight; } }
function modelloProva() {
  var m = nuovoModello(); m.nome = 'Prova'; m.orient = 'V';
  var W = ST.larg, H = ST.alt;
  m.el = [
    { t: 'box', x: 1, y: 1, w: W - 2, h: H - 2, sp: 0.6, pieno: false },
    { t: 'testo', x: 5, y: 5, w: W - 10, h: 14, testo: '↑ ALTO ↑', size: 10, bold: true, align: 'c', rot: 0, inv: true, adatta: true, font: 'sans' },
    { t: 'testo', x: 5, y: 24, w: W - 10, h: 12, testo: 'PROVA IMMAGINE', size: 8, bold: true, align: 'c', rot: 0, inv: false, adatta: true, font: 'sans' },
    { t: 'testo', x: 5, y: 36, w: W - 10, h: 8, testo: ST.dpi + ' dpi · {DATA} {ORA}', size: 5, bold: false, align: 'c', rot: 0, inv: false, adatta: true, font: 'sans' },
    { t: 'linea', x: (W - 50) / 2, y: 52, w: 50, h: 0, sp: 0.5, vert: false },
    { t: 'testo', x: 5, y: 54, w: W - 10, h: 7, testo: 'questa linea deve misurare 50 mm', size: 4, bold: false, align: 'c', rot: 0, inv: false, adatta: true, font: 'sans' },
    { t: 'barre', x: 10, y: 66, w: W - 20, h: 22, valore: 'PROVA123', sotto: true },
    { t: 'qr', x: (W - 30) / 2, y: 94, w: 30, h: 30, valore: 'PROVA ETICHETTE' },
    { t: 'testo', x: 5, y: H - 18, w: W - 10, h: 12, testo: 'BASSO', size: 6, bold: true, align: 'c', rot: 0, inv: false, adatta: true, font: 'sans' }
  ];
  for (var i = 0; i <= 10; i++) m.el.push({ t: 'linea', x: (W - 50) / 2 + i * 5, y: 49, w: 0, h: 3, sp: 0.3, vert: true });
  return m;
}
function disegnaStampante() {
  var V = $('vStampante'), sup = usbSupportato();
  V.innerHTML = '<h2>Stampante</h2>' +
    (!sup ? '<p class="e">Questo browser non sa usare l\'USB. Apri la pagina con Chrome su Android.</p>' : '') +
    '<h3>1 · Collegamento USB</h3>' +
    '<p>' + (USB.stato === 'on' ? '<span class="ok">● Collegata: ' + esc(USB.msg) + '</span>' : USB.stato === 'err' ? '<span class="e">' + esc(USB.msg) + '</span>' : '○ Non collegata') + '</p>' +
    '<p class="v">Cavo USB-C → USB-B dal telefono alla porta USB quadrata dietro la PM45, poi «Collega».</p>' +
    '<div class="az"><button class="pr" id="sCollega"' + (sup ? '' : ' disabled') + '>' + (USB.stato === 'on' ? 'Collega un\'altra' : 'Collega') + '</button><button id="sTutti"' + (sup ? '' : ' disabled') + '>Mostra tutti i dispositivi USB</button></div>' +
    '<h3>2 · Linguaggio della stampante</h3>' +
    '<p class="v">Manda una prova alla volta e guarda quale esce. Le altre non stampano niente o stampano qualche riga di testo strano: è normale.</p>' +
    '<div class="prove">' + Object.keys(PROVE).map(function (k) {
      return '<div class="prova' + (ST.lingua === k ? ' scelta' : '') + '"><div class="t"><b>' + PROVE[k].nome + '</b>' + (ST.lingua === k ? '<br><span class="ok">● In uso</span>' : '') + '</div><button data-prova="' + k + '">Manda la prova</button><button data-usa="' + k + '">È uscita</button></div>';
    }).join('') + '</div>' +
    '<h3>3 · Prova dell\'immagine</h3>' +
    '<p class="v">Stampa un\'etichetta di controllo con il linguaggio scelto: bordo, «ALTO» in cima, una linea da 50 mm, codice a barre e QR.</p>' +
    (ST.lingua === 'fp' ? '<div class="riga"><div class="campo">' + '<div class="seg" id="sFeed"><button data-v="0">Senza PRINTFEED</button><button data-v="1">Con PRINTFEED</button></div><span class="v">Se con «Senza» non esce niente, prova «Con». Se esce un\'etichetta bianca in più, torna a «Senza».</span></div></div>' : '') +
    '<div class="az"><button class="pr" id="sProvaImg"' + (ST.lingua ? '' : ' disabled') + '>Stampa la prova immagine</button></div>' +
    '<h3>Regolazioni</h3>' +
    '<div class="riga"><div class="campo"><span class="lab">Risoluzione della testina</span><div class="seg" id="sDpi"><button data-v="203">203 dpi</button><button data-v="300">300 dpi</button></div></div></div>' +
    '<p class="v">Se la linea della prova esce di circa 34 mm invece di 50, la stampante è da 300 dpi. Se esce di circa 74 mm, è da 203.</p>' +
    '<div class="riga"><div class="campo"><label for="sLarg">Larghezza etichetta (mm)</label><input id="sLarg" inputmode="decimal"></div><div class="campo"><label for="sAlt">Altezza etichetta (mm)</label><input id="sAlt" inputmode="decimal"></div></div>' +
    '<div class="riga"><div class="campo"><span class="lab">Etichette orizzontali: ruota</span><div class="seg" id="sRotO"><button data-v="90">90°</button><button data-v="270">270°</button></div></div><div class="campo"><span class="lab">Capovolgi tutto</span><div class="seg" id="sR180"><button data-v="0">No</button><button data-v="1">Sì, 180°</button></div></div></div>' +
    '<div class="riga"><div class="campo"><label for="sOffX">Sposta a destra (mm)</label><input id="sOffX" inputmode="decimal"></div><div class="campo"><label for="sOffY">Sposta in giù (mm)</label><input id="sOffY" inputmode="decimal"></div></div>' +
    '<p class="v">Spostamenti da −10 a 10 mm, per centrare la stampa sull\'etichetta.</p><div id="sErr"></div>' +
    '<h3>Registro</h3><div class="log" id="sLog"></div>';
  log('Pagina stampante aperta');
  function segnaSeg(id, val) { var s = $(id); if (!s) return; s.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === String(val)); }); }
  segnaSeg('sDpi', ST.dpi); segnaSeg('sRotO', ST.rotO); segnaSeg('sR180', ST.rot180 ? 1 : 0); segnaSeg('sFeed', ST.fpFeed ? 1 : 0);
  function salvaSt() { if (!scrivi(K.st, ST)) avviso('Non riesco a salvare le regolazioni.'); }
  function suSeg(id, fn) { var s = $(id); if (!s) return; s.onclick = function (ev) { var b = ev.target.closest('button'); if (!b) return; fn(b.getAttribute('data-v')); salvaSt(); disegnaStampante(); }; }
  suSeg('sDpi', function (v) { ST.dpi = +v; cacheDith = {}; });
  suSeg('sRotO', function (v) { ST.rotO = +v; });
  suSeg('sR180', function (v) { ST.rot180 = v === '1'; });
  suSeg('sFeed', function (v) { ST.fpFeed = v === '1'; });
  [['sLarg', 'larg', 20, 104], ['sAlt', 'alt', 20, 300], ['sOffX', 'offX', -10, 10], ['sOffY', 'offY', -10, 10]].forEach(function (c) {
    var i = $(c[0]); i.value = ST[c[1]];
    i.onchange = function () {
      var t = i.value.replace(',', '.').trim();
      if (!numOk(t, c[2], c[3])) { $('sErr').innerHTML = '<p class="e">Valore non valido: da ' + c[2] + ' a ' + c[3] + '.</p>'; i.value = ST[c[1]]; return; }
      $('sErr').innerHTML = ''; ST[c[1]] = +t; salvaSt(); log('Regolazione ' + c[1] + ' = ' + t);
    };
  });
  $('sCollega').onclick = function () { collega(false); };
  $('sTutti').onclick = function () { collega(true); };
  V.querySelectorAll('[data-prova]').forEach(function (b) {
    b.onclick = async function () {
      var k = b.getAttribute('data-prova');
      if (USB.stato !== 'on') { avviso('Collega prima la stampante.'); return; }
      try { b.disabled = true; await usbInvia(PROVE[k].dati()); log('Mandata la prova ' + PROVE[k].nome, 'ok'); }
      catch (e) { log('Errore: ' + e.message, 'e'); usbPerso(e); }
      finally { b.disabled = false; }
    };
  });
  V.querySelectorAll('[data-usa]').forEach(function (b) {
    b.onclick = function () { ST.lingua = b.getAttribute('data-usa'); salvaSt(); log('Linguaggio scelto: ' + PROVE[ST.lingua].nome, 'ok'); disegnaStampante(); statoUsb(); };
  });
  $('sProvaImg').onclick = async function () {
    var b = this;
    if (USB.stato !== 'on') { avviso('Collega prima la stampante.'); return; }
    try { b.disabled = true; var m = modelloProva(); await usbInvia(codifica(rasterizza(m, ctxBase(m)), ST.lingua)); log('Mandata la prova immagine (' + ST.lingua + ', ' + ST.dpi + ' dpi)', 'ok'); }
    catch (e) { log('Errore: ' + e.message, 'e'); usbPerso(e); }
    finally { b.disabled = false; }
  };
}
async function collega(tutti) {
  try { await usbCollega(tutti); log('Collegata: ' + USB.msg, 'ok'); }
  catch (e) {
    if (e && e.name === 'NotFoundError') log('Nessun dispositivo scelto');
    else { USB.stato = 'err'; USB.msg = 'Collegamento non riuscito: ' + (e && e.message || e); log(USB.msg, 'e'); }
  }
  statoUsb(); if (vista === 'stampante') disegnaStampante();
}
function usbPerso(e) { if (USB.dev && !USB.dev.opened) { USB.stato = 'off'; statoUsb(); } }
if (usbSupportato()) {
  navigator.usb.addEventListener('disconnect', function (ev) { if (ev.device === USB.dev) { USB.dev = null; USB.stato = 'off'; USB.msg = ''; log('Stampante scollegata', 'k'); statoUsb(); if (vista === 'stampante') disegnaStampante(); } });
  navigator.usb.addEventListener('connect', function () { if (USB.stato !== 'on') usbRiprendi().then(function () { statoUsb(); if (USB.stato === 'on') log('Stampante ricollegata', 'ok'); if (vista === 'stampante') disegnaStampante(); }); });
}

/* ---------------- stampa ---------------- */
$('bStampa').onclick = function () {
  if (inStampa) { fermaStampa = true; $('bStampa').textContent = 'Mi fermo…'; return; }
  var n = copie(); if (n === null) { avviso('Copie: da 1 a 99.'); return; }
  if (USB.stato !== 'on') { avviso('Collega prima la stampante.'); mostra('stampante'); return; }
  if (!ST.lingua) { avviso('Prima scegli il linguaggio con le prove.'); mostra('stampante'); return; }
  if (vista === 'lotto') {
    var L = statoLotto(); if (!L.righe.length || L.errori.length) return;
    var tot = L.righe.length * n;
    conferma('Stampare ' + tot + ' etichette (' + L.righe.length + ' righe × ' + n + (n === 1 ? ' copia' : ' copie') + ')?', 'Stampa ' + tot + ' etichette', false, function () { esegui(L.righe, n); });
  } else {
    if (!M.el.length) { avviso('L\'etichetta è vuota.'); return; }
    esegui([null], n);
  }
};
async function esegui(righe, n) {
  inStampa = true; fermaStampa = false;
  var conN = usaN(M), tot = righe.length * n, fatte = 0, errore = null, b = $('bStampa');
  b.classList.remove('pr'); b.style.background = '#a1260d'; b.style.borderColor = '#a1260d';
  document.body.classList.add('stampa');
  piede();
  try {
    for (var i = 0; i < righe.length && !fermaStampa; i++) {
      var ctx = ctxBase(M, M.prossimoN, righe[i]);
      var dati = codifica(rasterizza(M, ctx), ST.lingua), uscite = 0;
      try {
        for (var c = 0; c < n && !fermaStampa; c++) {
          b.textContent = 'Ferma · ' + (fatte + 1) + ' di ' + tot;
          await usbInvia(dati);
          fatte++; uscite++;
          await new Promise(function (r) { setTimeout(r, 150); });
        }
      } finally {
        /* il numero usato non si riusa, anche se si e' fermata a meta' delle copie */
        if (conN && uscite > 0) { M.prossimoN++; salvaTutto(); }
      }
    }
  } catch (e) { errore = e; }
  inStampa = false;
  b.classList.add('pr'); b.style.background = ''; b.style.borderColor = '';
  document.body.classList.remove('stampa');
  if (errore) { log('Errore dopo ' + fatte + ' di ' + tot + ': ' + errore.message + '. Spegni e riaccendi la stampante prima di riprovare.', 'e'); usbPerso(errore); avviso('Errore: ' + errore.message + '. Uscite ' + fatte + ' di ' + tot + '. Spegni e riaccendi la stampante prima di riprovare: può avere ricevuto un\'etichetta a metà.'); }
  else if (fermaStampa && fatte < tot) { log('Fermata a mano: uscite ' + fatte + ' di ' + tot, 'k'); avviso('Fermata: uscite ' + fatte + ' di ' + tot + '.'); }
  else { log('Stampate ' + tot + ' etichette', 'ok'); avviso(tot === 1 ? 'Etichetta mandata alla stampante.' : 'Mandate ' + tot + ' etichette.'); }
  fermaStampa = false;
  if (vista === 'editor') { ridisegna(); disegnaProp(); }
  if (vista === 'lotto') esito();
  piede(); statoUsb();
}
window.addEventListener('beforeunload', function (ev) { if (inStampa) { ev.preventDefault(); ev.returnValue = ''; } });

/* ---------------- avvio ---------------- */
mostra('editor');
usbRiprendi().then(function () { statoUsb(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
