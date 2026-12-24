/* =========================================================
   JALIN DASHBOARD — MY PROFILE
   Sections: Profile overview and personal information. Preferences and sign-in
   options stay in Settings.

   All reads/writes go through JalinApi (js/dashboard-data.js) and are stored in the database.
========================================================= */
(function () {
    "use strict";
    const { esc, icon } = JalinUI;
    const Kit = JalinPageKit;
    const A = JalinAvatar;
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];

    /* ---------- Option lists ---------- */
    // Languages are the published courses ([slug, name]); filled from the API when the page opens.
    let LANGS = [];
    const METHODS = [
        ["visual", "Visual learning", "Pictures, diagrams and demonstrations."],
        ["interactive", "Interactive exercises", "Learn by doing, with instant feedback."],
        ["reading", "Reading and writing", "Text-based lessons and written practice."],
        ["listening", "Listening and pronunciation", "Audio, speaking and sound practice."],
        ["mixed", "Mixed learning", "A balance of everything."]
    ];
    const CAPTIONS = [
        ["always", "Always on", "Show captions on every video and audio clip."],
        ["audio", "Only with audio", "Show captions when a clip has sound."],
        ["off", "Off", "Don’t show captions unless I turn them on."]
    ];
    const COMMS = [["sign", "Sign language"], ["text", "Written text"], ["speech", "Spoken words"], ["visual", "Pictures and symbols"]];
    const langName = (id) => (LANGS.find((l) => l[0] === id) || [id, id])[1];
    const MAIN_NONE = "";
    const GOAL_MIN = 5, GOAL_MAX = 90, BIO_MAX = 500;

    const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    const smooth = () => (reduceMQ.matches || document.documentElement.dataset.motion === "reduce" ? "auto" : "smooth");
    const memberSince = (iso) => { const d = new Date(iso); return isNaN(d) ? "—" : d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }); };
    // Key-order-independent comparison, so "unsaved changes" only appears for real changes.
    const canon = (o) => JSON.stringify(o, (k, val) => (val && typeof val === "object" && !Array.isArray(val)
        ? Object.keys(val).sort().reduce((r, key) => ((r[key] = val[key]), r), {}) : val));
    const same = (a, b) => canon(a) === canon(b);
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;


    /* ---------- Bio: tiny, safe Markdown-style formatting ----------
       Stored as plain text. Only **bold**, *italic*, `code`, "> quote", "- bullets" and "1. numbers" are understood.
       There are no links or images. Everything is HTML-escaped first, then only these fixed tags are added. */
    const normBio = (t) => String(t || "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    function inlineBio(t) {
        return t.split(/(`[^`\n]+`)/).map((seg) => /^`[^`\n]+`$/.test(seg)
            ? "<code>" + seg.slice(1, -1) + "</code>"
            : seg.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*\n]+)\*/g, "<em>$1</em>")).join("");
    }
    function renderBio(text) {
        const lines = esc(normBio(text)).split("\n");
        let out = "", i = 0;
        const run = (re) => { const items = []; while (i < lines.length && re.test(lines[i])) items.push(inlineBio(lines[i++].replace(re, ""))); return items; };
        while (i < lines.length) {
            const l = lines[i];
            if (!l.trim()) { i++; continue; }
            if (/^- /.test(l)) out += "<ul>" + run(/^- /).map((x) => "<li>" + x + "</li>").join("") + "</ul>";
            else if (/^\d+\. /.test(l)) out += "<ol>" + run(/^\d+\. /).map((x) => "<li>" + x + "</li>").join("") + "</ol>";
            else if (/^&gt; ?/.test(l)) out += "<blockquote>" + run(/^&gt; ?/).join("<br>") + "</blockquote>";
            else { const para = []; while (i < lines.length && lines[i].trim() && !/^(- |\d+\. |&gt; ?)/.test(lines[i])) para.push(inlineBio(lines[i++])); out += "<p>" + para.join("<br>") + "</p>"; }
        }
        return out;
    }
    const plainBio = (t) => normBio(t).replace(/^(> ?|- |\d+\. )/gm, "").replace(/`([^`\n]+)`/g, "$1")
        .replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/\*([^*\n]+)\*/g, "$1").replace(/\s*\n\s*/g, " ");

    /* Hooks for later: lesson and notification code can read these attributes on <html>. */
    function applyA11yAttrs(ac) {
        const root = document.documentElement;
        root.dataset.captions = ac.captions;
        root.dataset.visualAlerts = String(!!ac.visualNotifications);
    }
    JalinApi.getPreferences().then((p) => applyA11yAttrs(p.accessibility)).catch(() => {});

    /* =============== PAGE =============== */
    const page = {
        html: () => Kit.head("Account", "My Profile", "Manage your personal details, profile photo and email address.") +
            `<div id="pf" class="pf" aria-busy="true">
                <div class="skel" style="height:190px"></div>
                <div class="pf-cols"><div class="skel" style="height:320px"></div><div class="skel" style="height:320px"></div></div>
            </div>`,

        async init(v) {
            let user, prefs;
            try {
                let courses;
                [user, prefs, courses] = await Promise.all([JalinApi.getUser(), JalinApi.getPreferences(), JalinApi.getCourses().catch(() => ({ courses: [] }))]);
                LANGS = courses.courses.map((c) => [c.id, c.name]);
            }
            catch (e) {
                if ($("#pf", v)) $("#pf", v).innerHTML = `<div class="card" role="alert"><h2 class="card-title">We couldn’t load your profile</h2>
                    <p class="hint">Please check your connection and try again.</p><div class="row"><button class="btn" type="button" onclick="location.reload()">Try again</button></div></div>`;
                return;
            }
            const root = $("#pf", v);
            if (!root) return;     // navigated away while loading

            /* ----- state ----- */
            const S = {
                user,
                learning: prefs.learning,
                access: Object.assign({}, prefs.accessibility, { reducedMotion: (prefs.settings || {}).motion === "reduce" }),
                editingName: false,
                bioDraft: null,      // unsaved text in the bio editor (null = same as saved)
                bioPreview: false,
                changingEmail: false
            };

            root.innerHTML = `
                <section class="card pf-overview reveal" style="--i:1" id="secOverview" aria-labelledby="ovH"></section>
                <section class="card reveal" style="--i:2" id="secPersonal" aria-labelledby="peH"></section>`;
            root.removeAttribute("aria-busy");

            const focusHeading = (id) => { const h = $("#" + id, v); if (h) h.focus({ preventScroll: false }); };
            const broadcast = () => document.dispatchEvent(new CustomEvent("jalin:profile-changed", { detail: { user: S.user } }));
            const paintAvatars = () => $$("[data-pf-avatar]", v).forEach((el) => A.apply(el, S.user.avatar, S.user.name));

            /* =============== 1. OVERVIEW =============== */
            function renderOverview() {
                const u = S.user, L = S.learning;
                $("#secOverview", v).innerHTML = `
                    <div class="pf-ov">
                        <button type="button" class="pf-avatar-btn" id="ovAvatarBtn" aria-label="Customize your avatar">
                            <span class="avatar avatar-xxl" data-pf-avatar aria-hidden="true"></span>
                            <span class="pf-avatar-badge" aria-hidden="true">${icon("edit")}</span>
                        </button>
                        <div class="pf-ov-text">
                            <span class="eyebrow">Profile overview</span>
                            <h2 class="pf-name" id="ovH" tabindex="-1">${esc(u.name)}</h2>
                            <p class="hint pf-email">${esc(u.email)}</p>
                            ${u.bio ? `<p class="pf-bio">${esc(plainBio(u.bio))}</p>` : ""}
                            <ul class="pf-chips" aria-label="Profile summary">
                                <li>${icon("calendar")} Member since ${esc(memberSince(u.createdAt))}</li>
                                <li>${icon("learn")} ${L.mainLanguage ? "Learning " + esc(langName(L.mainLanguage)) : "No main language yet"}</li>
                                <li>${icon("clock")} ${L.dailyGoalMinutes} min a day</li>
                            </ul>
                        </div>
                        <div class="pf-ov-actions">
                            <button type="button" class="btn" id="ovAvatarBtn2">${icon("edit")} Customize avatar</button>
                            <button type="button" class="btn-ghost" id="ovEdit">Edit profile</button>
                        </div>
                    </div>`;
                paintAvatars();
                $("#ovAvatarBtn", v).addEventListener("click", (e) => openAvatar(e.currentTarget));
                $("#ovAvatarBtn2", v).addEventListener("click", (e) => openAvatar(e.currentTarget));
                $("#ovEdit", v).addEventListener("click", () => {
                    S.editingName = true; renderPersonal();
                    $("#secPersonal", v).scrollIntoView({ behavior: smooth(), block: "nearest" });
                    $("#peName", v).focus(); $("#peName", v).select();
                });
            }

            async function openAvatar(trigger) {
                const next = await JalinAvatarEditor.open({ avatar: S.user.avatar, name: S.user.name });
                if (trigger && trigger.isConnected) trigger.focus();
                if (!next) return;
                try {
                    S.user = await JalinApi.updateProfile({ avatar: next });
                    if (!v.isConnected) return;
                    paintAvatars(); broadcast();
                    Kit.toast("Avatar updated.");
                } catch (e) {
                    Kit.toast(e.message || "We couldn’t save your avatar. Please try again.", "error");
                }
            }

            /* =============== 2. PERSONAL INFORMATION =============== */
            function renderPersonal() {
                const u = S.user;
                const nameRow = S.editingName
                    ? `<form id="peForm" novalidate>
                            <label class="sr-only" for="peName">Display name</label>
                            <input class="field" id="peName" value="${esc(u.name)}" maxlength="40" autocomplete="name" aria-describedby="peHint peErr">
                            <p class="hint" id="peHint">Shown on your dashboard and in the profile menu. 2 to 40 characters.</p>
                            <p class="err" id="peErr" role="alert"></p>
                            <div class="row pf-actions"><button class="btn" type="submit" id="peSave">Save name</button>
                                <button class="btn-ghost" type="button" id="peCancel">Cancel</button></div>
                       </form>`
                    : `<span class="pf-val">${esc(u.name)}</span> <button type="button" class="link-btn pf-link" id="peEdit">Edit</button>`;

                const mailPanel = S.changingEmail
                    ? `<form id="mailForm" class="pf-mail" novalidate>
                            <label class="lbl" for="mailNew">New email address</label>
                            <input class="field" id="mailNew" type="email" inputmode="email" autocomplete="email" maxlength="254" aria-describedby="mailHint mailErr">
                            <p class="hint" id="mailHint">Your email address will update as soon as you save it.</p>
                            <p class="err" id="mailErr" role="alert"></p>
                            <div class="row pf-actions"><button class="btn" type="submit">Save email</button>
                                <button class="btn-ghost" type="button" id="mailCancel">Cancel</button></div>
                       </form>`
                    : `<button type="button" class="link-btn pf-link" id="mailChange">Change email address</button>`;

                $("#secPersonal", v).innerHTML = `
                    <div class="card-head"><h2 class="card-title" id="peH" tabindex="-1">Personal information</h2></div>
                    <dl class="pf-dl">
                        <div class="pf-row"><dt>Display name</dt><dd>${nameRow}</dd></div>
                        <div class="pf-row"><dt>Email address</dt><dd><span class="pf-val pf-wrap">${esc(u.email)}</span><div class="pf-sub">${mailPanel}</div></dd></div>
                        <div class="pf-row"><dt>Profile picture</dt><dd><span class="avatar avatar-md" data-pf-avatar aria-hidden="true"></span>
                            <button type="button" class="link-btn pf-link" id="peAvatar">Customize avatar</button></dd></div>
                        <div class="pf-row"><dt>Account created</dt><dd><span class="pf-val">${esc(memberSince(u.createdAt))}</span></dd></div>
                    </dl>
                    <p class="hint">Password and sign-in options are in <a class="pf-inline" href="#/settings">Settings</a>.</p>

                    <form class="pf-bio-box" id="bioForm" novalidate>
                        <div class="pf-bio-head"><label class="lbl" for="bioText" id="bioLabel">Bio <span class="pf-opt-tag">(optional)</span></label>
                            <div class="pf-ed-mode" role="group" aria-label="Editor view">
                                <button type="button" id="bioWrite" aria-pressed="true">Write</button>
                                <button type="button" id="bioPrev" aria-pressed="false">Preview</button>
                            </div></div>
                        <div class="pf-ed">
                            <div class="pf-ed-bar" role="toolbar" aria-label="Bio formatting" aria-controls="bioText">
                                <button type="button" class="pf-ed-btn" data-fmt="bold" aria-label="Bold" title="Bold"><b>B</b></button>
                                <button type="button" class="pf-ed-btn" data-fmt="italic" aria-label="Italic" title="Italic"><i>I</i></button>
                                <span class="pf-ed-sep" aria-hidden="true"></span>
                                <button type="button" class="pf-ed-btn" data-fmt="code" aria-label="Code" title="Code">&lt;/&gt;</button>
                                <button type="button" class="pf-ed-btn" data-fmt="quote" aria-label="Quote" title="Quote">&#10077;</button>
                                <button type="button" class="pf-ed-btn" data-fmt="ul" aria-label="Bulleted list" title="Bulleted list">${icon("list")}</button>
                                <button type="button" class="pf-ed-btn" data-fmt="ol" aria-label="Numbered list" title="Numbered list">1.</button>
                            </div>
                            <textarea class="pf-ed-text" id="bioText" rows="4" maxlength="${BIO_MAX}" placeholder="Write a short bio here…" aria-describedby="bioStats bioErr"></textarea>
                            <div class="pf-ed-preview" id="bioPreview" hidden></div>
                            <div class="pf-ed-foot" id="bioStats"><span id="bioLines"></span><span id="bioWords"></span><span id="bioChars"></span><span id="bioPos"></span></div>
                        </div>
                        <p class="err" id="bioErr" role="alert"></p>
                        <div class="row pf-actions"><button class="btn" type="submit" id="bioSave" disabled>Save bio</button>
                            <button class="btn-ghost" type="button" id="bioCancel" disabled>Cancel</button></div>
                    </form>`;
                paintAvatars();
                bindPersonal();
            }

            /* Bio editor: formatting toolbar, Write/Preview, live stats. The draft survives re-renders of this card. */
            function bindBio() {
                const ta = $("#bioText", v), save = $("#bioSave", v), cancel = $("#bioCancel", v), err = $("#bioErr", v);
                ta.value = S.bioDraft !== null ? S.bioDraft : (S.user.bio || "");

                const stats = () => {
                    const val = ta.value, before = val.slice(0, ta.selectionStart);
                    $("#bioLines", v).textContent = "lines: " + (val ? val.split("\n").length : 0);
                    $("#bioWords", v).textContent = "words: " + (val.trim() ? val.trim().split(/\s+/).length : 0);
                    $("#bioChars", v).textContent = val.length + "/" + BIO_MAX;
                    $("#bioPos", v).textContent = before.split("\n").length + ":" + (before.length - before.lastIndexOf("\n"));
                };
                const dirty = () => normBio(ta.value) !== (S.user.bio || "");
                const sync = () => { S.bioDraft = ta.value === (S.user.bio || "") ? null : ta.value; stats(); save.disabled = !dirty(); cancel.disabled = !dirty(); };

                // Replace a range through execCommand so the browser's undo (Ctrl+Z) keeps working; fall back to setRangeText.
                function put(start, end, text, selStart, selEnd) {
                    ta.focus(); ta.setSelectionRange(start, end);
                    if (!document.execCommand || !document.execCommand("insertText", false, text)) ta.setRangeText(text, start, end, "end");
                    ta.setSelectionRange(selStart, selEnd); sync();
                }
                function wrap(mark) {
                    const a = ta.selectionStart, b = ta.selectionEnd, val = ta.value, sel = val.slice(a, b), m = mark.length;
                    if (val.slice(a - m, a) === mark && val.slice(b, b + m) === mark) put(a - m, b + m, sel, a - m, b - m);          // un-wrap
                    else put(a, b, mark + sel + mark, a + m, b + m);
                }
                function prefix(kind) {
                    const val = ta.value;
                    const a = val.lastIndexOf("\n", ta.selectionStart - 1) + 1;
                    let b = val.indexOf("\n", ta.selectionEnd); if (b === -1) b = val.length;
                    const lines = val.slice(a, b).split("\n");
                    const re = { quote: /^> ?/, ul: /^- /, ol: /^\d+\. / }[kind];
                    const all = lines.every((l) => re.test(l));
                    const out = lines.map((l, n) => all ? l.replace(re, "") : (kind === "quote" ? "> " : kind === "ul" ? "- " : (n + 1) + ". ") + l.replace(/^(> ?|- |\d+\. )/, "")).join("\n");
                    put(a, b, out, a, a + out.length);
                }
                $$("[data-fmt]", v).forEach((btn) => btn.addEventListener("click", () => {
                    const f = btn.dataset.fmt;
                    if (f === "bold") wrap("**"); else if (f === "italic") wrap("*"); else if (f === "code") wrap("`"); else prefix(f);
                    if (ta.value.length > BIO_MAX) { put(0, ta.value.length, ta.value.slice(0, BIO_MAX), BIO_MAX, BIO_MAX); }
                }));

                const setPreview = (on) => {
                    S.bioPreview = on;
                    ta.hidden = on; $("#bioPreview", v).hidden = !on;
                    $("#bioWrite", v).setAttribute("aria-pressed", String(!on)); $("#bioPrev", v).setAttribute("aria-pressed", String(on));
                    $$("[data-fmt]", v).forEach((x) => (x.disabled = on));
                    if (on) $("#bioPreview", v).innerHTML = normBio(ta.value) ? renderBio(ta.value) : '<p class="pf-empty">Nothing to preview yet.</p>';
                };
                $("#bioWrite", v).addEventListener("click", () => { setPreview(false); ta.focus(); });
                $("#bioPrev", v).addEventListener("click", () => setPreview(true));

                ["input", "keyup", "click", "focus", "select"].forEach((ev) => ta.addEventListener(ev, sync));
                ta.addEventListener("keydown", (e) => {
                    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
                        const k = e.key.toLowerCase();
                        if (k === "b") { e.preventDefault(); wrap("**"); } else if (k === "i") { e.preventDefault(); wrap("*"); }
                    }
                });
                cancel.addEventListener("click", () => { S.bioDraft = null; ta.value = S.user.bio || ""; err.textContent = ""; setPreview(false); sync(); Kit.toast("Changes discarded."); });

                $("#bioForm", v).addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const text = normBio(ta.value);
                    if (text.length > BIO_MAX) { err.textContent = "Please keep your bio to " + BIO_MAX + " characters or fewer."; return; }
                    err.textContent = ""; save.disabled = true;
                    try {
                        S.user = await JalinApi.updateProfile({ bio: text });
                        if (!v.isConnected) return;
                        S.bioDraft = null; ta.value = text; sync();
                        renderOverview(); broadcast();
                        Kit.toast(text ? "Bio saved." : "Bio removed.");
                    } catch (ex) {
                        save.disabled = false;
                        err.textContent = "We couldn’t save your bio. Please try again.";
                        Kit.toast("We couldn’t save your bio. Please try again.", "error");
                    }
                });

                setPreview(S.bioPreview); sync();
            }

            function bindPersonal() {
                $("#peEdit", v)?.addEventListener("click", () => { S.editingName = true; renderPersonal(); $("#peName", v).focus(); $("#peName", v).select(); });
                $("#peCancel", v)?.addEventListener("click", () => { S.editingName = false; renderPersonal(); $("#peEdit", v).focus(); });
                $("#peAvatar", v).addEventListener("click", (e) => openAvatar(e.currentTarget));

                bindBio();

                $("#peForm", v)?.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const input = $("#peName", v), err = $("#peErr", v);
                    const n = input.value.replace(/\s+/g, " ").trim();
                    if (n.length < 2) { err.textContent = "Enter a name with at least 2 characters."; input.setAttribute("aria-invalid", "true"); input.focus(); return; }
                    if (n.length > 40) { err.textContent = "Please keep your name to 40 characters or fewer."; input.setAttribute("aria-invalid", "true"); input.focus(); return; }
                    err.textContent = ""; input.removeAttribute("aria-invalid");
                    if (n === S.user.name) { S.editingName = false; renderPersonal(); $("#peEdit", v).focus(); return; }
                    $("#peSave", v).disabled = true;
                    try {
                        S.user = await JalinApi.updateProfile({ name: n });
                        if (!v.isConnected) return;
                        S.editingName = false;
                        renderOverview(); renderPersonal(); broadcast();
                        $("#peEdit", v).focus();
                        Kit.toast("Name updated.");
                    } catch (ex) {
                        $("#peSave", v).disabled = false;
                        err.textContent = "We couldn’t save your name. Please try again.";
                        Kit.toast("We couldn’t save your name. Please try again.", "error");
                    }
                });

                $("#mailChange", v)?.addEventListener("click", () => { S.changingEmail = true; renderPersonal(); $("#mailNew", v).focus(); });
                $("#mailCancel", v)?.addEventListener("click", () => { S.changingEmail = false; renderPersonal(); $("#mailChange", v).focus(); });
                $("#mailForm", v)?.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const input = $("#mailNew", v), err = $("#mailErr", v);
                    const val = input.value.trim();
                    let msg = "";
                    if (!EMAIL_RE.test(val) || val.length > 254) msg = "Enter a valid email address, like name@example.com.";
                    else if (val.toLowerCase() === S.user.email.toLowerCase()) msg = "That’s already your email address.";
                    if (msg) { err.textContent = msg; input.setAttribute("aria-invalid", "true"); input.focus(); return; }
                    const save = $("#mailForm button[type=submit]", v);
                    save.disabled = true;
                    try {
                        S.user = await JalinApi.requestEmailChange(val);
                        S.changingEmail = false;
                        renderOverview(); renderPersonal(); broadcast();
                        $("#mailChange", v)?.focus();
                        Kit.toast("Email address updated.");
                    } catch (ex) {
                        save.disabled = false;
                        err.textContent = ex.message || "We couldn’t update the email. Please try again.";
                    }
                });
            }

            /* =============== 3. LEARNING PREFERENCES =============== */
            function readLearning() {
                const f = $("#lrForm", v), main = $("#lrMain", v).value;
                return {
                    mainLanguage: main || null,
                    additionalLanguages: $$("input[name=lrExtra]:checked", f).map((i) => i.value).filter((x) => x !== main).sort(),
                    dailyGoalMinutes: +$("#lrGoal", v).value,
                    method: ($("input[name=lrMethod]:checked", f) || {}).value || S.learning.method
                };
            }
            const normLearning = (l) => Object.assign({}, l, { additionalLanguages: [...l.additionalLanguages].sort() });

            function renderLearning() {
                const L = S.learning;
                $("#secLearning", v).innerHTML = `
                <form id="lrForm" novalidate>
                    <div class="card-head"><h2 class="card-title" id="lrH" tabindex="-1">Learning preferences</h2><span class="pf-dirty" id="lrDirty" hidden>Unsaved changes</span></div>

                    <label class="lbl pf-first" for="lrMain">Main language</label>
                    <select class="field" id="lrMain"><option value="">${LANGS.length ? "Not set" : "No courses available yet"}</option>${LANGS.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join("")}</select>

                    <fieldset class="pf-fs"><legend class="lbl">Additional languages</legend>
                        <p class="hint pf-tight" id="lrExtraHint">Optional. Pick any you’d like to practise alongside your main language.</p>
                        <div class="pf-chipset" aria-describedby="lrExtraHint">
                            ${LANGS.map(([id, n]) => `<label class="pf-chip" data-lang="${id}"><input type="checkbox" name="lrExtra" value="${id}" class="sr-only"><span>${esc(n)}</span></label>`).join("")}
                        </div>
                    </fieldset>

                    <label class="lbl" for="lrGoal">Daily learning goal: <output id="lrOut" for="lrGoal"></output></label>
                    <input type="range" id="lrGoal" min="${GOAL_MIN}" max="${GOAL_MAX}" step="5" aria-describedby="lrGoalHint">
                    <div class="pf-scale" aria-hidden="true"><span>${GOAL_MIN} min</span><span>${GOAL_MAX} min</span></div>
                    <p class="hint pf-tight" id="lrGoalHint">Small, steady sessions add up. You can change this any time.</p>

                    <fieldset class="pf-fs"><legend class="lbl">Preferred learning method</legend>
                        <div class="pf-opts is-grid">${METHODS.map(([id, n, d]) => `
                            <label class="pf-opt"><input type="radio" name="lrMethod" value="${id}" class="sr-only">
                                <span class="pf-opt-body"><strong>${esc(n)}</strong><span>${esc(d)}</span></span></label>`).join("")}</div>
                    </fieldset>

                    <p class="err" id="lrErr" role="alert"></p>
                    <div class="row pf-actions"><button class="btn" type="submit" id="lrSave" disabled>Save preferences</button>
                        <button class="btn-ghost" type="button" id="lrCancel" disabled>Cancel</button></div>
                </form>`;
                fillLearning(L);
                bindLearning();
            }

            function fillLearning(L) {
                $("#lrMain", v).value = L.mainLanguage || MAIN_NONE;
                $$("input[name=lrExtra]", v).forEach((i) => (i.checked = L.additionalLanguages.includes(i.value)));
                $("#lrGoal", v).value = L.dailyGoalMinutes;
                $$("input[name=lrMethod]", v).forEach((i) => (i.checked = i.value === L.method));
                syncLearningUI();
            }

            function syncLearningUI() {
                const main = $("#lrMain", v).value, goal = $("#lrGoal", v);
                $$(".pf-chip", v).forEach((c) => {
                    const isMain = c.dataset.lang === main;
                    c.hidden = isMain;
                    $("input", c).disabled = isMain;
                    if (isMain) $("input", c).checked = false;
                });
                $("#lrOut", v).textContent = goal.value + " minutes";
                goal.setAttribute("aria-valuetext", goal.value + " minutes a day");
                const dirty = !same(normLearning(readLearning()), normLearning(S.learning));
                $("#lrSave", v).disabled = !dirty; $("#lrCancel", v).disabled = !dirty; $("#lrDirty", v).hidden = !dirty;
            }

            function bindLearning() {
                const form = $("#lrForm", v);
                form.addEventListener("input", syncLearningUI);
                form.addEventListener("change", syncLearningUI);
                $("#lrCancel", v).addEventListener("click", () => { fillLearning(S.learning); $("#lrErr", v).textContent = ""; Kit.toast("Changes discarded."); });
                form.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const next = readLearning(), err = $("#lrErr", v);
                    const goal = next.dailyGoalMinutes;
                    if ((next.mainLanguage !== null && !LANGS.some((l) => l[0] === next.mainLanguage)) || !METHODS.some((m) => m[0] === next.method) ||
                        !Number.isInteger(goal) || goal < GOAL_MIN || goal > GOAL_MAX || goal % 5) {
                        err.textContent = "Some choices look invalid. Please check them and try again."; return;
                    }
                    err.textContent = "";
                    $("#lrSave", v).disabled = true;
                    try {
                        const saved = await JalinApi.updatePreferences({ learning: next });
                        if (!v.isConnected) return;
                        S.learning = saved.learning;
                        renderOverview(); syncLearningUI(); focusHeading("lrH");
                        Kit.toast("Learning preferences saved.");
                    } catch (ex) {
                        syncLearningUI();
                        err.textContent = ex.message || "We couldn’t save your preferences. Please try again.";
                        Kit.toast(err.textContent, "error");
                    }
                });
            }

            /* =============== 4. ACCESSIBILITY PREFERENCES =============== */
            const sw = (id, label, desc, on) => `<li class="set"><div><strong id="${id}L">${esc(label)}</strong><span id="${id}D">${esc(desc)}</span></div>
                <button type="button" class="switch" role="switch" id="${id}" aria-labelledby="${id}L" aria-describedby="${id}D" aria-checked="${on}"><i></i></button></li>`;

            function readAccess() {
                return {
                    captions: ($("input[name=acCap]:checked", v) || {}).value || S.access.captions,
                    visualNotifications: $("#acVisual", v).getAttribute("aria-checked") === "true",
                    reducedMotion: $("#acMotion", v).getAttribute("aria-checked") === "true",
                    communication: $$("input[name=acComm]:checked", v).map((i) => i.value).sort()
                };
            }
            const normAccess = (a) => Object.assign({}, a, { communication: [...a.communication].sort() });

            function renderAccess() {
                const a = S.access;
                $("#secAccess", v).innerHTML = `
                <form id="acForm" novalidate>
                    <div class="card-head"><h2 class="card-title" id="acH" tabindex="-1">Accessibility preferences</h2><span class="pf-dirty" id="acDirty" hidden>Unsaved changes</span></div>
                    <p class="pf-lead">Everyone learns and communicates differently. Choose what works for you. Nothing here is assumed.</p>
                    <div class="pf-ac">
                        <div>
                            <fieldset class="pf-fs pf-first"><legend class="lbl">Captions</legend>
                                <div class="pf-opts">${CAPTIONS.map(([id, n, d]) => `
                                    <label class="pf-opt"><input type="radio" name="acCap" value="${id}" class="sr-only">
                                        <span class="pf-opt-body"><strong>${esc(n)}</strong><span>${esc(d)}</span></span></label>`).join("")}</div>
                            </fieldset>
                            <ul class="sets pf-sets">
                                ${sw("acVisual", "Visual notifications", "Show on-screen banners instead of relying on sound for reminders and lesson updates.", a.visualNotifications)}
                                ${sw("acMotion", "Reduce motion", "Turns off animations. This is the same setting as in Settings.", a.reducedMotion)}
                            </ul>
                        </div>
                        <div>
                            <fieldset class="pf-fs pf-first"><legend class="lbl">Preferred ways to communicate</legend>
                                <p class="hint pf-tight" id="acCommHint">Choose any that suit you, or leave all unchecked if you have no preference.</p>
                                <div class="pf-opts" aria-describedby="acCommHint">${COMMS.map(([id, n]) => `
                                    <label class="pf-opt is-check"><input type="checkbox" name="acComm" value="${id}" class="sr-only">
                                        <span class="pf-opt-body"><strong>${esc(n)}</strong></span></label>`).join("")}</div>
                            </fieldset>
                        </div>
                    </div>
                    <p class="err" id="acErr" role="alert"></p>
                    <div class="row pf-actions"><button class="btn" type="submit" id="acSave" disabled>Save preferences</button>
                        <button class="btn-ghost" type="button" id="acCancel" disabled>Cancel</button></div>
                </form>`;
                fillAccess(a);
                bindAccess();
            }

            function fillAccess(a) {
                $$("input[name=acCap]", v).forEach((i) => (i.checked = i.value === a.captions));
                $$("input[name=acComm]", v).forEach((i) => (i.checked = a.communication.includes(i.value)));
                $("#acVisual", v).setAttribute("aria-checked", String(a.visualNotifications));
                $("#acMotion", v).setAttribute("aria-checked", String(a.reducedMotion));
                syncAccessUI();
            }
            function syncAccessUI() {
                const dirty = !same(normAccess(readAccess()), normAccess(S.access));
                $("#acSave", v).disabled = !dirty; $("#acCancel", v).disabled = !dirty; $("#acDirty", v).hidden = !dirty;
            }

            function bindAccess() {
                const form = $("#acForm", v);
                form.addEventListener("change", syncAccessUI);
                [$("#acVisual", v), $("#acMotion", v)].forEach((b) => b.addEventListener("click", () => {
                    b.setAttribute("aria-checked", String(b.getAttribute("aria-checked") !== "true")); syncAccessUI();
                }));
                $("#acCancel", v).addEventListener("click", () => { fillAccess(S.access); $("#acErr", v).textContent = ""; Kit.toast("Changes discarded."); });
                form.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const next = readAccess(), err = $("#acErr", v);
                    if (!CAPTIONS.some((c) => c[0] === next.captions) || next.communication.some((c) => !COMMS.some((x) => x[0] === c))) {
                        err.textContent = "Some choices look invalid. Please check them and try again."; return;
                    }
                    err.textContent = ""; $("#acSave", v).disabled = true;
                    try {
                        const { reducedMotion, ...server } = next;
                        const saved = await JalinApi.updatePreferences({ accessibility: server });
                        // Reduced motion is shared with Settings (same stored value), so it is applied immediately.
                        Kit.prefs.motion = reducedMotion ? "reduce" : "system"; Kit.savePrefs();
                        applyA11yAttrs(saved.accessibility);
                        if (!v.isConnected) return;
                        S.access = Object.assign({}, saved.accessibility, { reducedMotion });
                        syncAccessUI(); focusHeading("acH");
                        Kit.toast("Accessibility preferences saved.");
                    } catch (ex) {
                        syncAccessUI();
                        err.textContent = "We couldn’t save your preferences. Please try again.";
                        Kit.toast("We couldn’t save your preferences. Please try again.", "error");
                    }
                });
            }

            renderOverview(); renderPersonal();
        }
    };

    window.JalinPages.profile = page;
})();
