// assets/js/details.js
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

    function escapeHtml(s) {
        return String(s ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }
    function nl2br(s) { return escapeHtml(s).replace(/\n/g, "<br>"); }

    function getSlug() {
        return new URLSearchParams(window.location.search).get("slug");
    }

    async function loadSalle() {
        const container = document.getElementById("roomPage");
        if (!container) return;

        const slug = getSlug();
        if (!slug) {
            container.innerHTML = `
                <div class="error-state">
                    <p>Aucune salle spécifiée.</p>
                    <a href="museum.html" class="btn-explore">Retour aux salles →</a>
                </div>`;
            return;
        }

        try {
            const res = await fetch(`${API}/salles/slug/${encodeURIComponent(slug)}`);
            if (!res.ok) {
                if (res.status === 404) {
                    container.innerHTML = `
                        <div class="error-state">
                            <p>Cette salle est introuvable.</p>
                            <a href="museum.html" class="btn-explore">Retour aux salles →</a>
                        </div>`;
                } else {
                    container.innerHTML = `<p class="error">Erreur lors du chargement (${res.status}).</p>`;
                }
                return;
            }

            const salle = await res.json();
            document.title = `${salle.title} | HUMANITY 360`;
            renderSalle(salle);
        } catch (err) {
            console.error(err);
            container.innerHTML = `<p class="error">Impossible de contacter le serveur. Vérifiez que le backend est démarré.</p>`;
        }
    }

    function renderSalle(s) {
        const container = document.getElementById("roomPage");
        const c = s.content || {};
        const categoryLabel = CATEGORY_LABELS[s.category] || s.category;

        let blockCounter = 0;
        const nextBlock = () => String(++blockCounter).padStart(2, "0");

        const historyHtml = c.history ? `
            <section class="room-block">
                <div class="room-block-header">
                    <span class="block-number">${nextBlock()}</span>
                    <h2>L'histoire derrière la découverte</h2>
                </div>
                <p>${nl2br(c.history)}</p>
            </section>` : "";

        const discoveriesHtml = (c.discoveries && c.discoveries.length) ? `
            <section class="room-block">
                <div class="room-block-header">
                    <span class="block-number">${nextBlock()}</span>
                    <h2>Les découvertes majeures</h2>
                </div>
                <div class="discovery-grid">
                    ${c.discoveries.map(d => `
                        <div class="discovery-card ${d.highlight ? "highlight-card" : ""}">
                            <h3>${escapeHtml(d.title)}</h3>
                            ${d.description ? `<p>${escapeHtml(d.description)}</p>` : ""}
                            ${d.equation ? `<div class="equation">${escapeHtml(d.equation)}</div>` : ""}
                        </div>
                    `).join("")}
                </div>
            </section>` : "";

        const impactHtml = (c.impact && c.impact.length) ? `
            <section class="room-block">
                <div class="room-block-header">
                    <span class="block-number">${nextBlock()}</span>
                    <h2>Pourquoi cette réussite était-elle importante ?</h2>
                </div>
                <ul class="impact-list">
                    ${c.impact.map(i => `<li>${escapeHtml(i)}</li>`).join("")}
                </ul>
            </section>` : "";

        const quizHtml = (s.quiz && s.quiz.length) ? `
            <section class="room-block quiz-block">
                <div class="room-block-header">
                    <span class="block-number">${nextBlock()}</span>
                    <h2>Testez vos connaissances</h2>
                </div>
                <form id="quizForm" class="quiz-form">
                    ${s.quiz.map((q, qi) => `
                        <div class="quiz-question">
                            <p class="quiz-label">Question ${qi + 1} : ${escapeHtml(q.question)}</p>
                            <div class="quiz-options">
                                ${q.options.map((opt, oi) => `
                                    <label>
                                        <input type="radio" name="q${qi}" value="${oi}" required>
                                        ${escapeHtml(opt)}
                                    </label>
                                `).join("")}
                            </div>
                        </div>
                    `).join("")}
                    <button type="submit" class="btn-quiz">Vérifier mes réponses</button>
                    <div id="quizResult" class="quiz-result"></div>
                </form>
            </section>` : "";

        const legacyHtml = c.legacy ? `
            <section class="room-block">
                <div class="room-block-header">
                    <span class="block-number">${nextBlock()}</span>
                    <h2>L'héritage</h2>
                </div>
                <p>${nl2br(c.legacy)}</p>
            </section>` : "";

        const sourcesHtml = (c.sources && c.sources.length) ? `
            <section class="room-block sources-block">
                <div class="room-block-header">
                    <h2>Sources et lectures complémentaires</h2>
                </div>
                <ul class="sources-list">
                    ${c.sources.map(src => `
                        <li><a href="${escapeHtml(src.url)}" target="_blank" rel="noopener">${escapeHtml(src.label)}</a></li>
                    `).join("")}
                </ul>
            </section>` : "";

        container.innerHTML = `
            <div class="room-hero">
                <div class="room-hero-image">
                    <img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.title)}">
                </div>
                <div class="room-hero-content">
                    <p class="room-category">${escapeHtml(categoryLabel)}${s.period ? ` · ${escapeHtml(s.period)}` : ""}</p>
                    <h1 class="room-title">${escapeHtml(s.title)}</h1>
                    <div class="room-meta">
                        <div class="room-meta-item">
                            <span class="room-meta-label">Catégorie</span>
                            <span class="room-meta-value">${escapeHtml(categoryLabel)}</span>
                        </div>
                        <div class="room-meta-item">
                            <span class="room-meta-label">Période</span>
                            <span class="room-meta-value">${escapeHtml(s.period || "—")}</span>
                        </div>
                        <div class="room-meta-item">
                            <span class="room-meta-label">Figure clé</span>
                            <span class="room-meta-value">${escapeHtml(s.figure || "—")}</span>
                        </div>
                        <div class="room-meta-item">
                            <span class="room-meta-label">Année</span>
                            <span class="room-meta-value">${s.year != null ? s.year : "—"}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="room-content">
                ${historyHtml}
                ${discoveriesHtml}
                ${impactHtml}
                ${quizHtml}
                ${legacyHtml}
                ${sourcesHtml}
            </div>
        `;

        attachQuizHandler(s.quiz || []);
    }

    function attachQuizHandler(quiz) {
        const form = document.getElementById("quizForm");
        const result = document.getElementById("quizResult");
        if (!form || !result || !quiz.length) return;

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            let score = 0;
            let unanswered = false;

            quiz.forEach((q, qi) => {
                const chosen = form.querySelector(`input[name="q${qi}"]:checked`);
                if (!chosen) { unanswered = true; return; }
                if (Number(chosen.value) === q.correctIndex) score++;
            });

            if (unanswered) {
                result.textContent = "Veuillez répondre à toutes les questions.";
                result.className = "quiz-result error";
                return;
            }

            if (score === quiz.length) {
                result.textContent = `🎉 Félicitations ! Vous avez tout bon (${score}/${quiz.length}) !`;
                result.className = "quiz-result success";
                result.style.background = "";
                result.style.color = "";
                result.style.borderColor = "";
            } else if (score >= Math.ceil(quiz.length / 2)) {
                result.textContent = `Presque ! ${score}/${quiz.length} bonnes réponses.`;
                result.className = "quiz-result success";
                result.style.background = "#fff3e0";
                result.style.color = "#e65100";
                result.style.borderColor = "#ffe0b2";
            } else {
                result.textContent = `${score}/${quiz.length} bonnes réponses. Relisez la page et réessayez !`;
                result.className = "quiz-result error";
                result.style.background = "";
                result.style.color = "";
                result.style.borderColor = "";
            }
        });
    }

    document.addEventListener("DOMContentLoaded", loadSalle);
})();