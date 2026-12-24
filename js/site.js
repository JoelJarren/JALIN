const menuToggle = document.getElementById('menuToggle');
const mobileNav = document.getElementById('mobileNav');
const mobileNavBackdrop = document.getElementById('mobileNavBackdrop');
if (menuToggle && mobileNav && mobileNavBackdrop) {
    const setMobileNavOpen = (open, returnFocus = false) => {
        mobileNav.classList.toggle('open', open);
        mobileNavBackdrop.hidden = !open;
        document.body.classList.toggle('mobile-nav-open', open);
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        menuToggle.textContent = open ? '×' : '☰';
        if (returnFocus) menuToggle.focus();
    };

    menuToggle.addEventListener('click', () => setMobileNavOpen(!mobileNav.classList.contains('open')));
    mobileNavBackdrop.addEventListener('click', () => setMobileNavOpen(false, true));
    mobileNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMobileNavOpen(false)));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && mobileNav.classList.contains('open')) setMobileNavOpen(false, true);
    });
    window.addEventListener('resize', () => {
        if (window.innerWidth > 650 && mobileNav.classList.contains('open')) setMobileNavOpen(false);
    });
}

/* =================================
   JALIN AUTH MODAL LOGIC
================================= */

const authModal = document.getElementById("authModal");

if (authModal) {
    const loginForm = document.getElementById("modalLogin");
    const signupForm = document.getElementById("modalSignup");
    const forgotForm = document.getElementById("modalForgot");
    const message = document.getElementById("authMessage");

    const verifyForm = document.getElementById("modalVerify");
    const resetForm = document.getElementById("modalReset");

    const forms = {
        login: loginForm,
        signup: signupForm,
        forgot: forgotForm,
        verify: verifyForm,
        reset: resetForm
    };

    function openModal(mode = "login") {
        authModal.classList.add("is-open");
        authModal.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");

        switchMode(mode);
    }

    function closeModal() {
        authModal.classList.remove("is-open");
        authModal.setAttribute("aria-hidden", "true");
        document.body.classList.remove("modal-open");
        message.textContent = "";
    }

    function switchMode(mode) {
        Object.entries(forms).forEach(([name, form]) => {
            form.hidden = name !== mode;
        });

        message.textContent = "";

        const firstInput = forms[mode].querySelector("input");
        firstInput?.focus();
    }

    // Open from navbar and other login links
    document.querySelectorAll(
        'a[href="login.html"], a[href="#login"]'
    ).forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            openModal("login");
        });
    });

    // Close buttons and backdrop
    authModal.querySelectorAll("[data-close-modal]")
        .forEach(button => {
            button.addEventListener("click", closeModal);
        });

    // Switch between login, signup and recovery
    authModal.querySelectorAll("[data-switch]")
        .forEach(button => {
            button.addEventListener("click", () => {
                switchMode(button.dataset.switch);
            });
        });

    document.getElementById("forgotPassword")
        .addEventListener("click", () => switchMode("forgot"));

    // Escape key
    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            authModal.classList.contains("is-open")
        ) {
            closeModal();
        }
    });

    /* ---------- Real authentication (talks to /api/auth/*) ---------- */

    const apiBase = new URL("api", document.baseURI).pathname;
    let pending = { email: "" };   // email awaiting verification / reset

    async function post(path, body) {
        let res;
        try {
            res = await fetch(apiBase + path, {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(body)
            });
        } catch (e) {
            throw { message: "Can’t reach the server. Check your connection and try again." };
        }
        let data = null;
        try { data = await res.json(); } catch (e) { /* non-JSON */ }
        if (!res.ok) {
            throw {
                status: res.status,
                code: data && data.error,
                fields: data && data.fields,
                message: (data && data.message) || "Something went wrong. Please try again."
            };
        }
        return data;
    }

    function say(text, isError) {
        message.textContent = text || "";
        message.dataset.state = isError ? "error" : "ok";
    }
    function errText(e) {
        const f = e.fields && typeof e.fields === "object" && !Array.isArray(e.fields) ? Object.values(e.fields).filter(v => typeof v === "string")[0] : null;
        return f || e.message;
    }
    // Run a submit handler with the button disabled and a visible busy label.
    async function busy(form, label, fn) {
        const btn = form.querySelector('[type="submit"]');
        const original = btn.innerHTML;
        btn.disabled = true; btn.textContent = label; say("");
        try { await fn(); }
        catch (e) { say(errText(e), true); }
        finally { btn.disabled = false; btn.innerHTML = original; }
    }
    const toDashboard = () => { location.href = "dashboard.html"; };

    function goVerify(email, note) {
        pending.email = email;
        switchMode("verify");
        document.getElementById("verifyHint").textContent = "We sent a 6-digit code to " + email + ".";
        if (note) say(note);
    }

    loginForm.addEventListener("submit", event => {
        event.preventDefault();
        busy(loginForm, "Logging in…", async () => {
            const email = loginForm.email.value.trim();
            try {
                await post("/auth/login.php", { email, password: loginForm.password.value, remember: loginForm.remember.checked });
                toDashboard();
            } catch (e) {
                if (e.code === "email_not_verified") { goVerify(email, "Please verify your email first."); return; }
                throw e;
            }
        });
    });

    signupForm.addEventListener("submit", event => {
        event.preventDefault();
        busy(signupForm, "Creating account…", async () => {
            const email = signupForm.email.value.trim();
            const r = await post("/auth/register.php", { name: signupForm.name.value, email, password: signupForm.password.value });
            if (r.verificationRequired) goVerify(email, "Account created. Check your email for the code.");
            else toDashboard();
        });
    });

    verifyForm.addEventListener("submit", event => {
        event.preventDefault();
        busy(verifyForm, "Verifying…", async () => {
            await post("/auth/verify-email.php", { email: pending.email, code: verifyForm.code.value });
            toDashboard();   // verify-email starts the session
        });
    });

    document.getElementById("resendCode").addEventListener("click", async event => {
        const b = event.currentTarget; b.disabled = true;
        try { const r = await post("/auth/resend-verification.php", { email: pending.email }); say(r.message); }
        catch (e) { say(errText(e), true); }
        b.disabled = false;
    });

    forgotForm.addEventListener("submit", event => {
        event.preventDefault();
        busy(forgotForm, "Sending…", async () => {
            const email = forgotForm.email.value.trim();
            const r = await post("/auth/forgot-password.php", { email });
            pending.email = email;
            switchMode("reset");
            say(r.message);
        });
    });

    resetForm.addEventListener("submit", event => {
        event.preventDefault();
        busy(resetForm, "Saving…", async () => {
            const r = await post("/auth/reset-password.php", { email: pending.email, code: resetForm.code.value, password: resetForm.password.value });
            resetForm.reset();
            switchMode("login");
            loginForm.email.value = pending.email;
            say(r.message);
        });
    });

    // Deep links (#login / #signup / #forgot) and "already signed in" shortcut
    const hashMode = location.hash.replace("#", "");
    if (["login", "signup", "forgot"].includes(hashMode)) openModal(hashMode);

    // Logged-in visitors skip the modal and go straight to their dashboard.
    fetch(apiBase + "/user/me.php", { credentials: "same-origin", headers: { Accept: "application/json" } })
        .then(r => { if (r.ok) document.querySelectorAll('a[href="login.html"], a[href="#login"]').forEach(a => {
            a.addEventListener("click", e => { e.preventDefault(); e.stopImmediatePropagation(); toDashboard(); }, true);
        }); })
        .catch(() => {});
}
