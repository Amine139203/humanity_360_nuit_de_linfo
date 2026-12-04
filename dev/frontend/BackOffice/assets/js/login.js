document.addEventListener("DOMContentLoaded", () => {

    const BASE_URL = "http://localhost:3000";


    /* =========================================================
       Si déjà connecté en tant qu'admin → redirection dashboard
    ========================================================= */

    try {
        const existing = JSON.parse(localStorage.getItem("admin"));
        if (existing && existing._id) {
            window.location.href = "index.html";
            return;
        }
    } catch (_) {
        /* ignore */
    }


    /* =========================================================
       DOM
    ========================================================= */

    const form         = document.getElementById("loginForm");
    const emailInput   = document.getElementById("email");
    const passInput    = document.getElementById("password");
    const loginBtn     = document.getElementById("loginBtn");
    const togglePass   = document.getElementById("togglePassword");
    const errorBox     = document.getElementById("loginError");


    /* =========================================================
       Toggle password visibility
    ========================================================= */

    if (togglePass && passInput) {
        togglePass.addEventListener("click", () => {
            const isHidden = passInput.type === "password";
            passInput.type = isHidden ? "text" : "password";
            togglePass.textContent = isHidden ? "◌" : "◉";
        });
    }


    /* =========================================================
       Error helpers
    ========================================================= */

    function showError(msg) {
        if (!errorBox) return;
        errorBox.textContent = msg;
        errorBox.style.display = "block";
    }

    function hideError() {
        if (!errorBox) return;
        errorBox.style.display = "none";
        errorBox.textContent = "";
    }


    /* =========================================================
       Submit
    ========================================================= */

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            hideError();

            const email    = emailInput.value.trim();
            const password = passInput.value;

            if (!email || !password) {
                showError("Please fill in both fields.");
                return;
            }

            loginBtn.disabled = true;
            loginBtn.querySelector(".btn-label").textContent = "Signing in…";

            try {
                const res = await fetch(`${BASE_URL}/admins/login`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password }),
                });

                const text = await res.text();
                let data = null;
                try {
                    data = text ? JSON.parse(text) : null;
                } catch (_) {
                    data = null;
                }

                if (!res.ok) {
                    const msg =
                        (data && data.message) ||
                        `Login failed (${res.status})`;

                    showError(msg);
                    return;
                }

                if (!data || !data._id) {
                    showError("Invalid server response.");
                    return;
                }


                /* ---------- Sauvegarde session admin ---------- */

                const adminSession = {
                    _id: data._id,
                    username: data.username,
                    email: data.email,
                };

                localStorage.setItem(
                    "admin",
                    JSON.stringify(adminSession)
                );


                /* ---------- Success feedback ---------- */

                                await Swal.fire({
                    icon: "success",
                    title: "Bienvenue",
                    html: `<p>Connecté en tant que <strong>${data.username || data.email}</strong>.</p>`,
                    timer: 1200,
                    showConfirmButton: false,
                });


                /* ---------- Redirection ---------- */

                window.location.href = "index.html";

            } catch (err) {
                console.error("Login error:", err);
                showError("Cannot connect to server. Please try again.");
            } finally {
                loginBtn.disabled = false;
                loginBtn.querySelector(".btn-label").textContent = "Sign in";
            }
        });
    }

});