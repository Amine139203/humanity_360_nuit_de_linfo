// assets/js/profile.js
(function () {
    const API = (window.H360 && window.H360.API) || "http://localhost:3000";

    function getSession() {
        try { return JSON.parse(localStorage.getItem("user")); }
        catch { return null; }
    }

    async function loadProfile() {
        const session = getSession();
        if (!session || !session.id) {
            window.location.href = "auth.html?next=profile.html";
            return;
        }

        try {
            const res = await fetch(`${API}/users/${session.id}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const user = await res.json();

            const avatar = document.getElementById("profileAvatar");
            if (avatar) avatar.textContent = (user.username || "?").charAt(0).toUpperCase();

            const nameEl = document.getElementById("profileName");
            if (nameEl) nameEl.textContent = user.username || "—";

            const userEl = document.getElementById("username");
            if (userEl) userEl.value = user.username || "";

            const emailEl = document.getElementById("email");
            if (emailEl) emailEl.value = user.email || "";

            const phoneEl = document.getElementById("phone");
            if (phoneEl) phoneEl.value = user.phone || "";

            if (user.createdAt) {
                const d = new Date(user.createdAt).toLocaleDateString("fr-FR");
                const since = document.getElementById("profileMemberSince");
                if (since) since.textContent = `Membre depuis ${d}`;
                const since2 = document.getElementById("memberSince");
                if (since2) since2.textContent = d;
            }

            const lastUpd = document.getElementById("lastUpdate");
            if (lastUpd) lastUpd.textContent = new Date().toLocaleDateString("fr-FR");
        } catch (err) {
            console.error(err);
            if (window.Swal) {
                Swal.fire("Erreur", "Impossible de charger le profil.", "error");
            }
        }
    }

    function bindEdits() {
        document.querySelectorAll(".edit-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const target = btn.dataset.target;
                const input = document.getElementById(target);
                if (!input) return;

                if (target === "password") {
                    promptPasswordChange();
                    return;
                }

                input.removeAttribute("readonly");
                input.focus();
            });
        });

        const saveBtn = document.getElementById("saveProfile");
        if (saveBtn) {
            saveBtn.addEventListener("click", saveProfile);
        }
    }

    async function saveProfile() {
        const session = getSession();
        if (!session) return;

        const updates = {
            username: (document.getElementById("username")?.value || "").trim(),
            phone: (document.getElementById("phone")?.value || "").trim(),
        };

        if (!updates.username) {
            if (window.Swal) Swal.fire("Champ requis", "Le nom d'utilisateur est requis.", "warning");
            return;
        }

        try {
            const res = await fetch(`${API}/users/${session.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || "Échec de la mise à jour");
            }
            const updated = await res.json();
            localStorage.setItem("user", JSON.stringify({
                ...session,
                username: updated.username,
                phone: updated.phone,
            }));

            if (window.Swal) {
                Swal.fire("Enregistré", "Vos informations ont été mises à jour.", "success");
            }
        } catch (err) {
            if (window.Swal) Swal.fire("Erreur", err.message, "error");
        }
    }

    async function promptPasswordChange() {
        const session = getSession();
        if (!session) return;

        const { value: newPassword } = await Swal.fire({
            title: "Nouveau mot de passe",
            input: "password",
            inputPlaceholder: "8+ caractères, maj, min, chiffre, spécial",
            showCancelButton: true,
            confirmButtonColor: "#465744",
            cancelButtonColor: "#B96F5D",
            confirmButtonText: "Enregistrer",
            cancelButtonText: "Annuler",
            inputValidator: (value) => {
                if (!value) return "Mot de passe requis";
                const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W\_]).{8,}$/;
                if (!strongRegex.test(value)) {
                    return "Doit contenir 8+ caractères, majuscule, minuscule, chiffre & caractère spécial.";
                }
                return null;
            }
        });

        if (!newPassword) return;

        try {
            const res = await fetch(`${API}/users/${session.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ newPassword }),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || "Échec");
            }
            Swal.fire("Mot de passe modifié", "Vous pouvez l'utiliser dès maintenant.", "success");
        } catch (err) {
            Swal.fire("Erreur", err.message, "error");
        }
    }

    function bindLogout() {
        document.querySelectorAll('a[href="auth.html"]').forEach(link => {
            if (link.textContent.toLowerCase().includes("déconnexion")) {
                link.addEventListener("click", (e) => {
                    e.preventDefault();
                    localStorage.removeItem("user");
                    window.location.href = "auth.html";
                });
            }
        });
    }

    document.addEventListener("DOMContentLoaded", () => {
        loadProfile();
        bindEdits();
        bindLogout();
    });
})();