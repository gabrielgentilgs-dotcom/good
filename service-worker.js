const CACHE_NAME = "orcamento-app-v22";
const APP_FILES = [
    "./",
    "./index.html",
    "./leitor.html",
    "./produtos.html",
    "./impressoras.html",
    "./gerenciamento.html",
    "./style.css",
    "./script.js",
    "./leitor.js",
    "./produtos.js",
    "./impressoras.js",
    "./gerenciamento.js",
    "./menu.js",
    "./printer-agent.ps1",
    "./iniciar-impressora-local.bat",
    "./manifest.webmanifest",
    "./assets/favicon-32-v2.png",
    "./assets/apple-touch-icon-v2.png",
    "./assets/app-icon-192-v2.png",
    "./assets/app-icon-512-v2.png",
    "./assets/app-icon-maskable-512-v2.png"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_FILES))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => Promise.all(
                cacheNames
                    .filter((cacheName) => cacheName !== CACHE_NAME)
                    .map((cacheName) => caches.delete(cacheName))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                if (response.ok) {
                    const responseCopy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseCopy));
                }
                return response;
            })
            .catch(() => caches.match(event.request))
    );
});
