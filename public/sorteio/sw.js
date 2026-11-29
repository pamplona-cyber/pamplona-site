// Deixa o sorteador funcionando sem internet depois da primeira visita.
// Estratégia: rede primeiro (para pegar atualizações) e, sem rede, a cópia guardada.
const VERSAO = 'sorteio-v2';
const ARQUIVOS = [
  './', 'index.html', 'telao', 'telao.html', 'verificar.html', 'controle.css', 'manifest.webmanifest',
  'js/core.js', 'js/importar.js', 'js/palco.js', 'js/sync.js', 'js/controle.js', 'js/telao.js', 'js/som.js',
  'vendor/xlsx.full.min.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', '/assets/pamplona.css', '/assets/icone.svg',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => Promise.all(ARQUIVOS.map((a) => c.add(a).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const r = await fetch(e.request, { signal: ctrl.signal });
      clearTimeout(timer);
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch {
      const c = await cache.match(e.request, { ignoreSearch: true });
      return c || new Response('Sem internet e sem cópia guardada deste arquivo.', { status: 503 });
    }
  })());
});
