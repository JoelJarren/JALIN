/* =========================================================
   JALIN DASHBOARD — ADMIN PAGES
     #/courses   Manage Courses  (Admin + Superadmin can manage publication)
     #/users     Users           (Superadmin only: roles, suspend, add admin accounts)

   These pages are only linked in the sidebar for roles that hold the permission, but that is a
   convenience. Every request below is checked again by the PHP backend, which answers 403 to
   anyone without the permission, whatever this file does.
========================================================= */
(function () {
    "use strict";
    const { esc, icon } = JalinUI;
    const Kit = JalinPageKit;
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
    const can = (user, perm) => !!(user && (user.permissions || []).includes(perm));
    const params = () => new URLSearchParams(location.hash.split("?")[1] || "");

    const noAccess = (what) => `<section class="card is-sage" role="alert"><h2 class="card-title">You don’t have access to ${esc(what)}</h2>
        <p class="hint">Your role doesn’t include this. If you think that’s a mistake, ask a superadmin.</p>
        <div class="row"><a class="btn" href="#/dashboard">${icon("dashboard")} Back to dashboard</a></div></section>`;

    const P = window.JalinPages;

    /* ======================= MANAGE COURSES ======================= */
    const blankLesson = () => ({ title: "", summary: "", minutes: 8, content: "" });
    const blankModule = () => ({ title: "", description: "", lessons: [blankLesson()] });
    const blankCourse = () => ({ title: "", shortTitle: "", description: "", kind: "spoken", level: "beginner", published: false, modules: [blankModule()] });

    P.courses = {
        html: () => Kit.head("Admin", "Manage Courses", "Create courses with their modules and lessons.") + `<div id="cm" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
        async init(v) {
            const root = $("#cm", v);
            let me;
            try { me = await JalinShell.user; } catch (e) { me = null; }
            if (!can(me, "course.create")) { root.innerHTML = noAccess("course management"); return; }
            const q = params();
            if (q.has("new")) return form(v, root, me, null);
            if (q.get("edit")) {
                if (!can(me, "course.update")) { root.innerHTML = noAccess("editing courses"); return; }
                return form(v, root, me, q.get("edit"));
            }
            return list(v, root, me, q.get("status") === "draft" ? "draft" : "");
        }
    };

    async function list(v, root, me, filter = "") {
        let data;
        try { data = await JalinApi.getManageCourses(); }
        catch (e) { root.innerHTML = Kit.errorCard("We couldn’t load the courses", e); return; }
        if (!root.isConnected) return;
        const can_ = data.can;
        const courses = filter === "draft" ? data.courses.filter((course) => !course.published) : data.courses;
        const rows = courses.map((c) => `<tr data-id="${c.id}">
            <th scope="row"><strong>${esc(c.name)}</strong><span class="tbl-sub">${esc(c.short)} · ${c.kind === "sign" ? "Sign" : "Spoken"} · by ${esc(c.author || "unknown")}</span></th>
            <td><span class="chip-s ${c.published ? "is-on" : ""}">${c.published ? "Published" : "Draft"}</span></td>
            <td>${esc(c.level)}</td><td>${c.modules} / ${c.lessons}</td><td>${c.enrollments}</td><td>${c.completions}</td><td>${fmtDate(c.createdAt)}</td>
            <td class="tbl-actions">
                <a class="link-btn" href="#/learn?course=${esc(c.slug)}">View</a>
                ${can_.publish ? `<button type="button" class="link-btn" data-publish="${c.id}" data-next="${!c.published}">${c.published ? "Move to draft" : "Publish"}</button>` : ""}
                ${can_.update ? `<a class="link-btn" href="#/courses?edit=${c.id}">Edit</a>` : ""}
                ${can_.delete ? `<button type="button" class="link-btn is-danger" data-del="${c.id}">Delete</button>` : ""}
            </td></tr>`).join("");
        root.innerHTML = `
            <div class="toolbar">
                ${can_.create ? `<a class="btn" href="#/courses?new=1">${icon("plus")} New course</a>` : ""}
                <span class="hint">${courses.length} ${courses.length === 1 ? "course" : "courses"}${filter === "draft" ? " · Drafts" : ""}</span>
            </div>
            ${can_.update ? "" : `<p class="hint" role="note">Your role can view courses and use the actions available to you.</p>`}
            <section class="card" aria-label="Courses">
                ${courses.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">Course</th><th scope="col">Status</th><th scope="col">Level</th>
                    <th scope="col">Modules / lessons</th><th scope="col">Enrolled</th><th scope="col">Completed</th><th scope="col">Created</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
                    <tbody>${rows}</tbody></table></div>`
                : filter === "draft" ? `<p class="empty">No draft courses to review.</p>` : `<p class="empty">No courses yet. ${can_.create ? "Create the first one with “New course”." : ""}</p>`}
            </section>`;

        // Two-step delete: the button turns into Confirm / Cancel, so a stray click cannot remove a course.
        root.onclick = async (e) => {
            const publish = e.target.closest("[data-publish]");
            if (publish) {
                const next = publish.dataset.next === "true";
                const question = window.JalinLanguage?.get() === "id"
                    ? (next ? "Terbitkan kursus ini untuk pelajar?" : "Pindahkan kursus ini ke draf? Pelajar tidak akan melihatnya lagi.")
                    : (next ? "Publish this course for learners?" : "Move this course to draft? Learners will no longer see it.");
                if (!confirm(question)) return;
                publish.disabled = true;
                try {
                    await JalinApi.setCoursePublished(+publish.dataset.publish, next);
                    Kit.toast(next ? "Course published." : "Course moved to draft.");
                    await list(v, root, me, filter);
                } catch (err) { publish.disabled = false; Kit.toast(err.message, "error"); }
                return;
            }
            const b = e.target.closest("[data-del]");
            if (b) {
                const cell = b.parentElement, id = +b.dataset.del;
                cell.dataset.html = cell.innerHTML;
                cell.innerHTML = `<span class="hint">Delete this course and all learner progress in it?</span>
                    <button type="button" class="link-btn is-danger" data-confirm="${id}">Yes, delete</button><button type="button" class="link-btn" data-cancel>Cancel</button>`;
                return;
            }
            if (e.target.closest("[data-cancel]")) { const cell = e.target.closest("td"); cell.innerHTML = cell.dataset.html; return; }
            const c = e.target.closest("[data-confirm]");
            if (c) {
                c.disabled = true;
                try { await JalinApi.deleteCourse(+c.dataset.confirm); Kit.toast("Course deleted."); list(v, root, me, filter); }
                catch (err) { c.disabled = false; Kit.toast(err.message, "error"); }
            }
        };
    }

    async function form(v, root, me, editId) {
        let state = blankCourse();
        if (editId) {
            try { state = toState(await JalinApi.getCourseForEdit(editId)); }
            catch (e) { root.innerHTML = e.status === 404 ? noAccess("this course (it was not found)") : Kit.errorCard("We couldn’t load the course", e); return; }
            if (!root.isConnected) return;
        }
        const isAdminOnly = !can(me, "course.update");

        function toState(c) {
            return { id: c.courseId, title: c.name, shortTitle: c.short, description: c.description, kind: c.kind, level: c.level.toLowerCase(), published: c.published,
                modules: c.moduleList.map((m) => ({ id: m.id, title: m.title, description: m.description,
                    lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, summary: l.summary, minutes: l.minutes, content: l.content || "" })) })) };
        }
        const lessonHtml = (l, mi, li, last) => `
            <fieldset class="cf-lesson"><legend>Lesson ${li + 1}</legend>
                <div class="cf-grid">
                    <div><label class="lbl" for="l${mi}_${li}t">Title</label><input class="field" id="l${mi}_${li}t" data-p="modules.${mi}.lessons.${li}.title" value="${esc(l.title)}" maxlength="120"></div>
                    <div><label class="lbl" for="l${mi}_${li}m">Minutes</label><input class="field" id="l${mi}_${li}m" type="number" min="1" max="120" data-p="modules.${mi}.lessons.${li}.minutes" value="${esc(l.minutes)}"></div>
                </div>
                <label class="lbl" for="l${mi}_${li}s">Summary <span class="pf-opt-tag">(optional)</span></label>
                <input class="field" id="l${mi}_${li}s" data-p="modules.${mi}.lessons.${li}.summary" value="${esc(l.summary)}" maxlength="300">
                <label class="lbl" for="l${mi}_${li}c">Lesson content <span class="pf-opt-tag">(plain text; a blank line starts a new paragraph)</span></label>
                <textarea class="field" id="l${mi}_${li}c" rows="5" data-p="modules.${mi}.lessons.${li}.content" maxlength="20000">${esc(l.content)}</textarea>
                <div class="row cf-tools">
                    <button type="button" class="link-btn" data-act="lesson-up" data-m="${mi}" data-l="${li}" ${li === 0 ? "disabled" : ""}>Move up</button>
                    <button type="button" class="link-btn" data-act="lesson-down" data-m="${mi}" data-l="${li}" ${last ? "disabled" : ""}>Move down</button>
                    <button type="button" class="link-btn is-danger" data-act="lesson-del" data-m="${mi}" data-l="${li}">Remove lesson</button>
                </div>
            </fieldset>`;
        const moduleHtml = (m, mi, count) => `
            <section class="card cf-module" aria-labelledby="m${mi}h">
                <div class="card-head"><h3 class="card-title" id="m${mi}h">Module ${mi + 1}</h3>
                    <span class="cf-tools"><button type="button" class="link-btn" data-act="mod-up" data-m="${mi}" ${mi === 0 ? "disabled" : ""}>Move up</button>
                    <button type="button" class="link-btn" data-act="mod-down" data-m="${mi}" ${mi === count - 1 ? "disabled" : ""}>Move down</button>
                    <button type="button" class="link-btn is-danger" data-act="mod-del" data-m="${mi}">Remove module</button></span></div>
                <label class="lbl" for="m${mi}t">Module title</label>
                <input class="field" id="m${mi}t" data-p="modules.${mi}.title" value="${esc(m.title)}" maxlength="120">
                <label class="lbl" for="m${mi}d">Description <span class="pf-opt-tag">(optional)</span></label>
                <input class="field" id="m${mi}d" data-p="modules.${mi}.description" value="${esc(m.description)}" maxlength="300">
                ${m.lessons.map((l, li) => lessonHtml(l, mi, li, li === m.lessons.length - 1)).join("")}
                <div class="row"><button type="button" class="btn-ghost" data-act="lesson-add" data-m="${mi}">${icon("plus")} Add lesson</button></div>
            </section>`;

        function paint(focusSel) {
            const published = state.published;
            root.innerHTML = `
            <p class="hint"><a href="#/courses">← All courses</a></p>
            <form id="cf" novalidate>
                <section class="card" aria-labelledby="cfH">
                    <div class="card-head"><h2 class="card-title" id="cfH">${editId ? "Edit course" : "New course"}</h2></div>
                    <div class="cf-grid">
                        <div><label class="lbl" for="cTitle">Course title</label><input class="field" id="cTitle" data-p="title" value="${esc(state.title)}" maxlength="120" placeholder="e.g. Indonesian Sign Language"></div>
                        <div><label class="lbl" for="cShort">Short name <span class="pf-opt-tag">(optional)</span></label><input class="field" id="cShort" data-p="shortTitle" value="${esc(state.shortTitle)}" maxlength="30" placeholder="e.g. BISINDO"></div>
                    </div>
                    <label class="lbl" for="cDesc">Description <span class="pf-opt-tag">(optional)</span></label>
                    <textarea class="field" id="cDesc" rows="3" data-p="description" maxlength="500">${esc(state.description)}</textarea>
                    <div class="cf-grid">
                        <div><label class="lbl" for="cKind">Language type</label><select class="field" id="cKind" data-p="kind">
                            <option value="spoken" ${state.kind === "spoken" ? "selected" : ""}>Spoken language</option><option value="sign" ${state.kind === "sign" ? "selected" : ""}>Sign language</option></select></div>
                        <div><label class="lbl" for="cLevel">Level</label><select class="field" id="cLevel" data-p="level">
                            ${["beginner", "intermediate", "advanced"].map((l) => `<option value="${l}" ${state.level === l ? "selected" : ""}>${l[0].toUpperCase() + l.slice(1)}</option>`).join("")}</select></div>
                    </div>
                    <ul class="sets"><li class="set"><div><strong id="cPubL">Publish this course</strong><span>Learners only see published courses. Drafts are visible to admins.</span></div>
                        <button type="button" class="switch" role="switch" id="cPub" aria-labelledby="cPubL" aria-checked="${published}"><i></i></button></li></ul>
                    ${isAdminOnly ? `<p class="hint" role="note"><strong>Heads up:</strong> after you save, only a superadmin can change this course. Check everything first.</p>` : ""}
                </section>
                ${state.modules.map((m, mi) => moduleHtml(m, mi, state.modules.length)).join("")}
                <div class="row"><button type="button" class="btn-ghost" data-act="mod-add">${icon("plus")} Add module</button></div>
                <p class="err" id="cfErr" role="alert"></p>
                <div class="row"><button class="btn" type="submit" id="cfSave">${editId ? "Save changes" : "Create course"}</button><a class="btn-ghost cf-cancel" href="#/courses">Cancel</a></div>
            </form>`;
            if (focusSel) $(focusSel, root)?.focus();
        }

        const setPath = (path, value) => {
            const keys = path.split("."); let o = state;
            keys.slice(0, -1).forEach((k) => (o = o[k]));
            o[keys[keys.length - 1]] = value;
        };
        const swap = (arr, i, j) => { if (j >= 0 && j < arr.length) [arr[i], arr[j]] = [arr[j], arr[i]]; };

        root.addEventListener("input", (e) => {
            const p = e.target.dataset && e.target.dataset.p; if (!p) return;
            setPath(p, e.target.type === "number" ? (e.target.value === "" ? "" : +e.target.value) : e.target.value);
        });
        root.addEventListener("change", (e) => { const p = e.target.dataset && e.target.dataset.p; if (p && e.target.tagName === "SELECT") setPath(p, e.target.value); });
        root.addEventListener("click", (e) => {
            if (e.target.closest("#cPub")) { state.published = !state.published; $("#cPub", root).setAttribute("aria-checked", String(state.published)); return; }
            const b = e.target.closest("[data-act]"); if (!b) return;
            const m = +b.dataset.m, l = +b.dataset.l, a = b.dataset.act;
            if (a === "mod-add") { state.modules.push(blankModule()); paint(`#m${state.modules.length - 1}t`); }
            else if (a === "mod-del") { state.modules.splice(m, 1); paint(); }
            else if (a === "mod-up") { swap(state.modules, m, m - 1); paint(); }
            else if (a === "mod-down") { swap(state.modules, m, m + 1); paint(); }
            else if (a === "lesson-add") { state.modules[m].lessons.push(blankLesson()); paint(`#l${m}_${state.modules[m].lessons.length - 1}t`); }
            else if (a === "lesson-del") { state.modules[m].lessons.splice(l, 1); paint(); }
            else if (a === "lesson-up") { swap(state.modules[m].lessons, l, l - 1); paint(); }
            else if (a === "lesson-down") { swap(state.modules[m].lessons, l, l + 1); paint(); }
        });
        root.addEventListener("submit", async (e) => {
            e.preventDefault();
            const err = $("#cfErr", root), save = $("#cfSave", root);
            if (state.title.trim().length < 3) { err.textContent = "Give the course a title of at least 3 characters."; $("#cTitle", root).focus(); return; }
            const payload = Object.assign({}, state, { modules: state.modules.map((m) => Object.assign({}, m, { lessons: m.lessons.map((l) => Object.assign({}, l, { minutes: Number(l.minutes) })) })) });
            err.textContent = ""; save.disabled = true; save.textContent = "Saving…";
            try {
                if (editId) await JalinApi.updateCourse(payload); else await JalinApi.createCourse(payload);
                Kit.toast(editId ? "Course saved." : "Course created.");
                location.hash = "#/courses";
            } catch (ex) {
                save.disabled = false; save.textContent = editId ? "Save changes" : "Create course";
                err.textContent = ex.message;
                if (ex.status === 403) err.textContent = "Your role is not allowed to do that.";
            }
        });
        paint();
        $("#cTitle", root)?.focus({ preventScroll: true });
    }

    /* ======================= USERS ======================= */
    const ROLES = [["superadmin", "Superadmin"], ["admin", "Admin"], ["user", "User"]];

    P.users = {
        html: () => Kit.head("Admin", "Users", "Manage accounts, roles and access.") + `<div id="um" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
        async init(v) {
            const root = $("#um", v);
            let me;
            try { me = await JalinShell.user; } catch (e) { me = null; }
            if (!can(me, "user.manage")) { root.innerHTML = noAccess("user management"); return; }
            const requestedRole = params().get("role") || "";
            const S = { q: "", role: ROLES.some(([role]) => role === requestedRole) ? requestedRole : "", page: 1, adding: false };
            let timer = null;

            async function load(keepFocus) {
                let d;
                try { d = await JalinApi.getUsers({ q: S.q, role: S.role, page: S.page }); }
                catch (e) { $("#umList", root).innerHTML = Kit.errorCard("We couldn’t load users", e); return; }
                if (!root.isConnected) return;
                const pages = Math.max(1, Math.ceil(d.total / d.perPage));
                $("#umList", root).innerHTML = d.users.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">User</th><th scope="col">Role</th><th scope="col">Status</th>
                    <th scope="col">Joined</th><th scope="col">Last login</th><th scope="col">Courses</th><th scope="col">Lessons</th></tr></thead><tbody>
                    ${d.users.map((u) => { const self = u.id === d.me; return `<tr data-id="${u.id}">
                        <th scope="row"><strong>${esc(u.name)}</strong>${self ? ` <span class="chip-s is-on">You</span>` : ""}<span class="tbl-sub">${esc(u.email)}</span></th>
                        <td><label class="sr-only" for="role${u.id}">Role for ${esc(u.name)}</label>
                            <select class="field tbl-select" id="role${u.id}" data-role="${u.id}" data-prev="${u.role}" ${self ? "disabled title=\"You can’t change your own role\"" : ""}>
                            ${ROLES.map(([r, n]) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${n}</option>`).join("")}</select></td>
                        <td><button type="button" class="chip-s chip-btn ${u.status === "active" ? "is-on" : ""}" data-status="${u.id}" data-name="${esc(u.name)}" data-to="${u.status === "active" ? "suspended" : "active"}" ${self ? "disabled" : ""}
                            aria-label="${u.status === "active" ? "Suspend" : "Reactivate"} ${esc(u.name)}">${u.status === "active" ? "Active" : "Suspended"}</button></td>
                        <td>${fmtDate(u.createdAt)}</td><td>${fmtDate(u.lastLoginAt)}</td><td>${u.courses}</td><td>${u.lessons}</td></tr>`; }).join("")}</tbody></table></div>
                    <div class="row tbl-pager"><span class="hint">${d.total} ${d.total === 1 ? "user" : "users"} · page ${d.page} of ${pages}</span>
                        <button class="btn-ghost" type="button" data-page="-1" ${d.page <= 1 ? "disabled" : ""}>Previous</button><button class="btn-ghost" type="button" data-page="1" ${d.page >= pages ? "disabled" : ""}>Next</button></div>`
                    : `<p class="empty">No users match.</p>`;
                if (keepFocus) $(keepFocus, root)?.focus();
            }

            root.innerHTML = `
                <div class="toolbar">
                    <label class="search"><span class="sr-only">Search users</span>${icon("search")}<input id="umQ" type="search" placeholder="Search name or email" autocomplete="off"></label>
                    ${Kit.seg("Role", [["", "All"], ...ROLES], S.role)}
                    <button type="button" class="btn" id="umAdd">${icon("plus")} Add admin</button>
                </div>
                <section class="card" id="umAddBox" hidden aria-labelledby="umAddH">
                    <div class="card-head"><h2 class="card-title" id="umAddH">Add an admin account</h2></div>
                    <p class="hint">Creates an active account with the Admin role. Admins can create courses but cannot edit or delete them, and cannot manage users. Share the password with them securely.</p>
                    <form id="umAddForm" novalidate>
                        <div class="cf-grid"><div><label class="lbl" for="aName">Name</label><input class="field" id="aName" maxlength="40" autocomplete="off"></div>
                        <div><label class="lbl" for="aEmail">Email address</label><input class="field" id="aEmail" type="email" maxlength="254" autocomplete="off"></div></div>
                        <label class="lbl" for="aPass">Temporary password</label><input class="field" id="aPass" type="password" autocomplete="new-password" maxlength="72">
                        <p class="hint">At least 8 characters with a letter and a number.</p>
                        <p class="err" id="aErr" role="alert"></p>
                        <div class="row"><button class="btn" type="submit" id="aSave">Create admin</button><button class="btn-ghost" type="button" id="aCancel">Cancel</button></div>
                    </form>
                </section>
                <section class="card" aria-label="Users"><div id="umList" aria-live="polite"><div class="skel" style="height:200px"></div></div></section>`;

            $("#umQ", root).addEventListener("input", (e) => { clearTimeout(timer); timer = setTimeout(() => { S.q = e.target.value.trim(); S.page = 1; load(); }, 250); });
            Kit.bindSeg($(".seg", root), (r) => { S.role = r; S.page = 1; load(); });
            $("#umAdd", root).addEventListener("click", () => { $("#umAddBox", root).hidden = false; $("#aName", root).focus(); });
            $("#aCancel", root).addEventListener("click", () => { $("#umAddBox", root).hidden = true; $("#umAdd", root).focus(); });
            $("#umAddForm", root).addEventListener("submit", async (e) => {
                e.preventDefault();
                const err = $("#aErr", root), btn = $("#aSave", root);
                err.textContent = ""; btn.disabled = true;
                try {
                    await JalinApi.createAdmin({ name: $("#aName", root).value, email: $("#aEmail", root).value, password: $("#aPass", root).value });
                    Kit.toast("Admin account created.");
                    $("#umAddForm", root).reset(); $("#umAddBox", root).hidden = true; S.page = 1; load("#umAdd");
                } catch (ex) { err.textContent = (ex.fields && Object.values(ex.fields)[0]) || ex.message; }
                btn.disabled = false;
            });
            root.addEventListener("change", async (e) => {
                const sel = e.target.closest("[data-role]"); if (!sel) return;
                const id = +sel.dataset.role, to = sel.value, prev = sel.dataset.prev;
                const name = sel.closest("tr").querySelector("strong").textContent;
                if (to === "superadmin" && !confirm(`Make ${name} a superadmin? They will have full control of the platform.`)) { sel.value = prev; return; }
                sel.disabled = true;
                try { await JalinApi.setUserRole(id, to); sel.dataset.prev = to; Kit.toast(`${name} is now ${ROLES.find((r) => r[0] === to)[1]}.`); }
                catch (ex) { sel.value = prev; Kit.toast(ex.message, "error"); }
                sel.disabled = false; sel.focus();
            });
            root.addEventListener("click", async (e) => {
                const pg = e.target.closest("[data-page]");
                if (pg) { S.page = Math.max(1, S.page + +pg.dataset.page); load(); return; }
                const st = e.target.closest("[data-status]"); if (!st) return;
                const id = +st.dataset.status, to = st.dataset.to;
                if (to === "suspended" && !confirm(`Suspend ${st.dataset.name}? They will be signed out immediately and cannot log in.`)) return;
                st.disabled = true;
                try { await JalinApi.setUserStatus(id, to); Kit.toast(to === "suspended" ? "Account suspended." : "Account reactivated."); load(`[data-status="${id}"]`); }
                catch (ex) { st.disabled = false; Kit.toast(ex.message, "error"); }
            });
            load();
        }
    };
/* ======================= ADMIN DASHBOARD ======================= */
P['admin-dashboard'] = {
    html: () => `<div id="admDash" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
    async init(v) {
        const root = $("#admDash", v);
        let me;
        try { me = await JalinShell.user; } catch (e) { me = null; }
        if (!me || me.role !== "admin" || !can(me, "dashboard.platform")) { root.innerHTML = noAccess("Admin Dashboard"); return; }
        const stats = await JalinApi.getPlatformStats().catch(() => null);
        if (!stats) { root.innerHTML = Kit.errorCard("Could not load platform stats"); return; }

        const canManageUsers = can(me, "user.manage");

        root.innerHTML = `
            <header class="page-head reveal" style="--i:1">
                <span class="eyebrow">Management</span>
                <h1 class="page-title" id="pageTitle" tabindex="-1">Admin Dashboard</h1>
                <p class="page-sub">Website management overview — courses, content, and activity</p>
            </header>

            <!-- Summary cards -->
            <div class="admin-summary reveal" style="--i:2">
                <a class="admin-stat-link" href="#/courses" aria-label="View all courses">
                <article class="card stat-card">
                    <div class="stat-top">Total Courses ${icon("learn")}</div>
                    <div class="stat-val"><span data-count="${stats.totalCourses || 0}">0</span></div>
                    <div class="stat-note"><b>${stats.publishedCourses || 0}</b> published · <b>${stats.draftCourses || 0}</b> drafts</div>
                </article>
                </a>
                <a class="admin-stat-link" href="#/courses?status=draft" aria-label="Review draft courses">
                <article class="card stat-card">
                    <div class="stat-top">Draft Courses ${icon("edit")}</div>
                    <div class="stat-val"><span data-count="${stats.draftCourses || 0}">0</span></div>
                    <div class="stat-note">Courses needing publication review</div>
                </article>
                </a>
                <a class="admin-stat-link" href="#/courses" aria-label="View learning content courses">
                <article class="card stat-card">
                    <div class="stat-top">Learning Content ${icon("list")}</div>
                    <div class="stat-val"><span data-count="${stats.totalLessons || 0}">0</span></div>
                    <div class="stat-note">Lessons across all courses</div>
                </article>
                </a>
            </div>

            <!-- Main management sections -->
            <div class="admin-sections two-col reveal" style="--i:3">
                <!-- Recent Courses / Management Actions -->
                <section class="card" aria-labelledby="recentCoursesTitle">
                    <div class="card-head">
                        <h3 class="card-title" id="recentCoursesTitle">Recent Courses</h3>
                        <a class="link-btn" href="#/courses?new=1">${icon("plus")} New Course</a>
                    </div>
                    <div id="recentCoursesList" class="skel" style="height:160px"></div>
                </section>

                <!-- Quick Actions -->
                <section class="card" aria-labelledby="quickActionsTitle">
                    <div class="card-head"><h3 class="card-title" id="quickActionsTitle">Quick Actions</h3></div>
                    <div class="qa-list" style="display: flex; flex-direction: column; gap: 8px;">
                        <a class="qa" href="#/courses?new=1">
                            <span class="qa-ic">${icon("plus")}</span>
                            <span><strong>Create New Course</strong><small>Add a new language module</small></span>
                            ${icon("arrow")}
                        </a>
                        <a class="qa" href="#/courses">
                            <span class="qa-ic">${icon("edit")}</span>
                            <span><strong>Manage Courses</strong><small>Edit and publish courses</small></span>
                            ${icon("arrow")}
                        </a>
                        ${canManageUsers ? `
                        <a class="qa" href="#/users">
                            <span class="qa-ic">${icon("profile")}</span>
                            <span><strong>Manage Users</strong><small>View and suspend accounts</small></span>
                            ${icon("arrow")}
                        </a>
                        ` : ''}
                        <a class="qa" href="#/courses">
                            <span class="qa-ic">${icon("list")}</span>
                            <span><strong>Review Draft Courses</strong><small>${stats.draftCourses || 0} drafts awaiting review</small></span>
                            ${icon("arrow")}
                        </a>
                    </div>
                </section>
            </div>

        `;

        // Load recent courses
        try {
            const coursesData = await JalinApi.getManageCourses();
            const recentCourses = coursesData.courses.slice(0, 5);
            const listEl = $("#recentCoursesList", root);
            if (recentCourses.length > 0) {
                listEl.innerHTML = `<ul class="timeline">${recentCourses.map(c => `
                    <li class="tl-item is-lesson"><span class="tl-ic">${icon("learn")}</span>
                    <div class="tl-body"><strong>${esc(c.name)}</strong><span>${esc(c.short || c.kind)} · ${c.published ? "Published" : "Draft"}</span></div>
                    <time datetime="${esc(c.createdAt)}">${fmtDate(c.createdAt)}</time>
                    <a class="link-btn" href="#/courses?edit=${c.id}">Edit</a></li>
                `).join('')}</ul>`;
            } else {
                listEl.innerHTML = `<p class="empty">No courses yet. Create the first one with "New Course".</p>`;
            }
        } catch (e) {
            $("#recentCoursesList", root).innerHTML = `<p class="empty">Could not load recent courses.</p>`;
        }

        // Animate count-up numbers
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
    }
};

