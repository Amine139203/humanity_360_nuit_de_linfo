/* =========================================================
   SMART TO-DO — PROFILE CONTROLLER
   Handles: load user, edit fields, save changes to backend
========================================================= */

const BASE_URL = "http://localhost:3000";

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
                    resolve(
                        xhr.responseText
                            ? JSON.parse(xhr.responseText)
                            : {}
                    );
                } catch (e) {
                    reject(
                        new Error("Failed to parse response: " + e.message)
                    );
                }
            } else {
                let errorMessage = `Request failed (${xhr.status}): ${xhr.statusText}`;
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
   SESSION HELPERS
========================================================= */

function getSession() {
    try {
        const raw = localStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
    } catch (err) {
        console.error("[profile] Failed to parse session:", err);
        return null;
    }
}

function saveSession(user) {
    const existing = getSession() || {};
    const session = {
        id: user._id || user.id,
        username: user.username,
        email: user.email,
        phone: user.phone || existing.phone || "",
        status: user.status || "0",
        createdAt: user.createdAt || existing.createdAt,
        updatedAt: user.updatedAt || existing.updatedAt,
        loggedInAt: existing.loggedInAt || new Date().toISOString(),
    };
    localStorage.setItem("user", JSON.stringify(session));
}

/* =========================================================
   HELPERS
========================================================= */

function getInitials(name) {
    if (!name) return "??";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (
        parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
    ).toUpperCase();
}

function getMemberSince(user) {
    if (!user.createdAt) return new Date().getFullYear().toString();
    try {
        const date = new Date(user.createdAt);
        if (isNaN(date.getTime())) return new Date().getFullYear().toString();
        return date.getFullYear().toString();
    } catch (_) {
        return new Date().getFullYear().toString();
    }
}

function formatLastUpdate(user) {
    const raw = user.updatedAt || user.createdAt;
    if (!raw) return "—";
    try {
        return new Date(raw).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    } catch (_) {
        return "—";
    }
}

/* =========================================================
   POPULATE UI
========================================================= */

function populateProfileIntro(user) {
    const avatarEl = document.querySelector(".profile-intro .profile-avatar");
    if (avatarEl) avatarEl.textContent = getInitials(user.username || user.email);

    const nameEl = document.querySelector(".profile-intro strong");
    if (nameEl) nameEl.textContent = user.username || user.email || "User";

    const sinceEl = document.querySelector(".profile-intro small");
    if (sinceEl) sinceEl.textContent = `Member since ${getMemberSince(user)}`;
}

function populateAccountFields(user) {
    // Username
    const usernameInput = document.getElementById("username");
    if (usernameInput && usernameInput.hasAttribute("readonly")) {
        usernameInput.value = user.username || "";
    }

    // Email
    const emailInput = document.querySelector(
        '.profile-field input[type="email"]'
    );
    if (emailInput) emailInput.value = user.email || "";

    // Phone
    const phoneInput = document.getElementById("phone");
    if (phoneInput) {
        if (user.phone) {
            phoneInput.value = user.phone;
            phoneInput.placeholder = "";
        } else {
            phoneInput.value = "";
            phoneInput.placeholder = "Not set";
        }
    }

    // Password — masked
    const passwordInput = document.getElementById("password");
    if (passwordInput && passwordInput.hasAttribute("readonly")) {
        passwordInput.value = "••••••••••••";
    }

    // Last update
    const lastUpdateEl = document.querySelector(".account-footer p strong");
    if (lastUpdateEl) lastUpdateEl.textContent = formatLastUpdate(user);

    // Member since in sidebar
    const memberSinceEls = document.querySelectorAll(".member-meta strong");
    if (memberSinceEls.length >= 2) {
        memberSinceEls[1].textContent = getMemberSince(user);
    }
}

/* =========================================================
   LOAD PROFILE
========================================================= */

async function loadProfile() {
    const session = getSession();

    if (!session || !session.id) {
        console.warn("[profile] No session found → redirecting");
        window.location.replace("auth.html");
        return;
    }

    // 1. Instant render with cached data
    populateProfileIntro(session);
    populateAccountFields(session);

    // 2. Fetch fresh data from backend
    try {
        const freshUser = await makeRequest(
            `${BASE_URL}/users/${session.id}`,
            "GET"
        );

        if (freshUser && freshUser._id) {
            saveSession(freshUser);
            populateProfileIntro(freshUser);
            populateAccountFields(freshUser);
        }
    } catch (err) {
        console.warn("[profile] Could not fetch fresh user data:", err.message);
    }
}

/* =========================================================
   EDIT BUTTONS (toggle readonly)
========================================================= */

const originalValues = {
    username: "",
    password: "",
    phone: "",
};

function setupEditButtons() {
    document.querySelectorAll(".edit-btn").forEach((btn) => {
        btn.addEventListener("click", function () {
            const targetId = btn.getAttribute("data-target");
            const input = document.getElementById(targetId);
            if (!input) return;

            const isReadonly = input.hasAttribute("readonly");

            if (isReadonly) {
                // Enter edit mode
                originalValues[targetId] = input.value;

                input.removeAttribute("readonly");
                input.focus();

                // Password: clear mask so user types new password
                if (targetId === "password") {
                    input.value = "";
                    input.type = "password";
                    input.placeholder = "Enter new password";
                }

                btn.textContent = "Cancel";
                btn.classList.add("editing");
            } else {
                // Cancel → restore
                input.setAttribute("readonly", true);

                if (targetId === "password") {
                    input.value = "••••••••••••";
                    input.placeholder = "";
                } else {
                    input.value = originalValues[targetId] || "";
                }

                btn.textContent =
                    targetId === "password" ? "Change" : "Edit";
                btn.classList.remove("editing");
            }
        });
    });
}

/* =========================================================
   SAVE PROFILE → PUT /users/:id
========================================================= */

async function saveProfile() {
    const session = getSession();

    if (!session || !session.id) {
        Swal.fire({
            title: "Session expired",
            text: "Please log in again.",
            icon: "warning",
            confirmButtonColor: "#A8756F",
        }).then(() => window.location.replace("auth.html"));
        return;
    }

    const usernameInput = document.getElementById("username");
    const passwordInput = document.getElementById("password");

    const payload = {};

    // --- Username (only if unlocked) ---
    if (usernameInput && !usernameInput.hasAttribute("readonly")) {
        const newUsername = usernameInput.value.trim();

        if (!newUsername) {
            Swal.fire(
                "Missing username",
                "Username cannot be empty.",
                "warning"
            );
            return;
        }

        if (newUsername !== session.username) {
            payload.username = newUsername;
        }
    }
    // --- Phone (only if unlocked) ---
    const phoneInput = document.getElementById("phone");

    if (phoneInput && !phoneInput.hasAttribute("readonly")) {
        const newPhone = phoneInput.value.trim();

        // Allow empty phone (clears it) OR a valid format
        const phoneRegex = /^\+?[0-9\s\-()]{8,20}$/;

        if (newPhone && !phoneRegex.test(newPhone)) {
            Swal.fire(
                "Invalid phone number",
                "Please enter a valid phone number (8–20 digits).",
                "warning"
            );
            return;
        }

        if (newPhone !== (session.phone || "")) {
            payload.phone = newPhone;
        }
    }
    // --- Password (only if unlocked & changed) ---
    if (passwordInput && !passwordInput.hasAttribute("readonly")) {
        const newPassword = passwordInput.value;

        if (newPassword && newPassword !== "••••••••••••") {
            const strongRegex =
                /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W\_]).{8,}$/;

            if (!strongRegex.test(newPassword)) {
                Swal.fire(
                    "Weak password",
                    "Password must be 8+ chars, include uppercase, lowercase, number & special character.",
                    "warning"
                );
                return;
            }

            payload.newPassword = newPassword;
        }
    }

    // --- Nothing changed ---
    if (Object.keys(payload).length === 0) {
        Swal.fire({
            title: "No changes",
            text: "Nothing to update.",
            icon: "info",
            confirmButtonColor: "#87927F",
        });
        return;
    }

    const saveBtn = document.getElementById("saveProfile");
    const originalHTML = saveBtn ? saveBtn.innerHTML : "";

    try {
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = "Saving...";
        }

        const updatedUser = await makeRequest(
            `${BASE_URL}/users/${session.id}`,
            "PUT",
            payload
        );

        // Persist to localStorage
        saveSession(updatedUser);

        // Re-render
        populateProfileIntro(updatedUser);
        populateAccountFields(updatedUser);

        // Lock everything back + reset buttons
        document.querySelectorAll(".edit-btn").forEach((btn) => {
            btn.classList.remove("editing");
            btn.textContent =
                btn.getAttribute("data-target") === "password"
                    ? "Change"
                    : "Edit";
        });

        [usernameInput, passwordInput, phoneInput].forEach((inp) => {
        if (inp) {
                inp.setAttribute("readonly", true);
                if (inp !== phoneInput) inp.placeholder = "";
            }
        });

        if (phoneInput && !phoneInput.value) {
            phoneInput.placeholder = "Not set";
        }

        await Swal.fire({
            title: "Profile updated!",
            text: "Your changes have been saved.",
            icon: "success",
            confirmButtonColor: "#87927F",
            timer: 1800,
            showConfirmButton: false,
        });
    } catch (err) {
        console.error("Save profile error:", err);

        Swal.fire({
            title: "Update failed",
            text: err.message || "Something went wrong.",
            icon: "error",
            confirmButtonColor: "#A8756F",
        });
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = originalHTML;
        }
    }
}

function setupSaveButton() {
    const saveBtn = document.getElementById("saveProfile");
    if (!saveBtn) return;
    saveBtn.addEventListener("click", saveProfile);
}

/* =========================================================
   INIT
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    // Only run on the profile page
    if (!document.querySelector(".profile-intro")) return;

    loadProfile();
    setupEditButtons();
    setupSaveButton();
});