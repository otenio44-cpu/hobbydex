/* ==========================================================================
   QuestLog | O Oráculo — script principal
   --------------------------------------------------------------------------
   Filmes e séries ... TMDB      (themoviedb.org)
   Jogos ............. RAWG      (rawg.io)
   Livros ............ Google Books (não precisa de chave)
   Login e nuvem ..... Firebase (Auth + Firestore), configurado no index.html
   Sem login, tudo fica salvo no próprio aparelho (localStorage) e é enviado
   para a nuvem automaticamente no primeiro login.
   ========================================================================== */
"use strict";

/* ==========================================================================
   ⚙️ CONFIGURAÇÃO — cole suas chaves aqui
   TMDB: aceita a "Chave da API (v3)" ou o "Token de leitura (v4)".
   ========================================================================== */
const CONFIG = {
    TMDB_KEY: "8529be64a380a422b3b2e29da7becedb",
    RAWG_KEY: "4f9603d0e7bc4e0db54d342df40364d5",
    GOOGLE_BOOKS_KEY: "",           // opcional (aumenta o limite de buscas)
    REGION: "BR",
    LANGUAGE: "pt-BR",
    MIN_REVEAL_MS: 900,             // suspense mínimo antes da revelação
    HISTORY_SIZE: 12
};

/* ==========================================================================
   Dados de referência
   ========================================================================== */
const MEDIA = {
    movie: { label: "Filme", icon: "🎬", cat: "filmes" },
    tv:    { label: "Série", icon: "📺", cat: "series" },
    game:  { label: "Jogo",  icon: "🎮", cat: "jogos" },
    book:  { label: "Livro", icon: "📚", cat: "livros" }
};

const MOOD_LABELS = {
    profile: "✨ Meu Gosto",
    fun: "😂 Leve & Diversão",
    tense: "⚡ Adrenalina",
    mind: "🧠 Explodir a Cabeça",
    acclaimed: "🏆 Aclamados",
    heart: "❤️ Romance/Drama",
    spooky: "👻 Terror"
};

// Gêneros do TMDB por vibe (o primeiro de cada lista é o "principal")
const TMDB_MOODS = {
    movie: {
        fun: [35, 16, 10751],
        tense: [28, 53, 12],
        mind: [878, 9648],
        heart: [10749, 18],
        spooky: [27]
    },
    tv: {
        fun: [35, 16],
        tense: [10759, 80],
        mind: [10765, 9648],
        heart: [18],
        spooky: [9648, 10765]
    }
};

// Converte gêneros de filme (usados no perfil) para os equivalentes de série
const MOVIE_TO_TV_GENRE = { 28: 10759, 12: 10759, 878: 10765, 14: 10765, 10752: 10768, 36: 10768, 27: 9648, 53: 80, 10749: 18 };

const MOVIE_GENRES = [
    { id: 28, name: "Ação" }, { id: 12, name: "Aventura" }, { id: 16, name: "Animação" },
    { id: 35, name: "Comédia" }, { id: 80, name: "Crime" }, { id: 99, name: "Documentário" },
    { id: 18, name: "Drama" }, { id: 10751, name: "Família" }, { id: 14, name: "Fantasia" },
    { id: 36, name: "História" }, { id: 27, name: "Terror" }, { id: 9648, name: "Mistério" },
    { id: 10749, name: "Romance" }, { id: 878, name: "Ficção Científica" }, { id: 53, name: "Suspense" },
    { id: 10752, name: "Guerra" }
];

const GAME_MOODS = {
    fun: { genres: "casual,platformer,family,arcade" },
    tense: { genres: "action,shooter,fighting,racing" },
    mind: { genres: "puzzle,strategy" },
    heart: { genres: "adventure,role-playing-games-rpg" },
    spooky: { tags: "horror" },
    acclaimed: { metacritic: "85,100", ordering: "-metacritic" }
};

const GAME_GENRES = [
    { id: "action", name: "Ação" }, { id: "adventure", name: "Aventura" },
    { id: "role-playing-games-rpg", name: "RPG" }, { id: "shooter", name: "Tiro" },
    { id: "strategy", name: "Estratégia" }, { id: "puzzle", name: "Puzzle" },
    { id: "platformer", name: "Plataforma" }, { id: "racing", name: "Corrida" },
    { id: "sports", name: "Esportes" }, { id: "fighting", name: "Luta" },
    { id: "simulation", name: "Simulação" }, { id: "indie", name: "Indie" },
    { id: "casual", name: "Casual" }
];

const BOOK_MOODS = {
    fun: ["humor", "comics"],
    tense: ["thriller", "mystery", "crime"],
    mind: ["science fiction", "fantasy", "philosophy"],
    heart: ["romance", "drama"],
    spooky: ["horror"],
    acclaimed: ["classics", "literary"]
};

const BOOK_SUBJECTS = [
    { id: "fantasy", name: "Fantasia" }, { id: "science fiction", name: "Ficção Científica" },
    { id: "thriller", name: "Suspense" }, { id: "mystery", name: "Mistério" },
    { id: "romance", name: "Romance" }, { id: "horror", name: "Terror" },
    { id: "biography", name: "Biografia" }, { id: "history", name: "História" },
    { id: "self-help", name: "Desenvolvimento Pessoal" }, { id: "philosophy", name: "Filosofia" },
    { id: "classics", name: "Clássicos" }, { id: "comics", name: "Quadrinhos" }
];

const ACHIEVEMENTS = [
    { id: "first",    icon: "fa-star",            title: "Primeira Profecia", desc: "Salve seu primeiro título",       test: (s) => s.total >= 1 },
    { id: "collector",icon: "fa-gem",             title: "Colecionador",      desc: "Tenha 10 títulos salvos",         test: (s) => s.total >= 10 },
    { id: "finisher", icon: "fa-flag-checkered",  title: "Missão Cumprida",   desc: "Conclua 5 títulos",               test: (s) => s.done >= 5 },
    { id: "explorer", icon: "fa-compass",         title: "Multimídia",        desc: "Salve um de cada tipo de mídia",  test: (s) => s.types >= 4 },
    { id: "critic",   icon: "fa-pen-nib",         title: "Crítico",           desc: "Dê nota a 5 títulos",             test: (s) => s.rated >= 5 },
    { id: "duo",      icon: "fa-user-group",      title: "Dupla Dinâmica",    desc: "Aceite uma sugestão a dois",      test: (s) => s.duo >= 1 }
];

const LEVELS = [
    { min: 0,  title: "Aprendiz do Oráculo" },
    { min: 3,  title: "Explorador do Oráculo" },
    { min: 10, title: "Aventureiro Lendário" },
    { min: 25, title: "Mestre das Profecias" },
    { min: 50, title: "Lenda do Oráculo" }
];

const LOADING_PHRASES = [
    "Consultando as estrelas…",
    "Embaralhando as cartas do destino…",
    "Lendo as folhas de chá…",
    "Perguntando aos espíritos da maratona…",
    "Polindo a bola de cristal…"
];

const LS_KEYS = {
    items: "oraculo.items",
    ignored: "oraculo.ignored",
    prefs: "oraculo.prefs",
    ui: "oraculo.ui",
    achievements: "oraculo.achievements"
};

/* ==========================================================================
   Estado
   ========================================================================== */
const state = {
    user: null,
    items: [],                       // itens do Grimório
    ignored: new Set(),              // chaves "tipo:id" ocultadas do sorteio
    prefs: { movie: [], game: [], book: [] },

    media: "movie",
    mood: "profile",
    duo: false,
    duoMoods: { A: "fun", B: "tense" },
    duration: "any",
    providers: new Set(),
    platforms: new Set(),            // plataformas de jogo (ids "pai" do RAWG)

    current: null,                   // revelação exibida
    history: [],                     // revelações desta sessão
    busy: false,
    reqId: 0,

    grimoireStatus: "all",
    community: [],
    communityLoaded: false,
    communityUser: null,
    loginHintShown: false
};

/* ==========================================================================
   Utilitários
   ========================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

class AppError extends Error {}

/** Escapa texto antes de colocar em HTML (evita que um título/resenha quebre a página ou injete código) */
function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Só aceita URLs http(s) — bloqueia "javascript:" e similares */
function safeUrl(url) {
    if (!url || typeof url !== "string") return "";
    try {
        const u = new URL(url, location.href);
        return u.protocol === "https:" || u.protocol === "http:" ? u.href.replace(/^http:/, "https:") : "";
    } catch (_) {
        return "";
    }
}

function stripHtml(html) {
    if (!html) return "";
    const doc = new DOMParser().parseFromString(String(html), "text/html");
    return (doc.body.textContent || "").replace(/\s+\n/g, "\n").trim();
}

function truncate(text, max) {
    if (!text || text.length <= max) return text || "";
    return text.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

function readLS(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
        return fallback;
    }
}
function writeLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* cheio ou bloqueado */ }
}

const POSTER_PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a1f2c"/><stop offset="1" stop-color="#283040"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><text x="100" y="165" font-size="48" text-anchor="middle">🔮</text></svg>'
);

function formatRuntime(min) {
    if (!min) return "";
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h ? `${h}h${m ? ` ${String(m).padStart(2, "0")}min` : ""}` : `${m}min`;
}

/* ==========================================================================
   Toasts
   ========================================================================== */
function showToast(message, type = "info", ms = 3200) {
    const box = $("#toast-container");
    if (!box) return;
    const icons = { success: "fa-circle-check", error: "fa-circle-exclamation", warning: "fa-triangle-exclamation", info: "fa-wand-magic-sparkles" };
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}" aria-hidden="true"></i><span></span>`;
    el.querySelector("span").textContent = message;
    box.appendChild(el);
    const max = window.innerWidth < 640 ? 2 : 3;
    while (box.children.length > max) box.firstElementChild.remove();
    setTimeout(() => {
        el.classList.add("leaving");
        setTimeout(() => el.remove(), 300);
    }, ms);
}
window.showToast = showToast;

/* ==========================================================================
   Requisições às APIs (com timeout e cache em memória)
   ========================================================================== */
const apiCache = new Map();

