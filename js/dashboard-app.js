/* =========================================================
   JALIN DASHBOARD — APP / ROUTER
   Tiny hash router (#/dashboard, #/translator, ...). Pages that
   are not built yet render a clear placeholder. When real pages
   exist (translator.html, learn.html...), set `href` on the route
   and the router will navigate there instead.
========================================================= */

(function () {
    "use strict";

    const view = document.getElementById("view");
    const announcer = document.getElementById("routeAnnouncer");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const ROUTES = {
        dashboard: { title: "Dashboard" },
        translator: {
            title: "Translator", eyebrow: "Communicate", public: true,
            intro: "Bridge sign language and spoken language, in real time.",
            planned: ["Sign-to-text and text-to-sign translation", "Camera and typed input", "Save phrases you use often"],
            note: "The translator will work for everyone — no account or login required. Signing in will only add extras like saved phrases."
        },
        learn: {
            title: "Learn Languages", eyebrow: "Learn",
            intro: "Structured modules for sign and spoken languages.",
            planned: ["Lesson paths by language and level", "Practice sessions and quick quizzes", "Progress saved to your profile"],
            note: "Language modules are the next area to build. Your Continue Learning card will link straight into them."
        },
        dictionary: {
            title: "Sign Dictionary", eyebrow: "Discover",
            intro: "Look up signs and see how they are made.",
            planned: ["Search by word or topic", "Clear demonstrations for each sign", "Favourites and recently viewed signs"],
            note: "The dictionary is planned as a browsable, searchable library of signs."
        },
        history: {
            title: "Activity History", eyebrow: "Your journey",
            intro: "Everything you have learned and looked up, in one timeline.",
            planned: ["Completed lessons and practice sessions", "Viewed dictionary entries", "Filter by date and language"],
            note: "The recent-activity list on your dashboard will link here once history is stored."
        },
        profile: {
            title: "My Profile", eyebrow: "Account",
            intro: "Your name, photo and learning preferences.",
            planned: ["Edit name and avatar", "Preferred languages and goals", "Email verification status"],
            note: "Profiles arrive together with authentication and the database."
        },
        settings: {
            title: "Settings", eyebrow: "Account",
            intro: "Make JALIN comfortable for the way you learn.",
            planned: ["Text size and reduced motion", "Notification preferences", "Password and sign-in options"],
            note: "Settings will connect to your account once the backend is ready."
        },
        lesson: { title: "Lesson", eyebrow: "Learn", intro: "Lesson content.", planned: [], note: "" },
        // Admin routes. They appear in the sidebar only for roles that may use them, and every call is re-checked by the server.
        courses: { title: "Manage Courses", eyebrow: "Admin", intro: "Create and manage courses.", planned: [], note: "" },
        users: { title: "Users", eyebrow: "Admin", intro: "Manage accounts and roles.", planned: [], note: "" },
        // Separate admin dashboard
        'admin-dashboard': { title: "Admin Dashboard", eyebrow: "Management", intro: "Website management overview.", planned: [], note: "" },
        // Separate superadmin dashboard
        'superadmin-dashboard': { title: "Superadmin Dashboard", eyebrow: "Platform Management", intro: "Full platform administration.", planned: [], note: "" }
    };

    let renderToken = 0;

    function currentRoute() {
        const key = (location.hash.replace(/^#\/?/, "") || "dashboard").split("?")[0];
        return ROUTES[key] ? key : "dashboard";
    }

    function setActiveNav(key) {
        document.querySelectorAll(".nav-link[data-route]").forEach((a) => {
            if (a.dataset.route === key) a.setAttribute("aria-current", "page");
            else a.removeAttribute("aria-current");
        });
    }

    function swap(html) {
        view.innerHTML = html;
        // restart the entrance animation
        view.style.animation = "none";
        void view.offsetWidth;
        view.style.animation = "";
    }

    /* ---------- Dashboard home ---------- */

    async function renderDashboard(token) {
        swap(JalinUI.skeleton());
        view.setAttribute("aria-busy", "true");

        let data;
        try {
            const user = await JalinShell.user;
            if (user && user.role === "admin") { location.replace("#/admin-dashboard"); return; }
            if (user && user.role === "superadmin") { location.replace("#/superadmin-dashboard"); return; }
            const canPlatform = !!(user && user.permissions && user.permissions.includes("dashboard.platform"));
            const [overview, module, activity, recs, platform] = await Promise.all([
                JalinApi.getOverview(), JalinApi.getCurrentModule(),
                JalinApi.getActivity(), JalinApi.getRecommendations(),
                // The platform section is optional: if it fails the personal dashboard still loads.
                canPlatform ? JalinApi.getPlatformStats().catch(() => null) : null
            ]);
            data = { user: user || { firstName: "there" }, overview, module, activity, recs, platform };
        } catch (err) {
            if (token !== renderToken) return;
            swap(`<div class="soon-card" role="alert"><h2>We couldn't load your dashboard</h2>
                  <p>Please check your connection and try again.</p>
                  <button class="btn" type="button" onclick="location.reload()">Try again</button></div>`);
            view.setAttribute("aria-busy", "false");
            return;
        }
        if (token !== renderToken) return; // user navigated away meanwhile

        const U = JalinUI;
        swap(
            U.greeting(data.user, data.overview) +
            `<div class="grid">` +
                U.continueCard(data.module) +
                U.quickAccess() +
                `<div class="overview-wrap" style="grid-column:1/-1">${U.overview(data.overview)}</div>` +
                (data.platform ? `<div class="overview-wrap" style="grid-column:1/-1">${U.platform(data.platform)}</div>` : "") +
                U.activity(data.activity) +
                U.recommendations(data.recs) +
            `</div>`
        );
        view.setAttribute("aria-busy", "false");
        enhanceDashboard(data.overview);
    }

    function enhanceDashboard(o) {
        // Progress ring + module meters animate in after paint
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const arc = view.querySelector(".bar-fill");
            if (arc) arc.style.strokeDashoffset = arc.dataset.offset;
            view.querySelectorAll(".meter i").forEach((i) => (i.style.width = i.dataset.w + "%"));
        }));

        // Count-up numbers
        if (!reduceMotion.matches) {
            view.querySelectorAll("[data-count]").forEach((el) => {
                const end = Number(el.dataset.count), t0 = performance.now(), dur = 900;
                const tick = (t) => {
                    const p = Math.min((t - t0) / dur, 1);
                    el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
                    if (p < 1) requestAnimationFrame(tick);
                };
                el.textContent = "0";
                requestAnimationFrame(tick);
            });
        }

        // Interactive chart: metric chosen via the stat cards, range via the segmented control
        const state = { metric: "minutes", range: "week" };
        const chart = view.querySelector("#chart");
        const sub = view.querySelector("#chartSub");
        const title = view.querySelector("#chartTitle");

        function drawChart() {
            const c = JalinUI.chartBars(o, state.metric, state.range);
            chart.innerHTML = c.html;
            sub.textContent = c.sub;
            title.textContent = state.metric === "minutes" ? "Learning activity · minutes" : "Learning activity · lessons";
        }
        drawChart();

        view.querySelectorAll("button.stat[data-metric]").forEach((btn) => btn.addEventListener("click", () => {
            state.metric = btn.dataset.metric;
            view.querySelectorAll("button.stat").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
            drawChart();
        }));
        view.querySelectorAll("[data-range]").forEach((btn) => btn.addEventListener("click", () => {
            state.range = btn.dataset.range;
            view.querySelectorAll("[data-range]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
            drawChart();
        }));
    }

    /* ---------- Router ---------- */

    function render(initial) {
        const key = currentRoute();
        const route = ROUTES[key];
        const token = ++renderToken;

        setActiveNav(key);
        document.title = route.title + " — JALIN";

        if (key === "dashboard") renderDashboard(token).then(() => afterRender(initial, route));
        else {
            const page = window.JalinPages && JalinPages[key];
            if (page) { swap(page.html()); page.init && page.init(view); }
            else swap(JalinUI.comingSoon(route));
            view.setAttribute("aria-busy", "false");
            afterRender(initial, route);
        }
    }

    function afterRender(initial, route) {
        announcer.textContent = route.title + " page";
        if (initial) return;
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
        const h = document.getElementById("pageTitle");
        if (h) h.focus({ preventScroll: true });
    }

    window.addEventListener("hashchange", () => render(false));
    render(true);
})();
