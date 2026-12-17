/* ==========================================================================
   QuestLog | O Oráculo — Service Worker
   Estratégias:
   • Páginas (navegação) ........ rede primeiro, com fallback offline para index.html
   • Arquivos do app (CSS/JS) .... mostra do cache na hora e atualiza em segundo plano
   • CDNs (fontes, ícones, libs) . cache com atualização em segundo plano
   • Pôsteres (TMDB etc.) ........ cache primeiro, limitado a MAX_IMAGES itens
   • Firebase Auth/Firestore e APIs: NUNCA passam pelo cache
   Ao publicar uma versão nova, troque VERSION para forçar a atualização.
   ========================================================================== */

const VERSION = "v5";
const SHELL_CACHE = `questlog-shell-${VERSION}`;
const RUNTIME_CACHE = `questlog-runtime-${VERSION}`;
const IMAGE_CACHE = `questlog-images-${VERSION}`;
const MAX_IMAGES = 150;
const NETWORK_TIMEOUT_MS = 4000;

const APP_SHELL = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./enhance.js",
    "./manifest.json",
    "./icon.svg",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/apple-touch-icon.png"
];

// Hosts de arquivos estáticos que podem ser guardados com segurança
const STATIC_CDN_HOSTS = new Set([
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "cdnjs.cloudflare.com",
    "cdn.jsdelivr.net"
]);

// Hosts de imagens (pôsteres, capas, logos de streaming)
const IMAGE_HOSTS = new Set([
    "image.tmdb.org",
    "media.rawg.io",
    "books.google.com",
    "covers.openlibrary.org",
    "lh3.googleusercontent.com"
]);

/* ---------- Instalação: pré-carrega o "esqueleto" do app ---------- */
self.addEventListener("install", (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(SHELL_CACHE);
        // allSettled: se um arquivo falhar, os outros ainda são guardados
        // (o addAll original falhava a instalação inteira por causa de um único 404)
        await Promise.allSettled(
            APP_SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })))
        );
    })());
    self.skipWaiting();
});

/* ---------- Ativação: limpa versões antigas ---------- */
self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const keep = new Set([SHELL_CACHE, RUNTIME_CACHE, IMAGE_CACHE]);
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
        if (self.registration.navigationPreload) {
            try { await self.registration.navigationPreload.enable(); } catch (_) { /* opcional */ }
        }
        await self.clients.claim();
    })());
});

/* Permite que a página peça para ativar a nova versão imediatamente */
self.addEventListener("message", (event) => {
    if (event.data === "SKIP_WAITING" || event.data?.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

/* ---------- Roteamento das requisições ---------- */
self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    if (request.headers.has("range")) return; // vídeos/streams

    const url = new URL(request.url);
    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    // 1) Mesma origem
    if (url.origin === self.location.origin) {
        // Handler de login do Firebase Hosting e endpoints internos: nunca cachear
        if (url.pathname.startsWith("/__/")) return;

        if (request.mode === "navigate") {
            event.respondWith(handleNavigation(event));
            return;
        }
        event.respondWith(staleWhileRevalidate(event, SHELL_CACHE));
        return;
    }

    // 2) SDK do Firebase (somente os arquivos JS versionados — imutáveis)
    if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
        event.respondWith(cacheFirst(request, RUNTIME_CACHE));
        return;
    }

    // 3) CDNs de fontes / ícones / bibliotecas
    if (STATIC_CDN_HOSTS.has(url.hostname)) {
        event.respondWith(staleWhileRevalidate(event, RUNTIME_CACHE));
        return;
    }

    // 4) Imagens
    if (request.destination === "image" && IMAGE_HOSTS.has(url.hostname)) {
        event.respondWith(cacheFirst(request, IMAGE_CACHE, MAX_IMAGES));
        return;
    }

    // Todo o resto (Firestore, Auth, TMDB API, YouTube...) vai direto à rede.
});

/* ---------- Estratégias ---------- */

async function handleNavigation(event) {
    try {
        const preload = await event.preloadResponse;
        if (preload) {
            putInCache(SHELL_CACHE, "./index.html", preload.clone());
            return preload;
        }
        const response = await fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS);
        if (response.ok) putInCache(SHELL_CACHE, "./index.html", response.clone());
        return response;
    } catch (_) {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match(event.request, { ignoreSearch: true }))
            || (await cache.match("./index.html"))
            || (await cache.match("./"))
            || offlineResponse();
    }
}

async function staleWhileRevalidate(event, cacheName) {
    const { request } = event;
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    const network = fetch(request)
        .then((response) => {
            if (isCacheable(response)) cache.put(request, response.clone());
            return response;
        })
        .catch(() => undefined);

    if (cached) {
        event.waitUntil(network); // atualiza em segundo plano sem atrasar a resposta
        return cached;
    }
    return (await network) || offlineResponse(request);
}

async function cacheFirst(request, cacheName, maxEntries) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
        const response = await fetch(request);
        if (isCacheable(response)) {
            await cache.put(request, response.clone());
            if (maxEntries) trimCache(cacheName, maxEntries);
        }
        return response;
    } catch (_) {
        return offlineResponse(request);
    }
}

/* ---------- Utilitários ---------- */

function isCacheable(response) {
    // "opaque" = imagem/arquivo de outra origem sem CORS (status não é legível, mas é válido)
    return response && (response.ok || response.type === "opaque");
}

function putInCache(cacheName, key, response) {
    caches.open(cacheName).then((cache) => cache.put(key, response)).catch(() => {});
}

async function trimCache(cacheName, maxEntries) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)));
}

function fetchWithTimeout(request, ms) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("timeout")), ms);
        fetch(request).then(
            (res) => { clearTimeout(timer); resolve(res); },
            (err) => { clearTimeout(timer); reject(err); }
        );
    });
}

function offlineResponse(request) {
    if (request && request.destination === "image") {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="#161a3d"/><text x="100" y="155" fill="#8b95a5" font-family="sans-serif" font-size="14" text-anchor="middle">Offline</text></svg>`;
        return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
    }
    const html = `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oráculo offline</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1230;color:#f0f4f8;font-family:system-ui,sans-serif;text-align:center;padding:24px"><div><div style="font-size:3rem">🔮</div><h1 style="font-size:1.4rem">O Oráculo está sem conexão</h1><p style="color:#96a0b2">Verifique sua internet e tente novamente.</p><button onclick="location.reload()" style="margin-top:12px;background:#e9b949;color:#1a1530;border:0;padding:12px 22px;border-radius:12px;font-weight:700;font-size:1rem">Tentar de novo</button></div></body></html>`;
    return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
