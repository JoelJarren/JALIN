/* =========================================================
   JALIN DASHBOARD — UI TEMPLATES
   Pure functions: data in -> HTML string out. All dynamic text is
   escaped, so API data can be rendered safely later.
========================================================= */

(function () {
    "use strict";

    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    const icon = (name, cls = "") =>
        `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

    const initials = (name) =>
        String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

    function relTime(iso) {
        const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
        if (mins < 2) return "Just now";
        if (mins < 60) return mins + " min ago";
        const hrs = Math.round(mins / 60);
        if (hrs < 24) return hrs + " h ago";
        const days = Math.round(hrs / 24);
        return days === 1 ? "Yesterday" : days + " days ago";
    }

    const fmtMinutes = (m) => (m >= 60 ? `${Math.floor(m / 60)}<small>h</small> ${m % 60}<small>m</small>` : `${m}<small>min</small>`);

    /* ---------- Greeting ---------- */

    function greeting(user, overview) {
        return `
        <header class="greet reveal" style="--i:0">
            <div>
                <span class="eyebrow">Your learning space</span>
                <h1 class="page-title" id="pageTitle" tabindex="-1">Welcome back, <em>${esc(user.firstName)}</em>!</h1>
                <p class="page-sub">Ready to connect beyond language?</p>
            </div>
            <p class="streak-chip">${icon("flame")} ${esc(overview.streakDays)}-day learning streak</p>
        </header>`;
    }

    /* ---------- Continue learning ---------- */

    function continueCard(m) {
        const weave = `
            <svg class="weave" viewBox="0 0 340 340" aria-hidden="true">
                <path d="M20 60C120 10 160 120 250 90S330 160 320 220"/>
                <path d="M10 110C110 60 150 170 240 140S320 210 310 270"/>
                <path d="M30 20C130-20 170 80 260 50"/>
                <path d="M0 160C100 110 140 220 230 190S310 260 300 320"/>
            </svg>`;

        // Nothing started yet: same card, honest empty state.
        if (!m) {
            return `
        <section class="card continue on-dark reveal" style="--i:1" aria-labelledby="continueTitle">
            ${weave}
            <div class="tag-row"><span class="chip">Continue learning</span></div>
            <h2 id="continueTitle">No course started yet</h2>
            <p class="lesson-name">Pick a course and complete your first lesson. Your progress will appear here.</p>
            <div class="continue-actions">
                <a class="btn-light" href="#/learn">${icon("play")} Browse courses</a>
            </div>
        </section>`;
        }

        const cur = m.currentLessonIndex;
        const nodes = m.lessons.map((name, i) => {
            const state = m.lessonStates ? ({ done: "done", current: "current", todo: "todo" }[m.lessonStates[i]] || "todo")
                                         : (i < cur ? "done" : i === cur ? "current" : "todo");
            const label = `Lesson ${i + 1}: ${name}, ${state === "done" ? "completed" : state === "current" ? "current lesson" : "not started"}`;
            return `<li><span class="node ${state}" role="img" aria-label="${esc(label)}"></span>` +
                (i < m.lessons.length - 1 ? `<span class="thread ${state === "done" ? "done" : ""}" aria-hidden="true"></span>` : "") + `</li>`;
        }).join("");

        const others = (m.others || []).map((o) =>
            `<a href="${esc(o.href || m.courseHref || m.href)}">${esc(o.name)} <i>${esc(o.progress)}%</i></a>`).join("");

        return `
        <section class="card continue on-dark reveal" style="--i:1" aria-labelledby="continueTitle">
            ${weave}

            <div class="tag-row">
                <span class="chip">Continue learning</span>
                <span class="sub">${esc(m.level)} · ${esc(m.short)}</span>
            </div>

            <h2 id="continueTitle">${esc(m.language)}</h2>
            <p class="lesson-name"><b>Lesson ${cur + 1} of ${m.lessons.length}</b> — ${esc(m.lessons[cur])}</p>

            <ol class="path" aria-label="Lesson path">${nodes}</ol>
            <div class="path-meta">
                <span>${m.courseCompleted ? "Course completed" : `About ${esc(m.minutesLeft)} min left in this lesson`}</span>
                <span><strong>${esc(m.progress)}%</strong> of module</span>
            </div>

            <div class="continue-actions">
                <a class="btn-light" href="${esc(m.href)}">${icon("play")} ${m.courseCompleted ? "Review lesson" : "Continue lesson"}</a>
                <a class="text-link-light" href="${esc(m.courseHref || m.href)}">View module</a>
            </div>

            ${others ? `<div class="also"><span>Also learning</span>${others}</div>` : ""}
        </section>`;
    }

    /* ---------- Quick access ---------- */

    function quickAccess() {
        return `
        <section class="card quick reveal" style="--i:2" aria-labelledby="qaTitle">
            <div class="card-head"><h2 class="card-title" id="qaTitle">Quick access</h2></div>
            <div class="qa-list">
                <a class="qa is-primary" href="#/translator">
                    <span class="qa-ic">${icon("translator")}</span>
                    <span><strong>Open Sign Translator <span class="open-tag">Open to all</span></strong><small>No account needed</small></span>
                    ${icon("arrow")}
                </a>
                <a class="qa" href="#/dictionary">
                    <span class="qa-ic">${icon("hand")}</span>
                    <span><strong>Explore Sign Dictionary</strong><small>Browse signs by topic</small></span>
                    ${icon("arrow")}
                </a>
                <a class="qa" href="#/learn">
                    <span class="qa-ic">${icon("learn")}</span>
                    <span><strong>Continue Learning</strong><small>Pick up where you left off</small></span>
                    ${icon("arrow")}
                </a>
            </div>
        </section>`;
    }

    /* ---------- Overview ---------- */

    const RING_R = 70;
    const RING_C = 2 * Math.PI * RING_R;

    function overview(o) {
        const mods = o.modules.length ? o.modules.map((m) => {
            const pct = m.total > 0 ? Math.round((m.completed / m.total) * 100) : 0;
            return `<div class="mod"><b>${esc(m.short)}</b><span>${m.completed}/${m.total} lessons</span>
                <div class="meter" role="img" aria-label="${esc(m.short)} ${pct}% complete"><i data-w="${pct}"></i></div></div>`;
        }).join("") : `<p class="empty">You haven't started a course yet.</p>`;

        return `
        <section class="overview" aria-labelledby="ovTitle">
            <div class="section-head reveal" style="--i:3">
                <h2 id="ovTitle">Learning overview</h2>
            </div>

            <div class="ov-grid">
                <article class="card ring-card reveal" style="--i:4" aria-label="Overall learning progress">
                    <h3 class="card-title">Overall progress</h3>
                    <div class="ring-wrap">
                        <svg class="ring" viewBox="0 0 168 168" role="img" aria-label="${o.overallProgress}% of all lessons complete">
                            <circle class="track" cx="84" cy="84" r="${RING_R}"/>
                            <circle class="bar-fill" cx="84" cy="84" r="${RING_R}"
                                stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="${RING_C.toFixed(1)}"
                                data-offset="${(RING_C * (1 - o.overallProgress / 100)).toFixed(1)}"/>
                        </svg>
                        <div class="ring-label"><strong><span data-count="${o.overallProgress}">${o.overallProgress}</span><sup>%</sup></strong><span>of all lessons</span></div>
                    </div>
                    <div class="mod-list">${mods}</div>
                </article>

                <div class="stat-col">
                    <button class="stat reveal" style="--i:5" type="button" data-metric="lessons" aria-pressed="false">
                        <span class="stat-top">Completed lessons ${icon("check")}</span>
                        <span class="stat-val"><span data-count="${o.completedLessons}">${o.completedLessons}</span><small>/ ${o.totalLessons}</small></span>
                        <span class="stat-note"><b>+${o.weekLessons}</b> this week</span>
                    </button>
                    <button class="stat reveal" style="--i:6" type="button" data-metric="minutes" aria-pressed="true">
                        <span class="stat-top">Learning time ${icon("clock")}</span>
                        <span class="stat-val">${fmtMinutes(o.totalMinutes)}</span>
                        <span class="stat-note"><b>${o.weekMinutes} min</b> this week</span>
                    </button>
                    <div class="stat stat-static reveal" style="--i:6" role="group" aria-label="Courses completed">
                        <span class="stat-top">Courses completed ${icon("learn")}</span>
                        <span class="stat-val"><span data-count="${o.completedCourses}">${o.completedCourses}</span><small>/ ${o.totalCourses} available</small></span>
                        <span class="stat-note"><b>${o.enrolledCourses}</b> started</span>
                    </div>
                </div>

                <article class="card chart-card reveal" style="--i:7" aria-labelledby="chartTitle">
                    <div class="card-head">
                        <h3 class="card-title" id="chartTitle">Learning activity</h3>
                        <div class="seg" role="group" aria-label="Time range">
                            <button type="button" data-range="week" aria-pressed="true">Week</button>
                            <button type="button" data-range="month" aria-pressed="false">Month</button>
                        </div>
                    </div>
                    <p class="chart-sub" id="chartSub" aria-live="polite"></p>
                    <div class="chart" id="chart"></div>
                </article>
            </div>
        </section>`;
    }

    /** Bars for the activity chart. metric: "minutes" | "lessons", range: "week" | "month" */
    function chartBars(o, metric, range) {
        const rows = range === "week"
            ? o.week.map((d, i, a) => ({
                label: i === a.length - 1 ? "Today" : new Date(d.date).toLocaleDateString("en-GB", { weekday: "short" }),
                full: new Date(d.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" }),
                value: d[metric], today: i === a.length - 1
            }))
            : o.month.map((d, i, a) => ({ label: d.label.replace(" wks ago", "w"), full: d.label, value: d[metric], today: i === a.length - 1 }));

        const unit = metric === "minutes" ? "min" : (n) => (n === 1 ? "lesson" : "lessons");
        const u = (n) => (typeof unit === "function" ? unit(n) : unit);
        const goal = metric === "minutes" && range === "week" ? o.dailyGoalMinutes : null;
        const max = Math.max(...rows.map((r) => r.value), goal || 0, 1) * 1.18;

        const bars = rows.map((r, i) => `
            <div class="bar-col ${r.today ? "is-today" : ""}">
                <div class="bar ${r.today ? "is-today" : ""} ${r.value === 0 ? "is-empty" : ""}" tabindex="0" role="img"
                     style="--h:${(r.value / max * 100).toFixed(1)}%;--n:${i}"
                     aria-label="${esc(r.full)}: ${r.value} ${u(r.value)}">
                    <span class="bar-tip" aria-hidden="true">${r.value} ${u(r.value)}</span>
                </div>
                <span class="bar-label">${esc(r.label)}</span>
            </div>`).join("");

        const total = rows.reduce((s, r) => s + r.value, 0);
        const sub = `${total} ${u(total)} ${range === "week" ? "in the last 7 days" : "in the last 4 weeks"}` +
            (goal ? ` · daily goal ${goal} min` : "");

        return {
            sub,
            html: (goal ? `<div class="chart-goal" style="bottom:calc((100% - 26px) * ${(goal / max).toFixed(3)} + 26px)"><span>Goal</span></div>` : "") +
                `<div class="bars">${bars}</div>`
        };
    }

    /* ---------- Platform overview (admin roles only; the server decides what each role receives) ---------- */

    function platform(p) {
        const stat = (label, ic, value, note) => `
            <div class="stat stat-static" role="group" aria-label="${esc(label)}">
                <span class="stat-top">${esc(label)} ${icon(ic)}</span>
                <span class="stat-val"><span data-count="${value}">${value}</span></span>
                <span class="stat-note">${note}</span>
            </div>`;
        const cards = [];
        const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
        if (p.totalUsers !== undefined) cards.push(stat("Total users", "profile", p.totalUsers, `<b>+${p.newUsersWeek}</b> this week · ${pl(p.roles.user, "learner")}, ${pl(p.roles.admin, "admin")}, ${pl(p.roles.superadmin, "superadmin")}`));
        cards.push(stat("Total courses", "learn", p.totalCourses, `<b>${p.publishedCourses}</b> published · ${pl(p.draftCourses, "draft")} · ${pl(p.totalLessons, "lesson")}`));
        cards.push(stat("Enrollments", "play", p.enrollments, `<b>${p.lessonsCompleted}</b> lessons completed in total`));
        cards.push(stat("Course completions", "check", p.courseCompletions, p.activeLearnersWeek !== undefined ? `<b>${p.activeLearnersWeek}</b> active learners this week` : "Across all learners"));

        const max = Math.max(...p.week.map((d) => d.lessons), 1) * 1.18;
        const bars = p.week.map((d, i, a) => {
            const label = i === a.length - 1 ? "Today" : new Date(d.date).toLocaleDateString("en-GB", { weekday: "short" });
            const full = new Date(d.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
            return `<div class="bar-col ${i === a.length - 1 ? "is-today" : ""}">
                <div class="bar ${i === a.length - 1 ? "is-today" : ""} ${d.lessons === 0 ? "is-empty" : ""}" tabindex="0" role="img"
                     style="--h:${(d.lessons / max * 100).toFixed(1)}%;--n:${i}" aria-label="${esc(full)}: ${d.lessons} ${d.lessons === 1 ? "lesson" : "lessons"}">
                    <span class="bar-tip" aria-hidden="true">${d.lessons} ${d.lessons === 1 ? "lesson" : "lessons"}</span></div>
                <span class="bar-label">${esc(label)}</span></div>`;
        }).join("");
        const total = p.week.reduce((n, d) => n + d.lessons, 0);

        const feed = p.recent === undefined ? "" : `
            <article class="card reveal" style="--i:9" aria-labelledby="pfeedT">
                <div class="card-head"><h3 class="card-title" id="pfeedT">Recent platform activity</h3></div>
                ${p.recent.length ? `<ul class="timeline">${p.recent.map((a) => `
                    <li class="tl-item is-lesson"><span class="tl-ic">${icon("check")}</span>
                    <div class="tl-body"><strong>${esc(a.who)} · ${esc(a.title)}</strong><span>${esc(a.meta)}</span></div>
                    <time datetime="${esc(a.at)}">${relTime(a.at)}</time></li>`).join("")}</ul>`
                : `<p class="empty">No learner activity yet.</p>`}
            </article>`;

        return `
        <section class="overview platform" aria-labelledby="platT">
            <div class="section-head reveal" style="--i:3"><h2 id="platT">Platform overview</h2></div>
            <div class="plat-grid">${cards.join("")}</div>
            <div class="ov-grid plat-charts">
                <article class="card chart-card reveal" style="--i:8" aria-labelledby="platChartT">
                    <div class="card-head"><h3 class="card-title" id="platChartT">Lessons completed · last 7 days</h3></div>
                    <p class="chart-sub">${total} ${total === 1 ? "lesson" : "lessons"} completed across all learners</p>
                    <div class="chart"><div class="bars">${bars}</div></div>
                </article>
                ${feed}
            </div>
        </section>`;
    }

    /* ---------- Activity & recommendations ---------- */

    const ACT_ICON = { lesson: "check", module: "unlock", course: "flame", translator: "translator", account: "profile" };

    function activity(items) {
        const list = items.length
            ? `<ul class="timeline">${items.map((a) => `
                <li class="tl-item is-${esc(a.type)}">
                    <span class="tl-ic">${icon(ACT_ICON[a.type] || "clock")}</span>
                    <div class="tl-body"><strong ${a.type === "translator" ? "data-no-translate" : ""}>${esc(a.title)}</strong><span>${esc(a.meta)}</span></div>
                    <time datetime="${esc(a.at)}">${relTime(a.at)}</time>
                </li>`).join("")}</ul>`
            : `<p class="empty">No activity yet. Start a lesson and it will show up here.</p>`;

        return `
        <section class="card activity reveal" style="--i:8" aria-labelledby="actTitle">
            <div class="card-head"><h2 class="card-title" id="actTitle">Recent activity</h2><a href="#/history">View all</a></div>
            ${list}
        </section>`;
    }

    function recommendations(items) {
        return `
        <section class="card recs reveal" style="--i:9" aria-labelledby="recTitle">
            <div class="card-head"><h2 class="card-title" id="recTitle">Recommended for you</h2></div>
            ${items.length ? "" : `<p class="empty">New suggestions appear here once courses are available.</p>`}
            <div class="rec-list">${items.map((r) => `
                <a class="rec" href="${esc(r.href)}">
                    <span class="rec-mark" aria-hidden="true">${esc(r.mark)}</span>
                    <span class="rec-text"><strong>${esc(r.title)}</strong><span>${esc(r.kind)} · ${esc(r.meta)}</span></span>
                    ${icon("arrow")}
                </a>`).join("")}</div>
        </section>`;
    }

    function skeleton() {
        return `<div class="greet"><div><div class="skel" style="width:260px;height:20px;border-radius:8px"></div>
            <div class="skel" style="width:min(460px,80vw);height:46px;margin-top:16px;border-radius:12px"></div></div></div>
            <div class="grid"><div class="skel" style="grid-column:span 8;height:420px"></div><div class="skel" style="grid-column:span 4;height:420px"></div></div>`;
    }

    /* ---------- Notifications ---------- */

    function notifications(items) {
        if (!items.length) return `<li class="notif-empty">You're all caught up.</li>`;
        return items.map((n) => `
            <li><button class="notif ${n.read ? "" : "is-unread"}" type="button" data-id="${esc(n.id)}">
                <span class="notif-ic">${icon(n.icon || "bell")}</span>
                <span><strong>${esc(n.title)}</strong><span class="msg">${esc(n.message)}</span>
                <time datetime="${esc(n.at)}">${relTime(n.at)}</time></span>
            </button></li>`).join("");
    }

    /* ---------- Placeholder views for features not built yet ---------- */

    function comingSoon(r) {
        return `
        <header class="page-head reveal" style="--i:0">
            <span class="eyebrow">${esc(r.eyebrow)}</span>
            <h1 class="page-title" id="pageTitle" tabindex="-1">${esc(r.title)}</h1>
            <p class="page-sub">${esc(r.intro)}</p>
        </header>
        <div class="soon">
            <section class="soon-card reveal" style="--i:1">
                <h2>Planned for this page</h2>
                <ul>${r.planned.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
            </section>
            <section class="soon-card is-sage reveal" style="--i:2">
                <h2>${r.public ? "Open to everyone" : "Coming soon"}</h2>
                <p>${esc(r.note)}</p>
                <a class="btn" href="#/dashboard">${icon("dashboard")} Back to dashboard</a>
            </section>
        </div>`;
    }

    window.JalinUI = { esc, icon, initials, relTime, greeting, continueCard, quickAccess, overview, platform, chartBars, activity, recommendations, skeleton, notifications, comingSoon, RING_C };
})();
