/* =====================================================
   GUIDE IA : fenêtre de discussion flottante
   -----------------------------------------------------
   Ce fichier contient tout : style, fenêtre (iframe vers
   chatbot.html) et comportement. Dans chaque page, il suffit :
   1) du bouton  <button id="aiFab" class="ai-fab"> ... </button>
   2) de ce script : <script src="../assets/js/ai-widget.js"></script>
   Le fichier chatbot.html doit être dans le même dossier que la page.
===================================================== */
(function () {
    "use strict";

    const CHATBOT_PAGE = "chatbot.html";

    /* ---------- Style ---------- */
    const css = `
        .ai-fab {
            position: fixed;
            right: 24px;
            bottom: 24px;
            z-index: 1500;
            display: inline-flex;
            align-items: center;
            gap: 10px;
            padding: 8px 20px 8px 8px;
            font: inherit;
            font-size: 15px;
            font-weight: 600;
            color: var(--cream-light);
            background: var(--sage-dark);
            border: 1px solid var(--gold);
            border-radius: 999px;
            box-shadow: 0 12px 32px rgba(47, 59, 48, .35);
            cursor: pointer;
            transition: transform .25s ease, background .25s ease, opacity .2s ease;
        }
        .ai-fab:hover { background: var(--sage); transform: translateY(-3px); }
        .ai-fab-icon {
            width: 42px;
            height: 42px;
            display: grid;
            place-items: center;
            color: var(--sage-dark);
            background: var(--gold-light);
            border-radius: 50%;
        }
        .ai-fab-icon svg { width: 22px; height: 22px; }
        body.ai-open .ai-fab { opacity: 0; pointer-events: none; }

        .ai-overlay {
            position: fixed;
            inset: 0;
            z-index: 2000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 2.5vh 2.5vw;
            background: rgba(41, 45, 40, .55);
            -webkit-backdrop-filter: blur(4px);
            backdrop-filter: blur(4px);
            opacity: 0;
            visibility: hidden;
            transition: opacity .25s ease, visibility .25s ease;
        }
        .ai-overlay.is-open { opacity: 1; visibility: visible; }
        .ai-panel {
            width: min(1000px, 100%);
            height: 100%;
            overflow: hidden;
            background: var(--cream-light);
            border-radius: 24px;
            box-shadow: 0 30px 80px rgba(0, 0, 0, .4);
            transform: translateY(24px) scale(.98);
            transition: transform .3s ease;
        }
        .ai-overlay.is-open .ai-panel { transform: none; }
        .ai-panel iframe { display: block; width: 100%; height: 100%; border: 0; }
        body.ai-open { overflow: hidden; }

        @media (max-width: 640px) {
            .ai-fab { right: 16px; bottom: 16px; padding: 6px; }
            .ai-fab-label { display: none; }
            .ai-overlay { padding: 0; }
            .ai-panel { border-radius: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
            .ai-overlay, .ai-panel, .ai-fab { transition: none; }
        }
    `;

    function init() {
        const fab = document.getElementById("aiFab");
        if (!fab) return; // pas de bouton dans cette page : rien à faire

        /* ---------- Injection du style et de la fenêtre ---------- */
        const style = document.createElement("style");
        style.textContent = css;
        document.head.appendChild(style);

        const overlay = document.createElement("div");
        overlay.className = "ai-overlay";
        overlay.id = "aiOverlay";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", "Guide IA HUMANITY 360");
        overlay.innerHTML =
            '<div class="ai-panel">' +
            '<iframe title="Discussion avec le guide IA"></iframe>' +
            "</div>";
        document.body.appendChild(overlay);

        const frame = overlay.querySelector("iframe");

        /* ---------- Ouverture / fermeture ---------- */
        function openChat() {
            // La page chatbot n'est chargée qu'à la première ouverture
            if (!frame.getAttribute("src")) frame.setAttribute("src", CHATBOT_PAGE);
            overlay.classList.add("is-open");
            document.body.classList.add("ai-open");
            setTimeout(() => {
                frame.focus();
                if (frame.contentWindow) {
                    frame.contentWindow.postMessage({ type: "ai-chat:focus" }, "*");
                }
            }, 300);
        }

        function closeChat(keepFocus) {
            overlay.classList.remove("is-open");
            document.body.classList.remove("ai-open");
            if (!keepFocus) fab.focus({ preventScroll: true });
        }

        // Ferme le chat puis amène l'utilisateur à la destination choisie
        function goTo(href) {
            closeChat(true);

            let url;
            try { url = new URL(href, window.location.href); } catch (err) { return; }
            if (url.origin !== window.location.origin) return;

            const sameDocument = url.pathname === window.location.pathname && url.hash;
            const target = sameDocument ? document.getElementById(url.hash.slice(1)) : null;

            if (target) {
                target.scrollIntoView({ behavior: "smooth" });
                history.pushState(null, "", url.hash);
            } else {
                window.location.href = url.href;
            }
        }

        fab.setAttribute("aria-haspopup", "dialog");
        fab.setAttribute("aria-controls", "aiOverlay");
        fab.addEventListener("click", openChat);

        // Clic à l'extérieur de la fenêtre (sur le fond) : fermeture
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) closeChat();
        });

        // Échap sur la page principale
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && overlay.classList.contains("is-open")) closeChat();
        });

        // Messages envoyés par chatbot.html (bouton fermer, touche Échap, liens)
        window.addEventListener("message", (e) => {
            if (e.source !== frame.contentWindow || !e.data) return;
            if (e.data.type === "ai-chat:close") closeChat();
            if (e.data.type === "ai-chat:navigate" && typeof e.data.href === "string") goTo(e.data.href);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
