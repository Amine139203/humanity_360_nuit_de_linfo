const BASE_URL = (window.H360 && window.H360.API) || "http://localhost:3000";

/* =========================================================
REQUEST HELPER
========================================================= */
function makeRequest(url, method = "GET", data = null) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url, true);
        xhr.setRequestHeader("Content-Type", "application/json");

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    resolve(xhr.responseText ? JSON.parse(xhr.responseText) : {});
                } catch (e) {
                    reject(new Error("Failed to parse response: " + e.message));
                }
            } else {
                let errorMessage = `Request failed (${xhr.status})`;
                try {
                    const err = JSON.parse(xhr.responseText);
                    errorMessage = err.message || errorMessage;
                } catch (_) {}
                reject(new Error(errorMessage));
            }
        };

        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(data ? JSON.stringify(data) : null);
    });
}

/* =========================================================
UI HELPERS
========================================================= */
function hideAllAuthForms() {
    const forms = [".login-form", ".register-form", ".verification-form", ".forgot-form", ".reset-form"];
    forms.forEach(selector => {
        const element = document.querySelector(selector);
        if (element) element.classList.remove("active");
    });
}

function showLogin() {
    hideAllAuthForms();
    setTimeout(() => {
        const form = document.querySelector(".login-form");
        if (form) form.classList.add("active");
    }, 80);
}

function showRegister() {
    hideAllAuthForms();
    setTimeout(() => {
        const form = document.querySelector(".register-form");
        if (form) form.classList.add("active");
    }, 80);
}

function showVerification(email) {
    hideAllAuthForms();
    const emailElement = document.getElementById("verificationEmail");
    if (emailElement) emailElement.textContent = email;

    setTimeout(() => {
        const form = document.querySelector(".verification-form");
        if (form) form.classList.add("active");
    }, 80);
}

function showForgotPassword() {
    hideAllAuthForms();
    setTimeout(() => {
        const form = document.querySelector(".forgot-form");
        if (form) form.classList.add("active");
    }, 80);
}

function showResetPassword(email) {
    hideAllAuthForms();
    const emailElement = document.getElementById("resetEmail");
    if (emailElement) emailElement.textContent = email;

    setTimeout(() => {
        const form = document.querySelector(".reset-form");
        if (form) form.classList.add("active");
    }, 80);
}

function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);
    if (!input) return;

    if (input.type === "password") {
        input.type = "text";
        button.textContent = "○";
    } else {
        input.type = "password";
        button.textContent = "◉";
    }
}

window.showLogin = showLogin;
window.showRegister = showRegister;
window.togglePassword = togglePassword;

/* =========================================================
SESSION
========================================================= */
function saveSession(user) {
    const session = {
        id: user._id,
        username: user.username,
        email: user.email,
        phone: user.phone || "",
        status: user.status || "0",
        loggedInAt: new Date().toISOString()
    };
    localStorage.setItem("user", JSON.stringify(session));
}

function getRedirectTarget() {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    return next ? decodeURIComponent(next) : "profile.html";
}