async function fetchJSON(url, options = {}, { cache = true, timeout = 12000 } = {}) {
    const key = url.toString() + (options.headers?.Authorization || "");
    if (cache && apiCache.has(key)) return apiCache.get(key);

    if (!navigator.onLine) throw new AppError("Você está offline. Conecte-se para consultar o Oráculo.");

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
        const res = await fetch(url, { ...options, signal: ctrl.signal });
        if (res.status === 401 || res.status === 403) throw new AppError("Chave de API inválida ou sem permissão. Confira o CONFIG no topo do script.js.");
        if (res.status === 429) throw new AppError("Muitas consultas seguidas. Espere alguns segundos e tente de novo.");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (cache) {
            apiCache.set(key, data);
            if (apiCache.size > 200) apiCache.delete(apiCache.keys().next().value);
        }
        return data;
    } catch (err) {
        if (err.name === "AbortError") throw new AppError("O Oráculo demorou demais para responder. Tente novamente.");
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

function keyIsSet(key) {
    return key && !/^COLE_/.test(key.trim());
}

function tmdb(path, params = {}) {
    const key = (CONFIG.TMDB_KEY || "").trim();
    if (!keyIsSet(key)) throw new AppError("Falta a chave do TMDB: cole-a em CONFIG.TMDB_KEY no topo do script.js.");
    const url = new URL("https://api.themoviedb.org/3" + path);
    const bearer = key.length > 60; // token v4 (JWT) é bem mais longo que a chave v3
    if (!bearer) url.searchParams.set("api_key", key);
    url.searchParams.set("language", CONFIG.LANGUAGE);
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    }
    return fetchJSON(url, bearer ? { headers: { Authorization: `Bearer ${key}`, accept: "application/json" } } : {});
}

function rawg(path, params = {}) {
    const key = (CONFIG.RAWG_KEY || "").trim();
    if (!keyIsSet(key)) throw new AppError("Falta a chave do RAWG: cole-a em CONFIG.RAWG_KEY no topo do script.js.");
    const url = new URL("https://api.rawg.io/api" + path);
    url.searchParams.set("key", key);
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    }
    return fetchJSON(url);
}

function gbooks(path, params = {}) {
    const url = new URL("https://www.googleapis.com/books/v1" + path);
    if (keyIsSet(CONFIG.GOOGLE_BOOKS_KEY)) url.searchParams.set("key", CONFIG.GOOGLE_BOOKS_KEY.trim());
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    }
    return fetchJSON(url);
}

/**
 * Sorteia um item de uma lista paginada: lê a 1ª página para saber o total,
 * depois tenta algumas páginas aleatórias até achar um item aceitável.
 */
async function pickFromPaged(fetchPage, { items, totalPages, totalResults, accept, minResults = 1, maxPages = 20 }) {
    const first = await fetchPage(1);
    if ((totalResults(first) || 0) < minResults) return null;

    const pages = Math.max(1, Math.min(totalPages(first) || 1, maxPages));
    const order = shuffle(Array.from({ length: pages }, (_, i) => i + 1)).slice(0, 3);
    if (!order.includes(1)) order.push(1);

    for (const page of order) {
        const data = page === 1 ? first : await fetchPage(page);
        const candidates = (items(data) || []).filter(accept);
        if (candidates.length) return pick(candidates);
    }
    return null;
}

/* ==========================================================================
   O Oráculo — escolha dos parâmetros
   ========================================================================== */
function excludedKeys() {
    const set = new Set(state.ignored);
    state.items.forEach((i) => set.add(i.key));
    state.history.forEach((h) => set.add(h.key));
    return set;
}

function buildContext() {
    const moods = state.duo ? [state.duoMoods.A, state.duoMoods.B] : [state.mood];
    return {
        media: state.media,
        moods,
        duo: state.duo,
        duration: state.duration,
        providers: [...state.providers],
        platforms: [...state.platforms],
        exclude: excludedKeys()
    };
}

function tmdbGenres(type, mood) {
    if (mood === "profile") {
        let ids = state.prefs.movie.map(Number);
        if (type === "tv") ids = [...new Set(ids.map((id) => MOVIE_TO_TV_GENRE[id] || id))].filter((id) => ![10402].includes(id));
        return shuffle(ids).slice(0, 2);
    }
    if (mood === "acclaimed") return [];
    return TMDB_MOODS[type][mood] || [];
}

async function pickTmdb(type, ctx) {
    const acclaimed = ctx.moods.includes("acclaimed") && !ctx.duo;
    const hasProviders = ctx.providers.length > 0;
    const isMovie = type === "movie";

    const base = {
        include_adult: false,
        sort_by: acclaimed ? "vote_average.desc" : pick(["popularity.desc", "popularity.desc", "vote_average.desc", "vote_count.desc"]),
        "vote_count.gte": acclaimed ? (isMovie ? 2500 : 800) : hasProviders ? 50 : (isMovie ? 300 : 150),
        "vote_average.gte": acclaimed ? 7.8 : 6.3
    };

    if (ctx.moods[0] === "profile" && !state.prefs.movie.length) base["vote_average.gte"] = 7;

    if (isMovie) {
        if (ctx.duration === "fast") Object.assign(base, { "with_runtime.gte": 60, "with_runtime.lte": 100 });
        if (ctx.duration === "long") base["with_runtime.gte"] = 140;
    } else {
        if (ctx.duration === "fast") base["with_runtime.lte"] = 35;
        if (ctx.duration === "long") base["with_runtime.gte"] = 50;
    }

    if (hasProviders) {
        Object.assign(base, {
            with_watch_providers: ctx.providers.join("|"),
            watch_region: CONFIG.REGION,
            with_watch_monetization_types: "flatrate"
        });
    }

    // Tentativas: no modo a dois, primeiro busca algo que agrade aos dois ao mesmo tempo
    const attempts = [];
    if (ctx.duo) {
        const gA = tmdbGenres(type, ctx.moods[0]);
        const gB = tmdbGenres(type, ctx.moods[1]);
        if (ctx.moods[0] === ctx.moods[1]) {
            attempts.push({ genres: gA.join("|"), match: true });
        } else {
            const both = [...new Set([gA[0], gB[0]])].filter(Boolean);
            attempts.push({ genres: both.join(","), match: true, min: 5 });
            attempts.push({ genres: [...new Set([...gA, ...gB])].join("|"), match: false });
        }
    } else {
        attempts.push({ genres: tmdbGenres(type, ctx.moods[0]).join("|"), match: false });
    }

    for (const att of attempts) {
        const params = { ...base, with_genres: att.genres || undefined };
        const found = await pickFromPaged(
            (page) => tmdb(`/discover/${type}`, { ...params, page }),
            {
                items: (r) => r.results,
                totalPages: (r) => r.total_pages,
                totalResults: (r) => r.total_results,
                accept: (it) => it.poster_path && !ctx.exclude.has(`${type}:${it.id}`),
                minResults: att.min || 1,
                maxPages: acclaimed ? 10 : 20
            }
        );
        if (found) return { id: found.id, match: ctx.duo && att.match };
    }
    return null;
}

function gameParams(mood) {
    if (mood === "profile") {
        const genres = shuffle(state.prefs.game).slice(0, 3);
        return genres.length ? { genres: genres.join(",") } : { metacritic: "75,100" };
    }
    return GAME_MOODS[mood] || {};
}

async function pickGame(ctx) {
    let params;
    let match = false;
    if (ctx.duo) {
        const a = gameParams(ctx.moods[0]);
        const b = gameParams(ctx.moods[1]);
        const genres = [...new Set([a.genres, b.genres].filter(Boolean).join(",").split(",").filter(Boolean))];
        const tags = [a.tags, b.tags].filter(Boolean).join(",");
        params = { genres: genres.join(",") || undefined, tags: tags || undefined };
        match = ctx.moods[0] === ctx.moods[1];
    } else {
        params = { ...gameParams(ctx.moods[0]) };
    }

    const ordering = params.ordering || pick(["-rating", "-added", "-metacritic"]);
    const query = {
        page_size: 40,
        exclude_additions: true,
        ordering,
        metacritic: params.metacritic || (ordering === "-metacritic" ? "70,100" : undefined),
        genres: params.genres,
        tags: params.tags,
        parent_platforms: ctx.platforms.length ? ctx.platforms.join(",") : undefined
    };

    const fitsDuration = (g) => {
        if (ctx.duration === "fast") return g.playtime > 0 && g.playtime <= 12;
        if (ctx.duration === "long") return g.playtime >= 30;
        return true;
    };

    for (const strict of [true, false]) {
        if (!strict && ctx.duration === "any") break;
        const found = await pickFromPaged(
            (page) => rawg("/games", { ...query, page }),
            {
                items: (r) => r.results,
                totalPages: (r) => Math.ceil((r.count || 0) / 40),
                totalResults: (r) => r.count,
                accept: (g) => g.background_image && !ctx.exclude.has(`game:${g.id}`) &&
                    (g.rating || 0) >= 3.4 && (!strict || fitsDuration(g)),
                maxPages: 10
            }
        );
        if (found) return { id: found.id, match };
    }
    return null;
}

function bookSubjects(mood) {
    if (mood === "profile") {
        return state.prefs.book.length ? state.prefs.book : ["fiction"];
    }
    return BOOK_MOODS[mood] || ["fiction"];
}

async function pickBook(ctx) {
    // Livros: no modo a dois, sorteia uma das duas vibes para variar
    const mood = ctx.duo ? pick(ctx.moods) : ctx.moods[0];
    const subject = pick(bookSubjects(mood));

    const fitsDuration = (b) => {
        const pages = b.volumeInfo?.pageCount || 0;
        if (ctx.duration === "fast") return pages > 0 && pages <= 250;
        if (ctx.duration === "long") return pages >= 450;
        return true;
    };

    for (const langRestrict of ["pt", undefined]) {
        for (const strict of [true, false]) {
            if (!strict && ctx.duration === "any") break;
            const found = await pickFromPaged(
                (page) => gbooks("/volumes", {
                    q: `subject:"${subject}"`,
                    langRestrict,
                    printType: "books",
                    orderBy: "relevance",
                    maxResults: 40,
                    startIndex: (page - 1) * 40
                }),
                {
                    items: (r) => r.items,
                    totalPages: (r) => Math.ceil(Math.min(r.totalItems || 0, 200) / 40),
                    totalResults: (r) => (r.items || []).length,
                    accept: (b) => b.volumeInfo?.imageLinks && b.volumeInfo?.description &&
                        !ctx.exclude.has(`book:${b.id}`) && (!strict || fitsDuration(b)),
                    maxPages: 5
                }
            );
            if (found) return { id: found.id, match: false, subject };
        }
    }
    return null;
}

