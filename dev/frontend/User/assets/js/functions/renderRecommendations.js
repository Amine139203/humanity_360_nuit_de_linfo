/* =========================================================
   RENDER — AI RECOMMENDATIONS (appelle le micro-service Flask)
========================================================= */
async function renderRecommendations(data) {
    const insight = document.getElementById("aiInsightText");
    const rec = document.getElementById("aiRecommendationText");
    const weakCat = document.getElementById("weakestDayCategory");
    const weakTitle = document.getElementById("weakestDayTitle");
    const weakText = document.getElementById("weakestDayText");
    const weakNum = document.getElementById("weakestDayMissed");

    /* ---------- Partie locale : jour le plus faible ---------- */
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
        if (weakText)
            weakText.textContent = "Add more activities to analyze your week.";
        if (weakNum) weakNum.textContent = "00";
    }

    /* ---------- Partie IA : appel Flask ---------- */
    const session = getAnalyticsSession();
    if (!session || !session.id) {
        if (insight) insight.textContent = "Session introuvable.";
        if (rec) rec.textContent = "—";
        return;
    }

    // Message d'attente
    if (insight) insight.textContent = "🧠 Analyse IA en cours...";
    if (rec) rec.textContent = "Chargement...";

    try {
        const res = await fetch(
            `http://localhost:5000/recommendations/${session.id}`
        );
        const payload = await res.json();

        if (!payload.success || !payload.recommendations?.length) {
            if (insight) insight.textContent =
                "Pas encore assez de données pour générer des conseils.";
            if (rec) rec.textContent = "Reviens dans quelques jours.";
            return;
        }

        const recos = payload.recommendations;

        // On affiche le 1er message dans "AI INSIGHT"
        // et le 2e dans "RECOMMENDATION"
        if (insight) insight.textContent = recos[0].text;
        if (rec) rec.textContent = recos[1] ? recos[1].text : "—";

    } catch (err) {
        console.warn("[AI] Recommandations indisponibles:", err.message);
        if (insight) insight.textContent =
            "Service IA hors ligne. Vérifie que Flask tourne sur :5000.";
        if (rec) rec.textContent = "—";
    }
}