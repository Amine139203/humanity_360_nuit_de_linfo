/* =========================================================
   SMART TO-DO — ANALYTICS CONTROLLER
   Stats locales + recommandations IA (Flask :5000)
========================================================= */

const ANALYTICS_BASE = "http://localhost:3000";
const AI_BASE = "http://localhost:5000";

/* =========================================================
   REQUEST HELPER
========================================================= */
function analyticsRequest(url, method = "GET") {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url, true);
        xhr.setRequestHeader("Content-Type", "application/json");

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    resolve(
                        xhr.responseText ? JSON.parse(xhr.responseText) : {}
                    );
                } catch (e) {
                    reject(new Error("Parse error: " + e.message));
                }
            } else {
                let msg = `Request failed (${xhr.status})`;
                try {
                    msg = JSON.parse(xhr.responseText).message || msg;
                } catch (_) {}
                reject(new Error(msg));
            }
        };
        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send();
    });
}

/* =========================================================
   SESSION
========================================================= */
function getAnalyticsSession() {
    try {
        const raw = localStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

/* =========================================================
   HELPERS
========================================================= */

/** Extrait une date valide depuis une activité :
 *  - 1re valeur de `dates[]` (format YYYY-MM-DD)
 *  - sinon `createdAt`
 */
function getActivityDate(activity) {
    if (activity.dates && activity.dates.length > 0) {
        const d = new Date(activity.dates[0]);
        if (!isNaN(d.getTime())) return d;
    }
    const c = new Date(activity.createdAt);
    return isNaN(c.getTime()) ? null : c;
}

/** Renvoie le début de période (Date). */
function getPeriodStart(period) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const start = new Date(now);
    if (period === "week") {
        start.setDate(now.getDate() - 6);
    } else if (period === "month") {
        start.setDate(now.getDate() - 29);
    } else if (period === "year") {
        start.setFullYear(now.getFullYear() - 1);
    }
    return start;
}

/** Enligne sur l'index jour de semaine : 0=Lun ... 6=Dim */
function getWeekdayIndexMonFirst(date) {
    const jsDay = date.getDay(); // 0=Dim, 1=Lun, ... 6=Sam
    return jsDay === 0 ? 6 : jsDay - 1;
}

/* =========================================================
   CALCUL DES STATS
========================================================= */

function computeStats(activities, period) {
    const startDate = getPeriodStart(period);

    /* 1. Filtre période */
    const inPeriod = activities.filter((a) => {
        const d = getActivityDate(a);
        return d && d >= startDate;
    });

    /* 2. "Complété" = verification OFF ou status verified */
    const isCompleted = (a) =>
        a.verification === false || a.status === "verified";

    const total = inPeriod.length;
    const completed = inPeriod.filter(isCompleted);
    const overallPercent = total
        ? Math.round((completed.length / total) * 100)
        : 0;

    /* 3. Par catégorie (topic) */
    const topics = ["gym", "study", "food", "water", "medicine"];
    const labels = {
        gym: "Gym",
        study: "Study",
        food: "Eating",
        water: "Water",
        medicine: "Medication",
    };
    const icons = {
        gym: "⏱",
        study: "✎",
        food: "◐",
        water: "◇",
        medicine: "+",
    };

    const categories = topics
        .map((t) => {
            const items = inPeriod.filter((a) => a.topic === t);
            const done = items.filter(isCompleted).length;
            return {
                key: t,
                name: labels[t],
                icon: icons[t],
                completed: done,
                total: items.length,
                percent: items.length
                    ? Math.round((done / items.length) * 100)
                    : 0,
            };
        })
        .filter((c) => c.total > 0);

    /* 4. Meilleure catégorie */
    const bestCategory = categories.reduce(
        (a, b) => (a.percent >= b.percent ? a : b),
        { percent: 0, name: "—" }
    );

    /* 5. Streak : jours consécutifs avec ≥1 activité complétée */
    const days = new Set(
        completed
            .map((a) => getActivityDate(a))
            .filter(Boolean)
            .map((d) => d.toDateString())
    );
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    while (days.has(cursor.toDateString())) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
    }

    /* 6. Graphique hebdo (Lun → Dim) */
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekly = dayNames.map((dayName, idx) => {
        const dayItems = inPeriod.filter((a) => {
            const d = getActivityDate(a);
            return d && getWeekdayIndexMonFirst(d) === idx;
        });
        return {
            day: dayName,
            completed: dayItems.filter(isCompleted).length,
            total: dayItems.length,
        };
    });

    /* 7. Jour le plus faible */
    const weakestDay = weekly.reduce(
        (a, b) =>
            b.total - b.completed > a.total - a.completed ? b : a,
        weekly[0]
    );

    /* 8. Insights */
    const strongest = [...categories].sort((a, b) => b.percent - a.percent)[0];
    const weakest = [...categories].sort((a, b) => a.percent - b.percent)[0];

    return {
        overallPercent,
        completedCount: completed.length,
        totalCount: total,
        streak,
        bestCategory: bestCategory.name,
        bestCategoryPercent: bestCategory.percent,
        categories,
        weekly,
        weakestDay,
        strongest,
        weakest,
        period,
    };
}

