// assets/js/museum.js
(function () {
    const API = (window.H360 && window.H360.API) || "http://localhost:3000";

    const CATEGORY_LABELS = {
        science: "Science & Discovery",
        technology: "Technology & Innovation",
        sports: "Sports & Records",
        medicine: "Medicine & Health",
        art: "Art & Architecture",
        heroes: "Human Heroes",
    };

    const CATEGORY_ICONS = {
        science: "🔬",
        technology: "⚙️",
        sports: "🏅",
        medicine: "🩺",
        art: "🏛️",
        heroes: "⭐",
    };

    let allSalles = [];

    function escapeHtml(s) {
        return String(s ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    async function loadSalles() {
        const grid = document.getElementById("museumGrid");
        if (!grid) return;

        try {
            const res = await fetch(`${API}/salles?active=true`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            allSalles = await res.json();
            renderSalles(allSalles);
            updateCount(allSalles.length);
        } catch (err) {
            console.error("Failed to load salles:", err);
            grid.innerHTML = `<p class="error">Impossible de charger les salles. Vérifiez que le serveur est démarré.</p>`;
            const count = document.getElementById("roomCount");
            if (count) count.textContent = "Erreur de chargement";
        }
    }

    function renderSalles(salles) {
        const grid = document.getElementById("museumGrid");
        if (!grid) return;

        if (!salles.length) {
            grid.innerHTML = `<p class="empty">Aucune salle trouvée.</p>`;
            return;
        }

                grid.innerHTML = salles.map(salle => `
            <article class="salle-card museum-item" data-category="${escapeHtml(salle.category)}">
                <div class="salle-image">
                    <img src="${escapeHtml(salle.image)}" alt="${escapeHtml(salle.title)}" loading="lazy">
                    <div class="salle-badge">${CATEGORY_ICONS[salle.category] || "✦"}</div>
                </div>
                <div class="salle-body">
                    <h3 class="salle-title">${escapeHtml(salle.title)}</h3>
                    <p class="salle-desc">${escapeHtml(salle.shortDescription || "")}</p>
                    <div class="salle-footer">
                        <span class="salle-category">${CATEGORY_LABELS[salle.category] || escapeHtml(salle.category)}</span>
                        <a href="details.html?slug=${encodeURIComponent(salle.slug)}" class="btn-explore">Explorer →</a>
                    </div>
                </div>
            </article>
        `).join("");
    }

    function filterSalles(category) {
        const filtered = category === "all"
            ? allSalles
            : allSalles.filter(s => s.category === category);
        renderSalles(filtered);
        updateCount(filtered.length);
    }

    function updateCount(n) {
        const count = document.getElementById("roomCount");
        if (count) {
            count.textContent = `${n} salle${n > 1 ? "s" : ""} trouvée${n > 1 ? "s" : ""}`;
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        loadSalles();

        document.querySelectorAll(".filter-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");

                const filterValue = btn.dataset.filter;
                const titleEl = document.getElementById("currentFilterTitle");
                if (titleEl) titleEl.textContent = btn.textContent.trim();

                filterSalles(filterValue);
            });
        });
    });
})();