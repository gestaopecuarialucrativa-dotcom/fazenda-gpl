// GPL Fazenda — abre sem internet.
// Regra: COM internet sempre busca a versão nova. A cópia guardada só entra quando a rede falha ou demora demais.
// Só cuida da página do app, dos mapas e dos ícones. NUNCA guarda resposta da planilha (Google) nem outra ferramenta.
var CX = 'gplfaz-1', PAG = './index.html';
var FIXOS = ['./mapa.jpeg', './mapa_canaa.jpeg', './icon-192.png', './apple-touch-icon.png', './manifest.json'];

function guardaPagina(r) {          // só guarda se for mesmo o app inteiro (não a tela de login de wi-fi nem página de erro)
  var c = r.clone();
  return c.text().then(function (t) {
    if (!r.ok || t.indexOf('id="ver-banner"') < 0 || t.lastIndexOf('</html>') < 0) return false;
    return caches.open(CX).then(function (x) { return x.put(PAG, new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })); }).then(function () { return true; });
  });
}
self.addEventListener('install', function (e) {
  e.waitUntil(fetch(PAG, { cache: 'no-store' }).then(guardaPagina).then(function (ok) {
    if (!ok) throw new Error('pagina');
    return caches.open(CX).then(function (x) { return Promise.all(FIXOS.map(function (u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return x.put(u, r); }).catch(function () {}); })); });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { if (k.indexOf('gplfaz-') === 0 && k !== CX) return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function redePrimeiro(e, buscar, chave, espera, guarda) {
  var rede = buscar.then(function (r) { if (r && r.ok) e.waitUntil(guarda(r).catch(function () {})); return r; });
  e.waitUntil(rede.catch(function () {}));
  e.respondWith(caches.open(CX).then(function (x) { return x.match(chave); }).then(function (copia) {
    if (!copia) return rede;
    return new Promise(function (ok) {
      var t = setTimeout(function () { ok(copia.clone()); }, espera);
      rede.then(function (r) { clearTimeout(t); ok(r && r.ok ? r : copia.clone()); }, function () { clearTimeout(t); ok(copia.clone()); });
    });
  }));
}
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url), b = new URL('./', self.location).pathname;
  if (u.origin !== self.location.origin || u.pathname.indexOf(b) !== 0) return;
  var p = u.pathname.slice(b.length);
  if (r.mode === 'navigate' && (p === '' || p === 'index.html')) { redePrimeiro(e, fetch(r.url, { cache: 'no-store' }), PAG, 12000, guardaPagina); return; }
  if (r.mode !== 'navigate' && FIXOS.indexOf('./' + p) >= 0) redePrimeiro(e, fetch(r.url, { cache: 'no-cache' }), './' + p, 6000, function (x) { var c = x.clone(); return caches.open(CX).then(function (k) { return k.put('./' + p, c); }); });
});
