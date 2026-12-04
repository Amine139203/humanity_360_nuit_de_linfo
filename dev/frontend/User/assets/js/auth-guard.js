// assets/js/auth-guard.js
(function () {
    // 1. Check if the user is logged in
    let session = null;
    try {
        session = JSON.parse(localStorage.getItem("user"));
    } catch (e) {
        // Ignore parsing errors
    }

    // 2. If not logged in, redirect immediately
    if (!session || !session.id) {
        // Redirect to auth page, passing the current page as the return URL
        const currentPath = window.location.pathname.split('/').pop() || 'museum.html';
        window.location.href = `auth.html?next=${currentPath}`;
    }
})();