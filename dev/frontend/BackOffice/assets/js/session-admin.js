/* =========================================================
   ADMIN SESSION — guard + helpers partagés
   ========================================================= */

const AdminSession = (() => {

    const BASE_URL = "http://localhost:3000";
    // const ANALYTICS_URL = "http://localhost:5001"; // Removed since you don't use Flask

    function getAdmin() {
        try {
            const raw = localStorage.getItem("admin");
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function requireAdmin() {
        const admin = getAdmin();
        if (!admin || !admin._id) {
            window.location.href = "login.html";
            return null;
        }
        return admin;
    }

    function logout() {
        localStorage.removeItem("admin");
        window.location.href = "login.html";
    }

    async function apiRequest(method, path, body = null) {
        const options = {
            method,
            headers: { "Content-Type": "application/json" },
        };
        if (body !== null) options.body = JSON.stringify(body);

        const res = await fetch(`${BASE_URL}${path}`, options);
        const text = await res.text();
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }

        if (!res.ok) {
            const err = new Error((data && data.message) || `Request failed (${res.status})`);
            err.status = res.status;
            err.data = data;
            throw err;
        }
        return data;
    }

    /* --- helpers UI --- */
    function escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str == null ? "" : String(str);
        return div.innerHTML;
    }

    function initials(name) {
        if (!name) return "?";
        return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0).toUpperCase()).join("");
    }

    function formatDate(d) {
        if (!d) return "—";
        const date = new Date(d);
        if (isNaN(date.getTime())) return "—";
        return date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
    }

    function formatDateTime(d) {
        if (!d) return "—";
        const date = new Date(d);
        if (isNaN(date.getTime())) return "—";
        return date.toLocaleString("en-US", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }

    function paintSidebarAdmin(admin) {
        const initial = (admin.username || "A").charAt(0).toUpperCase();
        const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text || ""; };

        set("adminName", admin.username);
        set("adminInitial", initial);
        
        const roleEl = document.getElementById("adminRole");
        if (roleEl && !roleEl.textContent.trim()) roleEl.textContent = "Curator";

        set("topbarAvatar", initial);
        set("profileAvatarLarge", initial);
        set("profileDisplayName", admin.username);
        set("profileDisplayEmail", admin.email);
        set("metaUsername", admin.username);
        set("metaEmail", admin.email);
        set("metaId", admin._id);
        set("metaCreated", admin.createdAt ? new Date(admin.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) : "—");

        const userInput = document.getElementById("username");
        const emailInput = document.getElementById("email");
        if (userInput) userInput.value = admin.username || "";
        if (emailInput) emailInput.value = admin.email || "";
    }

        async function refreshSidebarCounters() {
        // Compter les utilisateurs
        try {
            const users = await apiRequest("GET", "/users");
            const arr = Array.isArray(users) ? users : (users?.users || []);
            const el = document.getElementById("countUsers");
            if (el) el.textContent = arr.length;
        } catch (_) { }

        // Compter les messages
        try {
            const contacts = await apiRequest("GET", "/contacts");
            const arr = Array.isArray(contacts) ? contacts : (contacts?.contacts || []);
            const el = document.getElementById("countContacts");
            if (el) el.textContent = arr.length;
        } catch (_) { }

        // Compter les salles (NOUVEAU)
        try {
            const salles = await apiRequest("GET", "/salles");
            const arr = Array.isArray(salles) ? salles : (salles?.salles || []);
            const el = document.getElementById("countSalles");
            if (el) el.textContent = arr.length;
        } catch (_) { }
    }
    return {
        BASE_URL,
        getAdmin,
        requireAdmin,
        logout,
        apiRequest,
        escapeHtml,
        initials,
        formatDate,
        formatDateTime,
        paintSidebarAdmin,
        refreshSidebarCounters,
    };

})();