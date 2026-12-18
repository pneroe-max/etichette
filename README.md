# Etichette

Etichette 100×150 mm composte sul telefono e stampate via USB su Honeywell PM45.

- App: https://pneroe-max.github.io/etichette/
- Funziona con Chrome su Android (WebUSB). Cavo USB-C → USB-B.
- Testi, Code 128, QR, foto (convertite in bianco e nero), riquadri, linee.
- Campi automatici: `{DATA}`, `{ORA}`, `{N}` (numero progressivo), `{1}`…`{20}` (colonne del lotto).
- Stampa come immagine in ZPL (`^GFA`), Fingerprint/Direct Protocol (`PRBUF` + BMP) o PDF.

`sorgenti/` contiene i file da cui si costruisce `index.html` (`python3 build.py`, serve `node_modules/qrcode-generator`).
Libreria QR: qrcode-generator di Kazuhiko Arase, licenza MIT.
