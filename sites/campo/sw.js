// Deixa o app abrir sem internet ou com sinal ruim: tudo sai da cópia do aparelho, sempre de uma versão só. A API nunca passa por aqui.
// A cada publicação, trocar o nome: o aparelho baixa a versão nova inteira e só então troca.
const CACHE = 'campo-10', BASE = ['/', '/base.css', '/comum.js', '/campo.js', '/assinatura.js', '/inicio.js', '/campo.css', '/manifest.json', '/logo.png', '/fonte.woff2', '/previa.js', '/previa.css', '/localizar.js', '/mapa.js', '/mapa.css'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const chave = e.request.mode === 'navigate' ? '/' : u.pathname;
  if (BASE.includes(chave)) e.respondWith(caches.open(CACHE).then((c) => c.match(chave)).then((r) => r || fetch(e.request)));
});