/* ======================= SUPERADMIN DASHBOARD ======================= */
P['superadmin-dashboard'] = {
    html: () => `<div id="sadDash" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
    async init(v) {
        const root = $("#sadDash", v);
        let me;
        try { me = await JalinShell.user; } catch (e) { me = null; }
        if (!me || me.role !== "superadmin" || !can(me, "dashboard.users")) { root.innerHTML = noAccess("Superadmin Dashboard"); return; }
        const stats = await JalinApi.getPlatformStats().catch(() => null);
        if (!stats) { root.innerHTML = Kit.errorCard("Could not load platform stats"); return; }

        root.innerHTML = `
            <header class="page-head reveal" style="--i:1">
                <span class="eyebrow">Platform Management</span>
                <h1 class="page-title" id="pageTitle" tabindex="-1">Superadmin Dashboard</h1>
                <p class="page-sub">Manage users, roles, courses, and learning content across JALIN.</p>
            </header>

            <!-- Platform Statistics Summary -->
            <div class="admin-summary reveal" style="--i:2">
                <a class="admin-stat-link" href="#/users" aria-label="View all users">
                <article class="card stat-card">
                    <div class="stat-top">Total Users ${icon("profile")}</div>
                    <div class="stat-val"><span data-count="${stats.totalUsers || 0}">0</span></div>
                    <div class="stat-note"><b>+${stats.newUsersWeek || 0}</b> this week</div>
                </article>
                </a>
                <a class="admin-stat-link" href="#/users?role=admin" aria-label="View admins">
                <article class="card stat-card">
                    <div class="stat-top">Admins ${icon("edit")}</div>
                    <div class="stat-val"><span data-count="${stats.roles?.admin || 0}">0</span></div>
                    <div class="stat-note">Superadmins: <b>${stats.roles?.superadmin || 0}</b></div>
                </article>
                </a>
                <a class="admin-stat-link" href="#/courses" aria-label="View all courses">
                <article class="card stat-card">
                    <div class="stat-top">Total Courses ${icon("learn")}</div>
                    <div class="stat-val"><span data-count="${stats.totalCourses || 0}">0</span></div>
                    <div class="stat-note"><b>${stats.publishedCourses || 0}</b> published · <b>${stats.draftCourses || 0}</b> drafts</div>
                </article>
                </a>
                <a class="admin-stat-link" href="#/courses?status=draft" aria-label="Review draft courses">
                <article class="card stat-card">
                    <div class="stat-top">Draft Courses ${icon("edit")}</div>
                    <div class="stat-val"><span data-count="${stats.draftCourses || 0}">0</span></div>
                    <div class="stat-note">Courses awaiting review</div>
                </article>
                </a>
            </div>

            <!-- Management Sections Grid -->
            <div class="admin-sections three-col reveal" style="--i:3">
                <section class="card" aria-labelledby="userMgmtTitle">
                    <div class="card-head"><h3 class="card-title" id="userMgmtTitle">User Management</h3></div>
                    <div class="qa-list" style="display: flex; flex-direction: column; gap: 8px;">
                        <a class="qa" href="#/users">
                            <span class="qa-ic">${icon("profile")}</span>
                            <span><strong>All Users</strong><small>Search, filter, change roles</small></span>
                            ${icon("arrow")}
                        </a>
                        <a class="qa" href="#/users">
                            <span class="qa-ic">${icon("plus")}</span>
                            <span><strong>Create Admin</strong><small>Add new admin accounts</small></span>
                            ${icon("arrow")}
                        </a>
                    </div>
                </section>

                <section class="card" aria-labelledby="courseMgmtTitle">
                    <div class="card-head"><h3 class="card-title" id="courseMgmtTitle">Course Management</h3></div>
                    <div class="qa-list" style="display: flex; flex-direction: column; gap: 8px;">
                        <a class="qa" href="#/courses?new=1">
                            <span class="qa-ic">${icon("plus")}</span>
                            <span><strong>Create Course</strong><small>Full edit and delete access</small></span>
                            ${icon("arrow")}
                        </a>
                        <a class="qa" href="#/courses">
                            <span class="qa-ic">${icon("edit")}</span>
                            <span><strong>Manage All Courses</strong><small>Edit, publish, delete any course</small></span>
                            ${icon("arrow")}
                        </a>
                        <a class="qa" href="#/courses">
                            <span class="qa-ic">${icon("list")}</span>
                            <span><strong>Review All Drafts</strong><small>${stats.draftCourses || 0} drafts</small></span>
                            ${icon("arrow")}
                        </a>
                    </div>
                </section>
                <section class="card" aria-labelledby="roleMgmtTitle">
                    <div class="card-head"><h3 class="card-title" id="roleMgmtTitle">Role & Permission Management</h3></div>
                    <div class="qa-list" style="display: flex; flex-direction: column; gap: 8px;">
                        <a class="qa" href="#/users">
                            <span class="qa-ic">${icon("edit")}</span>
                            <span><strong>Change User Roles</strong><small>Promote to admin/superadmin</small></span>
                            ${icon("arrow")}
                        </a>
                        <a class="qa" href="#/users">
                            <span class="qa-ic">${icon("settings")}</span>
                            <span><strong>Manage User Roles</strong><small>Assign platform roles</small></span>
                            ${icon("arrow")}
                        </a>
                    </div>
                </section>
            </div>

        `;

        // Animate count-up numbers
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
    }
};

})();
