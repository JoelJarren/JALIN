/* JALIN standalone login page (login.html). Same API as the login popup on the home page. */
(function () {
    "use strict";
    const form = document.getElementById("loginForm");
    if (!form) return;
    const msg = document.getElementById("formMessage");
    const apiBase = new URL("api", document.baseURI).pathname;

    const toggle = document.getElementById("togglePassword");
    toggle.addEventListener("click", () => {
        const pw = document.getElementById("password");
        const show = pw.type === "password";
        pw.type = show ? "text" : "password";
        toggle.textContent = show ? "Hide" : "Show";
        toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
    document.getElementById("signupLink").addEventListener("click", e => { e.preventDefault(); location.href = "index.html#signup"; });
    document.getElementById("forgotLink").addEventListener("click", e => { e.preventDefault(); location.href = "index.html#forgot"; });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        const btn = form.querySelector(".submit-btn"), label = btn.innerHTML;
        btn.disabled = true; btn.textContent = "Logging in…"; msg.textContent = "";
        try {
            const res = await fetch(apiBase + "/auth/login.php", {
                method: "POST", credentials: "same-origin",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ email: form.email.value.trim(), password: form.password.value, remember: form.remember.checked })
            });
            const data = await res.json().catch(() => null);
            if (res.ok) { location.href = "dashboard.html"; return; }
            msg.textContent = (data && data.message) || "Login failed. Please try again.";
        } catch (err) {
            msg.textContent = "Can’t reach the server. Check your connection and try again.";
        }
        btn.disabled = false; btn.innerHTML = label;
    });
})();
