import os, re, json, hashlib
from PIL import Image, ImageDraw, ImageFont
B=os.path.dirname(os.path.abspath(__file__)); S=os.path.join(B,'src'); D=os.path.join(B,'dist')
css=open(os.path.join(S,'style.css'),encoding='utf-8').read()
app='\n'.join(open(os.path.join(S,f),encoding='utf-8').read() for f in sorted(x for x in os.listdir(S) if x.endswith('.js')))
app='(function () {\n'+app+'\n})();'
qr=open(os.path.join(B,'node_modules/qrcode-generator/qrcode.js'),encoding='utf-8').read()
for name,code in (('app',app),('qr',qr)):
    assert '</script' not in code.lower(), name
html=open(os.path.join(S,'index.html'),encoding='utf-8').read()
html=html.replace('/*__CSS__*/',css).replace('/*__QR__*/',qr).replace('/*__APP__*/',app)
open(os.path.join(D,'index.html'),'w',encoding='utf-8').write(html)
ver=re.search(r"var VER = '([^']+)'",app).group(1)
h=hashlib.sha1(html.encode()).hexdigest()[:8]
json.dump({"name":"Etichette","short_name":"Etichette","start_url":"./","scope":"./","display":"standalone","background_color":"#f1ece2","theme_color":"#2b2926",
  "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon.svg","sizes":"any","type":"image/svg+xml"}]},
  open(os.path.join(D,'manifest.json'),'w'),indent=1)
sw="""/* cache per usarla anche senza rete */
var C='etichette-%s-%s';
var FILE=['./','index.html','manifest.json','icon.svg','icon-192.png','icon-512.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(FILE);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C;}).map(function(x){return caches.delete(x);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  /* prima la rete (versione nuova), se manca la copia salvata */
  e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(C).then(function(x){x.put(e.request,c);});return r;}).catch(function(){return caches.match(e.request,{ignoreSearch:true}).then(function(r){return r||caches.match('index.html');});}));
});
"""%(ver,h)
open(os.path.join(D,'sw.js'),'w').write(sw)
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#2b2926"/><rect x="146" y="86" width="220" height="340" rx="14" fill="#f1ece2"/><rect x="176" y="126" width="160" height="34" fill="#2b2926"/><rect x="176" y="186" width="120" height="18" fill="#2b2926"/><g fill="#2b2926"><rect x="176" y="250" width="8" height="90"/><rect x="192" y="250" width="16" height="90"/><rect x="214" y="250" width="6" height="90"/><rect x="228" y="250" width="12" height="90"/><rect x="248" y="250" width="6" height="90"/><rect x="262" y="250" width="18" height="90"/><rect x="288" y="250" width="8" height="90"/><rect x="304" y="250" width="14" height="90"/><rect x="324" y="250" width="12" height="90"/></g><rect x="176" y="362" width="160" height="26" fill="#e2620f"/></svg>'
open(os.path.join(D,'icon.svg'),'w').write(svg)
for n in (192,512):
    im=Image.new('RGB',(512,512),'#2b2926'); d=ImageDraw.Draw(im)
    d.rounded_rectangle((146,86,366,426),14,fill='#f1ece2'); d.rectangle((176,126,336,160),fill='#2b2926'); d.rectangle((176,186,296,204),fill='#2b2926')
    for x,w in ((176,8),(192,16),(214,6),(228,12),(248,6),(262,18),(288,8),(304,14),(324,12)): d.rectangle((x,250,x+w-1,340),fill='#2b2926')
    d.rectangle((176,362,336,388),fill='#e2620f')
    im.resize((n,n),Image.LANCZOS).save(os.path.join(D,'icon-%d.png'%n))
print('ok',ver,h,len(html))
