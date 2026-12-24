/* =========================================================
   JALIN DASHBOARD — SHELL BEHAVIOUR
   Sidebar (collapse + mobile drawer), popovers, notifications.
========================================================= */

(function () {
    "use strict";

    const $ = (s, r = document) => r.querySelector(s);
    const root = document.documentElement;
    const store = {
        get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
    };
    const mobileMQ = window.matchMedia("(max-width: 900px)");

    /* ---------- Sidebar: collapse / expand ---------- */

    const sidebar = $("#sidebar");
    const toggle = $("#sidebarToggle");
    const toggleLabel = $("#sidebarToggleLabel");

    function setCollapsed(collapsed, persist = true) {
        root.setAttribute("data-sidebar", collapsed ? "collapsed" : "expanded");
        toggle.setAttribute("aria-expanded", String(!collapsed));
        toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
        toggleLabel.textContent = collapsed ? "Expand sidebar" : "Collapse sidebar";
        if (persist) store.set("jalinSidebar", collapsed ? "collapsed" : "expanded");
    }
    setCollapsed(root.getAttribute("data-sidebar") === "collapsed", false);

    toggle.addEventListener("click", () => setCollapsed(root.getAttribute("data-sidebar") !== "collapsed"));

    document.addEventListener("keydown", (e) => {
        if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^(input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable) return;
        if (!mobileMQ.matches) setCollapsed(root.getAttribute("data-sidebar") !== "collapsed");
    });

    /* ---------- Sidebar: mobile drawer ---------- */

    const menuBtn = $("#menuBtn");
    const closeBtn = $("#drawerClose");
    const scrim = $("#scrim");
    const workspace = $("#workspace");

    function drawerOpen() { return sidebar.classList.contains("is-open"); }

    function openDrawer() {
        sidebar.classList.add("is-open");
        scrim.hidden = false;
        document.body.classList.add("is-locked");
        menuBtn.setAttribute("aria-expanded", "true");
        workspace.inert = true;
        sidebar.inert = false;   // must be interactive before we move focus into it
        closeBtn.focus();
    }

    function closeDrawer(returnFocus = true) {
        if (!drawerOpen()) return;
        sidebar.classList.remove("is-open");
        scrim.hidden = true;
        document.body.classList.remove("is-locked");
        menuBtn.setAttribute("aria-expanded", "false");
        workspace.inert = false;
        if (returnFocus) menuBtn.focus();
    }

    menuBtn.addEventListener("click", openDrawer);
    closeBtn.addEventListener("click", () => closeDrawer());
    scrim.addEventListener("click", () => closeDrawer());
    sidebar.addEventListener("click", (e) => {
        if (e.target.closest("a.nav-link") && mobileMQ.matches) closeDrawer(false);
    });
    mobileMQ.addEventListener("change", () => closeDrawer(false));

    // Off-canvas drawer should not be reachable by keyboard while hidden.
    function syncDrawerA11y() { sidebar.inert = mobileMQ.matches && !drawerOpen(); }
    syncDrawerA11y();
    mobileMQ.addEventListener("change", syncDrawerA11y);
    new MutationObserver(syncDrawerA11y).observe(sidebar, { attributes: true, attributeFilter: ["class"] });

    // Keep Tab inside the drawer while it is open.
    sidebar.addEventListener("keydown", (e) => {
        if (e.key !== "Tab" || !drawerOpen()) return;
        const f = [...sidebar.querySelectorAll("a[href], button")].filter((el) => el.offsetParent !== null);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    /* ---------- Topbar: elevation + date ---------- */

    const topbar = $("#topbar");
    const onScroll = () => topbar.classList.toggle("is-stuck", window.scrollY > 4);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const dateEl = $("#todayDate");
    const now = new Date();
    dateEl.textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    dateEl.dateTime = now.toISOString().slice(0, 10);

    /* ---------- Popovers ---------- */

    const popovers = [];

    function makePopover(btn, panel, { onOpen } = {}) {
        const api = {
            btn, panel,
            isOpen: () => !panel.hidden,
            open() {
                popovers.forEach((p) => p !== api && p.close(false));
                panel.hidden = false;
                btn.setAttribute("aria-expanded", "true");
                onOpen && onOpen();
            },
            close(refocus = true) {
                if (panel.hidden) return;
                panel.hidden = true;
                btn.setAttribute("aria-expanded", "false");
                if (refocus) btn.focus();
            }
        };
        btn.addEventListener("click", () => (api.isOpen() ? api.close() : api.open()));
        popovers.push(api);
        return api;
    }

    document.addEventListener("click", (e) => {
        popovers.forEach((p) => { const path = e.composedPath(); // still valid if the target was re-rendered away
            if (p.isOpen() && !path.includes(p.panel) && !path.includes(p.btn)) p.close(false); });
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            const p = popovers.find((x) => x.isOpen());
            if (p) { p.close(); return; }
            if (drawerOpen()) closeDrawer();
        }
    });

    /* Profile menu (role="menu": arrow keys, Home/End) */
    const profileMenu = $("#profileMenu");
    const profile = makePopover($("#profileBtn"), profileMenu, {
        onOpen: () => requestAnimationFrame(() => profileMenu.querySelector("[role=menuitem]").focus())
    });
    profileMenu.addEventListener("keydown", (e) => {
        const items = [...profileMenu.querySelectorAll("[role=menuitem]")];
        const i = items.indexOf(document.activeElement);
        const move = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
        if (move !== undefined) { e.preventDefault(); items[move].focus(); }
        if (e.key === "Tab") profile.close(false);
    });
    profileMenu.addEventListener("click", (e) => { if (e.target.closest("a")) profile.close(false); });
    $("#profileBtn").addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); profile.open(); }
    });

    /* ---------- Notifications ---------- */

    const notifBtn = $("#notifBtn");
    const notifBadge = $("#notifBadge");
    const notifList = $("#notifList");
    let notifications = [];

    makePopover(notifBtn, $("#notifPanel"));

    function renderNotifications() {
        notifList.innerHTML = JalinUI.notifications(notifications);
        const unread = notifications.filter((n) => !n.read).length;
        notifBadge.hidden = unread === 0;
        notifBadge.textContent = unread;
        notifBtn.setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Notifications");
        $("#notifReadAll").hidden = unread === 0;
    }

    async function loadNotifications() {
        try { notifications = await JalinApi.getNotifications(); } catch (e) { notifications = []; }
        renderNotifications();
    }

    notifList.addEventListener("click", (e) => {
        const item = e.target.closest(".notif");
        if (!item) return;
        const n = notifications.find((x) => String(x.id) === item.dataset.id);
        if (n && !n.read) { n.read = true; JalinApi.markNotificationsRead([n.id]).catch(() => {}); renderNotifications(); }
    });
    $("#notifReadAll").addEventListener("click", () => {
        const ids = notifications.filter((n) => !n.read).map((n) => n.id);
        notifications.forEach((n) => (n.read = true));
        JalinApi.markNotificationsRead(ids).catch(() => {});
        renderNotifications();
        notifBtn.focus();
    });

    /* ---------- Current user in topbar ---------- */

    // Paints the name + avatar in the topbar and profile menu. Called on load and again whenever
    // the My Profile page announces a change ("jalin:profile-changed").
    function paintUser(user) {
        JalinAvatar.apply($("#avatarInitials"), user.avatar, user.name);
        JalinAvatar.apply($("#menuAvatar"), user.avatar, user.name);
        $("#profileName").textContent = user.firstName || user.name;
        $("#menuName").textContent = user.name;
        $("#menuEmail").textContent = user.email;
        $("#profileBtn").setAttribute("aria-label", "Account menu for " + user.name);
    }

    async function loadUser() {
        let user;
        try { user = await JalinApi.getUser(); } catch (e) { return null; }
        paintUser(user);
        return user;
    }

    document.addEventListener("jalin:profile-changed", (e) => {
        const user = e.detail && e.detail.user;
        if (!user) return;
        paintUser(user);
        window.JalinShell.user = Promise.resolve(user);   // the dashboard greeting reads this
    });

    /* ---------- Role-based navigation ----------
       Admin entries are added only for roles that hold the permission. This is a convenience: every admin endpoint
       is checked again on the server, so editing this list in the browser grants nothing. */
    function addAdminNav(user) {
        const list = $(".nav-list");
        const perms = user.permissions || [];

        if (user.role === "admin" || user.role === "superadmin") {
            list.innerHTML = "";
            const items = user.role === "superadmin"
                ? [["superadmin-dashboard", "Platform Overview", "dashboard"], ["users", "User Management", "profile"], ["courses", "Course Management", "edit"], ["history", "Activity History", "history"], ["profile", "Profile", "profile"], ["settings", "Settings", "settings"]]
                : [["admin-dashboard", "Overview", "dashboard"], ["courses", "Course Management", "edit"], ["history", "Activity History", "history"], ["profile", "Profile", "profile"], ["settings", "Settings", "settings"]];
            items.forEach(([route, label, ic]) => {
                const li = document.createElement("li");
                li.innerHTML = `<a class="nav-link" href="#/${route}" data-route="${route}"><svg class="ic" aria-hidden="true"><use href="#i-${ic}"/></svg><span class="nav-label">${label}</span><span class="nav-tip" aria-hidden="true">${label}</span></a>`;
                list.appendChild(li);
            });
            const current = (location.hash.replace(/^#\/?/, "") || "dashboard").split("?")[0];
            list.querySelectorAll("[data-route]").forEach((a) => { if (a.dataset.route === current) a.setAttribute("aria-current", "page"); });
            return;
        }

        // Admin dashboard (for admin and superadmin)
        if (perms.includes("course.create") || perms.includes("dashboard.platform")) {
            const li = document.createElement("li");
            li.innerHTML = `<a class="nav-link" href="#/admin-dashboard" data-route="admin-dashboard">
                <svg class="ic" aria-hidden="true"><use href="#i-dashboard"/></svg>
                <span class="nav-label">Admin Dashboard</span><span class="nav-tip" aria-hidden="true">Admin Dashboard</span></a>`;
            list.appendChild(li);
        }

        // Superadmin dashboard (for superadmin only)
        if (perms.includes("dashboard.users")) {
            const li = document.createElement("li");
            li.innerHTML = `<a class="nav-link" href="#/superadmin-dashboard" data-route="superadmin-dashboard">
                <svg class="ic" aria-hidden="true"><use href="#i-dashboard"/></svg>
                <span class="nav-label">Superadmin Dashboard</span><span class="nav-tip" aria-hidden="true">Superadmin Dashboard</span></a>`;
            list.appendChild(li);
        }

        // Legacy admin links (course management, user management)
        const items = [
            ["course.create", "courses", "Manage Courses", "edit"],
            ["user.manage", "users", "Users", "profile"]
        ].filter(([perm]) => perms.includes(perm));
        items.forEach(([, route, label, ic]) => {
            const li = document.createElement("li");
            li.innerHTML = `<a class="nav-link" href="#/${route}" data-route="${route}">
                <svg class="ic" aria-hidden="true"><use href="#i-${ic}"/></svg>
                <span class="nav-label">${label}</span><span class="nav-tip" aria-hidden="true">${label}</span></a>`;
            list.appendChild(li);
        });
        // The router may already have marked the current page; mark again now that the links exist.
        const current = (location.hash.replace(/^#\/?/, "") || "dashboard").split("?")[0];
        list.querySelectorAll(".nav-link[data-route]").forEach((a) => {
            if (a.dataset.route === current) a.setAttribute("aria-current", "page");
        });
    }

    /* ---------- Log out ---------- */
    $("#logoutLink").addEventListener("click", async (e) => {
        e.preventDefault();
        try { await JalinApi.logout(); } catch (err) { /* the session is cleared server-side on success; leave anyway */ }
        window.location.href = "index.html";
    });

    const userPromise = loadUser().then((u) => { if (u) addAdminNav(u); return u; });
    window.JalinShell = { user: userPromise, loadNotifications };
    loadNotifications();
})();
