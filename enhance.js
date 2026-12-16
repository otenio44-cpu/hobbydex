/* ==========================================================================
   QuestLog | O Oráculo — Melhorias de experiência (enhance.js)
   Carregado DEPOIS do script.js. Não altera a lógica do app: apenas adiciona
   acessibilidade, atalhos de teclado, navegação por #hash / botão voltar,
   aviso de offline e registro/atualização do Service Worker.
   ========================================================================== */
(() => {
    "use strict";

    const VIEWS = ["oracle", "grimoire", "community"];
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    /* ------------------------------------------------------------------
       Toast simples (usado só quando o script.js não expõe um showToast)
       ------------------------------------------------------------------ */
    function toast(message, type = "info", ms = 3500) {
        if (typeof window.showToast === "function") {
            try { window.showToast(message, type); return; } catch (_) { /* usa o fallback */ }
        }
        const box = $("#toast-container");
        if (!box) return;
        const el = document.createElement("div");
        el.className = `toast ${type}`;
        el.textContent = message;
        box.appendChild(el);
        setTimeout(() => {
            el.classList.add("leaving");
            el.addEventListener("animationend", () => el.remove(), { once: true });
            setTimeout(() => el.remove(), 400);
        }, ms);
    }

    /* ------------------------------------------------------------------
       1. Estados ARIA sincronizados com a classe .active
          (leitores de tela passam a anunciar o que está selecionado)
       ------------------------------------------------------------------ */
    const TOGGLE_SELECTOR = ".media-btn, .filter-chip, .stream-chip, .mode-switch-btn, .status-pill, .genre-tag";

    function syncAria(el) {
        if (el.matches(".nav-pill")) {
            if (el.classList.contains("active")) el.setAttribute("aria-current", "page");
            else el.removeAttribute("aria-current");
            return;
        }
        if (el.matches(TOGGLE_SELECTOR)) {
            const on = el.classList.contains("active") || el.classList.contains("selected");
            el.setAttribute("aria-pressed", on ? "true" : "false");
        }
    }
    $$(`${TOGGLE_SELECTOR}, .nav-pill`).forEach(syncAria);

    new MutationObserver((mutations) => {
        for (const m of mutations) {
            if (m.type === "attributes" && m.target.nodeType === 1) {
                syncAria(m.target);
            } else if (m.type === "childList") {
                m.addedNodes.forEach((n) => {
                    if (n.nodeType !== 1) return;
                    if (n.matches(`${TOGGLE_SELECTOR}, .nav-pill`)) syncAria(n);
                    n.querySelectorAll?.(TOGGLE_SELECTOR).forEach(syncAria);
                    enhanceNewContent(n);
                });
            }
        }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });

    /* Imagens geradas dinamicamente: carregamento preguiçoso + fallback */
    function enhanceNewContent(root) {
        const imgs = root.tagName === "IMG" ? [root] : Array.from(root.querySelectorAll?.("img") || []);
        imgs.forEach((img) => {
            if (img.dataset.enhanced) return;
            img.dataset.enhanced = "1";
            const isHero = img.closest(".reveal-poster-wrap, .cine-poster");
            if (!img.hasAttribute("loading") && !isHero) img.loading = "lazy";
            if (!img.hasAttribute("decoding")) img.decoding = "async";
            if (!img.alt) img.alt = "";
            img.addEventListener("error", () => {
                if (img.dataset.fallback) return;
                img.dataset.fallback = "1";
                img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a1f2c"/><stop offset="1" stop-color="#283040"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><text x="100" y="160" font-size="44" text-anchor="middle">🔮</text></svg>'
                );
            });
        });
        // Cards do histórico clicáveis por teclado
        const minis = root.matches?.(".history-mini-card") ? [root] : Array.from(root.querySelectorAll?.(".history-mini-card, .card-image-container, .user-card-header") || []);
        minis.forEach(makeKeyboardClickable);
    }

    function makeKeyboardClickable(el) {
        if (el.tagName === "BUTTON" || el.tagName === "A" || el.hasAttribute("tabindex")) return;
        el.setAttribute("tabindex", "0");
        el.setAttribute("role", "button");
    }

    // Enter/Espaço ativam elementos com role="button" que não são <button>
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const el = e.target;
        if (el instanceof HTMLElement && el.getAttribute("role") === "button" && el.tagName !== "BUTTON") {
            e.preventDefault();
            el.click();
        }
    });

    enhanceNewContent(document.body);

    /* ------------------------------------------------------------------
       2. Modais: Esc fecha, clique no fundo fecha, trava a rolagem,
          devolve o foco para onde estava
       ------------------------------------------------------------------ */
    const MODALS = [
        { id: "profileModal", close: () => window.closeProfile?.() },
        { id: "detailsModal", close: () => window.closeDetails?.() }
    ];
    let lastFocus = null;

    const isOpen = (el) => el && el.style.display !== "none" && getComputedStyle(el).display !== "none";
    const openModal = () => MODALS.map((m) => ({ ...m, el: document.getElementById(m.id) })).find((m) => isOpen(m.el));

    function hideModalFallback(m) {
        if (m.el) m.el.style.display = "none";
    }

    MODALS.forEach((m) => {
        const el = document.getElementById(m.id);
        if (!el) return;

        el.addEventListener("click", (e) => {
            if (e.target !== el) return;
            m.close();
            if (isOpen(el)) hideModalFallback({ el });
        });

        let wasOpen = isOpen(el);
        new MutationObserver(() => {
            const nowOpen = isOpen(el);
            if (nowOpen === wasOpen) return;
            wasOpen = nowOpen;
            if (nowOpen) {
                lastFocus = document.activeElement;
                document.body.classList.add("modal-open");
                requestAnimationFrame(() => el.querySelector(".close-modal")?.focus({ preventScroll: true }));
            } else {
                if (!openModal()) document.body.classList.remove("modal-open");
                if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
            }
        }).observe(el, { attributes: true, attributeFilter: ["style", "class"] });
    });

    document.addEventListener("keydown", (e) => {
        const m = openModal();
        if (!m) return;

        if (e.key === "Escape") {
            e.preventDefault();
            m.close();
            if (isOpen(m.el)) hideModalFallback(m);
            return;
        }

        // Mantém o Tab dentro do modal aberto
        if (e.key === "Tab") {
            const focusables = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', m.el)
                .filter((x) => !x.disabled && x.offsetParent !== null);
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    /* ------------------------------------------------------------------
       3. Navegação por #hash: atalhos do app instalado, links diretos
          e botão "voltar" do Android funcionando entre as abas
       ------------------------------------------------------------------ */
    const originalSwitch = typeof window.switchView === "function" ? window.switchView : null;
    let syncingFromHash = false;

    if (originalSwitch) {
        window.switchView = function (view, ...rest) {
            const result = originalSwitch.call(this, view, ...rest);
            if (!syncingFromHash && VIEWS.includes(view)) {
                const target = view === "oracle" ? location.pathname + location.search : `#${view}`;
                if (("#" + view) !== location.hash && !(view === "oracle" && !location.hash)) {
                    history.pushState({ view }, "", target);
                }
            }
            window.scrollTo({ top: 0, behavior: "smooth" });
            return result;
        };
    }

    function applyHash() {
        const view = (location.hash || "").replace("#", "") || "oracle";
        if (!VIEWS.includes(view) || !originalSwitch) return;
        const m = openModal();
        if (m) { m.close(); if (isOpen(m.el)) hideModalFallback(m); }
        syncingFromHash = true;
        try { window.switchView(view); } finally { syncingFromHash = false; }
    }
    window.addEventListener("popstate", applyHash);
    if (location.hash && VIEWS.includes(location.hash.slice(1))) applyHash();

    // Marca/logo acessível por teclado
    const brand = $(".brand");
    brand?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); brand.click(); }
    });

    /* ------------------------------------------------------------------
       4. Atalhos de teclado (apenas na aba Oráculo, fora de campos de texto)
          Enter / O → consultar · S → surpreenda-me · / → buscar nos salvos
       ------------------------------------------------------------------ */
    document.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || openModal()) return;
        const t = e.target;
        if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (t instanceof HTMLElement && (t.tagName === "BUTTON" || t.getAttribute("role") === "button") && e.key === "Enter") return;

        const oracleVisible = isOpen($("#view-oracle"));
        const key = e.key.toLowerCase();

        if (oracleVisible && (key === "o" || e.key === "Enter")) {
            const btn = $("#btnInvoke");
            if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
        } else if (oracleVisible && key === "s") {
            e.preventDefault();
            $(".btn-surprise")?.click();
        } else if (e.key === "/" && isOpen($("#view-grimoire"))) {
            e.preventDefault();
            $("#localSearch")?.focus();
        }
    });

    /* ------------------------------------------------------------------
       5. Palco do Oráculo: aria-busy durante o carregamento e rolagem
          suave até o resultado no celular
       ------------------------------------------------------------------ */
    const stage = $("#oracleStage");
    if (stage) {
        new MutationObserver(() => {
            const loading = !!stage.querySelector(".oracle-loading-state, .crystal-orb.spinning");
            stage.setAttribute("aria-busy", loading ? "true" : "false");
            const card = stage.querySelector(".oracle-reveal-card");
            if (card && !card.dataset.scrolled) {
                card.dataset.scrolled = "1";
                const rect = stage.getBoundingClientRect();
                if (rect.top > window.innerHeight * 0.6 || rect.top < 0) {
                    stage.scrollIntoView({ behavior: "smooth", block: "start" });
                }
            }
        }).observe(stage, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    // Pequena animação no contador de salvos quando ele muda
    const badge = $("#savedCountBadge");
    if (badge) {
        let prev = badge.textContent;
        new MutationObserver(() => {
            if (badge.textContent === prev) return;
            prev = badge.textContent;
            badge.classList.remove("bump");
            void badge.offsetWidth;
            badge.classList.add("bump");
        }).observe(badge, { childList: true, characterData: true, subtree: true });
    }

    /* ------------------------------------------------------------------
       6. Aviso de offline / online
       ------------------------------------------------------------------ */
    const offlineBanner = $("#offline-banner");
    function updateOnline(showToast) {
        const online = navigator.onLine;
        if (offlineBanner) offlineBanner.hidden = online;
        if (showToast) toast(online ? "Conexão restabelecida ✨" : "Sem conexão com a internet", online ? "success" : "warning");
    }
    window.addEventListener("online", () => updateOnline(true));
    window.addEventListener("offline", () => updateOnline(true));
    updateOnline(false);

    /* ------------------------------------------------------------------
       7. Service Worker: registra (se o script.js ainda não registrou)
          e avisa quando houver versão nova
       ------------------------------------------------------------------ */
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
        window.addEventListener("load", async () => {
            try {
                const reg = (await navigator.serviceWorker.getRegistration()) ||
                    (await navigator.serviceWorker.register("./sw.js", { scope: "./" }));

                const promptUpdate = (worker) => {
                    if (!worker || !navigator.serviceWorker.controller) return;
                    toast("Nova versão do Oráculo disponível — atualizando…", "success", 2500);
                    worker.postMessage("SKIP_WAITING");
                };
                if (reg.waiting) promptUpdate(reg.waiting);
                reg.addEventListener("updatefound", () => {
                    const w = reg.installing;
                    w?.addEventListener("statechange", () => {
                        if (w.state === "installed") promptUpdate(w);
                    });
                });

                // Recarrega uma única vez quando a nova versão assumir
                let reloaded = false;
                const hadController = !!navigator.serviceWorker.controller;
                navigator.serviceWorker.addEventListener("controllerchange", () => {
                    if (!hadController || reloaded) return;
                    reloaded = true;
                    setTimeout(() => location.reload(), 600);
                });

                // Verifica atualizações quando o app volta para a tela
                document.addEventListener("visibilitychange", () => {
                    if (document.visibilityState === "visible") reg.update().catch(() => {});
                });
            } catch (err) {
                console.warn("[Oráculo] Service Worker não registrado:", err);
            }
        });
    }

    /* ------------------------------------------------------------------
       8. Instalação do app: se o script.js não tratar o botão, tratamos aqui
       ------------------------------------------------------------------ */
    const installBtn = $("#installAppBtn");
    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        if (installBtn && !window.matchMedia("(display-mode: standalone)").matches) {
            installBtn.style.display = "";
        }
    });
    installBtn?.addEventListener("click", async () => {
        if (!deferredPrompt) return; // o script.js pode já ter cuidado disso
        let outcome;
        try {
            deferredPrompt.prompt();
            ({ outcome } = await deferredPrompt.userChoice);
        } catch (_) { /* o script.js já abriu o prompt */ }
        if (outcome === "accepted") toast("App instalado! 🔮", "success");
        deferredPrompt = null;
        installBtn.style.display = "none";
    });
    window.addEventListener("appinstalled", () => {
        if (installBtn) installBtn.style.display = "none";
    });
})();
