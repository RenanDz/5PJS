// Service worker: guarda os arquivos do app para funcionar sem internet.
// Os blocos do mapa de fundo (OpenStreetMap) ficam em cache conforme são vistos.

const VERSAO_CACHE = "inclusahealth-v1.2.0";
const CACHE_MAPA = "inclusahealth-tiles";
const LIMITE_TILES = 400;

const ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "icons/icone.svg",
  "vendor/leaflet/leaflet.css",
  "vendor/leaflet/leaflet.js",
  "vendor/leaflet/images/marker-icon.png",
  "vendor/leaflet/images/marker-shadow.png",
  "vendor/leaflet/images/layers.png",
  "data/geo.js",
  "js/eheals.js",
  "js/armazenamento.js",
  "js/estatistica.js",
  "js/sintetico.js",
  "js/csv.js",
  "js/questionario.js",
  "js/mapa.js",
  "js/painel.js",
  "js/app.js"
];

self.addEventListener("install", evento => {
  evento.waitUntil(caches.open(VERSAO_CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", evento => {
  evento.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO_CACHE && k !== CACHE_MAPA).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function limitarCache(nome, maximo) {
  const cache = await caches.open(nome);
  const chaves = await cache.keys();
  for (let i = 0; i < chaves.length - maximo; i++) await cache.delete(chaves[i]);
}

self.addEventListener("fetch", evento => {
  const req = evento.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // mapa de fundo: rede primeiro, cache se estiver offline
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    evento.respondWith(
      fetch(req).then(resp => {
        const copia = resp.clone();
        caches.open(CACHE_MAPA).then(c => c.put(req, copia)).then(() => limitarCache(CACHE_MAPA, LIMITE_TILES));
        return resp;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // arquivos do app: cache primeiro
  if (url.origin === self.location.origin) {
    evento.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
  }
});
