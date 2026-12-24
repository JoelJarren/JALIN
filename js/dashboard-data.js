/* =========================================================
   JALIN DASHBOARD — DATA LAYER

   Every number, list and setting the dashboard shows comes from the PHP/MariaDB
   backend through `JalinApi`. There is no demo data: when the database is empty
   the API answers with zeros / empty lists and the UI shows its empty states.

   baseUrl is resolved from the page address, so it works at the domain root
   (https://example.com/api) and in a sub-folder (http://localhost/jalin/api).

   Auth: a 401 answer means "not signed in" and sends the visitor to the login
   popup on the landing page. A 403 means "signed in, not allowed" and is thrown
   as an ApiError so the page can say so.
========================================================= */

(function () {
    "use strict";

    const config = { baseUrl: new URL("api", document.baseURI).pathname.replace(/\/$/, "") };
    const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } })();

    class ApiError extends Error {
        constructor(status, code, message, fields) {
            super(message || "Request failed");
            this.name = "ApiError";
            this.status = status; this.code = code; this.fields = fields || {};
        }
    }

    function goToLogin() {
        window.location.href = "index.html#login";
        return new Promise(() => {});   // never resolves: the page is leaving
    }

    async function request(method, endpoint, body, { redirectOn401 = true } = {}) {
        let res;
        try {
            res = await fetch(config.baseUrl + endpoint, {
                method,
                credentials: "include",
                headers: Object.assign({ Accept: "application/json" }, method === "GET" ? {} : { "Content-Type": "application/json" }),
                body: method === "GET" ? undefined : JSON.stringify(body || {})
            });
        } catch (e) {
            throw new ApiError(0, "network", "We couldn't reach the server. Check your connection and try again.");
        }
        let data = null;
        try { data = await res.json(); } catch (e) { /* empty or non-JSON body */ }
        if (res.status === 401 && redirectOn401) return goToLogin();
        if (!res.ok) {
            throw new ApiError(res.status, (data && data.error) || "error",
                (data && data.message) || "Something went wrong. Please try again.", data && data.fields);
        }
        return data;
    }
    const get = (endpoint) => request("GET", endpoint);
    const post = (endpoint, body) => request("POST", endpoint, body);
    const qs = (params) => {
        const p = new URLSearchParams();
        Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") p.set(k, v); });
        const s = p.toString();
        return s ? "?" + s : "";
    };

    window.JalinApi = {
        config, ApiError, timeZone: TZ,

        /* ----- account ----- */
        // GET /user/me.php -> { id, name, firstName, email, bio, emailVerified, createdAt, avatar, role, roleName, permissions[] }
        getUser:            () => get("/user/me.php"),
        // POST /auth/logout.php
        logout:             () => request("POST", "/auth/logout.php", {}, { redirectOn401: false }),
        // POST /auth/change-password.php { currentPassword, newPassword }
        changePassword:     (currentPassword, newPassword) => post("/auth/change-password.php", { currentPassword, newPassword }),
        // GET /profile/preferences.php -> { learning, accessibility, settings }
        getPreferences:     () => get("/profile/preferences.php"),
        // POST /profile/update.php { name?, bio?, avatar? } -> updated user
        updateProfile:      (patch) => post("/profile/update.php", patch),
        // POST /profile/preferences.php { learning?, accessibility?, settings? } -> saved preferences
        updatePreferences:  (patch) => post("/profile/preferences.php", patch),
        // POST /user/email-change.php { email } -> updated user profile after a successful change
        requestEmailChange: (email) => post("/user/email-change.php", { email }),

        /* ----- dashboard ----- */
        getOverview:        () => get("/learning/overview.php" + qs({ tz: TZ })),
        getCurrentModule:   () => get("/learning/current-module.php"),
        getActivity:        (limit = 5, type = "all") => get("/activity/recent.php" + qs({ limit, type })),
        clearActivity:      () => post("/activity/clear.php", {}),
        getRecommendations: () => get("/learning/recommendations.php"),
        getNotifications:   () => get("/notifications.php"),
        markNotificationsRead: (ids) => post("/notifications/read.php", { ids }),
        // Platform numbers for admin roles (the server decides how much each role may see)
        getPlatformStats:   () => get("/admin/stats.php" + qs({ tz: TZ })),

        /* ----- learning ----- */
        getCourses:         () => get("/courses/index.php"),
        getCourse:          (ref) => get("/courses/show.php" + qs({ course: ref })),
        enroll:             (course) => post("/learning/enroll.php", { course }),
        getLesson:          (id) => get("/learning/lesson.php" + qs({ id })),
        lessonProgress:     (lessonId, action) => post("/learning/progress.php", { lessonId, action }),

        /* ----- course management (permissions enforced by the server) ----- */
        getManageCourses:   () => get("/courses/index.php?scope=manage"),
        getCourseForEdit:   (ref) => get("/courses/show.php" + qs({ course: ref, edit: 1 })),
        createCourse:       (course) => post("/courses/create.php", course),
        updateCourse:       (course) => post("/courses/update.php", course),
        setCoursePublished: (id, published) => post("/courses/status.php", { id, published }),
        deleteCourse:       (id) => post("/courses/delete.php", { id }),

        /* ----- user management (superadmin) ----- */
        getUsers:           (params) => get("/admin/users.php" + qs(params)),
        setUserRole:        (userId, role) => post("/admin/user-role.php", { userId, role }),
        setUserStatus:      (userId, status) => post("/admin/user-status.php", { userId, status }),
        createAdmin:        (data) => post("/admin/create-admin.php", data),

        /* ----- dictionary + saved phrases ----- */
        getSigns:           () => get("/dictionary/signs.php"),
        translate:          (q, source, target) => post("/translator.php", { q, source, target }),
        setSignFavorite:    (signId, favorite) => post("/dictionary/favorite.php", { signId, favorite }),
        getPhrases:         () => get("/translator/phrases.php"),
        savePhrase:         (phrase) => post("/translator/phrases.php", { phrase }),
        deletePhrase:       (id) => post("/translator/phrase-delete.php", { id })
    };
})();
