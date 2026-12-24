/* =========================================================
   JALIN — AVATAR CORE
   Shared by the topbar, the profile menu and the My Profile page.
   Pure data + rendering; the editor UI lives in avatar-editor.js.

   An avatar is a small plain object (this is also the JSON shape the
   backend will store):
     { type: "initials" | "preset" | "photo",
       bg:     "sage" | "blue" | "teal" | "ivory" | "sand",
       preset: one of the PRESETS ids (when type is "preset"),
       photo:  "data:image/webp;base64,..." (when type is "photo") }
   A null avatar means "initials on the default background".

   Everything that comes from storage or an API goes through
   JalinAvatar.sanitize() before it is rendered.
========================================================= */
(function () {
    "use strict";

    /* ---------- Palette (JALIN brand colours) ---------- */
    const COLORS = [
        { id: "sage",  label: "Sage",       bg: "#DCE8E2", ink: "#244653" },
        { id: "blue",  label: "Muted blue", bg: "#8DB8C7", ink: "#244653" },
        { id: "teal",  label: "Deep teal",  bg: "#315B68", ink: "#F5F1E8" },
        { id: "ivory", label: "Ivory",      bg: "#F5F1E8", ink: "#315B68" },
        { id: "sand",  label: "Sand",       bg: "#E6B98A", ink: "#244653" }
    ];
    const DEFAULT_BG = "blue";   // matches the original topbar avatar

    /* ---------- Illustrated designs ----------
       Original, single-ink artwork drawn on a 100x100 canvas. The ink colour comes from the
       chosen background (currentColor), and "soft" shapes use .5 opacity for depth. Silhouettes
       are deliberately abstract: no skin tones, so nobody has to pick a "face" that is not theirs. */
    const G = (inner) => `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(20 20) scale(2.5)">${inner}</g>`;
    const BODY = `<path d="M16 100c0-20 15-31 34-31s34 11 34 31z" fill="currentColor"/>`;
    const GAP = `style="stroke:var(--av-bg);stroke-width:2.4"`;

    const PRESETS = [
        { id: "short", label: "Short hair", art:
            `<path d="M30 46c-1-17 7-27 20-27s21 10 20 27c-3-6-5-8-8-9-8 3-16 3-24 0-3 1-5 3-8 9z" fill="currentColor" opacity=".5"/>` +
            BODY + `<circle cx="50" cy="45" r="15.5" fill="currentColor"/>` },
        { id: "long", label: "Long hair", art:
            `<path d="M29 46c0-18 8-28 21-28s21 10 21 28c0 14 3 20 7 26H22c4-6 7-12 7-26z" fill="currentColor" opacity=".5"/>` +
            BODY + `<circle cx="50" cy="44" r="15" fill="currentColor"/>` +
            `<path d="M35 42c4-9 10-12 15-12s11 3 15 12c-6-3-10-4-15-4s-9 1-15 4z" fill="currentColor" ${GAP}/>` },
        { id: "curls", label: "Curls", art:
            `<g fill="currentColor" opacity=".5"><circle cx="32" cy="38" r="11"/><circle cx="43" cy="27" r="11"/><circle cx="57" cy="27" r="11"/><circle cx="68" cy="38" r="11"/><circle cx="50" cy="40" r="14"/></g>` +
            BODY + `<circle cx="50" cy="46" r="15" fill="currentColor"/>` },
        { id: "scarf", label: "Headscarf", art:
            `<path d="M50 17c-15 0-24 11-24 27 0 9 3 16 7 21l-9 10h52l-9-10c4-5 7-12 7-21 0-16-9-27-24-27z" fill="currentColor" opacity=".5"/>` +
            BODY + `<ellipse cx="50" cy="46" rx="14" ry="16" fill="currentColor"/>` },
        { id: "hand", label: "Signing hand", art: G(
            `<path d="M8 12.5V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 11V6.5a1.5 1.5 0 0 1 3 0v7c0 4.2-2.6 7-6.2 7-2.3 0-3.9-1-5.2-2.9L3.9 15a1.5 1.5 0 0 1 2.4-1.8L8 15"/>`) },
        { id: "chat", label: "Conversation", art: G(
            `<path d="M4.5 5.5h9a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5H9.5L6.5 16v-2.5h-2A2.5 2.5 0 0 1 2 11V8a2.5 2.5 0 0 1 2.5-2.5Z"/><path d="M16 9.5h3.5A2.5 2.5 0 0 1 22 12v3a2.5 2.5 0 0 1-2.5 2.5h-.5V20l-3-2.5h-4.5A2.5 2.5 0 0 1 9 15v-.5"/>`) },
        { id: "thread", label: "Woven thread", art: G(
            `<path d="M3 8c3-4 5 3 9 0s6-4 9 0"/><path d="M3 13c3-4 5 3 9 0s6-4 9 0"/><path d="M3 18c3-4 5 3 9 0s6-4 9 0"/>`) },
        { id: "globe", label: "Languages", art: G(
            `<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c-3.2 3.4-3.2 13.6 0 17M12 3.5c3.2 3.4 3.2 13.6 0 17"/>`) },
        { id: "book", label: "Book", art: G(
            `<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5Z"/><path d="M12 6.5v13"/>`) },
        { id: "sound", label: "Sound waves", art: G(
            `<path d="M5 10v4M8.5 7v10M12 4.5v15M15.5 7v10M19 10v4"/>`) }
    ];
    const PRESET_IDS = PRESETS.map((p) => p.id);

    const byId = (list, id) => list.find((x) => x.id === id);
    const colorOf = (id) => byId(COLORS, id) || byId(COLORS, DEFAULT_BG);

    /* Photos are always produced by our own canvas re-encode (WebP/JPEG). Anything else is dropped. */
    const PHOTO_RE = /^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
    const MAX_PHOTO_CHARS = 600000;

    function sanitize(raw) {
        const a = raw && typeof raw === "object" ? raw : {};
        const out = { type: "initials", bg: byId(COLORS, a.bg) ? a.bg : DEFAULT_BG };
        if (a.type === "preset" && PRESET_IDS.includes(a.preset)) { out.type = "preset"; out.preset = a.preset; }
        else if (a.type === "photo" && typeof a.photo === "string" && a.photo.length <= MAX_PHOTO_CHARS && PHOTO_RE.test(a.photo)) {
            out.type = "photo"; out.photo = a.photo;
        }
        return out;
    }

    const initialsOf = (name) =>
        String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

    /* Fill an existing element (any size) with the avatar. Uses DOM APIs for anything user-derived. */
    function apply(el, raw, name) {
        if (!el) return;
        const a = sanitize(raw);
        const c = colorOf(a.bg);
        el.style.background = c.bg;
        el.style.color = c.ink;
        el.style.setProperty("--av-bg", c.bg);
        el.dataset.avatar = a.type;
        el.replaceChildren();
        if (a.type === "photo") {
            const img = document.createElement("img");
            img.src = a.photo; img.alt = ""; img.decoding = "async"; img.draggable = false;
            el.appendChild(img);
        } else if (a.type === "preset") {
            const art = byId(PRESETS, a.preset).art;          // static markup defined above, never user input
            el.insertAdjacentHTML("afterbegin", `<svg class="av-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${art}</svg>`);
        } else {
            el.textContent = initialsOf(name);
        }
    }

    /* Small standalone preview chip used by the editor (same rendering, new element). */
    function make(raw, name, size, extraClass) {
        const el = document.createElement("span");
        el.className = "avatar " + (extraClass || "");
        if (size) { el.style.width = size + "px"; el.style.height = size + "px"; el.style.fontSize = Math.round(size * 0.34) + "px"; }
        apply(el, raw, name);
        return el;
    }

    window.JalinAvatar = { COLORS, PRESETS, DEFAULT_BG, sanitize, apply, make, initialsOf, colorOf };
})();