/* =========================================================
DOM CONTENT LOADED
========================================================= */
document.addEventListener("DOMContentLoaded", () => {

    /* =================================================
       LOGIN
    ================================================= */
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        loginForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;

            if (!email || !password) {
                Swal.fire("Champs manquants", "Veuillez remplir tous les champs.", "warning");
                return;
            }

            const submitBtn = loginForm.querySelector(".submit-btn");
            const label = submitBtn?.querySelector("span");
            const originalText = label?.textContent || "Se connecter";

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    if (label) label.textContent = "Connexion...";
                }

                const user = await makeRequest(`${BASE_URL}/users/login`, "POST", { email, password });
                saveSession(user);

                await Swal.fire({
                    title: "Bon retour !",
                    text: `Bonjour ${user.username || user.email}`,
                    icon: "success",
                    confirmButtonColor: "#465744", // Vert Sauge
                    timer: 1500,
                    showConfirmButton: false
                });

                window.location.href = getRedirectTarget();

            } catch (err) {
                console.error("Login error:", err);
                Swal.fire({
                    title: "Échec de la connexion",
                    text: err.message || "Identifiants invalides.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D" // Terracotta
                });

                if (submitBtn) {
                    submitBtn.disabled = false;
                    if (label) label.textContent = originalText;
                }
            }
        });
    }

    /* =================================================
       REGISTER
    ================================================= */
    const registerForm = document.getElementById("registerForm");
    if (registerForm) {
        registerForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            const username = document.getElementById("username").value.trim();
            const email = document.getElementById("registerEmail").value.trim();
            const password = document.getElementById("registerPassword").value;
            const phone = document.getElementById("phone").value.trim();

            if (!username || !email || !password || !phone) {
                Swal.fire("Champs manquants", "Veuillez remplir tous les champs.", "warning");
                return;
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                Swal.fire("E-mail invalide", "Veuillez entrer un e-mail valide.", "warning");
                return;
            }

            const phoneRegex = /^\+?[0-9\s\-()]{8,20}$/;
            if (!phoneRegex.test(phone)) {
                Swal.fire("Téléphone invalide", "Veuillez entrer un numéro valide (8–20 chiffres).", "warning");
                return;
            }

            const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W\_]).{8,}$/;
            if (!strongRegex.test(password)) {
                Swal.fire("Mot de passe faible", "Il doit contenir 8+ caractères, majuscule, minuscule, chiffre & caractère spécial.", "warning");
                return;
            }

            const submitBtn = registerForm.querySelector(".submit-btn");
            const label = submitBtn?.querySelector("span");
            const originalText = label?.textContent || "Créer mon compte";

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    if (label) label.textContent = "Création...";
                }

                await makeRequest(`${BASE_URL}/users`, "POST", { username, email, password, phone });
                await makeRequest(`${BASE_URL}/users/verify-email`, "POST", { email });

                registerForm.reset();

                Swal.fire({
                    title: "Compte créé !",
                    text: "Nous avons envoyé un code de vérification à votre e-mail.",
                    icon: "success",
                    confirmButtonColor: "#465744",
                    confirmButtonText: "Vérifier l'e-mail"
                }).then(() => {
                    showVerification(email);
                });

            } catch (err) {
                console.error("Register error:", err);
                Swal.fire({
                    title: "Échec de l'inscription",
                    text: err.message || "Une erreur est survenue.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D"
                });
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    if (label) label.textContent = originalText;
                }
            }
        });
    }

    /* =================================================
       VERIFY EMAIL
    ================================================= */
    const verifyCodeForm = document.getElementById("verifyCodeForm");
    if (verifyCodeForm) {
        verifyCodeForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            const emailElement = document.getElementById("verificationEmail");
            const email = emailElement.textContent.trim();
            const code = document.getElementById("verificationCode").value.trim();

            if (!code) {
                Swal.fire("Code manquant", "Veuillez entrer le code.", "warning");
                return;
            }
            if (!/^\d{4}$/.test(code)) {
                Swal.fire("Code invalide", "Le code doit contenir 4 chiffres.", "warning");
                return;
            }

            try {
                await makeRequest(`${BASE_URL}/users/verify-code`, "POST", { email, code });
                document.getElementById("verificationCode").value = "";

                await Swal.fire({
                    title: "E-mail vérifié !",
                    text: "Votre compte est prêt. Vous pouvez vous connecter.",
                    icon: "success",
                    confirmButtonColor: "#465744"
                });

                showLogin();
            } catch (err) {
                Swal.fire({
                    title: "Échec de la vérification",
                    text: err.message || "Code invalide ou expiré.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D"
                });
            }
        });
    }

    /* =================================================
       RESEND REGISTRATION CODE
    ================================================= */
    const resendCodeBtn = document.getElementById("resendCodeBtn");
    if (resendCodeBtn) {
        resendCodeBtn.addEventListener("click", async function () {
            const email = document.getElementById("verificationEmail").textContent.trim();
            if (!email) return;

            try {
                resendCodeBtn.disabled = true;
                resendCodeBtn.textContent = "Envoi...";
                await makeRequest(`${BASE_URL}/users/resend-code`, "POST", { email });

                Swal.fire({
                    title: "Code envoyé !",
                    text: "Un nouveau code a été envoyé.",
                    icon: "success",
                    confirmButtonColor: "#465744"
                });
            } catch (err) {
                Swal.fire({
                    title: "Échec de l'envoi",
                    text: err.message || "Une erreur est survenue.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D"
                });
            } finally {
                resendCodeBtn.disabled = false;
                resendCodeBtn.textContent = "Renvoyer le code";
            }
        });
    }

    /* =================================================
       FORGOT PASSWORD LINK
    ================================================= */
    const forgotPasswordLink = document.getElementById("forgotPasswordLink");
    if (forgotPasswordLink) {
        forgotPasswordLink.addEventListener("click", function (event) {
            event.preventDefault();
            showForgotPassword();
        });
    }

    /* =================================================
       FORGOT PASSWORD → SEND CODE
    ================================================= */
    const forgotEmailForm = document.getElementById("forgotEmailForm");
    if (forgotEmailForm) {
        forgotEmailForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            const email = document.getElementById("forgotEmail").value.trim();

            if (!email) {
                Swal.fire("E-mail manquant", "Veuillez entrer votre e-mail.", "warning");
                return;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                Swal.fire("E-mail invalide", "Veuillez entrer un e-mail valide.", "warning");
                return;
            }

            const submitBtn = forgotEmailForm.querySelector(".submit-btn");
            const label = submitBtn?.querySelector("span");

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    if (label) label.textContent = "Envoi...";
                }

                await makeRequest(`${BASE_URL}/users/verify-email`, "POST", { email });
                showResetPassword(email);

                Swal.fire({
                    title: "Code envoyé !",
                    text: "Vérifiez votre e-mail pour le code à 4 chiffres.",
                    icon: "success",
                    confirmButtonColor: "#465744"
                });
            } catch (err) {
                Swal.fire({
                    title: "Échec de l'envoi",
                    text: err.message || "E-mail non trouvé.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D"
                });
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    if (label) label.textContent = "Envoyer le code";
                }
            }
        });
    }

    /* =================================================
       RESET PASSWORD
    ================================================= */
    const resetPasswordForm = document.getElementById("resetPasswordForm");
    if (resetPasswordForm) {
        resetPasswordForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            const email = document.getElementById("resetEmail").textContent.trim();
            const verificationCode = document.getElementById("resetCode").value.trim();
            const newPassword = document.getElementById("newPassword").value;
            const confirmPassword = document.getElementById("confirmPassword").value;

            if (!verificationCode || !newPassword || !confirmPassword) {
                Swal.fire("Champs manquants", "Veuillez remplir tous les champs.", "warning");
                return;
            }
            if (!/^\d{4}$/.test(verificationCode)) {
                Swal.fire("Code invalide", "Le code doit contenir 4 chiffres.", "warning");
                return;
            }
            if (newPassword !== confirmPassword) {
                Swal.fire("Mots de passe différents", "Les deux mots de passe doivent être identiques.", "warning");
                return;
            }

            const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W\_]).{8,}$/;
            if (!strongRegex.test(newPassword)) {
                Swal.fire("Mot de passe faible", "Il doit contenir 8+ caractères, majuscule, minuscule, chiffre & caractère spécial.", "warning");
                return;
            }

            const submitBtn = resetPasswordForm.querySelector(".submit-btn");
            const label = submitBtn?.querySelector("span");

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    if (label) label.textContent = "Réinitialisation...";
                }

                await makeRequest(`${BASE_URL}/users/reset-password`, "POST", { email, verificationCode, newPassword });
                resetPasswordForm.reset();

                await Swal.fire({
                    title: "Mot de passe modifié !",
                    text: "Vous pouvez maintenant vous connecter.",
                    icon: "success",
                    confirmButtonColor: "#465744"
                });

                showLogin();
            } catch (err) {
                Swal.fire({
                    title: "Échec",
                    text: err.message || "Code invalide ou expiré.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D"
                });
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    if (label) label.textContent = "Réinitialiser";
                }
            }
        });
    }

    /* =================================================
       RESEND RESET CODE
    ================================================= */
    const resendResetCodeBtn = document.getElementById("resendResetCodeBtn");
    if (resendResetCodeBtn) {
        resendResetCodeBtn.addEventListener("click", async function () {
            const email = document.getElementById("resetEmail").textContent.trim();
            if (!email) return;

            try {
                resendResetCodeBtn.disabled = true;
                resendResetCodeBtn.textContent = "Envoi...";
                await makeRequest(`${BASE_URL}/users/resend-code`, "POST", { email });

                Swal.fire({
                    title: "Nouveau code envoyé !",
                    text: "Vérifiez votre e-mail.",
                    icon: "success",
                    confirmButtonColor: "#465744"
                });
            } catch (err) {
                Swal.fire({
                    title: "Échec de l'envoi",
                    text: err.message || "Une erreur est survenue.",
                    icon: "error",
                    confirmButtonColor: "#B96F5D"
                });
            } finally {
                resendResetCodeBtn.disabled = false;
                resendResetCodeBtn.textContent = "Renvoyer le code";
            }
        });
    }

});