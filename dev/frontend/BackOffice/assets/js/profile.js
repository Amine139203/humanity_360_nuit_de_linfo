document.addEventListener("DOMContentLoaded", async () => {

    /* =========================================================
       🔒 Auth guard
    ========================================================= */

    const cachedAdmin = AdminSession.requireAdmin();
    if (!cachedAdmin) return;

    AdminSession.paintSidebarAdmin(cachedAdmin);
    AdminSession.refreshSidebarCounters();


    /* =========================================================
       Sidebar / Logout
    ========================================================= */

    const sidebar = document.getElementById("sidebar");

    document.getElementById("sidebarToggle")?.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

    document.getElementById("menuToggle")?.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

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


    /* =========================================================
       Fetch fresh admin data
    ========================================================= */

    let currentAdmin = cachedAdmin;

    try {
        const fresh = await AdminSession.apiRequest(
            "GET",
            `/admins/${cachedAdmin._id}`
        );

        currentAdmin = {
            _id: fresh._id,
            username: fresh.username,
            email: fresh.email,
            createdAt: fresh.createdAt,
        };

        localStorage.setItem("admin", JSON.stringify({
            _id: currentAdmin._id,
            username: currentAdmin.username,
            email: currentAdmin.email,
        }));

        AdminSession.paintSidebarAdmin(currentAdmin);

    } catch (err) {
        console.warn("Could not fetch fresh admin data:", err);
    }


    /* =========================================================
       Form
    ========================================================= */

    const form = document.getElementById("profileForm");
    const usernameInput = document.getElementById("username");
    const emailInput = document.getElementById("email");
    const currentPasswordInput = document.getElementById("currentPassword");
    const newPasswordInput = document.getElementById("newPassword");
    const submitBtn = document.getElementById("submitBtn");
    const resetBtn = document.getElementById("resetBtn");


    resetBtn?.addEventListener("click", () => {
        usernameInput.value = currentAdmin.username || "";
        emailInput.value = currentAdmin.email || "";
        currentPasswordInput.value = "";
        newPasswordInput.value = "";
    });


    form?.addEventListener("submit", async (e) => {
        e.preventDefault();

        const username = usernameInput.value.trim();
        const email = emailInput.value.trim();
        const currentPwd = currentPasswordInput.value;
        const newPwd = newPasswordInput.value;

        if (!username || !email) {
            Swal.fire({
                icon: "warning",
                title: "Missing fields",
                text: "Username and email are required.",
                confirmButtonColor: "#4A4640",
            });
            return;
        }

        if (newPwd && !currentPwd) {
            Swal.fire({
                icon: "warning",
                title: "Current password required",
                text: "Enter your current password to change it.",
                confirmButtonColor: "#4A4640",
            });
            return;
        }

        const payload = { username, email };
        if (newPwd) {
            payload.newPassword = newPwd;
        }

        submitBtn.disabled = true;
        const originalLabel = submitBtn.innerHTML;
        submitBtn.innerHTML = "Saving…";

        try {

            if (newPwd && currentPwd) {
                const testRes = await fetch(
                    `${AdminSession.BASE_URL}/admins/login`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            email: currentAdmin.email,
                            password: currentPwd,
                        }),
                    }
                );

                if (!testRes.ok) {
                    throw new Error("Current password is incorrect.");
                }
            }

            const updated = await AdminSession.apiRequest(
                "PUT",
                `/admins/${currentAdmin._id}`,
                payload
            );

            const nextAdmin = {
                _id: updated._id,
                username: updated.username,
                email: updated.email,
                createdAt: updated.createdAt || currentAdmin.createdAt,
            };

            localStorage.setItem("admin", JSON.stringify({
                _id: nextAdmin._id,
                username: nextAdmin.username,
                email: nextAdmin.email,
            }));

            currentAdmin = nextAdmin;

            AdminSession.paintSidebarAdmin(currentAdmin);

            currentPasswordInput.value = "";
            newPasswordInput.value = "";

            await Swal.fire({
                icon: "success",
                title: "Profile updated",
                text: "Your changes have been saved.",
                confirmButtonColor: "#4A4640",
                timer: 1800,
                showConfirmButton: false,
            });

        } catch (err) {
            console.error("Profile update error:", err);

            Swal.fire({
                icon: "error",
                title: "Update failed",
                text: err.message || "Something went wrong.",
                confirmButtonColor: "#4A4640",
            });

        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalLabel;
        }
    });

});