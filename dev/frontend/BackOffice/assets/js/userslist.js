document.addEventListener("DOMContentLoaded", async () => {

    /* --- Auth guard --- */
    const admin = AdminSession.requireAdmin();
    if (!admin) return;

    AdminSession.paintSidebarAdmin(admin);
    AdminSession.refreshSidebarCounters();
    bindSidebar();
    bindLogout();


    /* --- State --- */
    let allUsers = [];


    /* --- DOM --- */
    const tbody = document.getElementById("usersTableBody");
    const searchInput = document.getElementById("userSearch");


    /* --- Load --- */
    await loadUsers();


    async function loadUsers() {
        tbody.innerHTML = `<tr><td colspan="5" class="td-empty">Loading…</td></tr>`;

        try {
            const res = await AdminSession.apiRequest("GET", "/users");
            allUsers = Array.isArray(res) ? res : (res?.users || []);

            updateCounters();
            renderTable(allUsers);
        } catch (err) {
            console.error(err);
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="td-empty">
                        Unable to load users: ${AdminSession.escapeHtml(err.message)}
                    </td>
                </tr>
            `;
        }
    }


    function updateCounters() {
        const el = document.getElementById("countUsers");
        if (el) el.textContent = allUsers.length;
    }


    function renderTable(users) {
        if (!users.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="td-empty">No users found.</td></tr>`;
            return;
        }

        tbody.innerHTML = users.map(u => `
            <tr>
                <td>
                    <div class="table-name">
                        <span class="table-avatar">
                            ${AdminSession.escapeHtml(AdminSession.initials(u.username))}
                        </span>
                        <span>${AdminSession.escapeHtml(u.username || "User")}</span>
                    </div>
                </td>
                <td>${AdminSession.escapeHtml(u.email || "—")}</td>
                <td>${AdminSession.escapeHtml(u.phone || "—")}</td>
                <td>${AdminSession.formatDate(u.createdAt)}</td>
                <td class="td-actions">
                    <a
                        href="userdetail.html?id=${u._id}"
                        class="btn-icon"
                        title="View"
                    >→</a>
                    <button
                        type="button"
                        class="btn-icon btn-icon--danger"
                        data-delete="${u._id}"
                        title="Delete"
                        style="margin-left:6px;"
                    >×</button>
                </td>
            </tr>
        `).join("");

        tbody.querySelectorAll("[data-delete]").forEach(btn => {
            btn.addEventListener("click", () => confirmDelete(btn.dataset.delete));
        });
    }


    async function confirmDelete(userId) {
        const user = allUsers.find(u => u._id === userId);
        const label = user ? (user.username || user.email) : "this user";

        const res = await Swal.fire({
            icon: "warning",
            title: "Delete user?",
            html: `<p>You are about to delete <strong>${AdminSession.escapeHtml(label)}</strong>.</p>`,
            showCancelButton: true,
            confirmButtonText: "Delete",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#A8756F",
        });

        if (!res.isConfirmed) return;

        try {
            await AdminSession.apiRequest("DELETE", `/users/${userId}`);

            allUsers = allUsers.filter(u => u._id !== userId);
            updateCounters();

            const q = searchInput.value.trim().toLowerCase();
            const filtered = q
                ? allUsers.filter(u =>
                    (u.username || "").toLowerCase().includes(q) ||
                    (u.email || "").toLowerCase().includes(q))
                : allUsers;
            renderTable(filtered);

            Swal.fire({
                icon: "success",
                title: "Deleted",
                timer: 1200,
                showConfirmButton: false,
            });
        } catch (err) {
            Swal.fire({
                icon: "error",
                title: "Delete failed",
                text: err.message || "Something went wrong.",
                confirmButtonColor: "#4A4640",
            });
        }
    }


    /* --- Search --- */
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            const q = searchInput.value.trim().toLowerCase();
            const filtered = q
                ? allUsers.filter(u =>
                    (u.username || "").toLowerCase().includes(q) ||
                    (u.email || "").toLowerCase().includes(q))
                : allUsers;
            renderTable(filtered);
        });
    }


    /* --- Sidebar / Logout --- */
    function bindSidebar() {
        const sidebar = document.getElementById("sidebar");
        const toggle1 = document.getElementById("sidebarToggle");
        const toggle2 = document.getElementById("menuToggle");

        toggle1?.addEventListener("click", () => sidebar.classList.toggle("open"));
        toggle2?.addEventListener("click", () => sidebar.classList.toggle("open"));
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