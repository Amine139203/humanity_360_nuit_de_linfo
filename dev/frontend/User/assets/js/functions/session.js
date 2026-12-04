(function () {
    "use strict";

    /* ================= CONFIG ================= */

    const STORAGE_KEY = "user"; // key used in localStorage

    // Pages that ANYONE can access (no login required)
    const PUBLIC_PAGES = [
        "",
        "index.html",
        "auth.html",
        "about.html",
        "contact.html",
        "news.html",
        "single-news.html",
    ];

    // Pages that ONLY logged-in users can access
    const PROTECTED_PAGES = [
        "profile.html",
        "reminders.html",
    ];

    const LOGIN_PAGE = "auth.html";


    /* ================= HELPERS ================= */

    function currentPage() {
        const path = window.location.pathname.split("/").pop();
        return path === "" ? "index.html" : path;
    }

    function getUser() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            console.error("[session] Failed to parse user:", err);
            return null;
        }
    }

    function isLoggedIn() {
        const user = getUser();
        return !!(user && user.id && user.email);
    }

    function redirectToLogin() {
        // Keep the page the user was trying to visit, so we can come back later
        const next = encodeURIComponent(currentPage());
        window.location.replace(`${LOGIN_PAGE}?next=${next}`);
    }


    /* ================= ROUTE GUARD ================= */

    const page = currentPage();

    // 1. Block protected pages for guests
    if (PROTECTED_PAGES.includes(page) && !isLoggedIn()) {
        console.warn("[session] 🔒 Access denied → redirecting to login");
        redirectToLogin();
        return;
    }

    // 2. If already logged in and visiting auth.html → send to profile
    if (page === "auth.html" && isLoggedIn()) {
        console.log("[session] ✅ Already logged in → redirecting to profile");
        window.location.replace("profile.html");
        return;
    }


    /* ================= USER DISPLAY ================= */

    function populateUserInfo() {
        const user = getUser();
        if (!user) return;

        // Any element with id="usernameA" gets the username
        document.querySelectorAll("#usernameA").forEach((el) => {
            el.textContent = user.username || user.email || "User";
        });

        // Any element with [data-user-field="X"] gets that field
        document
            .querySelectorAll("[data-user-field]")
            .forEach((el) => {
                const field = el.getAttribute("data-user-field");
                if (user[field] !== undefined && user[field] !== null) {
                    el.textContent = user[field];
                }
            });
    }


    /* ================= LOGOUT ================= */

    /**
     * Logs the user out with a confirmation modal (SweetAlert2).
     * Exposed globally so HTML can do: <button onclick="logout()">
     */
    window.logout = function logout() {
        const doLogout = () => {
            localStorage.removeItem(STORAGE_KEY);

            Swal.fire({
                title: "Logged out",
                text: "See you soon 👋",
                icon: "success",
                timer: 1500,
                showConfirmButton: false,
                willClose: () => {
                    window.location.replace(LOGIN_PAGE);
                },
            });
        };

        // If SweetAlert is loaded → ask first
        if (typeof Swal !== "undefined") {
            Swal.fire({
                title: "Log out?",
                text: "You will be redirected to the login page.",
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: "#A8756F",
                cancelButtonColor: "#87927F",
                confirmButtonText: "Yes, log out",
                cancelButtonText: "Cancel",
            }).then((result) => {
                if (result.isConfirmed) doLogout();
            });
        } else {
            if (confirm("Log out?")) doLogout();
        }
    };


    /* ================= INIT ================= */

    function init() {
        populateUserInfo();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

})();