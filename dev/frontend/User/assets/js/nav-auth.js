// assets/js/nav-auth.js
(function () {
    const API = (window.H360 && window.H360.API) || "http://localhost:3000";

    function getSession() {
        try { return JSON.parse(localStorage.getItem("user")); }
        catch { return null; }
    }

    function logout() {
        localStorage.removeItem("user");
        window.location.href = "auth.html";
    }

    function render() {
        const container = document.getElementById("navActions");
        if (!container) return;

        const session = getSession();

        if (session && session.id) {
            container.innerHTML = `
                <a href="profile.html" class="nav-profile" title="Mon profil" aria-label="Mon profil">
                    <span class="nav-avatar nav-avatar--icon">
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"
                             viewBox="0 0 24 24" fill="none" stroke="currentColor"
                             stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                            <circle cx="12" cy="7" r="4"/>
                        </svg>
                    </span>
                </a>
                <button type="button" class="nav-logout" id="navLogoutBtn"
                        title="Se déconnecter" aria-label="Se déconnecter">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"
                         viewBox="0 0 24 24" fill="none" stroke="currentColor"
                         stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                        <polyline points="16 17 21 12 16 7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                </button>
            `;

            container.querySelector("#navLogoutBtn")?.addEventListener("click", logout);
        } else {
            container.innerHTML = `
                <a href="auth.html" class="btn-login">
                    Connexion <span>→</span>
                </a>
            `;
        }
    }

    document.addEventListener("DOMContentLoaded", render);

    window.addEventListener("storage", (e) => {
        if (e.key === "user") render();
    });
})();