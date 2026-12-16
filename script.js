const CACHE_NAME = "questlog-oraculo-v2";
const APP_SHELL = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./manifest.json",
    "./icon.svg"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

// Intercepta apenas arquivos locais (App Shell) para nunca bloquear Firebase Auth/Firestore ou APIs externas
self.addEventListener("fetch", (event) => {
    const reqUrl = new URL(event.request.url);
    if (event.request.method !== "GET" || reqUrl.origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then((networkRes) => {
                const clone = networkRes.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                return networkRes;
            })
            .catch(() => caches.match(event.request))
    );
});