/* =========================================================
   ANIMATION NOMBRE
========================================================= */
function animateNumber(el, from, to, duration, suffix = "") {
    if (!el) return;
    const start = performance.now();
    function tick(now) {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(from + (to - from) * eased) + suffix;
        if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

/* =========================================================
   RENDER — CERCLE OVERALL
========================================================= */
function renderOverallCircle(percent, period) {
    const circle = document.getElementById("overallCircle");
    const percentEl = document.getElementById("overallPercent");
    const titleEl = document.getElementById("overallTitle");
    const descEl = document.getElementById("overallDescription");
    const labelEl = document.querySelector(".overall-text .section-label");

    if (!circle) return;

    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;

    circle.style.strokeDasharray = circumference;
    circle.style.strokeDashoffset = circumference;
    circle.style.transition = "stroke-dashoffset 1.2s ease";

    requestAnimationFrame(() => {
        circle.style.strokeDashoffset = offset;
    });

    animateNumber(percentEl, 0, percent, 1200, "%");

    const periodLabel =
        { week: "WEEKLY", month: "MONTHLY", year: "YEARLY" }[period] ||
        "WEEKLY";
    if (labelEl) labelEl.textContent = `${periodLabel} PERFORMANCE`;

    const p = {
        week: "cette semaine",
        month: "ce mois",
        year: "cette année",
    }[period];

    let title, desc;
    if (percent >= 85) {
        title = `You're building <span>momentum.</span>`;
        desc = `Tu as complété ${percent}% de tes activités ${p}. Continue comme ça !`;
    } else if (percent >= 60) {
        title = `You're making <span>progress.</span>`;
        desc = `${percent}% de complétion ${p}. Encore un petit effort !`;
    } else if (percent >= 30) {
        title = `Room to <span>improve.</span>`;
        desc = `${percent}% complétés ${p}. Vise la régularité.`;
    } else {
        title = `Let's <span>restart.</span>`;
        desc = `Seulement ${percent}% complétés ${p}. Commence petit.`;
    }
    if (titleEl) titleEl.innerHTML = title;
    if (descEl) descEl.textContent = desc;
}

/* =========================================================
   RENDER — QUICK STATS
========================================================= */
function renderQuickStats(data) {
    animateNumber(
        document.getElementById("statCompleted"),
        0,
        data.completedCount,
        900
    );
    animateNumber(
        document.getElementById("statStreak"),
        0,
        data.streak,
        900
    );
    animateNumber(
        document.getElementById("statBestCategory"),
        0,
        data.bestCategoryPercent,
        900,
        "%"
    );
}

/* =========================================================
   RENDER — CATEGORY LIST  (adapté au CSS existant)
========================================================= */
function renderCategoryList(categories) {
    const list = document.getElementById("performanceList");
    if (!list) return;
    list.innerHTML = "";

    if (!categories.length) {
        list.innerHTML = `<p style="color:#9C8E7E;font-style:italic;">Aucune activité sur cette période.</p>`;
        return;
    }

    categories.forEach((cat) => {
        const row = document.createElement("div");
        row.className = "performance-row";
        row.innerHTML = `
            <div class="performance-name">
                <div class="performance-icon ${cat.key}">${cat.icon}</div>
                <div>
                    <strong>${cat.name}</strong>
                    <small>${cat.completed} of ${cat.total} completed</small>
                </div>
            </div>
            <div class="performance-bar">
                <span style="width:0%" data-target="${cat.percent}%"></span>
            </div>
            <div class="performance-value">${cat.percent}%</div>
        `;
        list.appendChild(row);
    });

    requestAnimationFrame(() => {
        list.querySelectorAll(".performance-bar span").forEach((bar) => {
            bar.style.transition = "width 1s ease";
            bar.style.width = bar.dataset.target;
        });
    });
}

/* =========================================================
   RENDER — WEEKLY BARS  (adapté au CSS existant)
========================================================= */
function renderWeeklyChart(weekly, totalCompleted) {
    const bars = document.getElementById("weeklyBars");
    const total = document.getElementById("chartTotal");
    if (!bars) return;

    if (total) total.textContent = `${totalCompleted} completed`;

    bars.innerHTML = "";

    const max = Math.max(...weekly.map((d) => d.total), 1);

    weekly.forEach((d) => {
        const pct = Math.round((d.total / max) * 100);

        const item = document.createElement("div");
        item.className = "bar-item";
        item.innerHTML = `
            <div class="bar">
                <span style="height:0%" data-height="${pct}%"></span>
            </div>
            <small>${d.day}</small>
        `;
        bars.appendChild(item);
    });

    requestAnimationFrame(() => {
        bars.querySelectorAll(".bar span").forEach((span, i) => {
            setTimeout(() => {
                span.style.transition =
                    "height .9s cubic-bezier(.4,0,.2,1)";
                span.style.height = span.dataset.height;
            }, i * 80);
        });
    });
}

/* =========================================================
   RENDER — AI RECOMMENDATIONS (grille + prediction card)
========================================================= */
async function renderRecommendations(data) {
    const grid = document.getElementById("recoGrid");
    const weakCat = document.getElementById("weakestDayCategory");
    const weakTitle = document.getElementById("weakestDayTitle");
    const weakText = document.getElementById("weakestDayText");
    const weakNum = document.getElementById("weakestDayMissed");

    const predCat = document.getElementById("predictionCategory");
    const predTitle = document.getElementById("predictionTitle");
    const predText = document.getElementById("predictionText");
    const predScore = document.getElementById("predictionScore");

    /* ---------- 1) Fallback local : jour le plus faible ---------- */
    const wd = data.weakestDay;
    if (wd && wd.total > 0) {
        const missed = wd.total - wd.completed;
        if (weakCat) weakCat.textContent = wd.day.toUpperCase();
        if (weakTitle)
            weakTitle.innerHTML = `${wd.day} is your <span>lowest day.</span>`;
        if (weakText)
            weakText.textContent = `You completed only ${wd.completed} of ${wd.total} planned activities on ${wd.day}.`;
        if (weakNum) weakNum.textContent = String(missed).padStart(2, "0");
    } else {
        if (weakCat) weakCat.textContent = "—";
        if (weakTitle) weakTitle.textContent = "Not enough data.";
        if (weakText) weakText.textContent = "Add more activities to analyze your week.";
        if (weakNum) weakNum.textContent = "00";
    }

    /* ---------- 2) Appel IA ---------- */
    const session = getAnalyticsSession();
    if (!grid) return;

    if (!session || !session.id) {
        grid.innerHTML = `<div class="reco-empty">Session introuvable.</div>`;
        return;
    }

    grid.innerHTML = `<div class="reco-empty">🧠 Analyse IA en cours...</div>`;

    try {
        const res = await fetch(`${AI_BASE}/recommendations/${session.id}`);
        const payload = await res.json();

        if (!payload.success || !payload.recommendations?.length) {
            grid.innerHTML = `<div class="reco-empty">Pas encore assez de données pour générer des conseils.</div>`;

            // Prédiction vide aussi
            if (predCat) predCat.textContent = "AI";
            if (predTitle) predTitle.textContent = "Pas de prédiction.";
            if (predText) predText.textContent = "Crée plus d'activités.";
            if (predScore) predScore.textContent = "--";
            return;
        }

        const recos = payload.recommendations;

        /* ---------- 3) Rendre les cartes ---------- */
        renderRecoCards(grid, recos);

        /* ---------- 4) Extraire la prédiction du modèle ---------- */
        renderPredictionCard(recos, {
            predCat, predTitle, predText, predScore
        });

    } catch (err) {
        console.warn("[AI] Recommandations indisponibles:", err.message);
        grid.innerHTML = `<div class="reco-empty">Service IA hors ligne. Vérifie que Flask tourne sur :5000.</div>`;

        if (predCat) predCat.textContent = "AI";
        if (predTitle) predTitle.textContent = "Service hors ligne.";
        if (predText) predText.textContent = "Réessaie plus tard.";
        if (predScore) predScore.textContent = "--";
    }
}

/* =========================================================
   GÉNÉRATION DES CARTES (grid de recommandations)
========================================================= */
function renderRecoCards(container, recos) {
    const META = {
        warning: { icon: "⚠️", label: "Attention", title: "Point de vigilance" },
        success: { icon: "✅", label: "Bravo",     title: "Bonne habitude" },
        tip:     { icon: "💡", label: "Astuce",    title: "Recommandation IA" },
        info:    { icon: "ℹ️", label: "Info",      title: "Information" },
    };

    container.innerHTML = "";

    recos.forEach((reco, i) => {
        const type = reco.type || "info";
        const meta = META[type] || META.info;

        // Nettoyage du texte : on enlève les emojis du début
        const cleanText = reco.text
            .replace(/^[⚠️✅💡ℹ️📉🌙\s]+/u, "")
            .trim();

        const card = document.createElement("div");
        card.className = `reco-card ${type}`;
        card.style.animationDelay = `${i * 80}ms`;
        card.innerHTML = `
            <div class="reco-icon">${meta.icon}</div>
            <div class="reco-body">
                <div class="reco-head">
                    <strong>${meta.title}</strong>
                    <span class="reco-badge">${meta.label}</span>
                </div>
                <p class="reco-text">${cleanText}</p>
            </div>
        `;
        container.appendChild(card);
    });
}

/* =========================================================
   PREDICTION DU MODÈLE (bloc dédié style "lowest day")
========================================================= */
function renderPredictionCard(recos, refs) {
    const { predCat, predTitle, predText, predScore } = refs;

    // On cherche la reco de type "tip" (celle du modèle)
    const tipReco = recos.find((r) => r.type === "tip");

    if (!tipReco) {
        if (predCat) predCat.textContent = "AI";
        if (predTitle) predTitle.textContent = "Analyse en cours...";
        if (predText)
            predText.textContent =
                "Le modèle n'a pas encore assez de données pour prédire ton meilleur créneau.";
        if (predScore) predScore.textContent = "--";
        return;
    }

    // Nettoyage : enlève l'emoji du début
    const raw = tipReco.text.replace(/^[💡\s]+/u, "").trim();

    // Extraction des infos via regex :
    // "Le modèle prédit 61% de réussite pour tes rappels repas le Mardi entre 15h-18h."
    const percentMatch = raw.match(/(\d+)\s*%/);
    const topicMatch = raw.match(/rappels\s+([a-zA-Zéèêàâîôûç]+)/i);
    const dayMatch = raw.match(/\b(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)\b/i);
    const hourMatch = raw.match(/(\d+h\s*-\s*\d+h|\d+h-\d+h|\d{1,2}h\s*-\s*\d{1,2}h)/i);

    const percent = percentMatch ? percentMatch[1] + "%" : "--";
    const topic = topicMatch ? topicMatch[1] : "";
    const day = dayMatch ? dayMatch[1] : "";
    const hours = hourMatch ? hourMatch[1].replace(/\s+/g, "") : "";

    // Badge supérieur : jour abrégé (ex: "MAR")
    if (predCat) {
        predCat.textContent = day
            ? day.substring(0, 3).toUpperCase()
            : "AI";
    }

    // Titre : reprend le topic et le jour
    if (predTitle) {
        if (topic && day) {
            predTitle.innerHTML = `Best slot: <span>${topic} ${day}</span>`;
        } else if (day) {
            predTitle.innerHTML = `Best slot: <span>${day}</span>`;
        } else {
            predTitle.innerHTML = `Modèle <span>prediction</span>`;
        }
    }

    // Sous-titre : reprend le créneau horaire
    if (predText) {
        if (hours) {
            predText.textContent = `Prédiction du modèle pour le créneau ${hours}. Confiance ${percent}.`;
        } else {
            predText.textContent = `Confiance du modèle : ${percent}.`;
        }
    }

    // Chiffre à droite = score de confiance
    if (predScore) {
        predScore.textContent = percent;
    }
}

/* =========================================================
   GÉNÉRATION DES CARTES
========================================================= */
function renderRecoCards(container, recos) {
    const META = {
        warning: { icon: "⚠️", label: "Attention", title: "Point de vigilance" },
        success: { icon: "✅", label: "Bravo",     title: "Bonne habitude" },
        tip:     { icon: "💡", label: "Astuce",    title: "Recommandation IA" },
        info:    { icon: "ℹ️", label: "Info",      title: "Information" },
    };

    container.innerHTML = "";

    recos.forEach((reco, i) => {
        const type = reco.type || "info";
        const meta = META[type] || META.info;

        // Nettoyage du texte : on enlève les emojis du début (on les remet dans l'icône)
        const cleanText = reco.text
            .replace(/^[⚠️✅💡ℹ️📉🌙\s]+/u, "")
            .trim();

        const card = document.createElement("div");
        card.className = `reco-card ${type}`;
        card.style.animationDelay = `${i * 80}ms`;
        card.innerHTML = `
            <div class="reco-icon">${meta.icon}</div>
            <div class="reco-body">
                <div class="reco-head">
                    <strong>${meta.title}</strong>
                    <span class="reco-badge">${meta.label}</span>
                </div>
                <p class="reco-text">${cleanText}</p>
            </div>
        `;
        container.appendChild(card);
    });
}

/* =========================================================
   LOAD
========================================================= */
let currentPeriod = "week";

async function loadAnalytics(period = "week") {
    currentPeriod = period;

    const session = getAnalyticsSession();
    if (!session || !session.id) {
        console.warn("[analytics] Pas de session.");
        return;
    }

    try {
        const activities = await analyticsRequest(
            `${ANALYTICS_BASE}/activities?userId=${session.id}`
        );

        const data = computeStats(
            Array.isArray(activities) ? activities : [],
            period
        );

        renderOverallCircle(data.overallPercent, period);
        renderQuickStats(data);
        renderCategoryList(data.categories);
        renderWeeklyChart(data.weekly, data.completedCount);
        await renderRecommendations(data);
    } catch (err) {
        console.warn("[analytics] Impossible de charger :", err.message);
    }
}

/* =========================================================
   PERIOD SELECTOR
   ⚠️ On laisse profile.js gérer la classe `.active`.
========================================================= */
function setupPeriodSelector() {
    document.querySelectorAll(".period").forEach((btn) => {
        btn.addEventListener("click", () => {
            const period = btn.dataset.period;
            if (period === currentPeriod) return;
            loadAnalytics(period);
        });
    });
}

/* =========================================================
   INIT
========================================================= */
document.addEventListener("DOMContentLoaded", () => {
    if (!document.querySelector(".analytics-section")) return;
    loadAnalytics("week");
    setupPeriodSelector();
});