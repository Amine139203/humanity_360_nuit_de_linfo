document.addEventListener("DOMContentLoaded", async () => {

    /* --- Auth guard --- */
    const admin = AdminSession.requireAdmin();
    if (!admin) return;

    AdminSession.paintSidebarAdmin(admin);
    AdminSession.refreshSidebarCounters();
    bindSidebar();
    bindLogout();

    /* --- State --- */
    let allSalles = [];
    let isEditing = false;

    /* --- DOM --- */
    const tbody = document.getElementById("sallesTableBody");
    const searchInput = document.getElementById("salleSearch");
    const modal = document.getElementById("salleModal");
    const form = document.getElementById("salleForm");
    
    // Form fields
    const idInput = document.getElementById("salleId");
    const titleInput = document.getElementById("salleTitle");
    const slugInput = document.getElementById("salleSlug");
    const categoryInput = document.getElementById("salleCategory");
    const imageInput = document.getElementById("salleImage");
    const descInput = document.getElementById("salleDesc");

    /* --- Load --- */
    await loadSalles();

    async function loadSalles() {
        tbody.innerHTML = `<tr><td colspan="5" class="td-empty">Chargement…</td></tr>`;
        try {
            const res = await AdminSession.apiRequest("GET", "/salles");
            allSalles = Array.isArray(res) ? res : [];
            
            // Update sidebar counter
            const countEl = document.getElementById("countSalles");
            if (countEl) countEl.textContent = allSalles.length;
            
            renderTable(allSalles);
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="5" class="td-empty">Erreur : ${AdminSession.escapeHtml(err.message)}</td></tr>`;
        }
    }

    function renderTable(salles) {
        if (!salles.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="td-empty">Aucune salle trouvée.</td></tr>`;
            return;
        }

        tbody.innerHTML = salles.map(s => {
            const date = s.year ? s.year : "—";
            const isActive = s.isActive !== false;
            
            return `
            <tr>
                <td>
                    <div class="table-name" style="max-width: 250px;">
                        <span>${AdminSession.escapeHtml(s.title)}</span>
                    </div>
                </td>
                <td style="text-transform: capitalize;">${AdminSession.escapeHtml(s.category)}</td>
                <td>${date}</td>
                <td>
                    <span class="badge ${isActive ? 'badge--success' : 'badge--danger'}">
                        ${isActive ? 'En ligne' : 'Caché'}
                    </span>
                </td>
                <td class="td-actions">
                    <button class="btn-icon" data-edit="${s._id}" title="Modifier">✎</button>
                    <button class="btn-icon btn-icon--danger" data-delete="${s._id}" title="Supprimer" style="margin-left:6px;">×</button>
                </td>
            </tr>
        `}).join("");

        // Bind Actions
        tbody.querySelectorAll("[data-edit]").forEach(btn => {
            btn.addEventListener("click", () => openModal(btn.dataset.edit));
        });
        tbody.querySelectorAll("[data-delete]").forEach(btn => {
            btn.addEventListener("click", () => confirmDelete(btn.dataset.delete));
        });
    }

    /* --- Search --- */
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            const q = searchInput.value.trim().toLowerCase();
            const filtered = allSalles.filter(s => 
                (s.title || "").toLowerCase().includes(q) || 
                (s.category || "").toLowerCase().includes(q)
            );
            renderTable(filtered);
        });
    }

    /* --- Modal Logic --- */
    const modalTitle = document.getElementById("modalTitle");
    
    document.getElementById("addSalleBtn").addEventListener("click", () => openModal());
    document.getElementById("closeModalBtn").addEventListener("click", closeModal);
    document.getElementById("cancelModalBtn").addEventListener("click", closeModal);

    function openModal(salleId = null) {
        form.reset();
        idInput.value = "";
        isEditing = false;

        if (salleId) {
            const salle = allSalles.find(s => s._id === salleId);
            if (!salle) return;

            isEditing = true;
            modalTitle.textContent = "Modifier la salle";
            idInput.value = salle._id;
            titleInput.value = salle.title || "";
            slugInput.value = salle.slug || "";
            categoryInput.value = salle.category || "science";
            imageInput.value = salle.image || "";
            descInput.value = salle.shortDescription || "";
        } else {
            modalTitle.textContent = "Ajouter une salle";
        }

        modal.style.display = "flex";
    }

    function closeModal() {
        modal.style.display = "none";
    }

    /* --- Form Submit (Create / Update) --- */
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const btn = document.getElementById("saveSalleBtn");
        btn.disabled = true;
        btn.textContent = "Enregistrement...";

        const payload = {
            title: titleInput.value.trim(),
            slug: slugInput.value.trim(),
            category: categoryInput.value,
            image: imageInput.value.trim(),
            shortDescription: descInput.value.trim()
        };

        try {
            if (isEditing) {
                await AdminSession.apiRequest("PUT", `/salles/${idInput.value}`, payload);
                Swal.fire({ icon: "success", title: "Salle modifiée", timer: 1500, showConfirmButton: false });
            } else {
                // Add default fields for creation
                payload.isActive = true;
                payload.content = { history: "", discoveries: [], impact: [], legacy: "", sources: [] };
                payload.quiz = [];
                
                await AdminSession.apiRequest("POST", "/salles", payload);
                Swal.fire({ icon: "success", title: "Salle ajoutée", timer: 1500, showConfirmButton: false });
            }
            
            closeModal();
            await loadSalles(); // Reload table
            
        } catch (err) {
            Swal.fire({
                icon: "error",
                title: "Erreur",
                text: err.message || "Impossible d'enregistrer la salle.",
                confirmButtonColor: "#B96F5D",
            });
        } finally {
            btn.disabled = false;
            btn.textContent = "Enregistrer";
        }
    });

    /* --- Delete --- */
    async function confirmDelete(salleId) {
        const salle = allSalles.find(s => s._id === salleId);
        if (!salle) return;

        const res = await Swal.fire({
            icon: "warning",
            title: "Supprimer cette salle ?",
            html: `<p>Voulez-vous vraiment supprimer <strong>${AdminSession.escapeHtml(salle.title)}</strong> ?</p><p>Cette action est irréversible.</p>`,
            showCancelButton: true,
            confirmButtonText: "Supprimer",
            cancelButtonText: "Annuler",
            confirmButtonColor: "#B96F5D",
        });

        if (!res.isConfirmed) return;

        try {
            await AdminSession.apiRequest("DELETE", `/salles/${salleId}`);
            allSalles = allSalles.filter(s => s._id !== salleId);
            
            const countEl = document.getElementById("countSalles");
            if (countEl) countEl.textContent = allSalles.length;
            
            renderTable(allSalles);
            Swal.fire({ icon: "success", title: "Supprimée", timer: 1200, showConfirmButton: false });
        } catch (err) {
            Swal.fire({ icon: "error", title: "Erreur", text: err.message || "Impossible de supprimer.", confirmButtonColor: "#B96F5D" });
        }
    }

    /* --- Sidebar / Logout Helpers --- */
    function bindSidebar() {
        const sidebar = document.getElementById("sidebar");
        document.getElementById("sidebarToggle")?.addEventListener("click", () => sidebar.classList.toggle("open"));
        document.getElementById("menuToggle")?.addEventListener("click", () => sidebar.classList.toggle("open"));
    }

    function bindLogout() {
        document.getElementById("logoutBtn")?.addEventListener("click", () => {
            Swal.fire({
                icon: "question",
                title: "Log out?",
                showCancelButton: true,
                confirmButtonText: "Log out",
                cancelButtonText: "Cancel",
                confirmButtonColor: "#4A4640",
            }).then(r => {
                if (r.isConfirmed) AdminSession.logout();
            });
        });
    }

});