/* ==========================================================================
   O Oráculo — montagem da revelação (detalhes, trailer, onde assistir)
   ========================================================================== */
async function buildReveal(mediaType, apiId, ctx = {}) {
    let r;
    if (mediaType === "movie" || mediaType === "tv") r = await buildTmdbReveal(mediaType, apiId);
    else if (mediaType === "game") r = await buildGameReveal(apiId);
    else r = await buildBookReveal(apiId);

    r.duo = !!ctx.duo;
    r.match = !!ctx.match;
    r.moodLabel = ctx.moodLabel || "";
    r.fromUser = ctx.fromUser || "";
    return r;
}

async function buildTmdbReveal(type, id) {
    const d = await tmdb(`/${type}/${id}`, {
        append_to_response: "videos,watch/providers",
        include_video_language: "pt,en,null"
    });

    let overview = d.overview;
    if (!overview) {
        try { overview = (await tmdb(`/${type}/${id}`, { language: "en-US" })).overview; } catch (_) { /* segue sem */ }
    }

    const videos = (d.videos?.results || []).filter((v) => v.site === "YouTube");
    const trailer =
        videos.find((v) => v.type === "Trailer" && v.iso_639_1 === "pt") ||
        videos.find((v) => v.type === "Trailer") ||
        videos.find((v) => v.type === "Teaser") ||
        videos[0];

    const br = d["watch/providers"]?.results?.[CONFIG.REGION];
    const where = tmdbProviderLinks(br, d.title || d.name);

    const year = (d.release_date || d.first_air_date || "").slice(0, 4);
    const extra = type === "movie"
        ? formatRuntime(d.runtime)
        : d.number_of_seasons ? `${d.number_of_seasons} temporada${d.number_of_seasons > 1 ? "s" : ""}` : "";

    return {
        key: `${type}:${d.id}`,
        mediaType: type,
        apiId: d.id,
        title: d.title || d.name,
        image: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : "",
        backdrop: d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : "",
        overview: overview || "Sem sinopse disponível.",
        year,
        rating: d.vote_average ? d.vote_average.toFixed(1) : "",
        extra,
        genres: (d.genres || []).slice(0, 2).map((g) => g.name),
        providers: where.list,
        providerNote: where.note,
        providerNoteUrl: where.noteUrl,
        trailer: trailer
            ? { kind: "youtube", id: trailer.key }
            : { kind: "link", url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${d.title || d.name} trailer`)}`, label: "Buscar trailer" }
    };
}

async function buildGameReveal(id) {
    const [d, movies] = await Promise.all([
        rawg(`/games/${id}`),
        rawg(`/games/${id}/movies`).catch(() => null)
    ]);
    const clip = movies?.results?.[0]?.data;
    const stores = await rawgStoreLinks(d.id, d.stores);
    const platforms = (d.parent_platforms || []).map((p) => p.platform?.name).filter(Boolean);

    return {
        key: `game:${d.id}`,
        mediaType: "game",
        apiId: d.id,
        title: d.name,
        image: d.background_image || "",
        backdrop: d.background_image_additional || d.background_image || "",
        overview: truncate(d.description_raw || stripHtml(d.description) || "Sem descrição disponível.", 900),
        overviewLang: "en",
        year: (d.released || "").slice(0, 4),
        rating: d.metacritic ? `${d.metacritic} Metacritic` : d.rating ? `${d.rating.toFixed(1)}/5` : "",
        extra: d.playtime ? `~${d.playtime}h de jogo` : "",
        genres: platforms.slice(0, 3),
        providers: stores,
        providerNote: "",
        trailer: clip?.max || clip?.["480"]
            ? { kind: "video", src: clip.max || clip["480"] }
            : { kind: "link", url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${d.name} trailer`)}`, label: "Buscar trailer" }
    };
}

function bestBookImage(links = {}) {
    const raw = links.large || links.medium || links.small || links.thumbnail || links.smallThumbnail || "";
    return raw.replace(/^http:/, "https:").replace("&edge=curl", "");
}

async function buildBookReveal(id) {
    const d = await gbooks(`/volumes/${id}`);
    const v = d.volumeInfo || {};
    return {
        key: `book:${d.id}`,
        mediaType: "book",
        apiId: d.id,
        title: v.title + (v.subtitle ? `: ${v.subtitle}` : ""),
        image: bestBookImage(v.imageLinks),
        backdrop: bestBookImage(v.imageLinks),
        overview: truncate(stripHtml(v.description) || "Sem descrição disponível.", 1100),
        year: (v.publishedDate || "").slice(0, 4),
        rating: v.averageRating ? `${v.averageRating}/5` : "",
        extra: v.pageCount ? `${v.pageCount} páginas` : "",
        genres: (v.authors || []).slice(0, 2),
        providers: [],
        providerNote: "",
        trailer: v.previewLink || v.infoLink
            ? { kind: "link", url: v.previewLink || v.infoLink, label: "Ver no Google Books", icon: "fa-solid fa-book-open" }
            : null
    };
}


/* ==========================================================================
   Onde assistir / onde comprar — links clicáveis
   A API do TMDB não fornece o link direto do título em cada streaming, então
   abrimos a busca do próprio serviço já com o nome preenchido. Para serviços
   sem busca conhecida, usamos a página "onde assistir" do TMDB.
   ========================================================================== */
const PROVIDER_SEARCH = {
    8:    (q) => `https://www.netflix.com/search?q=${q}`,
    9:    (q) => `https://www.primevideo.com/search?phrase=${q}`,
    119:  (q) => `https://www.primevideo.com/search?phrase=${q}`,
    337:  (q) => `https://www.disneyplus.com/pt-br/search?q=${q}`,
    384:  (q) => `https://play.max.com/search?q=${q}`,
    1899: (q) => `https://play.max.com/search?q=${q}`,
    307:  (q) => `https://globoplay.globo.com/busca/?q=${q}`,
    2:    (q) => `https://tv.apple.com/br/search?term=${q}`,
    350:  (q) => `https://tv.apple.com/br/search?term=${q}`,
    283:  (q) => `https://www.crunchyroll.com/pt-br/search?q=${q}`,
    3:    (q) => `https://play.google.com/store/search?q=${q}&c=movies`
};

function tmdbProviderLinks(br, title) {
    const q = encodeURIComponent(title || "");
    const fallback = safeUrl(br?.link || "");
    const list = (br?.flatrate || []).slice(0, 6).map((p) => ({
        name: p.provider_name,
        logo: `https://image.tmdb.org/t/p/w92${p.logo_path}`,
        url: PROVIDER_SEARCH[p.provider_id] ? PROVIDER_SEARCH[p.provider_id](q) : fallback
    }));
    const note = list.length ? "" : (br?.rent || br?.buy) ? "Disponível para alugar ou comprar" : "";
    return { list, note, noteUrl: note ? fallback : "" };
}

async function rawgStoreLinks(id, storesFromDetail) {
    try {
        const res = await rawg(`/games/${id}/stores`);
        const names = new Map((storesFromDetail || []).map((s) => [s.store?.id, s.store?.name]));
        return (res.results || [])
            .map((s) => ({ name: names.get(s.store_id) || "Loja", url: safeUrl(s.url) }))
            .filter((s) => s.url)
            .slice(0, 5);
    } catch (_) {
        return [];
    }
}

function providersInnerHtml(list, { note = "", noteUrl = "" } = {}) {
    if (list.length) {
        return list.map((p) => {
            const url = safeUrl(p.url);
            if (p.logo) {
                const img = `<img class="provider-logo" src="${esc(safeUrl(p.logo))}" alt="${esc(p.name)}" loading="lazy">`;
                return url
                    ? `<a class="provider-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Abrir no ${esc(p.name)}" aria-label="Abrir no ${esc(p.name)}">${img}</a>`
                    : img;
            }
            return url
                ? `<a class="store-chip" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`
                : `<span class="store-chip">${esc(p.name)}</span>`;
        }).join("");
    }
    if (!note) return "";
    return noteUrl
        ? `<a class="store-chip" href="${esc(noteUrl)}" target="_blank" rel="noopener noreferrer">${esc(note)} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`
        : `<small class="text-muted">${esc(note)}</small>`;
}

/* ==========================================================================
   O Oráculo — ações principais (chamadas pelo HTML)
   ========================================================================== */
async function invokeOracle() {
    if (state.busy) return;
    state.busy = true;
    const token = ++state.reqId;
    setLoading(true);

    try {
        const ctx = buildContext();
        const reveal = await Promise.all([oraclePick(ctx), sleep(CONFIG.MIN_REVEAL_MS)]).then(([r]) => r);
        if (token !== state.reqId) return;
        if (!reveal) renderNoResult(ctx);
        else showReveal(reveal, { addToHistory: true, scroll: true });
    } catch (err) {
        if (token !== state.reqId) return;
        console.error("[Oráculo]", err);
        renderError(err);
    } finally {
        if (token === state.reqId) {
            state.busy = false;
            setLoading(false);
        }
    }
}

async function oraclePick(ctx) {
    let found;
    if (ctx.media === "movie" || ctx.media === "tv") found = await pickTmdb(ctx.media, ctx);
    else if (ctx.media === "game") found = await pickGame(ctx);
    else found = await pickBook(ctx);
    if (!found) return null;

    const moodLabel = ctx.duo
        ? `${MOOD_LABELS[ctx.moods[0]]} + ${MOOD_LABELS[ctx.moods[1]]}`
        : MOOD_LABELS[ctx.moods[0]];
    return buildReveal(ctx.media, found.id, { duo: ctx.duo, match: found.match, moodLabel });
}

