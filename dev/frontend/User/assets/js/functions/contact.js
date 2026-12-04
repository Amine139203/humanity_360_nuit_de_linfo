const BASE_URL = "http://localhost:3000";

// Helper to fetch JSON data
function makeRequest(url, method = "GET", data = null) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url, true);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.onreadystatechange = function () {
            if (xhr.readyState === 4) {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        resolve(xhr.responseText ? JSON.parse(xhr.responseText) : {});
                    } catch (e) {
                        reject(new Error("Failed to parse response: " + e.message));
                    }
                } else {
                    let errorMessage = `Request failed with status ${xhr.status}: ${xhr.statusText}`;
                    try {
                        const errorData = JSON.parse(xhr.responseText);
                        errorMessage = errorData.message || errorMessage;
                    } catch (e) {}
                    reject(new Error(errorMessage));
                }
            }
        };
        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(data ? JSON.stringify(data) : null);
    });
}

// Set up contact form (create only)
function setupContactForm() {
    const form = document.querySelector(".contact-form");
    if (!form) {
        console.warn("Contact form not found");
        return;
    }

    const submitBtn = form.querySelector(".btn-submit");
    const originalBtnText = submitBtn ? submitBtn.textContent.trim() : "Send";

    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        // Collect values
        const payload = {
            username: (document.getElementById("username")?.value || "").trim(),
            topic:    (document.getElementById("topic")?.value    || "").trim(),
            email:    (document.getElementById("email")?.value    || "").trim(),
            message:  (document.getElementById("message")?.value  || "").trim(),
        };

        // Basic validation
        if (!payload.email) {
            Swal.fire({
                title: "Missing Email",
                text: "Email is required.",
                icon: "warning",
                confirmButtonColor: "#91C789",
            });
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(payload.email)) {
            Swal.fire({
                title: "Invalid Email",
                text: "Please enter a valid email address.",
                icon: "warning",
                confirmButtonColor: "#91C789",
            });
            return;
        }

        // Loading state
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "Sending...";
        }

        try {
            const response = await makeRequest(
                `${BASE_URL}/contacts`,
                "POST",
                payload
            );

            await Swal.fire({
                title: "Success!",
                text: response.message || "Your message has been sent successfully.",
                icon: "success",
                confirmButtonColor: "#91C789",
            });

            form.reset();

        } catch (err) {
            console.error("Create contact error:", err);
            Swal.fire({
                title: "Error!",
                text: "Failed to send message: " + err.message,
                icon: "error",
                confirmButtonColor: "#FE9285",
            });
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalBtnText;
            }
        }
    });
}

// Initialize based on page
document.addEventListener("DOMContentLoaded", () => {
    if (document.querySelector(".contact-form")) {
        setupContactForm();
    }
});