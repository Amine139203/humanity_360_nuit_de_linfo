document.addEventListener("DOMContentLoaded", async () => {

    /* --- Auth guard --- */
    const admin = AdminSession.requireAdmin();
    if (!admin) return;

    AdminSession.paintSidebarAdmin(admin);
    AdminSession.refreshSidebarCounters();
    bindSidebar();
    bindLogout();


    /* --- State --- */
    let allContacts = [];
    let allUsers = [];


    /* --- DOM --- */
    const listEl = document.getElementById("contactsList");
    const searchInput = document.getElementById("contactSearch");
    const countEl = document.getElementById("countContacts");


    /* --- Load --- */
    await Promise.all([
        loadUsers(),
        loadContacts(),
    ]);


    async function loadUsers() {
        try {
            const res = await AdminSession.apiRequest("GET", "/users");
            allUsers = Array.isArray(res) ? res : (res?.users || []);
        } catch (_) {
            allUsers = [];
        }
    }


    async function loadContacts() {
        listEl.innerHTML = `<div class="empty-state"><p>Loading…</p></div>`;

        try {
            const res = await AdminSession.apiRequest("GET", "/contacts");
            allContacts = Array.isArray(res) ? res : (res?.contacts || []);

            if (countEl) countEl.textContent = allContacts.length;
            renderList(allContacts);
        } catch (err) {
            console.error(err);
            listEl.innerHTML = `
                <div class="empty-state">
                    <p>Unable to load contacts: ${AdminSession.escapeHtml(err.message)}</p>
                </div>
            `;
        }
    }


    function findMatchingUser(contact) {
        if (!allUsers.length) return null;

        const email = (contact.email || "").toLowerCase().trim();
        const username = (contact.username || "").toLowerCase().trim();

        return (
            allUsers.find(u => (u.email || "").toLowerCase() === email) ||
            allUsers.find(u => (u.username || "").toLowerCase() === username) ||
            null
        );
    }


    function renderList(contacts) {
        if (!contacts.length) {
            listEl.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">✉</div>
                    <p>No messages yet.</p>
                </div>
            `;
            return;
        }

        listEl.innerHTML = contacts.map(c => {
            const matched = findMatchingUser(c);

            const displayName = c.username || (matched && matched.username) || "Anonymous";
            const displayEmail = c.email || (matched && matched.email) || "";
            const initials = AdminSession.initials(displayName);

            const userBadge = matched
                ? `<span class="badge badge--success" style="font-size:9.5px; margin-left:6px;">registered</span>`
                : `<span class="badge badge--warn" style="font-size:9.5px; margin-left:6px;">guest</span>`;

            return `
                <div class="contact-item">

                    <div class="contact-item-header">

                        <div class="contact-item-user">
                            <div class="contact-item-avatar">
                                ${AdminSession.escapeHtml(initials)}
                            </div>
                            <div>
                                <strong>
                                    ${AdminSession.escapeHtml(displayName)}
                                    ${userBadge}
                                </strong>
                                <small>${AdminSession.escapeHtml(displayEmail)}</small>
                            </div>
                        </div>

                        <div class="contact-item-meta">
                            <span>${AdminSession.formatDateTime(c.createdAt)}</span>
                            ${
                                c.topic
                                    ? `<span class="contact-topic-badge">${AdminSession.escapeHtml(c.topic)}</span>`
                                    : ""
                            }
                        </div>

                    </div>

                    <div class="contact-item-body">
                        ${AdminSession.escapeHtml(c.message || "")}
                    </div>

                    <div class="contact-item-actions">
                        <button
                            type="button"
                            class="btn-icon btn-icon--danger"
                            data-delete="${c._id}"
                            title="Delete message"
                        >×</button>
                    </div>

                </div>
            `;
        }).join("");

        listEl.querySelectorAll("[data-delete]").forEach(btn => {
            btn.addEventListener("click", () => confirmDelete(btn.dataset.delete));
        });
    }


    async function confirmDelete(contactId) {
        const res = await Swal.fire({
            icon: "warning",
            title: "Delete message?",
            text: "This contact message will be permanently removed.",
            showCancelButton: true,
            confirmButtonText: "Delete",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#A8756F",
        });

        if (!res.isConfirmed) return;

        try {
            await AdminSession.apiRequest("DELETE", `/contacts/${contactId}`);

            allContacts = allContacts.filter(c => c._id !== contactId);

            if (countEl) countEl.textContent = allContacts.length;

            const q = searchInput.value.trim().toLowerCase();
            const filtered = q
                ? allContacts.filter(c =>
                    (c.username || "").toLowerCase().includes(q) ||
                    (c.email || "").toLowerCase().includes(q) ||
                    (c.topic || "").toLowerCase().includes(q) ||
                    (c.message || "").toLowerCase().includes(q))
                : allContacts;
            renderList(filtered);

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
                text: err.message || "",
                confirmButtonColor: "#4A4640",
            });
        }
    }


    /* --- Search --- */
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            const q = searchInput.value.trim().toLowerCase();
            const filtered = q
                ? allContacts.filter(c =>
                    (c.username || "").toLowerCase().includes(q) ||
                    (c.email || "").toLowerCase().includes(q) ||
                    (c.topic || "").toLowerCase().includes(q) ||
                    (c.message || "").toLowerCase().includes(q))
                : allContacts;
            renderList(filtered);
        });
    }


    /* --- Sidebar / Logout --- */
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