function surpriseMe() {
    const media = pick(Object.keys(MEDIA));
    const moods = ["fun", "tense", "mind", "acclaimed"];
    if (state.prefs.movie.length || state.prefs.game.length || state.prefs.book.length) moods.push("profile");

    selectOracleMedia(media, $(`.media-btn[data-type="${media}"]`));
    if (state.duo) setDuoMode(false);
    const mood = pick(moods);
    selectMood(mood, $(`#moodGroupSolo .filter-chip[data-mood="${mood}"]`));
    showToast(`Surpresa: ${MEDIA[media].label} · ${MOOD_LABELS[mood]}`, "info", 2200);
    invokeOracle();
}

/* ---------- Seletores do painel ---------- */
function setActiveIn(container, el) {
    if (!container || !el) return;
    $$(".active", container).forEach((b) => b.classList.remove("active"));
    el.classList.add("active");
}

function selectOracleMedia(type, el) {
    if (!MEDIA[type]) return;
    state.media = type;
    setActiveIn($(".media-selector"), el || $(`.media-btn[data-type="${type}"]`));
    const streaming = $("#streamingFilterBlock");
    if (streaming) streaming.style.display = type === "movie" || type === "tv" ? "" : "none";
    const platforms = $("#platformFilterBlock");
    if (platforms) platforms.style.display = type === "game" ? "" : "none";
    saveUiState();
}

function selectMood(mood, el) {
    state.mood = mood;
    setActiveIn($("#moodGroupSolo"), el || $(`#moodGroupSolo [data-mood="${mood}"]`));
    if (mood === "profile" && !hasPrefsFor(state.media)) {
        showToast("Dica: escolha seus gêneros favoritos no perfil para o “Meu Gosto” ficar certeiro.", "info", 4200);
    }
    saveUiState();
}

function hasPrefsFor(media) {
    if (media === "movie" || media === "tv") return state.prefs.movie.length > 0;
    return (state.prefs[media] || []).length > 0;
}

function selectDuoMood(person, mood, el) {
    state.duoMoods[person] = mood;
    setActiveIn($(person === "A" ? "#duoChipsA" : "#duoChipsB"), el);
    saveUiState();
}

function selectDuration(duration, el) {
    state.duration = duration;
    setActiveIn($("#durationGroup"), el || $(`#durationGroup [data-duration="${duration}"]`));
    saveUiState();
}

function toggleProviderFilter(id, el) {
    id = Number(id);
    if (state.providers.has(id)) state.providers.delete(id);
    else state.providers.add(id);
    el?.classList.toggle("active", state.providers.has(id));
    saveUiState();
}

function togglePlatformFilter(id, el) {
    id = String(id);
    if (state.platforms.has(id)) state.platforms.delete(id);
    else state.platforms.add(id);
    el?.classList.toggle("active", state.platforms.has(id));
    saveUiState();
}

function setDuoMode(on) {
    state.duo = !!on;
    $("#btnModeSolo")?.classList.toggle("active", !state.duo);
    $("#btnModeDuo")?.classList.toggle("active", state.duo);
    $("#moodGroupSolo").style.display = state.duo ? "none" : "";
    $("#moodGroupDuo").style.display = state.duo ? "" : "none";
    $(".oracle-controls-card")?.classList.toggle("duo-active", state.duo);
    $("#btnInvoke")?.classList.toggle("duo-btn", state.duo);
    updateInvokeLabel();
    saveUiState();
}

function updateInvokeLabel() {
    const label = $("#btnInvokeLabel");
    if (!label) return;
    label.textContent = state.busy ? "Consultando…" : state.duo ? "Consultar para os Dois" : "Consultar o Oráculo";
}

function saveUiState() {
    writeLS(LS_KEYS.ui, {
        media: state.media, mood: state.mood, duo: state.duo,
        duoMoods: state.duoMoods, duration: state.duration, providers: [...state.providers],
        platforms: [...state.platforms]
    });
}

function restoreUiState() {
    const ui = readLS(LS_KEYS.ui, null);
    if (!ui) return;
    if (MEDIA[ui.media]) selectOracleMedia(ui.media);
    if (MOOD_LABELS[ui.mood]) {
        state.mood = ui.mood;
        setActiveIn($("#moodGroupSolo"), $(`#moodGroupSolo [data-mood="${ui.mood}"]`));
    }
    for (const p of ["A", "B"]) {
        const m = ui.duoMoods?.[p];
        if (m) {
            state.duoMoods[p] = m;
            setActiveIn($(p === "A" ? "#duoChipsA" : "#duoChipsB"), $(`${p === "A" ? "#duoChipsA" : "#duoChipsB"} [data-duomood="${m}"]`));
        }
    }
    if (ui.duration) selectDuration(ui.duration);
    (ui.providers || []).forEach((id) => {
        state.providers.add(Number(id));
        $(`.stream-chip[data-provider="${id}"]`)?.classList.add("active");
    });
    (ui.platforms || []).forEach((id) => {
        state.platforms.add(String(id));
        $(`.stream-chip[data-platform="${id}"]`)?.classList.add("active");
    });
    setDuoMode(!!ui.duo);
}

/* ==========================================================================
   O Oráculo — renderização do palco
   ========================================================================== */
let loadingTimer = null;

function setLoading(on) {
    const btn = $("#btnInvoke");
    if (btn) {
        btn.disabled = on;
        btn.classList.toggle("loading", on);
    }
    $(".btn-surprise") && ($(".btn-surprise").disabled = on);
    updateInvokeLabel();

    clearInterval(loadingTimer);
    if (!on) return;

    const stage = $("#oracleStage");
    stage.innerHTML = `
        <div class="oracle-loading-state">
            <div class="crystal-orb spinning" aria-hidden="true"><i class="fa-solid fa-wand-sparkles"></i></div>
            <h3>${esc(pick(LOADING_PHRASES))}</h3>
            <p>${esc(MEDIA[state.media].icon)} Procurando ${esc(MEDIA[state.media].label.toLowerCase())} para ${state.duo ? "vocês dois" : "você"}…</p>
        </div>`;
    loadingTimer = setInterval(() => {
        const h = $("#oracleStage .oracle-loading-state h3");
        if (h) h.textContent = pick(LOADING_PHRASES);
    }, 1800);
}

function badgeHtml(r) {
    const b = [];
    b.push(`<span class="badge-pill accent">${esc(MEDIA[r.mediaType].icon)} ${esc(MEDIA[r.mediaType].label)}</span>`);
    if (r.fromUser) b.push(`<span class="badge-pill">👥 Via ${esc(r.fromUser)}</span>`);
    if (r.duo) b.push(`<span class="badge-pill duo">💞 Sessão a Dois</span>`);
    if (r.match) b.push(`<span class="badge-pill match">✓ Match perfeito</span>`);
    if (r.rating) b.push(`<span class="badge-pill gold">★ ${esc(r.rating)}</span>`);
    if (r.year) b.push(`<span class="badge-pill">${esc(r.year)}</span>`);
    if (r.extra) b.push(`<span class="badge-pill">${esc(r.extra)}</span>`);
    (r.genres || []).forEach((g) => b.push(`<span class="badge-pill">${esc(g)}</span>`));
    return b.join("");
}

function trailerHtml(t) {
    if (!t) return "";
    if (t.kind === "link") {
        const url = safeUrl(t.url);
        if (!url) return "";
        return `<a class="btn-trailer" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
                    <i class="${esc(t.icon || "fa-brands fa-youtube")}" aria-hidden="true"></i> ${esc(t.label || "Abrir")}
                </a>`;
    }
    return `<button type="button" class="btn-trailer" data-act="trailer" aria-expanded="false">
                <i class="fa-brands fa-youtube" aria-hidden="true"></i> <span>Ver trailer</span>
            </button>`;
}

function isSaved(key) {
    return state.items.some((i) => i.key === key);
}

function showReveal(r, { addToHistory = false, scroll = false } = {}) {
    state.current = r;
    if (addToHistory) {
        state.history = [r, ...state.history.filter((h) => h.key !== r.key)].slice(0, CONFIG.HISTORY_SIZE);
    }

    const saved = isSaved(r.key);
    const whereInner = providersInnerHtml(r.providers || [], { note: r.providerNote, noteUrl: r.providerNoteUrl });
    const whereLabel = r.mediaType === "game" ? "Onde comprar:" : "Onde assistir:";
    const providers = whereInner
        ? `<div class="reveal-providers">${(r.providers || []).length ? `<span>${whereLabel}</span>` : ""}${whereInner}</div>`
        : "";

    const stage = $("#oracleStage");
    stage.innerHTML = `
        <article class="oracle-reveal-card" aria-label="Recomendação: ${esc(r.title)}">
            <div class="reveal-backdrop"></div>
            <div class="reveal-content">
                <div class="reveal-poster-wrap">
                    <img src="${esc(safeUrl(r.image) || POSTER_PLACEHOLDER)}" alt="Pôster de ${esc(r.title)}">
                </div>
                <div class="reveal-details">
                    <div class="reveal-badges">${badgeHtml(r)}</div>
                    <h2 class="reveal-title">${esc(r.title)}</h2>
                    ${r.moodLabel ? `<small class="text-muted">Vibe: ${esc(r.moodLabel)}</small>` : ""}
                    <p class="reveal-synopsis" ${r.overviewLang === "en" ? 'lang="en"' : ""}>${esc(r.overview)}</p>
                    <div class="reveal-extras">${providers}${trailerHtml(r.trailer)}</div>
                    <div class="reveal-actions">
                        <button type="button" class="btn-accept" data-act="accept" ${saved ? "disabled" : ""}>
                            <i class="fa-solid ${saved ? "fa-bookmark" : "fa-check"}" aria-hidden="true"></i>
                            ${saved ? "Já está no Grimório" : "Aceitar a profecia"}
                        </button>
                        <button type="button" class="btn-reroll" data-act="reroll">
                            <i class="fa-solid fa-rotate" aria-hidden="true"></i> Outra opção
                        </button>
                        <button type="button" class="btn-skip" data-act="skip" title="Não mostrar mais este título nos sorteios">
                            <i class="fa-solid fa-eye-slash" aria-hidden="true"></i> Já vi / Não quero
                        </button>
                    </div>
                </div>
            </div>
        </article>`;

    const bg = safeUrl(r.backdrop || r.image);
    if (bg) $(".reveal-backdrop", stage).style.backgroundImage = `url("${bg.replace(/"/g, "%22")}")`;
    const img = $(".reveal-poster-wrap img", stage);
    img.addEventListener("error", () => { img.src = POSTER_PLACEHOLDER; }, { once: true });

    renderHistory();
    if (scroll && window.innerWidth < 860) {
        stage.scrollIntoView({ behavior: "smooth", block: "start" });
    }
}

