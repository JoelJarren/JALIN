/* =========================================================
   JALIN DASHBOARD — PAGES
   Translator, Learn, Dictionary, History, Settings (Profile: dashboard-profile.js).
   Each page is { html(), init(view) } and is picked up by the
   router in dashboard-app.js. All data is loaded and saved through JalinApi (PHP/MariaDB).
========================================================= */
(function () {
    "use strict";
    const { esc, icon } = JalinUI;
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const store = {
        get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
    };

    /* ---------- Preferences (applied on every page load) ---------- */
    const prefs = Object.assign({ text: "normal", motion: "system", notif: true, remind: true }, store.get("jalinPrefs", {}));
    const applyPrefs = () => { document.documentElement.dataset.text = prefs.text; document.documentElement.dataset.motion = prefs.motion; };
    applyPrefs();
    // localStorage only caches the display settings so the page paints correctly before the network answers.
    // The account's real settings live in the database and win as soon as they arrive.
    JalinApi.getPreferences().then((p) => {
        if (!p.settings) return;
        Object.assign(prefs, p.settings); store.set("jalinPrefs", prefs); applyPrefs();
    }).catch(() => {});
    function persistPrefs() {
        store.set("jalinPrefs", prefs); applyPrefs();
        return JalinApi.updatePreferences({ settings: { text: prefs.text, motion: prefs.motion, notif: !!prefs.notif, remind: !!prefs.remind } })
            .catch((e) => toast(e.message || "We couldn't save that setting. Please try again.", "error"));
    }
    const errorCard = (title, e) => `<div class="card" role="alert"><h2 class="card-title">${esc(title)}</h2>
        <p class="hint">${esc((e && e.message) || "Please check your connection and try again.")}</p>
        <div class="row"><button class="btn" type="button" onclick="location.reload()">Try again</button></div></div>`;

    const head = (eyebrow, title, sub) => `
        <header class="page-head reveal" style="--i:0">
            <span class="eyebrow">${esc(eyebrow)}</span>
            <h1 class="page-title" id="pageTitle" tabindex="-1">${esc(title)}</h1>
            <p class="page-sub">${esc(sub)}</p>
        </header>`;

    function toast(msg, type) {
        $(".toast")?.remove();
        const t = document.createElement("p");
        t.className = "toast" + (type === "error" ? " toast--error" : "");
        t.setAttribute("role", type === "error" ? "alert" : "status");
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), type === "error" ? 5200 : 2800);
    }
    // These pages use the same small helper interface as the profile and admin pages.
    const Kit = { head, toast };
    const seg = (name, items, active) => `<div class="seg" role="group" aria-label="${esc(name)}">${items.map(([v, l]) =>
        `<button type="button" data-v="${esc(v)}" aria-pressed="${v === active}">${esc(l)}</button>`).join("")}</div>`;
    function bindSeg(root, onChange) {
        $$("button", root).forEach((b) => b.addEventListener("click", () => {
            $$("button", root).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
            onChange(b.dataset.v);
        }));
    }

    const P = {};

    /* =============== TRANSLATOR (public page) ===============
       Same layout and hooks as the landing page translator:
       #modelStage is the 3D slot; events "jalin:sign" / "jalin:sign-end";
       JalinTranslator.modelReady() hides the placeholder. */
    P.translator = {
        html: () => head("Communicate", "Translator", "Bridge sign language and spoken language. No account needed.") + `
        <div class="tr-layout">
            <div class="tr-left">
                <section class="card reveal" style="--i:1" aria-labelledby="trH">
                    <div class="card-head"><h2 class="card-title" id="trH">Translate</h2>
                        ${seg("Direction", [["text", "Text to sign"], ["sign", "Sign to text"]], "text")}</div>
                    <div id="trText">
                        <label class="lbl" for="trIn">Type a word or short phrase</label>
                        <textarea id="trIn" class="field" rows="3" maxlength="60" placeholder="Hello, nice to meet you"></textarea>
                        <p class="hint"><span id="trCount">0</span> / 60</p>
                        <div class="tiles" id="trOut" aria-hidden="true"></div>
                        <p class="hint">Play signing to fingerspell your text one letter at a time.</p>
                        <div class="row"><button class="btn" id="trPlay" type="button" aria-pressed="false">Play signing</button>
                            <button class="btn-ghost" id="trSave" type="button">Save phrase</button>
                            <button class="btn-ghost" id="trClear" type="button">Clear</button></div>
                    </div>
                    <div id="trSign" hidden>
                        <div class="sign-recognition" id="dashboardSignRecognition"></div>
                    </div>
                </section>
                <section class="card is-sage saved-card reveal" style="--i:2" aria-labelledby="svH">
                    <div class="card-head"><h2 class="card-title" id="svH">Saved phrases</h2></div>
                    <label class="lbl" for="trPhraseSearch">Search saved phrases</label>
                    <input class="field" id="trPhraseSearch" type="search" maxlength="60" placeholder="Search phrases">
                    <ul class="saved" id="trSaved"></ul>
                    <p class="hint">Saved phrases are stored in your account.</p>
                </section>
            </div>
            <div class="tr-stage-wrap reveal" style="--i:2">
                <!-- 3D MODEL STAGE: put a <canvas>, <model-viewer> or <iframe> in here; it fills the stage. -->
                <div class="tr-stage" id="modelStage" role="group" aria-label="Signing avatar area">
                    <div class="tr-stage-ph"><img src="assets/jalin-emblem.webp" alt="" width="170" height="170"><p>Your signing avatar appears here</p></div>
                    <span class="tr-letter" id="trLetter" aria-hidden="true"></span>
                </div>
                <p class="hint" id="trNow" aria-live="polite">Ready</p>
            </div>
        </div>`,
        init(v) {
            const inp = $("#trIn", v), out = $("#trOut", v), list = $("#trSaved", v), play = $("#trPlay", v);
            const now = $("#trNow", v), badge = $("#trLetter", v), stage = $("#modelStage", v);
            const STEP_MS = 650;
            const history = window.JalinTranslatorHistory.bind(inp);
            const search = $("#trPhraseSearch", v);
            window.JalinTranslatorHistory.bind(search, "searched");
            let saved = [], timer = null, cancelIntro = null, idx = 0, seq = [];   // saved: [{ id, phrase }] from the database
            const emit = (n, d) => document.dispatchEvent(new CustomEvent(n, { detail: d }));
            const stop = (silent) => {
                cancelIntro?.(); cancelIntro = null;
                if (timer !== null || play.getAttribute("aria-pressed") === "true") emit("jalin:sign-stop", {});
                clearTimeout(timer); timer = null;
                $$(".is-active", out).forEach((t) => t.classList.remove("is-active"));
                badge.classList.remove("is-on");
                play.textContent = "Play signing"; play.setAttribute("aria-pressed", "false");
                if (!silent) now.textContent = "Stopped.";
            };
            const step = () => {
                if (!out.isConnected) return stop(true);   // user left the page mid-playback
                $$(".is-active", out).forEach((t) => t.classList.remove("is-active"));
                if (idx >= seq.length) { stop(true); now.textContent = "Finished."; emit("jalin:sign-end", { text: inp.value }); return; }
                const el = seq[idx];
                el.classList.add("is-active");
                badge.textContent = el.textContent; badge.classList.add("is-on");
                now.textContent = "Signing " + el.textContent;
                emit("jalin:sign", { letter: el.textContent, index: idx, total: seq.length, text: inp.value });
                idx += 1; timer = setTimeout(step, STEP_MS);
            };
            const draw = () => {
                stop(true);
                const s = inp.value;
                $("#trCount", v).textContent = s.length;
                out.innerHTML = s.trim() ? [...s].map((c) => /\s/.test(c) ? `<span class="tile gap"></span>` : `<span class="tile">${esc(c.toUpperCase())}</span>`).join("")
                    : `<p class="empty">Your phrase appears here, one letter at a time.</p>`;
                play.disabled = !s.trim();
            };
            const drawSaved = () => {
                const query = search.value.trim().toLocaleLowerCase();
                const matches = saved.map((p, i) => ({ ...p, i })).filter(p => p.phrase.toLocaleLowerCase().includes(query));
                list.innerHTML = matches.length ? matches.map((p) => `<li><button type="button" class="phrase" data-no-translate data-i="${p.i}">${esc(p.phrase)}</button>
                    <button type="button" class="x" data-del="${p.i}" aria-label="Remove ${esc(p.phrase)}">${icon("close")}</button></li>`).join("")
                    : `<li class="empty">${query ? "No saved phrases match." : "Nothing saved yet. Type a phrase and choose Save phrase."}</li>`;
            };
            search.addEventListener("input", drawSaved);
            play.addEventListener("click", () => {
                if (play.getAttribute("aria-pressed") === "true") return stop();
                seq = $$(".tile:not(.gap)", out); if (!seq.length) return;
                history.played();
                idx = 0; play.textContent = "Stop"; play.setAttribute("aria-pressed", "true");
                now.textContent = "Preparing signing…";
                cancelIntro = window.JalinPlayIntro.begin(stage, step);
            });
            inp.addEventListener("input", draw);
            $("#trClear", v).addEventListener("click", () => { inp.value = ""; draw(); inp.focus(); });
            $("#trSave", v).addEventListener("click", async () => {
                const s = inp.value.trim();
                if (!s) return toast("Type a phrase first.");
                try { saved = (await JalinApi.savePhrase(s)).phrases; if (list.isConnected) drawSaved(); toast("Phrase saved."); }
                catch (e) { toast(e.message, "error"); }
            });
            list.addEventListener("click", async (e) => {
                const d = e.target.closest("[data-del]"), p = e.target.closest(".phrase");
                if (d) {
                    const item = saved[+d.dataset.del]; if (!item) return;
                    try { await JalinApi.deletePhrase(item.id); saved = saved.filter((x) => x.id !== item.id); if (list.isConnected) drawSaved(); }
                    catch (err) { toast(err.message, "error"); }
                } else if (p) { inp.value = saved[+p.dataset.i].phrase; draw(); inp.focus(); }
            });
            const recognition = window.JalinSignRecognition.mount($("#dashboardSignRecognition", v));
            bindSeg($(".seg", v), (m) => { stop(true); recognition.stop(); $("#trText", v).hidden = m !== "text"; $("#trSign", v).hidden = m !== "sign"; });
            // Same public hook as the landing page. The stage is re-created each time this page opens,
            // so "jalin:stage-ready" tells a shared 3D module to mount into the fresh element.
            window.JalinTranslator = { stage, modelReady() { stage.classList.add("has-model"); } };
            document.dispatchEvent(new CustomEvent("jalin:stage-ready", { detail: { stage } }));
            draw(); drawSaved();
            JalinApi.getPhrases().then((r) => { saved = r.phrases; if (list.isConnected) drawSaved(); }).catch(() => {});
        }
    };

    /* =============== LEARN ===============
       #/learn                      courses + the selected course's modules and lessons
       #/learn?course=<slug>        same, with that course selected
       #/learn?lesson=<id>          lesson player (marks the lesson started, "Mark complete" saves progress) */
    const hashParams = () => new URLSearchParams((location.hash.split("?")[1] || ""));
    const paragraphs = (text) => String(text || "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
        .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

    P.learn = {
        html: () => head("Learn", "Learn Languages", "Pick a module and continue where you stopped.") + `<div id="lrn" class="two reveal" style="--i:1"><div class="skel" style="height:300px"></div><div class="skel" style="height:300px"></div></div>`,
        async init(v) {
            const params = hashParams();
            if (params.get("lesson")) return lessonView(v, params.get("lesson"));
            let courses, me;
            try { [courses, me] = await Promise.all([JalinApi.getCourses(), JalinShell.user]); }
            catch (e) { if ($("#lrn", v)) $("#lrn", v).innerHTML = errorCard("We couldn’t load the courses", e); return; }
            if (!$("#lrn", v)) return;
            const list = courses.courses;
            if (!list.length) {
                const canCreate = me && (me.permissions || []).includes("course.create");
                $("#lrn", v).className = "";
                $("#lrn", v).innerHTML = `<section class="card is-sage"><h2 class="card-title">No courses yet</h2>
                    <p class="hint">${canCreate ? "Nothing has been published yet. Create the first course to get learners started." : "Courses will appear here as soon as they are published. Check back soon."}</p>
                    ${canCreate ? `<div class="row"><a class="btn" href="#/courses">${icon("plus")} Manage courses</a></div>` : ""}</section>`;
                return;
            }
            let sel = params.get("course");
            if (!list.some((c) => c.id === sel)) sel = (list.find((c) => c.enrolled) || list[0]).id;
            let token = 0;

            const drawList = () => `<section class="card learn-modules-card" aria-labelledby="mdH"><div class="card-head"><h2 class="card-title" id="mdH">Modules</h2></div><ul class="mods">${list.map((m) =>
                `<li><button type="button" class="mod-btn" data-id="${esc(m.id)}" aria-pressed="${m.id === sel}">
                    <span class="mod-mark" aria-hidden="true">${icon("learn", "ic-sm")}</span>
                    <span class="mod-copy"><strong>${esc(m.name)}</strong><span>${m.total ? `${m.completed} of ${m.total} lessons · ${m.progress}%` : "No lessons yet"}</span></span>
                    <span class="mod-arrow" aria-hidden="true">${icon("arrow", "ic-sm")}</span>
                    <i class="meter2" aria-hidden="true"><b style="width:${m.progress}%"></b></i></button></li>`).join("")}</ul></section>`;

            const drawDetail = (c) => {
                const m = list.find((x) => x.id === sel);
                const states = { done: ["Completed", "check"], now: ["Up next", null], todo: ["Not started", null] };
                let n = 0;
                const modules = c.moduleList.map((mod) => `<h3 class="lbl">${esc(mod.title)}</h3>
                    ${mod.lessons.length ? `<ol class="lessons">${mod.lessons.map((l) => { n += 1;
                        return `<li><a class="les is-${l.state}" href="#/learn?lesson=${l.id}"><span class="les-n" aria-hidden="true">${l.state === "done" ? icon("check") : n}</span>
                            <span>${esc(l.title)}</span><em>${states[l.state][0]} · ${l.minutes} min</em></a></li>`; }).join("")}</ol>` : `<p class="hint">No lessons in this module yet.</p>`}`).join("");
                const done = c.total > 0 && c.completed >= c.total;
                const action = !c.total ? "" : !c.enrolled
                    ? `<button class="btn" type="button" id="goStart">${icon("play")} Start course</button>`
                    : done ? `<a class="btn" href="#/learn?lesson=${c.moduleList[0].lessons[0].id}">${icon("play")} Review course</a>`
                    : `<a class="btn" href="#/learn?lesson=${c.nextLessonId}">${icon("play")} Continue lesson ${c.completed + 1}</a>`;
                return `<div class="learn-course-heading"><div class="card-head"><h2 class="card-title" id="lsH">${esc(m.name)}</h2></div>
                    <div class="learn-course-meta"><span>${esc(c.level)}</span><span>${c.kind === "sign" ? "Sign language" : "Spoken language"}</span><span>${c.minutes} min</span></div></div>
                    ${c.description ? `<p class="hint learn-course-description">${esc(c.description)}</p>` : ""}
                    ${c.total ? modules : `<p class="empty">This course has no lessons yet.</p>`}
                    ${done ? `<p class="hint"><strong>Course completed.</strong> Well done!</p>` : ""}${action}`;
            };

            async function draw(focusId) {
                const mine = ++token;
                $("#lrn", v).innerHTML = drawList() + `<section class="card is-sage" aria-labelledby="lsH" id="lsPanel" aria-busy="true"><div class="skel" style="height:240px"></div></section>`;
                bindList();
                if (focusId) $(`.mod-btn[data-id="${focusId}"]`, v)?.focus();
                try {
                    const c = await JalinApi.getCourse(sel);
                    if (mine !== token || !$("#lsPanel", v)) return;
                    $("#lsPanel", v).innerHTML = drawDetail(c);
                    $("#lsPanel", v).removeAttribute("aria-busy");
                    $("#goStart", v)?.addEventListener("click", async (e) => {
                        e.currentTarget.disabled = true;
                        try { await JalinApi.enroll(sel); const first = c.nextLessonId; location.hash = "#/learn?lesson=" + first; }
                        catch (err) { e.currentTarget.disabled = false; toast(err.message, "error"); }
                    });
                } catch (err) { if (mine === token && $("#lsPanel", v)) $("#lsPanel", v).innerHTML = errorCard("We couldn’t load this course", err); }
            }
            const bindList = () => $$(".mod-btn", v).forEach((b) => b.addEventListener("click", () => { sel = b.dataset.id; draw(sel); }));
            draw();
        }
    };

    async function lessonView(v, id) {
        const root = $("#lrn", v);
        let l;
        try { l = await JalinApi.getLesson(id); }
        catch (e) {
            if (root) { root.className = ""; root.innerHTML = e.status === 404
                ? `<section class="card is-sage"><h2 class="card-title">Lesson not found</h2><p class="hint">It may have been removed.</p><div class="row"><a class="btn" href="#/learn">Back to courses</a></div></section>`
                : errorCard("We couldn’t load this lesson", e); }
            return;
        }
        if (!$("#lrn", v)) return;
        root.className = "";
        let done = l.status === "completed";
        const nav = () => `<div class="row">
            ${l.prevLessonId ? `<a class="btn-ghost" href="#/learn?lesson=${l.prevLessonId}">Previous</a>` : ""}
            ${done ? `<span class="hint" role="status" id="lsDone">${icon("check", "ic-sm")} Lesson completed</span>`
                   : `<button class="btn" type="button" id="lsComplete">${icon("check")} Mark lesson complete</button>`}
            ${l.nextLessonId ? `<a class="${done ? "btn" : "btn-ghost"}" href="#/learn?lesson=${l.nextLessonId}">Next lesson</a>`
                             : `<a class="${done ? "btn" : "btn-ghost"}" href="#/learn?course=${esc(l.course.id)}">Back to course</a>`}</div>`;
        const paint = () => {
            root.innerHTML = `<section class="card lesson" aria-labelledby="lsT">
            <p class="hint"><a href="#/learn?course=${esc(l.course.id)}">${icon("learn", "ic-sm")} ${esc(l.course.name)}</a> · ${esc(l.module.title)} · Lesson ${l.position.index} of ${l.position.total}</p>
                <h2 class="card-title" id="lsT" tabindex="-1">${esc(l.title)}</h2>
                ${l.summary ? `<p class="hint">${esc(l.summary)}</p>` : ""}
                <p class="hint">About ${l.minutes} min</p>
                <div class="lesson-body">${paragraphs(l.content) || `<p class="empty">This lesson has no written content yet.</p>`}</div>
                <p class="err" id="lsErr" role="alert"></p>
                ${nav()}</section>`;
            $("#lsComplete", v)?.addEventListener("click", complete);
        };
        async function complete(e) {
            const btn = e.currentTarget; btn.disabled = true; $("#lsErr", v).textContent = "";
            try {
                const r = await JalinApi.lessonProgress(l.id, "complete");
                done = true; paint();
                $("#lsDone", v)?.focus?.();
                toast(r.courseCompleted ? "Course completed. Well done!" : r.moduleCompleted ? "Module completed!" : "Lesson completed.");
                if (window.JalinShell) JalinShell.loadNotifications();
            } catch (err) {
                btn.disabled = false;
                $("#lsErr", v).textContent = err.status === 404 ? "This course is a draft, so progress is not recorded." : err.message;
            }
        }
        paint();
        if (!done) JalinApi.lessonProgress(l.id, "start").catch(() => {});   // starts the clock and the enrolment; drafts simply 404
        const t = $("#lsT", v); if (t) t.focus({ preventScroll: true });
    }

    /* =============== SIGN DICTIONARY =============== */
    P.dictionary = {
        html: () => head("Discover", "BISINDO Alphabet", "Select a letter to view its entry in the Indonesian sign language dictionary.") + `
            <section class="card alphabet-card" aria-labelledby="alphabetHeading">
                <h2 class="card-title" id="alphabetHeading">Choose a letter</h2>
                <p class="hint">Explore the project's A–Z pose previews. These drafts need review by BISINDO signers and may differ by region.</p>
                <div class="alphabet-letters" id="alphaLetters" role="group" aria-label="BISINDO alphabet"></div>
                <div class="alphabet-mobile-controls">
                    <div class="alphabet-ranges" id="alphaRanges" role="group" aria-label="Letter groups"></div>
                    <div class="alphabet-mobile-letters" id="alphaMobileLetters" role="group" aria-label="BISINDO alphabet"></div>
                </div>
                <section class="alphabet-result" id="alphaResult" aria-live="polite">
                    <div class="alphabet-letter" id="alphaSelectedLetter">A</div>
                    <div class="alphabet-details"><h3 id="alphaWord">Letter A</h3><p id="alphaDesc">Project pose preview · awaiting BISINDO review.</p></div>
                </section>
                <div class="tr-stage dictionary-stage" id="dictionaryStage" role="group" aria-label="Alphabet pose preview" data-letter="A">
                    <div class="tr-stage-ph"><img src="assets/jalin-emblem.webp" alt="" width="170" height="170"><p>Loading signing avatar…</p></div>
                </div>
            </section>`,
        async init(v) {
            const lettersEl = $("#alphaLetters", v), selected = $("#alphaSelectedLetter", v);
            const word = $("#alphaWord", v), desc = $("#alphaDesc", v);
            const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
            const stage = $("#dictionaryStage", v);
            const ranges = $("#alphaRanges", v), mobileLetters = $("#alphaMobileLetters", v);
            const groups = ["ABCDE", "FGHIJ", "KLMNO", "PQRST", "UVWXYZ"];
            let active = "A", mobileGroup = -1;
            ranges.innerHTML = groups.map((group, i) => `<button type="button" data-group="${i}" aria-pressed="false">${group[0]}–${group.at(-1)}</button>`).join("");
            const drawMobile = letter => {
                const group = groups.findIndex(g => g.includes(letter));
                if (group !== mobileGroup) {
                    mobileGroup = group;
                    mobileLetters.innerHTML = [...groups[group]].map(l => `<button type="button" class="alpha-letter" data-letter="${l}" aria-pressed="false">${l}</button>`).join("");
                }
                $$("[data-group]", ranges).forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.group === group)));
                $$(".alpha-letter", mobileLetters).forEach(b => {
                    const on = b.dataset.letter === letter;
                    b.classList.toggle("is-selected", on);
                    b.setAttribute("aria-pressed", String(on));
                });
            };
            document.dispatchEvent(new CustomEvent("jalin:stage-ready", { detail: { stage } }));
            lettersEl.innerHTML = [...letters].map((letter) => `<button type="button" class="alpha-letter" data-letter="${letter}" aria-pressed="false">${letter}</button>`).join("");
            const select = async (letter, focus = false) => {
                active = letter;
                drawMobile(letter);
                $$(".alpha-letter", lettersEl).forEach((button) => {
                    const on = button.dataset.letter === letter;
                    button.classList.toggle("is-selected", on);
                    button.setAttribute("aria-pressed", String(on));
                    if (on && focus) button.focus({ preventScroll: true });
                });
                selected.textContent = letter; word.textContent = `Letter ${letter}`;
                desc.textContent = "Project pose preview · awaiting BISINDO review.";
                stage.dataset.letter = letter;
                document.dispatchEvent(new CustomEvent("jalin:dictionary-pose", { detail: { stage, letter } }));
            };
            ranges.addEventListener("click", event => {
                const button = event.target.closest("[data-group]");
                if (button && +button.dataset.group !== mobileGroup) select(groups[+button.dataset.group][0]);
            });
            mobileLetters.addEventListener("click", event => {
                const button = event.target.closest("[data-letter]");
                if (button) select(button.dataset.letter);
            });
            lettersEl.addEventListener("click", (event) => { const button = event.target.closest("[data-letter]"); if (button) select(button.dataset.letter); });
            lettersEl.addEventListener("keydown", (event) => {
                const index = [...letters].indexOf(active);
                const moves = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -index, End: 25 - index };
                if (!(event.key in moves)) return;
                event.preventDefault();
                const next = Math.max(0, Math.min(25, index + moves[event.key]));
                select(letters[next], true);
            });
            select(active);
        }
    };

    /* =============== HISTORY PAGE =============== */
    P.history = {
        html: () => Kit.head("Activity History", "Your journey", "Everything you have learned and looked up, in one timeline.") + `
        <div id="histT" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
        async init(v) {
            const root = $("#histT", v);
            // Get user's activity
            let activities;
            try { activities = await JalinApi.getActivity(15); } catch (e) {
                root.innerHTML = `<p class="error">Could not load activity history</p>`;
                return;
            }

            root.innerHTML = `
                <!-- Filters -->
                <div class="history-filters reveal" style="--i:1">
                    <div class="history-filter"><label class="filter-label" for="histFilterType">Show</label>
                    <select id="histFilterType" class="filter-select">
                        <option value="all">All Types</option>
                        <option value="lesson">Lessons</option>
                        <option value="module">Modules</option>
                        <option value="course">Courses</option>
                        <option value="translator">Translator</option>
                        <option value="account">Account</option>
                    </select></div>
                    <div class="history-filter"><label class="filter-label" for="histFilterLimit">Last:</label>
                    <select id="histFilterLimit" class="filter-select">
                        <option value="5">Last 5</option>
                        <option value="15" selected>Last 15</option>
                        <option value="30">Last 30</option>
                    </select></div>
                    <button type="button" class="btn-ghost history-clear" id="histClear">Clear history</button>
                </div>

                <!-- Activity list -->
                <section class="card history-card">
                    <div class="card-head">
                        <h3 class="card-title">Recent Activity</h3>
                    </div>
                    <div id="histList" class="history-list"></div>
                </section>
            `;

            // Render activity list
            const renderActivities = (items) => {
                const listEl = $("#histList", root);
                if (items.length === 0) {
                    listEl.innerHTML = `<p class="empty">No activity yet. Start a lesson and it will show up here.</p>`;
                    return;
                }
                const typeIcons = {
                    lesson: "check",
                    module: "unlock",
                    course: "flame",
                    translator: "translator",
                    account: "profile"
                };
                listEl.innerHTML = `<ul class="timeline">${items.map((a) => `
                    <li class="tl-item">
                        <span class="tl-ic"><svg class="ic ic-sm" aria-hidden="true"><use href="#i-${typeIcons[a.type] || "clock"}"/></svg></span>
                        <div class="tl-body">
                            <strong ${a.type === "translator" ? "data-no-translate" : ""}>${esc(a.title)}</strong>
                            <span>${esc(a.meta)}</span>
                        </div>
                        <time datetime="${esc(a.at)}">${new Date(a.at).toLocaleDateString("en-GB", { weekday: "short", month: "short", day: "numeric" })}</time>
                    </li>
                `).join('')}</ul>`;
            };

            let request = 0;
            const applyHistoryFilters = async () => {
                const id = ++request;
                const type = $("#histFilterType", root).value, limit = Number($("#histFilterLimit", root).value);
                try {
                    const result = await JalinApi.getActivity(limit, type);
                    if (id === request && root.isConnected) renderActivities(result);
                } catch (e) {
                    if (id === request && root.isConnected) $("#histList", root).innerHTML = `<p class="error">Could not load activity history</p>`;
                }
            };
            const clear = $("#histClear", root);
            clear.addEventListener("click", async () => {
                const question = window.JalinLanguage?.get() === "id"
                    ? "Hapus seluruh riwayat aktivitas? Tindakan ini tidak dapat dibatalkan. Frasa tersimpan dan progres belajar tetap ada."
                    : "Clear all your activity history? This cannot be undone. Your saved phrases and learning progress will remain.";
                if (!confirm(question)) return;
                clear.disabled = true;
                ++request;
                try {
                    await JalinApi.clearActivity();
                    if (root.isConnected) { await applyHistoryFilters(); toast("History cleared."); }
                } catch (e) { toast(e.message || "Could not clear history.", "error"); }
                finally { clear.disabled = false; }
            });
            renderActivities(activities);
            $("#histFilterType", root).addEventListener("change", applyHistoryFilters);
            $("#histFilterLimit", root).addEventListener("change", applyHistoryFilters);
        }
    };

    /* =============== PROFILE PAGE =============== */
    P.profile = {
        html: () => Kit.head("My Profile", "Account", "Your name, photo and learning preferences.") + `
        <div id="profT" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
        async init(v) {
            const root = $("#profT", v);
            let me;
            try { me = await JalinShell.user; } catch (e) { me = null; }

            // Get user data
            let user;
            try { user = await JalinApi.getUser(); } catch (e) {
                root.innerHTML = `<p class="error">Could not load profile</p>`;
                return;
            }

            // Get preferences
            let prefs;
            try { prefs = await JalinApi.getPreferences(); } catch (e2) {
                prefs = { text_size: 'normal', reduce_motion: 'system', daily_reminder: 1, notify_lessons: 1, daily_goal_minutes: 30 };
            }

            root.innerHTML = `
                <header class="page-head reveal" style="--i:1">
                    <span class="eyebrow">Account</span>
                    <h1 class="page-title" id="pageTitle" tabindex="-1">My Profile</h1>
                    <p class="page-sub">Manage your account and preferences</p>
                </header>

                <!-- User info card -->
                <section class="card" style="margin-bottom: 24px;">
                    <div class="card-head">
                        <h3 class="card-title">User Information</h3>
                    </div>
                    <div class="card-body">
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Name</label>
                            <input type="text" id="profName" class="field" value="${esc(user.name || '')}" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;">
                        </div>
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Email</label>
                            <input type="email" id="profEmail" class="field" value="${esc(user.email || '')}" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;" readonly>
                        </div>
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Display Name (change)</label>
                            <input type="text" id="profDisplayName" class="field" value="${esc(user.display_name || user.name || '')}" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;">
                        </div>
                    </div>
                </section>

                <!-- Preferences card -->
                <section class="card" style="margin-bottom: 24px;">
                    <div class="card-head">
                        <h3 class="card-title">Learning Preferences</h3>
                    </div>
                    <div class="card-body">
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Daily Goal (minutes)</label>
                            <select id="profGoalMinutes" class="field" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;">
                                <option value="10" ${prefs.daily_goal_minutes == 10 ? 'selected' : ''}>10 min</option>
                                <option value="20" ${prefs.daily_goal_minutes == 20 ? 'selected' : ''}>20 min</option>
                                <option value="30" ${prefs.daily_goal_minutes == 30 ? 'selected' : ''}>30 min</option>
                                <option value="45" ${prefs.daily_goal_minutes == 45 ? 'selected' : ''}>45 min</option>
                                <option value="60" ${prefs.daily_goal_minutes == 60 ? 'selected' : ''}>60 min</option>
                            </select>
                        </div>
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Learning Method</label>
                            <select id="profLearningMethod" class="field" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;">
                                <option value="visual" ${prefs.learning_method == 'visual' ? 'selected' : ''}>Visual</option>
                                <option value="interactive" ${prefs.learning_method == 'interactive' ? 'selected' : ''}>Interactive</option>
                                <option value="reading" ${prefs.learning_method == 'reading' ? 'selected' : ''}>Reading</option>
                                <option value="listening" ${prefs.learning_method == 'listening' ? 'selected' : ''}>Listening</option>
                                <option value="mixed" ${prefs.learning_method == 'mixed' ? 'selected' : ''}>Mixed</option>
                            </select>
                        </div>
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Text Size</label>
                            <select id="profTextSize" class="field" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;">
                                <option value="normal" ${prefs.text_size == 'normal' ? 'selected' : ''}>Normal</option>
                                <option value="large" ${prefs.text_size == 'large' ? 'selected' : ''}>Large</option>
                            </select>
                        </div>
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label style="display: block; font-size: 13px; color: var(--muted); margin-bottom: 6px;">Reduce Motion</label>
                            <select id="profReduceMotion" class="field" style="width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--ivory); font: 14px 'DM Sans', sans-serif; color: var(--ink); outline: none;">
                                <option value="system" ${prefs.reduce_motion == 'system' ? 'selected' : ''}>System Setting</option>
                                <option value="reduce" ${prefs.reduce_motion == 'reduce' ? 'selected' : ''}>Reduce Motion</option>
                            </select>
                        </div>
                        <div class="form-check" style="margin-bottom: 16px; padding-top: 8px;">
                            <input type="checkbox" id="profNotifyLessons" class="form-check-input" ${prefs.notify_lessons ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer;">
                            <label class="form-check-label" style="font-size: 13px; color: var(--ink); cursor: pointer;">Notify on new lessons</label>
                        </div>
                        <div class="form-check" style="margin-bottom: 16px; padding-top: 8px;">
                            <input type="checkbox" id="profDailyReminder" class="form-check-input" ${prefs.daily_reminder ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer;">
                            <label class="form-check-label" style="font-size: 13px; color: var(--ink); cursor: pointer;">Daily reminder</label>
                        </div>
                    </div>
                </section>

                <!-- Save button -->
                <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--line);">
                    <button type="button" id="profSaveBtn" style="width: 100%; padding: 12px; border: 0; border-radius: 8px; background: var(--teal); color: #fff; font: 700 14px 'DM Sans', sans-serif; cursor: pointer;">Save Changes</button>
                </div>
            `;

            // Handle save
            $("#profSaveBtn", root).addEventListener('click', async () => {
                const name = $("#profName", root).value.trim();
                const displayName = $("#profDisplayName", root).value.trim();
                const goalMinutes = $("#profGoalMinutes", root).value;
                const learningMethod = $("#profLearningMethod", root).value;
                const textSize = $("#profTextSize", root).value;
                const reduceMotion = $("#profReduceMotion", root).value;
                const notifyLessons = $("#profNotifyLessons", root).checked;
                const dailyReminder = $("#profDailyReminder", root).checked;

                try {
                    await JalinApi.updateProfile({ name, bio: '' });
                    await JalinApi.updatePreferences({
                        daily_goal_minutes: Number(goalMinutes),
                        learning_method: learningMethod,
                        text_size: textSize,
                        reduce_motion: reduceMotion,
                        notify_lessons: notifyLessons,
                        daily_reminder: dailyReminder
                    });
                    Kit.toast("Profile updated successfully.");
                    // Refresh user data after a moment
                    setTimeout(() => location.reload(), 1500);
                } catch (ex) {
                    Kit.toast(ex.message || "Failed to save profile", "error");
                }
            });
        }
    };

    /* =============== SETTINGS PAGE =============== */
    P.settings = {
        html: () => Kit.head("Settings", "Settings", "Manage your account and preferences.") + `
        <div id="setT" class="set-page" aria-busy="true"><div class="skel" style="height:260px"></div></div>`,
        async init(v) {
            const root = $("#setT", v);
            let prefs, courses;
            const currentUser = await JalinShell.user;
            const isAdmin = currentUser?.role === "admin" || currentUser?.role === "superadmin";
            try {
                [prefs, courses] = await Promise.all([
                    JalinApi.getPreferences(),
                    isAdmin ? Promise.resolve({ courses: [] }) : JalinApi.getCourses().catch(() => ({ courses: [] }))
                ]);
            }
            catch (e) {
                root.innerHTML = `<section class="card" role="alert"><h2 class="card-title">Settings are unavailable</h2><p class="hint">Please check your connection and try again.</p></section>`;
                return;
            }
            if (!root.isConnected) return;
            const L = prefs.learning, A = prefs.accessibility, S = prefs.settings;
            const availableCourses = courses.courses || [];
            const learningCard = isAdmin ? "" : `
                <section class="card settings-card"><div class="card-head"><h2 class="card-title">Learning preferences</h2></div><div class="card-body settings-grid">
                    <label class="form-group">Main language <select id="setMainLanguage" class="field"><option value="">Not set</option>${availableCourses.map(c=>`<option value="${esc(c.id)}" ${L.mainLanguage===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
                    <label class="form-group">Daily learning goal <select id="setGoal" class="field">${[5,10,15,20,25,30,45,60,90].map(n=>`<option value="${n}" ${L.dailyGoalMinutes===n?'selected':''}>${n} minutes a day</option>`).join('')}</select></label>
                    <label class="form-group">Preferred learning method <select id="setMethod" class="field">${[['visual','Visual'],['interactive','Interactive'],['reading','Reading and writing'],['listening','Listening'],['mixed','Mixed']].map(([v,n])=>`<option value="${v}" ${L.method===v?'selected':''}>${n}</option>`).join('')}</select></label>
                    <fieldset class="settings-options"><legend>Also interested in</legend>${availableCourses.map(c=>`<label class="settings-check"><input type="checkbox" name="setExtraLanguage" value="${esc(c.id)}" ${L.additionalLanguages.includes(c.id)?'checked':''}> ${esc(c.name)}</label>`).join('') || '<span class="hint">No other courses are available yet.</span>'}</fieldset>
                </div></section>`;
            root.innerHTML = `
                ${learningCard}
                <section class="card settings-card"><div class="card-head"><h2 class="card-title">Accessibility</h2></div><div class="card-body settings-grid">
                    <label class="form-group">Text size <select id="setText" class="field"><option value="normal" ${S.text==='normal'?'selected':''}>Normal</option><option value="large" ${S.text==='large'?'selected':''}>Large</option></select></label>
                    <label class="form-group">Motion <select id="setMotion" class="field"><option value="system" ${S.motion==='system'?'selected':''}>Follow system</option><option value="reduce" ${S.motion==='reduce'?'selected':''}>Reduce motion</option></select></label>
                    <label class="form-group">Captions <select id="setCaptions" class="field"><option value="always" ${A.captions==='always'?'selected':''}>Always on</option><option value="audio" ${A.captions==='audio'?'selected':''}>When audio plays</option><option value="off" ${A.captions==='off'?'selected':''}>Off</option></select></label>
                    <label class="settings-check"><input type="checkbox" id="setVisual" ${A.visualNotifications?'checked':''}> Use visual notifications</label>
                    ${isAdmin ? "" : `<fieldset class="settings-options"><legend>Preferred ways to communicate</legend>${[['sign','Sign language'],['text','Written text'],['speech','Spoken words'],['visual','Pictures and symbols']].map(([id,label])=>`<label class="settings-check"><input type="checkbox" name="setCommunication" value="${id}" ${A.communication.includes(id)?'checked':''}> ${label}</label>`).join('')}</fieldset>`}
                    ${isAdmin ? "" : `<label class="settings-check"><input type="checkbox" id="setNotify" ${S.notif?'checked':''}> Notify me about new lessons</label>
                    <label class="settings-check"><input type="checkbox" id="setRemind" ${S.remind?'checked':''}> Send a daily learning reminder</label>`}
                </div><div class="settings-actions"><button type="button" class="btn" id="setSave">Save preferences</button></div></section>
                <section class="card settings-card"><div class="card-head"><h2 class="card-title">Password and sign-in</h2></div><div class="card-body settings-grid">
                    <label class="form-group">Current password <input type="password" id="setCurrentPass" class="field" autocomplete="current-password"></label>
                    <label class="form-group">New password <input type="password" id="setNewPass" class="field" autocomplete="new-password"></label>
                    <label class="form-group">Confirm new password <input type="password" id="setConfirmPass" class="field" autocomplete="new-password"></label>
                    <div><button type="button" class="btn" id="setChangePassBtn">Change password</button></div>
                </div></section>`;
            root.removeAttribute('aria-busy');
            $("#setSave", root).addEventListener('click', async () => {
                try {
                    await JalinApi.updatePreferences({
                        ...(!isAdmin ? { learning: {
                            mainLanguage: $("#setMainLanguage",root).value || null,
                            additionalLanguages: [...root.querySelectorAll('[name="setExtraLanguage"]:checked')].map(i=>i.value).filter(id=>id!==$("#setMainLanguage",root).value),
                            dailyGoalMinutes: Number($("#setGoal",root).value), method: $("#setMethod",root).value
                        } } : {}),
                        accessibility: {
                            captions: $("#setCaptions",root).value,
                            visualNotifications: $("#setVisual",root).checked,
                            ...(!isAdmin ? { communication: [...root.querySelectorAll('[name="setCommunication"]:checked')].map(i=>i.value) } : {})
                        },
                        settings: {
                            text: $("#setText",root).value,
                            motion: $("#setMotion",root).value,
                            ...(!isAdmin ? { notif: $("#setNotify",root).checked, remind: $("#setRemind",root).checked } : {})
                        }
                    });
                    if (JalinPageKit.prefs) {
                        Object.assign(JalinPageKit.prefs, {
                            text: $("#setText",root).value,
                            motion: $("#setMotion",root).value,
                            ...(!isAdmin ? { notif: $("#setNotify",root).checked, remind: $("#setRemind",root).checked } : {})
                        });
                        JalinPageKit.store.set("jalinPrefs", JalinPageKit.prefs);
                        document.documentElement.dataset.text = JalinPageKit.prefs.text;
                        document.documentElement.dataset.motion = JalinPageKit.prefs.motion;
                    }
                    document.documentElement.dataset.captions = $("#setCaptions",root).value;
                    document.documentElement.dataset.visualAlerts = String($("#setVisual",root).checked);
                    Kit.toast("Preferences saved.");
                } catch (ex) { Kit.toast(ex.message || "Could not save preferences.", "error"); }
            });
            $("#setChangePassBtn", root).addEventListener('click', async () => {
                const current = $("#setCurrentPass",root).value, next = $("#setNewPass",root).value;
                if (!current || !next || !$("#setConfirmPass",root).value) return Kit.toast("Fill in all password fields.", "error");
                if (next !== $("#setConfirmPass",root).value) return Kit.toast("New passwords do not match.", "error");
                if (next.length < 8) return Kit.toast("Password must be at least 8 characters.", "error");
                try { await JalinApi.changePassword(current,next); Kit.toast("Password changed."); ["#setCurrentPass","#setNewPass","#setConfirmPass"].forEach(id=>$(id,root).value=""); }
                catch (ex) { Kit.toast(ex.message || "Could not change password.", "error"); }
            });
        }
    };

    /* =============== ACTIVITY HISTORY =============== */
// The Activity History page is implemented above (P.history with filters)

    /* =============== PROFILE =============== */
    // The My Profile page lives in js/dashboard-profile.js (it registers JalinPages.profile).

    /* =============== LESSON PLAYER =============== */
    P.lesson = {
        html: () => Kit.head("Lesson", "Learn", "Lesson content") + `
        <div id="lsT" class="reveal" style="--i:1"><div class="skel" style="height:260px"></div></div>`,
        async init(v) {
            const root = $("#lsT", v);
            let me;
            try { me = await JalinShell.user; } catch (e) { me = null; }

            const params = new URLSearchParams(location.hash.split("?")[1] || "");
            const lessonId = params.get("lesson");
            if (!lessonId) { root.innerHTML = `<p class="error">No lesson specified</p>`; return; }

            try {
                const lesson = await JalinApi.getLesson(lessonId);

                // Render lesson content (plain text with paragraphs)
                const contentHtml = lesson.content
                    ? lesson.content.split('\n\n').map(p => `<p>${esc(p.trim())}</p>`).join('')
                    : '<p class="empty">No content available for this lesson.</p>';

                const statusLabel = {
                    'completed': '✓ Completed',
                    'in_progress': '▶ In Progress',
                    'new': '○ Not Started'
                }[lesson.status] || '○ Not Started';

                root.innerHTML = `
                    <header class="page-head reveal" style="--i:1">
                        <span class="eyebrow">${esc(lesson.course.name)} / ${esc(lesson.module.title)}</span>
                        <h1 class="page-title" id="pageTitle" tabindex="-1">${esc(lesson.title)}</h1>
                        <p class="page-sub">Lesson ${lesson.position.index} of ${lesson.position.total} · ${esc(statusLabel)} · ~${lesson.minutes} min</p>
                    </header>

                    <article class="card lesson" style="max-width: 760px; margin: 24px auto;">
                        ${lesson.summary ? `<p class="lesson-summary" style="color: var(--muted); font-size: 14px; margin-bottom: 24px;">${esc(lesson.summary)}</p>` : ''}
                        <div class="lesson-body" style="font-size: 16px; line-height: 1.8; color: var(--ink);">
                            ${contentHtml}
                        </div>
                    </article>

                    <div class="lesson-actions" style="display: flex; gap: 12px; justify-content: center; margin: 32px 0;">
                        ${lesson.prevLessonId ? `
                            <a href="#/learn?lesson=${lesson.prevLessonId}" class="btn-ghost">${icon("arrow")} Previous</a>
                        ` : ''}
                        ${lesson.status !== 'completed' ? `
                            <button id="lsComplete" type="button" class="btn" data-lesson="${lesson.id}" data-status="${lesson.status}">
                                ${lesson.status === 'in_progress' ? 'Mark Complete' : 'Start Lesson'}
                            </button>
                        ` : `
                            <span style="color: var(--teal); font-weight: 700;">✓ Completed</span>
                        `}
                        ${lesson.nextLessonId ? `
                            <a href="#/learn?lesson=${lesson.nextLessonId}" class="btn">Next ${icon("arrow")}</a>
                        ` : ''}
                    </div>

                    <nav class="lesson-nav" style="margin-top: 32px;">
                        <h3 style="font-size: 14px; color: var(--muted); margin-bottom: 12px;">Course Lessons</h3>
                        <ul style="display: flex; flex-wrap: wrap; gap: 8px; list-style: none; padding: 0;">
                        </ul>
                    </nav>
                `;

                // Handle complete/start button
                const btn = $("#lsComplete", root);
                if (btn) {
                    btn.addEventListener('click', async () => {
                        const lessonId = btn.dataset.lesson;
                        const currentStatus = btn.dataset.status;

                        btn.disabled = true;
                        btn.textContent = currentStatus === 'in_progress' ? 'Completing...' : 'Starting...';

                        try {
                            await JalinApi.lessonProgress(lessonId, currentStatus === 'in_progress' ? 'complete' : 'start');
                            Kit.toast(currentStatus === 'in_progress' ? 'Lesson completed!' : 'Lesson started!');
                            location.reload();
                        } catch (ex) {
                            btn.disabled = false;
                            btn.textContent = currentStatus === 'in_progress' ? 'Mark Complete' : 'Start Lesson';
                            Kit.toast(ex.message || "Failed to update progress", "error");
                        }
                    });
                }

            } catch (ex) {
                root.innerHTML = `<p class="error">Could not load lesson: ${esc(ex.message)}</p>`;
            }
        }
    };

    /* =============== SETTINGS =============== */
    // The Settings page is implemented above (P.settings with full accessibility, notifications, password)

    // Small toolkit shared with js/dashboard-profile.js. "prefs" is the same object the Settings page edits,
    // so a change made on either page is seen by the other.
    window.JalinPageKit = {
        store, head, toast, seg, bindSeg, prefs,
        savePrefs: persistPrefs, errorCard
    };
    window.JalinPages = P;
})();
