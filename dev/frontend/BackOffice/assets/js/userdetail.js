document.addEventListener("DOMContentLoaded", async () => {

    /* --- Auth guard --- */
    const admin = AdminSession.requireAdmin();
    if (!admin) return;

    AdminSession.paintSidebarAdmin(admin);
    AdminSession.refreshSidebarCounters();
    bindSidebar();
    bindLogout();


    /* --- Get user id from URL --- */
    const params = new URLSearchParams(window.location.search);
    const userId = params.get("id");

    if (!userId) {
        Swal.fire({
            icon: "error",
            title: "Missing user ID",
            confirmButtonColor: "#4A4640",
        }).then(() => {
            window.location.href = "userslist.html";
        });
        return;
    }


    /* --- Load user --- */
    let user = null;

    try {
        user = await AdminSession.apiRequest("GET", `/users/${userId}`);
    } catch (err) {
        Swal.fire({
            icon: "error",
            title: "User not found",
            text: err.message || "",
            confirmButtonColor: "#4A4640",
        }).then(() => {
            window.location.href = "userslist.html";
        });
        return;
    }

    paintUser(user);


    function paintUser(u) {
        const initial = AdminSession.initials(u.username || "?");

        document.getElementById("detailAvatar").textContent = initial;
        document.getElementById("detailUsername").textContent = u.username || "User";
        document.getElementById("detailEmail").textContent = u.email || "—";

        const statusEl = document.getElementById("detailStatus");
        if (statusEl) {
            const isBanned = u.status === "1";
            statusEl.textContent = isBanned ? "banned" : "active";
            statusEl.classList.toggle("badge--failed", isBanned);
            statusEl.classList.toggle("badge--success", !isBanned);
        }

        document.getElementById("metaPhone").textContent = u.phone || "—";
        document.getElementById("metaRole").textContent = u.role || "user";
        document.getElementById("metaJoined").textContent = AdminSession.formatDate(u.createdAt);
        document.getElementById("metaId").textContent = u._id || "—";

        document.getElementById("viewTitle").textContent = u.username || "Profile";
    }


    /* --- Delete --- */
    document.getElementById("deleteUserBtn")?.addEventListener("click", async () => {
        const label = user.username || user.email;

        const res = await Swal.fire({
            icon: "warning",
            title: "Delete this user?",
            html: `
                <p>You are about to delete <strong>${AdminSession.escapeHtml(label)}</strong>.</p>
                <p>This cannot be undone.</p>
            `,
            showCancelButton: true,
            confirmButtonText: "Delete",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#A8756F",
        });

        if (!res.isConfirmed) return;

        const btn = document.getElementById("deleteUserBtn");
        btn.disabled = true;
        btn.textContent = "Deleting…";

        try {
            await AdminSession.apiRequest("DELETE", `/users/${userId}`);

            await Swal.fire({
                icon: "success",
                title: "User deleted",
                timer: 1200,
                showConfirmButton: false,
            });

            window.location.href = "userslist.html";
        } catch (err) {
            Swal.fire({
                icon: "error",
                title: "Delete failed",
                text: err.message || "",
                confirmButtonColor: "#4A4640",
            });
            btn.disabled = false;
            btn.textContent = "Delete this user";
        }
    });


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