function renderNoResult(ctx) {
    const tips = [];
    if (ctx.media === "game" && ctx.platforms.length) tips.push(`<button type="button" class="btn-reroll" data-act="clear-platforms"><i class="fa-solid fa-filter-circle-xmark"></i> Tentar em todas as plataformas</button>`);
    if ((ctx.media === "movie" || ctx.media === "tv") && ctx.providers.length) tips.push(`<button type="button" class="btn-reroll" data-act="clear-providers"><i class="fa-solid fa-filter-circle-xmark"></i> Tentar sem filtro de streaming</button>`);
    if (ctx.duration !== "any") tips.push(`<button type="button" class="btn-reroll" data-act="clear-duration"><i class="fa-solid fa-clock"></i> Tentar com tempo livre</button>`);
    if (ctx.moods.includes("profile") && !hasPrefsFor(ctx.media)) tips.push(`<button type="button" class="btn-reroll" data-act="open-profile"><i class="fa-solid fa-sliders"></i> Escolher meus gêneros</button>`);

    $("#oracleStage").innerHTML = `
        <div class="oracle-idle-state">
            <div class="crystal-orb" aria-hidden="true"><i class="fa-solid fa-cloud-moon"></i></div>
            <h3>As névoas não revelaram nada…</h3>
            <p>Não encontrei um título novo com essa combinação. Tente afrouxar os filtros${state.ignored.size ? " ou resetar os títulos ocultados no perfil" : ""}.</p>
            ${tips.length ? `<div class="reveal-actions" style="border:0;justify-content:center">${tips.join("")}</div>` : ""}
        </div>`;
}

function renderError(err) {
    const msg = err instanceof AppError ? err.message : "Não consegui falar com o Oráculo agora. Verifique a conexão e tente de novo.";
    $("#oracleStage").innerHTML = `
        <div class="oracle-idle-state">
            <div class="crystal-orb" aria-hidden="true"><i class="fa-solid fa-triangle-exclamation" style="color:var(--warning)"></i></div>
            <h3>O Oráculo tropeçou</h3>
            <p>${esc(msg)}</p>
            <div class="reveal-actions" style="border:0;justify-content:center">
                <button type="button" class="btn-reroll" data-act="reroll"><i class="fa-solid fa-rotate"></i> Tentar de novo</button>
            </div>
        </div>`;
}

function toggleTrailer(btn) {
    const card = $(".oracle-reveal-card");
    const r = state.current;
    if (!card || !r?.trailer) return;

    const existing = $(".inline-trailer-wrap", card);
    if (existing) {
        existing.remove();
        btn.classList.remove("playing");
        btn.setAttribute("aria-expanded", "false");
        $("span", btn).textContent = "Ver trailer";
        return;
    }

    const wrap = document.createElement("div");
    wrap.className = "inline-trailer-wrap";
    if (r.trailer.kind === "youtube") {
        const id = encodeURIComponent(r.trailer.id);
        wrap.innerHTML = `<div class="trailer-frame-box"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&hl=pt-BR&cc_lang_pref=pt"
            title="Trailer de ${esc(r.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
    } else if (r.trailer.kind === "video") {
        wrap.innerHTML = `<div class="trailer-frame-box"><video src="${esc(safeUrl(r.trailer.src))}" controls autoplay playsinline
            style="position:absolute;inset:0;width:100%;height:100%;background:#000"></video></div>`;
    }
    card.appendChild(wrap);
    btn.classList.add("playing");
    btn.setAttribute("aria-expanded", "true");
    $("span", btn).textContent = "Fechar trailer";
    wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function acceptCurrent() {
    const r = state.current;
    if (!r || isSaved(r.key)) return;

    const item = {
        key: r.key,
        mediaType: r.mediaType,
        category: MEDIA[r.mediaType].cat,
        apiId: r.apiId,
        title: r.title,
        image: r.image || "",
        backdrop: r.backdrop || "",
        overview: truncate(r.overview, 1200),
        year: r.year || "",
        status: "pending",
        rating: 0,
        review: "",
        duo: !!r.duo,
        likes: [],
        createdAt: Date.now()
    };

    const btn = $(".btn-accept");
    if (btn) btn.disabled = true;

    try {
        await addItem(item);
        if (btn) btn.innerHTML = `<i class="fa-solid fa-bookmark" aria-hidden="true"></i> Salvo no Grimório`;
        celebrate();
        showToast(`“${r.title}” foi para o seu Grimório!`, "success");
        if (!state.user && !state.loginHintShown) {
            state.loginHintShown = true;
            setTimeout(() => showToast("Dica: entre com o Google para guardar na nuvem e aparecer na Comunidade.", "info", 4500), 1200);
        }
    } catch (err) {
        if (btn) btn.disabled = false;
        showToast(fsMessage(err, "Não consegui salvar agora. Tente de novo."), "error", 9000);
    }
}

async function skipCurrent() {
    const r = state.current;
    if (!r) return;
    state.ignored.add(r.key);
    await persistIgnoredAndPrefs();
    updateCounters();
    showToast(`“${r.title}” não aparecerá mais.`, "info", 2200);
    invokeOracle();
}

function celebrate() {
    if (typeof window.confetti !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    window.confetti({ particleCount: 110, spread: 75, origin: { y: 0.7 }, colors: ["#6366f1", "#a855f7", "#ec4899", "#10b981", "#f59e0b"] });
}

function renderHistory() {
    const section = $("#sessionHistorySection");
    const track = $("#sessionHistoryTrack");
    if (!section || !track) return;
    section.style.display = state.history.length > 1 ? "" : "none";
    track.innerHTML = state.history.map((h) => `
        <button type="button" class="history-mini-card ${state.current?.key === h.key ? "current" : ""}" data-key="${esc(h.key)}">
            <img src="${esc(safeUrl(h.image) || POSTER_PLACEHOLDER)}" alt="" loading="lazy">
            <span class="history-mini-info">
                <span class="history-mini-title">${esc(h.title)}</span>
                <span class="history-mini-sub">${esc(MEDIA[h.mediaType].icon)} ${esc(MEDIA[h.mediaType].label)}${h.year ? ` · ${esc(h.year)}` : ""}${isSaved(h.key) ? " · ✓ salvo" : ""}</span>
            </span>
        </button>`).join("");
}

/* ==========================================================================
   Armazenamento: nuvem (Firestore) quando logado, aparelho quando não
   ========================================================================== */
const fb = () => window.fbOps && window.db ? window.fbOps : null;

function loadLocalData() {
    state.items = readLS(LS_KEYS.items, []);
    state.ignored = new Set(readLS(LS_KEYS.ignored, []));
    state.prefs = { movie: [], game: [], book: [], ...readLS(LS_KEYS.prefs, {}) };
}

function persistLocalItems() {
    if (!state.user) writeLS(LS_KEYS.items, state.items);
}

async function addItem(item) {
    const ops = fb();
    if (state.user && ops) {
        const data = {
            ...item,
            uid: state.user.uid,
            userName: firstName(state.user.displayName) || "Explorador",
            userPhoto: state.user.photoURL || ""
        };
        const ref = await ops.addDoc(ops.collection(window.db, "quests"), data);
        state.items.unshift({ ...data, id: ref.id });
    } else {
        state.items.unshift({ ...item, id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` });
        persistLocalItems();
    }
    afterItemsChanged(true);
}

async function updateItem(id, patch) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    Object.assign(item, patch);
    const ops = fb();
    if (state.user && ops && !String(id).startsWith("local-")) {
        await ops.updateDoc(ops.doc(window.db, "quests", id), patch);
    } else {
        persistLocalItems();
    }
    afterItemsChanged(true, false);
}

async function removeItem(id) {
    const ops = fb();
    if (state.user && ops && !String(id).startsWith("local-")) {
        await ops.deleteDoc(ops.doc(window.db, "quests", id));
    }
    state.items = state.items.filter((i) => i.id !== id);
    persistLocalItems();
    state.community = state.community.filter((c) => c.id !== id);
    afterItemsChanged(false);
}

async function persistIgnoredAndPrefs() {
    writeLS(LS_KEYS.ignored, [...state.ignored]);
    writeLS(LS_KEYS.prefs, state.prefs);
    const ops = fb();
    if (state.user && ops) {
        try {
            await ops.setDoc(ops.doc(window.db, "users", state.user.uid), {
                ignored: [...state.ignored],
                prefs: state.prefs,
                name: state.user.displayName || "",
                updatedAt: Date.now()
            }, { merge: true });
        } catch (err) {
            showToast(fsMessage(err, "Não consegui salvar seu perfil na nuvem."), "error", 9000);
        }
    }
}

function afterItemsChanged(announce, rerender = true) {
    updateCounters();
    if (rerender && isViewVisible("grimoire")) renderGrimoire();
    if (state.current) {
        const btn = $(".btn-accept");
        if (btn && isSaved(state.current.key)) btn.disabled = true;
    }
    renderHistory();
    checkAchievements(announce);
}

function firstName(name) {
    return (name || "").trim().split(/\s+/)[0] || "";
}


/* ==========================================================================
   Erros do Firestore em português, com a causa e como resolver
   ========================================================================== */
