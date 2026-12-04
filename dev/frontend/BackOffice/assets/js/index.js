document.addEventListener("DOMContentLoaded", async () => {

    /* =========================================================
       🔒 AUTH GUARD
    ========================================================= */
    const admin = AdminSession.requireAdmin();
    if (!admin) return;

    AdminSession.paintSidebarAdmin(admin);
    AdminSession.refreshSidebarCounters();

    /* =========================================================
       SIDEBAR (mobile)
    ========================================================= */
    const sidebar = document.getElementById("sidebar");
    document.getElementById("sidebarToggle")?.addEventListener("click", () => sidebar.classList.toggle("open"));
    document.getElementById("menuToggle")?.addEventListener("click", () => sidebar.classList.toggle("open"));

    /* =========================================================
       HEADER DATE
    ========================================================= */
    (function updateHeaderDate() {
        const now = new Date();
        const d = document.getElementById("topbarDay");
        const m = document.getElementById("topbarMonth");
        const w = document.getElementById("topbarWeekday");

        if (d) d.textContent = String(now.getDate()).padStart(2, "0");
        if (m) m.textContent = now.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase();
        if (w) w.textContent = now.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
    })();

    /* =========================================================
       LOGOUT
    ========================================================= */
    document.getElementById("logoutBtn")?.addEventListener("click", () => {
        Swal.fire({
            icon: "question",
            title: "Log out?",
            text: "You will be returned to the login page.",
            showCancelButton: true,
            confirmButtonText: "Log out",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#B96F5D",
        }).then(r => {
            if (r.isConfirmed) AdminSession.logout();
        });
    });

    /* =========================================================
       CHART CONFIG & COLORS
    ========================================================= */
    if (typeof Chart !== "undefined") {
        Chart.defaults.font.family = "'DM Sans', sans-serif";
        Chart.defaults.color = "#74766D";
        
        Chart.defaults.plugins.tooltip.backgroundColor = "#292D28";
        Chart.defaults.plugins.tooltip.padding = 12;
        Chart.defaults.plugins.tooltip.cornerRadius = 8;
        Chart.defaults.plugins.tooltip.titleFont = { family: "'Playfair Display', serif", size: 14 };
        Chart.defaults.plugins.tooltip.bodyFont = { family: "'DM Sans', sans-serif", size: 13 };
    }

    const CHART_COLORS = [
        "#465744", "#B96F5D", "#B58A45", "#71816A",
        "#965344", "#D4B477", "#2F3B30"
    ];

    /* =========================================================
       LOAD DASHBOARD DATA
    ========================================================= */
    await loadDashboard();

    async function loadDashboard() {
        try {
            const [usersRes, contactsRes, sallesRes] = await Promise.all([
                AdminSession.apiRequest("GET", "/users").catch(() => []),
                AdminSession.apiRequest("GET", "/contacts").catch(() => []),
                AdminSession.apiRequest("GET", "/salles").catch(() => []),
            ]);

            const users    = Array.isArray(usersRes)    ? usersRes    : [];
            const contacts = Array.isArray(contactsRes) ? contactsRes : [];
            const salles   = Array.isArray(sallesRes)   ? sallesRes   : [];

            setText("statUsers", users.length);
            setText("statContacts", contacts.length);
            setText("statSalles", salles.length);

            renderRecentUsers(users.slice(0, 5));
            renderRecentContacts(contacts.slice(0, 3));

            renderCategoryChart(salles);
            renderUsersTimeChart(users);

        } catch (err) {
            console.error("Dashboard load error:", err);
        }
    }

    function setText(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }

    /* =========================================================
       RENDER LISTS
    ========================================================= */
    function renderRecentUsers(users) {
        const box = document.getElementById("recentUsers");
        if (!box) return;

        if (!users.length) {
            box.innerHTML = `<div class="empty-state"><div class="empty-icon">◈</div><p>Aucun visiteur pour le moment.</p></div>`;
            return;
        }

        box.innerHTML = `
            <div class="activity-list">
                ${users.map(u => `
                    <div class="activity-row">
                        <div class="activity-icon">${AdminSession.escapeHtml(AdminSession.initials(u.username))}</div>
                        <div class="activity-info">
                            <strong>${AdminSession.escapeHtml(u.username || "User")}</strong>
                            <small>${AdminSession.escapeHtml(u.email || "")}</small>
                        </div>
                        <div class="activity-time">${AdminSession.formatDate(u.createdAt)}</div>
                    </div>
                `).join("")}
            </div>`;
    }

    function renderRecentContacts(contacts) {
        const box = document.getElementById("recentContacts");
        if (!box) return;

        if (!contacts.length) {
            box.innerHTML = `<div class="empty-state"><div class="empty-icon">✉</div><p>Aucun message pour le moment.</p></div>`;
            return;
        }

        box.innerHTML = `
            <div class="activity-list">
                ${contacts.map(c => `
                    <div class="activity-row">
                        <div class="activity-icon">✉</div>
                        <div class="activity-info">
                            <strong>${AdminSession.escapeHtml(c.username || "Anonyme")}</strong>
                            <small>${AdminSession.escapeHtml(c.topic || c.email || "—")}</small>
                        </div>
                        <div class="activity-time">${AdminSession.formatDate(c.createdAt)}</div>
                    </div>
                `).join("")}
            </div>`;
    }

    /* =========================================================
       RENDER CHARTS
    ========================================================= */
    function renderCategoryChart(salles) {
        const ctx = document.getElementById("chartCategories");
        if (!ctx) return;

        const counts = {};
        salles.forEach(s => {
            const cat = s.category || "Autre";
            counts[cat] = (counts[cat] || 0) + 1;
        });

        const labels = Object.keys(counts).map(c => c.charAt(0).toUpperCase() + c.slice(1));
        const data = Object.values(counts);

        new Chart(ctx, {
            type: "doughnut",
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: CHART_COLORS,
                    borderWidth: 0,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "65%",
                plugins: {
                    legend: { position: "right", labels: { padding: 20, usePointStyle: true } }
                }
            }
        });
    }

    function renderUsersTimeChart(users) {
        const ctx = document.getElementById("chartUsersTime");
        if (!ctx) return;

        const counts = {};
        users.forEach(u => {
            if (!u.createdAt) return;
            const date = new Date(u.createdAt);
            const day = date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
            counts[day] = (counts[day] || 0) + 1;
        });

        const labels = Object.keys(counts).sort((a, b) => new Date(a) - new Date(b));
        const data = labels.map(l => counts[l]);

        new Chart(ctx, {
            type: "bar",
            data: {
                labels: labels.length ? labels : ["Aujourd'hui"],
                datasets: [{
                    label: "Nouveaux visiteurs",
                    data: data.length ? data : [0],
                    backgroundColor: "#B58A45",
                    hoverBackgroundColor: "#965344",
                    borderRadius: 6,
                    barThickness: 40
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 12, weight: 'bold' } } },
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, precision: 0 },
                        grid: { color: "rgba(229, 222, 210, 0.5)" }
                    }
                }
            }
        });
    }

    /* =========================================================
       CONTRÔLE DE FIABILITÉ (Défi BGH)
    ========================================================= */
    const checkDataBtn = document.getElementById("checkDataBtn");
    if (checkDataBtn) {
        checkDataBtn.addEventListener("click", async () => {
            checkDataBtn.innerHTML = "⏳";
            
            try {
                // 1. On récupère toutes les salles en direct
                const salles = await AdminSession.apiRequest("GET", "/salles");
                
                // 2. Analyse des anomalies
                const slugs = new Set();
                let duplicateCount = 0;
                let missingCategoryCount = 0;
                
                salles.forEach(s => {
                    if (!s.category) missingCategoryCount++;
                    if (slugs.has(s.slug)) {
                        duplicateCount++;
                    } else {
                        slugs.add(s.slug);
                    }
                });

                const totalBrut = salles.length;
                const totalAttendu = totalBrut - duplicateCount;

                // 3. Affichage du rapport
                if (duplicateCount > 0 || missingCategoryCount > 0) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Anomalies détectées',
                        html: `
                            <div style="text-align: left; font-size: 14px;">
                                <p><strong>Résultat initial :</strong> <span style="color:#B96F5D; font-weight:bold;">${totalBrut} salles</span></p>
                                <hr style="margin: 10px 0; border: none; border-top: 1px solid #eee;">
                                <p><strong>Données sources :</strong> ${totalBrut} documents lus dans MongoDB.</p>
                                <p><strong>Règle de calcul :</strong> Compter les slugs uniques.</p>
                                <hr style="margin: 10px 0; border: none; border-top: 1px solid #eee;">
                                <p style="color: #d33;"><strong>Problème :</strong> ${duplicateCount} doublon(s) trouvé(s).</p>
                                <p><strong>Résultat estimé (après correction) :</strong> <span style="color:#465744; font-weight:bold;">${totalAttendu} salles</span></p>
                            </div>
                        `,
                        showCancelButton: true,
                        showDenyButton: true,
                        confirmButtonText: 'Corriger',
                        denyButtonText: 'Laisser à vérifier',
                        cancelButtonText: 'Fermer',
                        confirmButtonColor: '#465744',
                        denyButtonColor: '#B96F5D',
                    }).then(async (result) => {
                        if (result.isConfirmed) {
                            document.getElementById("statSalles").textContent = totalAttendu;
                            saveAuditLog("Correction acceptée", `Doublons ignorés. Nouveau total: ${totalAttendu}`);
                            Swal.fire('Corrigé !', 'Le chiffre a été mis à jour.', 'success');
                        } else if (result.isDenied) {
                            saveAuditLog("Anomalie à vérifier", `${duplicateCount} doublons laissés en l'état.`);
                            Swal.fire('Noté', 'L\'anomalie a été signalée pour vérification.', 'info');
                        }
                    });
                } else {
                    Swal.fire({
                        icon: 'success',
                        title: 'Données fiables',
                        html: `
                            <div style="text-align: left; font-size: 14px;">
                                <p><strong>Résultat :</strong> ${totalBrut} salles</p>
                                <p><strong>Règle de calcul :</strong> Comptage direct des slugs uniques.</p>
                                <p><strong>Données sources :</strong> Aucun doublon, aucune catégorie manquante.</p>
                                <p style="color: #465744; margin-top: 10px;">✓ Les données sont cohérentes.</p>
                            </div>
                        `,
                        confirmButtonColor: '#465744'
                    });
                }

            } catch (err) {
                Swal.fire('Erreur', 'Impossible de contacter la base de données.', 'error');
            } finally {
                checkDataBtn.innerHTML = "🔍";
            }
        });
    }

    // Fonction de traçabilité
    function saveAuditLog(action, details) {
        const logs = JSON.parse(localStorage.getItem("auditLogs") || "[]");
        logs.push({
            date: new Date().toISOString(),
            admin: AdminSession.getAdmin()?.username || "Admin",
            action: action,
            details: details
        });
        localStorage.setItem("auditLogs", JSON.stringify(logs));
        console.log("📝 Log sauvegardé :", logs);
    }

});