function fsMessage(err, fallback) {
    const code = String(err?.code || "").replace(/^firestore\//, "");
    const msg = String(err?.message || "");
    console.error(`[Oráculo] Firestore (${code || "sem código"}):`, err);
    if (code === "permission-denied" || /insufficient permissions/i.test(msg))
        return "Firestore recusou o acesso (permission-denied). Publique as regras do arquivo firestore.rules em Firebase > Firestore Database > Regras.";
    if (code === "failed-precondition" && /index/i.test(msg))
        return "O Firestore pede um índice. Abra o console do navegador (F12) e clique no link do erro para criá-lo.";
    if (code === "not-found" || /database .* does not exist/i.test(msg))
        return "O banco Firestore não existe neste projeto. Crie em Firebase > Firestore Database > Criar banco de dados.";
    if (code === "unauthenticated")
        return "Sua sessão expirou. Saia e entre de novo.";
    if (code === "unavailable")
        return "Sem conexão com o Firestore. Verifique a internet.";
    if (code === "invalid-argument")
        return `Dado inválido enviado ao Firestore: ${msg.slice(0, 140)}`;
    return `${fallback}${code ? ` (código: ${code})` : ""}`;
}

/* ==========================================================================
   Login (Firebase Auth)
   ========================================================================== */
function initAuth() {
    const ops = fb();
    if (!ops || !window.auth) return false;

    ops.onAuthStateChanged(window.auth, async (user) => {
        if (user) await onLogin(user);
        else onLogout();
    });

    if (ops.getRedirectResult) {
        ops.getRedirectResult(window.auth).catch((err) => console.warn("[Oráculo] Redirect:", err));
    }
    return true;
}

async function login() {
    const ops = fb();
    if (!ops) return showToast("O login ainda está carregando. Tente em instantes.", "warning");
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    try {
        if (standalone && ops.signInWithRedirect) {
            await ops.signInWithRedirect(window.auth, window.provider);
        } else {
            await ops.signInWithPopup(window.auth, window.provider);
        }
    } catch (err) {
        const code = err?.code || "";
        if ((code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") && ops.signInWithRedirect) {
            return ops.signInWithRedirect(window.auth, window.provider);
        }
        if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
        console.error(err);
        showToast("Não foi possível entrar. Tente novamente.", "error");
    }
}

async function logout() {
    const ops = fb();
    if (!ops) return;
    if (!confirm("Sair da sua conta? Seus itens continuam salvos na nuvem.")) return;
    await ops.signOut(window.auth);
    showToast("Até a próxima aventura!", "info");
}

async function onLogin(user) {
    state.user = user;
    const ops = fb();
    $("#loginBtn").style.display = "none";
    $("#userInfo").style.display = "flex";
    $("#userName").textContent = firstName(user.displayName) || "Explorador";

    try {
        // Perfil (preferências e ocultados), mesclando com o que havia no aparelho
        const snap = await ops.getDoc(ops.doc(window.db, "users", user.uid));
        const remote = snap.exists() ? snap.data() : {};
        const localPrefs = readLS(LS_KEYS.prefs, {});
        state.prefs = {
            movie: [...new Set([...(remote.prefs?.movie || []), ...(localPrefs.movie || [])])],
            game: [...new Set([...(remote.prefs?.game || []), ...(localPrefs.game || [])])],
            book: [...new Set([...(remote.prefs?.book || []), ...(localPrefs.book || [])])]
        };
        state.ignored = new Set([...(remote.ignored || []), ...readLS(LS_KEYS.ignored, [])]);

        // Itens da nuvem
        const qs = await ops.getDocs(ops.query(ops.collection(window.db, "quests"), ops.where("uid", "==", user.uid)));
        const remoteItems = qs.docs.map((d) => ({ ...d.data(), id: d.id }));

        // Migra o que foi salvo antes do login
        const localItems = readLS(LS_KEYS.items, []);
        const remoteKeys = new Set(remoteItems.map((i) => i.key));
        let migrated = 0;
        for (const it of localItems) {
            if (remoteKeys.has(it.key)) continue;
            const { id, ...data } = it;
            const payload = { ...data, uid: user.uid, userName: firstName(user.displayName) || "Explorador", userPhoto: user.photoURL || "" };
            const ref = await ops.addDoc(ops.collection(window.db, "quests"), payload);
            remoteItems.push({ ...payload, id: ref.id });
            migrated++;
        }
        if (localItems.length) writeLS(LS_KEYS.items, []);

        state.items = remoteItems.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        await persistIgnoredAndPrefs();

        showToast(`Bem-vindo(a), ${firstName(user.displayName) || "explorador(a)"}!${migrated ? ` ${migrated} item(ns) do aparelho foram para a nuvem.` : ""}`, "success");
    } catch (err) {
        showToast(fsMessage(err, "Entrei, mas não consegui carregar seus dados da nuvem."), "error", 9000);
    }

    afterItemsChanged(false);
    if (isViewVisible("community")) loadCommunity(true);
}

function onLogout() {
    const wasLogged = !!state.user;
    state.user = null;
    $("#loginBtn").style.display = "";
    $("#userInfo").style.display = "none";
    if (wasLogged) {
        // Ao sair, o aparelho volta a mostrar só os dados locais
        loadLocalData();
    }
    afterItemsChanged(false);
}

/* ==========================================================================
   Navegação entre abas
   ========================================================================== */
const VIEWS = ["oracle", "grimoire", "community"];

function isViewVisible(view) {
    const el = document.getElementById(`view-${view}`);
    return !!el && el.style.display !== "none";
}

function switchView(view) {
    if (!VIEWS.includes(view)) return;
    VIEWS.forEach((v) => {
        const sec = document.getElementById(`view-${v}`);
        const tab = document.getElementById(`tab-${v}`);
        const on = v === view;
        if (sec) {
            sec.style.display = on ? "block" : "none";
            sec.classList.toggle("active", on);
        }
        tab?.classList.toggle("active", on);
    });
    if (view === "grimoire") renderGrimoire();
    if (view === "community") loadCommunity(false);
}

/* ==========================================================================
   Grimório
   ========================================================================== */
function filterGrimoireStatus(status, el) {
    state.grimoireStatus = status;
    setActiveIn($(".status-pills"), el);
    renderGrimoire();
}

function ratingOptions(current) {
    const labels = ["☆ Sua nota", "★", "★★", "★★★", "★★★★", "★★★★★"];
    return labels.map((l, i) => `<option value="${i}" ${Number(current) === i ? "selected" : ""}>${l}</option>`).join("");
}

function grimoireCardHtml(item) {
    const done = item.status === "Finalizado";
    const m = MEDIA[item.mediaType] || MEDIA.movie;
    return `
        <article class="card" data-id="${esc(item.id)}">
            <div class="card-image-container" data-act="details" aria-label="Detalhes de ${esc(item.title)}">
                <img src="${esc(safeUrl(item.image) || POSTER_PLACEHOLDER)}" alt="Pôster de ${esc(item.title)}" loading="lazy">
                <button type="button" class="status-badge ${done ? "status-done" : ""}" data-act="status"
                    title="Alternar status">${done ? "🏆 Concluído" : "⏳ Na Fila"}</button>
            </div>
            <div class="card-body">
                <h3>${esc(item.title)}</h3>
                <small class="text-muted">${esc(m.icon)} ${esc(m.label)}${item.year ? ` · ${esc(item.year)}` : ""}${item.duo ? " · 💞" : ""}</small>
                <select class="rating-stars" data-act="rating" aria-label="Sua nota para ${esc(item.title)}">${ratingOptions(item.rating || 0)}</select>
                <textarea class="review-area" data-act="review" maxlength="500" placeholder="Uma resenha curtinha…" aria-label="Resenha de ${esc(item.title)}">${esc(item.review || "")}</textarea>
                <div class="card-actions">
                    <button type="button" class="btn-share" data-act="share" aria-label="Compartilhar" title="Compartilhar"><i class="fa-solid fa-share-nodes"></i></button>
                    <button type="button" class="btn-trash" data-act="delete" aria-label="Remover" title="Remover"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
        </article>`;
}

function renderGrimoire() {
    const list = $("#grimoireList");
    if (!list) return;
    const cat = $("#grimoireCategory")?.value || "all";
    const term = ($("#localSearch")?.value || "").trim().toLowerCase();

    const items = state.items
        .filter((i) => state.grimoireStatus === "all" || (state.grimoireStatus === "Finalizado" ? i.status === "Finalizado" : i.status !== "Finalizado"))
        .filter((i) => cat === "all" || i.category === cat)
        .filter((i) => !term || i.title.toLowerCase().includes(term));

    if (!state.items.length) {
        list.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-hat-wizard" aria-hidden="true"></i>
                <h3>Seu Grimório está vazio</h3>
                <p>Aceite uma profecia do Oráculo e ela aparece aqui.</p>
                <button type="button" class="btn-invoke compact" style="margin-top:12px" onclick="switchView('oracle')">
                    <i class="fa-solid fa-wand-sparkles"></i> Consultar o Oráculo
                </button>
            </div>`;
        return;
    }
    if (!items.length) {
        list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><p>Nada encontrado com esses filtros.</p></div>`;
        return;
    }
    list.innerHTML = items.map(grimoireCardHtml).join("");
}

const reviewTimers = new Map();

function setupGrimoireEvents() {
    const list = $("#grimoireList");
    if (!list) return;

    list.addEventListener("click", async (e) => {
        const actEl = e.target.closest("[data-act]");
        const card = e.target.closest(".card");
        if (!actEl || !card) return;
        const item = state.items.find((i) => i.id === card.dataset.id);
        if (!item) return;
        const act = actEl.dataset.act;

        if (act === "status") {
            e.stopPropagation();
            const done = item.status !== "Finalizado";
            try {
                await updateItem(item.id, { status: done ? "Finalizado" : "pending" });
                renderGrimoire();
                if (done) { celebrate(); showToast(`“${item.title}” concluído! 🏆`, "success"); }
            } catch (err) { showToast(fsMessage(err, "Não consegui atualizar o status."), "error", 9000); }
        } else if (act === "details") {
            openDetails(item);
        } else if (act === "share") {
            shareItem(item);
        } else if (act === "delete") {
            if (!confirm(`Remover “${item.title}” do Grimório?`)) return;
            try { await removeItem(item.id); showToast("Removido do Grimório.", "info"); }
            catch (err) { showToast(fsMessage(err, "Não consegui remover agora."), "error", 9000); }
        }
    });

    list.addEventListener("change", async (e) => {
        if (e.target.dataset.act !== "rating") return;
        const id = e.target.closest(".card")?.dataset.id;
        try { await updateItem(id, { rating: Number(e.target.value) }); showToast("Nota salva ⭐", "success", 1600); }
        catch (err) { showToast(fsMessage(err, "Não consegui salvar a nota."), "error", 9000); }
    });

    const saveReview = async (textarea) => {
        const id = textarea.closest(".card")?.dataset.id;
        const item = state.items.find((i) => i.id === id);
        const value = textarea.value.trim().slice(0, 500);
        if (!item || item.review === value) return;
        try { await updateItem(id, { review: value }); }
        catch (err) { showToast(fsMessage(err, "Não consegui salvar a resenha."), "error", 9000); }
    };
    list.addEventListener("input", (e) => {
        if (e.target.dataset.act !== "review") return;
        clearTimeout(reviewTimers.get(e.target));
        reviewTimers.set(e.target, setTimeout(() => saveReview(e.target), 900));
    });
    list.addEventListener("focusout", (e) => {
        if (e.target.dataset.act !== "review") return;
        clearTimeout(reviewTimers.get(e.target));
        saveReview(e.target);
    });
}

async function shareItem(item) {
    const m = MEDIA[item.mediaType] || MEDIA.movie;
    const text = `${m.icon} O Oráculo me indicou: ${item.title}${item.year ? ` (${item.year})` : ""}${item.rating ? ` — minha nota: ${"★".repeat(item.rating)}` : ""}`;
    const url = location.origin + location.pathname;
    try {
        if (navigator.share) {
            await navigator.share({ title: item.title, text, url });
        } else {
            await navigator.clipboard.writeText(`${text}\n${url}`);
            showToast("Copiado! É só colar onde quiser.", "success");
        }
    } catch (err) {
        if (err?.name !== "AbortError") showToast("Não consegui compartilhar.", "error");
    }
}

/* ==========================================================================
   Modal de detalhes
   ========================================================================== */
async function openDetails(item, { readonly = false } = {}) {
    const m = MEDIA[item.mediaType] || MEDIA.movie;
    const modal = $("#detailsModal");
    const bg = safeUrl(item.backdrop || item.image);
    $("#cineBackground").style.backgroundImage = bg ? `url("${bg.replace(/"/g, "%22")}")` : "none";
    const img = $("#cineImage");
    img.src = safeUrl(item.image) || POSTER_PLACEHOLDER;
    img.alt = `Pôster de ${item.title}`;
    img.onerror = () => { img.onerror = null; img.src = POSTER_PLACEHOLDER; };
    $("#cineCategory").textContent = `${m.icon} ${m.label}`;
    $("#cineTitle").textContent = item.title;
    $("#cineDate").textContent = item.year || "";
    $("#cineStatus").textContent = readonly
        ? (item.userName ? `Salvo por ${item.userName}` : "")
        : item.status === "Finalizado" ? "🏆 Concluído" : "⏳ Na Fila";
    $("#cineOverview").textContent = item.overview || "Sem sinopse salva.";
    $("#cineProviders").innerHTML = "";

    const del = $("#btnDeleteDetail");
    del.style.display = readonly ? "none" : "";
    del.onclick = async () => {
        if (!confirm(`Remover “${item.title}” do Grimório?`)) return;
        try {
            await removeItem(item.id);
            closeDetails();
            showToast("Removido do Grimório.", "info");
        } catch (err) { showToast(fsMessage(err, "Não consegui remover agora."), "error", 9000); }
    };

    modal.style.display = "flex";

    // Onde assistir / onde comprar (consultado na hora, com links clicáveis)
    const stillOpen = () => modal.style.display !== "none" && $("#cineTitle").textContent === item.title;
    try {
        if ((item.mediaType === "movie" || item.mediaType === "tv") && keyIsSet(CONFIG.TMDB_KEY) && item.apiId) {
            const data = await tmdb(`/${item.mediaType}/${item.apiId}/watch/providers`);
            const where = tmdbProviderLinks(data.results?.[CONFIG.REGION], item.title);
            if (stillOpen()) {
                $("#cineProviders").innerHTML = providersInnerHtml(where.list, { note: where.note || "Sem streaming no Brasil no momento", noteUrl: where.noteUrl });
            }
        } else if (item.mediaType === "game" && keyIsSet(CONFIG.RAWG_KEY) && item.apiId) {
            const detail = await rawg(`/games/${item.apiId}`);
            const stores = await rawgStoreLinks(item.apiId, detail.stores);
            if (stillOpen()) $("#cineProviders").innerHTML = providersInnerHtml(stores);
        } else if (item.mediaType === "book" && item.apiId) {
            const url = `https://books.google.com/books?id=${encodeURIComponent(item.apiId)}`;
            if (stillOpen()) $("#cineProviders").innerHTML = providersInnerHtml([{ name: "Ver no Google Books", url }]);
        }
    } catch (_) { /* opcional */ }
}

function closeDetails() {
    $("#detailsModal").style.display = "none";
}

/* ==========================================================================
   Perfil, preferências e conquistas
   ========================================================================== */
function getStats() {
    const items = state.items;
    return {
        total: items.length,
        done: items.filter((i) => i.status === "Finalizado").length,
        types: new Set(items.map((i) => (i.mediaType === "tv" ? "tv" : i.mediaType))).size,
        rated: items.filter((i) => i.rating > 0).length,
        duo: items.filter((i) => i.duo).length
    };
}

function levelTitle(done) {
    return LEVELS.filter((l) => done >= l.min).pop().title;
}

function updateCounters() {
    const s = getStats();
    $("#savedCountBadge").textContent = s.total;
    $("#totalSavedStat").textContent = `${s.total} salvo${s.total === 1 ? "" : "s"}`;
    $("#totalCompleted").textContent = `${s.done} concluído${s.done === 1 ? "" : "s"}`;
    $("#ignoredCountText").textContent = state.ignored.size;
    $("#profileLevelTitle").textContent = levelTitle(s.done);
}

function checkAchievements(announce) {
    const s = getStats();
    const unlocked = ACHIEVEMENTS.filter((a) => a.test(s)).map((a) => a.id);
    const known = new Set(readLS(LS_KEYS.achievements, []));
    const fresh = unlocked.filter((id) => !known.has(id));
    if (fresh.length) {
        writeLS(LS_KEYS.achievements, [...new Set([...known, ...unlocked])]);
        if (announce) {
            fresh.forEach((id, i) => {
                const a = ACHIEVEMENTS.find((x) => x.id === id);
                setTimeout(() => showToast(`Conquista desbloqueada: ${a.title}! 🏅`, "success", 4000), 700 + i * 600);
            });
        }
    }
}

function renderAchievements() {
    const s = getStats();
    $("#achievementsGrid").innerHTML = ACHIEVEMENTS.map((a) => {
        const on = a.test(s);
        return `<div class="achievement-badge ${on ? "unlocked" : ""}" title="${esc(a.desc)}">
                    <i class="fa-solid ${a.icon}" aria-hidden="true"></i>
                    <span class="ach-title">${esc(a.title)}</span>
                    <span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${on ? "desbloqueada" : "bloqueada"}: ${esc(a.desc)}</span>
                </div>`;
    }).join("");
}

function renderGenreTags(containerId, list, selected) {
    const sel = new Set(selected.map(String));
    $(`#${containerId}`).innerHTML = list.map((g) =>
        `<button type="button" class="genre-tag ${sel.has(String(g.id)) ? "selected" : ""}" data-genre="${esc(g.id)}" aria-pressed="${sel.has(String(g.id))}">${esc(g.name)}</button>`
    ).join("");
}

function openProfile() {
    const name = state.user?.displayName || "Visitante";
    $("#profileNameDisplay").textContent = name;
    updateCounters();
    renderAchievements();
    renderGenreTags("movieGenresList", MOVIE_GENRES, state.prefs.movie);
    renderGenreTags("gameGenresList", GAME_GENRES, state.prefs.game);
    renderGenreTags("bookGenresList", BOOK_SUBJECTS, state.prefs.book);
    $("#profileModal").style.display = "flex";
}

function closeProfile() {
    $("#profileModal").style.display = "none";
}

async function saveProfile() {
    const read = (id, numeric) => $$(`#${id} .genre-tag.selected`).map((t) => (numeric ? Number(t.dataset.genre) : t.dataset.genre));
    state.prefs = {
        movie: read("movieGenresList", true),
        game: read("gameGenresList", false),
        book: read("bookGenresList", false)
    };
    await persistIgnoredAndPrefs();
    showToast("Gostos salvos! O “Meu Gosto” já usa suas escolhas.", "success");
    closeProfile();
}

async function clearIgnoredItems() {
    if (!state.ignored.size) return showToast("Nenhum título oculto.", "info", 1800);
    if (!confirm(`Voltar a mostrar ${state.ignored.size} título(s) ocultado(s)?`)) return;
    state.ignored.clear();
    await persistIgnoredAndPrefs();
    updateCounters();
    showToast("Títulos ocultados liberados.", "success");
}

function exportData() {
    if (!state.items.length) return showToast("Nada para exportar ainda.", "info");
    const head = ["Título", "Tipo", "Ano", "Status", "Nota", "Resenha", "Sessão a dois", "Salvo em"];
    const rows = state.items.map((i) => [
        i.title,
        (MEDIA[i.mediaType] || MEDIA.movie).label,
        i.year || "",
        i.status === "Finalizado" ? "Concluído" : "Na fila",
        i.rating || "",
        i.review || "",
        i.duo ? "Sim" : "Não",
        i.createdAt ? new Date(i.createdAt).toLocaleDateString("pt-BR") : ""
    ]);
    const cell = (v) => {
        let s = String(v ?? "");
        if (/^[=+\-@]/.test(s)) s = "'" + s;               // evita fórmulas no Excel
        return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `grimorio-oraculo-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast("CSV exportado (abre direto no Excel).", "success");
}

/* ==========================================================================
   Comunidade
   ========================================================================== */
async function loadCommunity(force) {
    const list = $("#communityList");
    if (!list) return;
    if (state.communityLoaded && !force) return renderCommunity();

    const ops = fb();
    if (!ops) {
        list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-cloud" aria-hidden="true"></i><p>A Comunidade precisa de conexão com a nuvem.</p></div>`;
        return;
    }

    list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><p>Carregando descobertas…</p></div>`;
    try {
        const qs = await ops.getDocs(ops.query(ops.collection(window.db, "quests"), ops.orderBy("createdAt", "desc"), ops.limit(90)));
        state.community = qs.docs.map((d) => ({ ...d.data(), id: d.id }));
        state.communityLoaded = true;
        renderCommunity();
    } catch (err) {
        list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><p>${esc(fsMessage(err, "Não consegui carregar a Comunidade agora."))}</p>
            <button type="button" class="btn-reroll" style="margin-top:12px;flex:none;padding:0 18px" onclick="loadCommunity(true)">Tentar de novo</button></div>`;
    }
}

function communityCardHtml(c) {
    const m = MEDIA[c.mediaType] || MEDIA.movie;
    const likes = c.likes || [];
    const liked = state.user && likes.includes(state.user.uid);
    const mine = state.user && c.uid === state.user.uid;
    const alreadyHave = isSaved(c.key);
    return `
        <article class="card" data-id="${esc(c.id)}">
            <div class="user-card-header" data-act="user" title="Ver descobertas de ${esc(c.userName || "Explorador")}">
                <img class="user-avatar-small" src="${esc(safeUrl(c.userPhoto) || POSTER_PLACEHOLDER)}" alt="" referrerpolicy="no-referrer">
                <span class="user-name-label"><strong>${esc(c.userName || "Explorador")}</strong> ${c.status === "Finalizado" ? "concluiu" : "aceitou"}</span>
            </div>
            <div class="card-image-container" data-act="reveal" aria-label="Ver ${esc(c.title)} no Oráculo">
                <img src="${esc(safeUrl(c.image) || POSTER_PLACEHOLDER)}" alt="Pôster de ${esc(c.title)}" loading="lazy">
                ${c.status === "Finalizado" ? `<span class="status-badge status-done">🏆 Concluído</span>` : ""}
            </div>
            <div class="card-body">
                <h3>${esc(c.title)}</h3>
                <small class="text-muted">${esc(m.icon)} ${esc(m.label)}${c.year ? ` · ${esc(c.year)}` : ""}${c.rating ? ` · <span style="color:#fbbf24">${"★".repeat(c.rating)}</span>` : ""}</small>
                ${c.review ? `<p class="text-muted" style="font-style:italic">“${esc(truncate(c.review, 180))}”</p>` : ""}
                <div class="card-actions">
                    <button type="button" class="btn-like ${liked ? "liked" : ""}" data-act="like" aria-pressed="${!!liked}" aria-label="Curtir">
                        <i class="fa-${liked ? "solid" : "regular"} fa-heart"></i> <span>${likes.length}</span>
                    </button>
                    ${mine || alreadyHave
                        ? `<small class="text-muted">${mine ? "Seu item" : "✓ No seu Grimório"}</small>`
                        : `<button type="button" class="btn-share" data-act="adopt" title="Adicionar ao meu Grimório" aria-label="Adicionar ao meu Grimório"><i class="fa-solid fa-bookmark"></i></button>`}
                </div>
            </div>
        </article>`;
}

function renderCommunity() {
    const list = $("#communityList");
    const banner = $("#communityBannerSlot");
    const items = state.communityUser ? state.community.filter((c) => c.uid === state.communityUser.uid) : state.community;

    banner.innerHTML = state.communityUser
        ? `<div class="user-filter-banner"><span>Mostrando descobertas de <strong>${esc(state.communityUser.name)}</strong></span>
            <button type="button" class="btn-link-danger" data-act="clear-user">Limpar filtro ✕</button></div>`
        : "";

    list.innerHTML = items.length
        ? items.map(communityCardHtml).join("")
        : `<div class="empty-state"><i class="fa-solid fa-users" aria-hidden="true"></i><p>Ainda não há descobertas por aqui. Seja o primeiro!</p></div>`;
}

function setupCommunityEvents() {
    $("#communityBannerSlot")?.addEventListener("click", (e) => {
        if (e.target.closest("[data-act='clear-user']")) {
            state.communityUser = null;
            renderCommunity();
        }
    });

    $("#communityList")?.addEventListener("click", async (e) => {
        const actEl = e.target.closest("[data-act]");
        const card = e.target.closest(".card");
        if (!actEl || !card) return;
        const c = state.community.find((x) => x.id === card.dataset.id);
        if (!c) return;

        switch (actEl.dataset.act) {
            case "user":
                state.communityUser = { uid: c.uid, name: c.userName || "Explorador" };
                renderCommunity();
                window.scrollTo({ top: 0, behavior: "smooth" });
                break;
            case "reveal":
                revealCommunityItem(c);
                break;
            case "like":
                toggleLike(c, actEl);
                break;
            case "adopt":
                adoptCommunityItem(c, actEl);
                break;
        }
    });
}

async function toggleLike(c, btn) {
    const ops = fb();
    if (!state.user || !ops) return showToast("Entre com o Google para curtir.", "info");
    const uid = state.user.uid;
    const liked = (c.likes || []).includes(uid);
    c.likes = liked ? c.likes.filter((u) => u !== uid) : [...(c.likes || []), uid];
    btn.classList.toggle("liked", !liked);
    btn.setAttribute("aria-pressed", String(!liked));
    btn.innerHTML = `<i class="fa-${!liked ? "solid" : "regular"} fa-heart"></i> <span>${c.likes.length}</span>`;
    try {
        await ops.updateDoc(ops.doc(window.db, "quests", c.id), { likes: liked ? ops.arrayRemove(uid) : ops.arrayUnion(uid) });
    } catch (err) {
        showToast(fsMessage(err, "Não consegui registrar a curtida."), "error", 9000);
    }
}

async function adoptCommunityItem(c, btn) {
    if (isSaved(c.key)) return showToast("Já está no seu Grimório.", "info");
    btn.disabled = true;
    try {
        await addItem({
            key: c.key || `${c.mediaType}:${c.apiId}`, mediaType: c.mediaType || "movie",
            category: c.category || (MEDIA[c.mediaType] || MEDIA.movie).cat, apiId: c.apiId ?? null,
            title: c.title, image: c.image || "", backdrop: c.backdrop || "", overview: c.overview || "",
            year: c.year || "", status: "pending", rating: 0, review: "", duo: false, likes: [], createdAt: Date.now()
        });
        btn.outerHTML = `<small class="text-muted">✓ No seu Grimório</small>`;
        showToast(`“${c.title}” adicionado ao seu Grimório!`, "success");
    } catch (err) {
        btn.disabled = false;
        showToast("Não consegui adicionar agora.", "error");
    }
}

async function revealCommunityItem(c, note) {
    switchView("oracle");
    if (state.busy) return;
    state.busy = true;
    const token = ++state.reqId;
    setLoading(true);
    try {
        const reveal = await Promise.all([
            buildReveal(c.mediaType, c.apiId, { fromUser: c.userName || "Comunidade", moodLabel: note || "" }),
            sleep(500)
        ]).then(([r]) => r);
        if (token === state.reqId) showReveal(reveal, { addToHistory: true, scroll: true });
    } catch (err) {
        // Sem chave/conexão: mostra com os dados salvos pela comunidade
        if (token === state.reqId) {
            showReveal({
                key: c.key, mediaType: c.mediaType, apiId: c.apiId, title: c.title,
                image: c.image, backdrop: c.backdrop, overview: c.overview || "", year: c.year,
                rating: "", extra: "", genres: [], providers: [], providerNote: "", trailer: null,
                fromUser: c.userName || "Comunidade"
            }, { addToHistory: true, scroll: true });
        }
    } finally {
        if (token === state.reqId) { state.busy = false; setLoading(false); }
    }
}

async function pickFromCommunity() {
    if (!state.communityLoaded) await loadCommunity(true);
    const pool = state.community.filter((c) => !isSaved(c.key) && !state.ignored.has(c.key) && (!state.user || c.uid !== state.user.uid));
    if (!pool.length) return showToast("Nada novo na Comunidade para sortear agora.", "info");
    // Itens mais curtidos e bem avaliados têm mais chance
    const weighted = pool.flatMap((c) => Array(1 + Math.min(5, (c.likes || []).length) + (c.rating >= 4 ? 2 : 0)).fill(c));
    revealCommunityItem(pick(weighted), "Sorteado da Comunidade");
}

/* ==========================================================================
   Eventos gerais e inicialização
   ========================================================================== */
function setupStageEvents() {
    $("#oracleStage")?.addEventListener("click", (e) => {
        const el = e.target.closest("[data-act]");
        if (!el) return;
        switch (el.dataset.act) {
            case "accept": acceptCurrent(); break;
            case "reroll": invokeOracle(); break;
            case "skip": skipCurrent(); break;
            case "trailer": toggleTrailer(el); break;
            case "clear-providers":
                state.providers.clear();
                $$(".stream-chip[data-provider].active").forEach((c) => c.classList.remove("active"));
                saveUiState();
                invokeOracle();
                break;
            case "clear-platforms":
                state.platforms.clear();
                $$(".stream-chip[data-platform].active").forEach((c) => c.classList.remove("active"));
                saveUiState();
                invokeOracle();
                break;
            case "clear-duration":
                selectDuration("any");
                invokeOracle();
                break;
            case "open-profile": openProfile(); break;
        }
    });

    $("#sessionHistoryTrack")?.addEventListener("click", (e) => {
        const card = e.target.closest(".history-mini-card");
        if (!card) return;
        const r = state.history.find((h) => h.key === card.dataset.key);
        if (r) showReveal(r, { scroll: true });
    });

    // Perfil: alternar gêneros
    $("#profileModal")?.addEventListener("click", (e) => {
        const tag = e.target.closest(".genre-tag");
        if (!tag) return;
        tag.classList.toggle("selected");
        tag.setAttribute("aria-pressed", String(tag.classList.contains("selected")));
    });

    $("#loginBtn")?.addEventListener("click", login);
    $("#logoutBtn")?.addEventListener("click", logout);
}

function init() {
    loadLocalData();
    setupStageEvents();
    setupGrimoireEvents();
    setupCommunityEvents();
    restoreUiState();
    updateCounters();
    checkAchievements(false);

    if (!keyIsSet(CONFIG.TMDB_KEY) || !keyIsSet(CONFIG.RAWG_KEY)) {
        console.warn("[Oráculo] Configure TMDB_KEY e RAWG_KEY no topo do script.js.");
    }

    if (!initAuth()) {
        // O SDK do Firebase ainda não carregou (ou falhou): tenta quando ficar pronto
        window.addEventListener("firebase-ready", initAuth, { once: true });
    }
}

init();
