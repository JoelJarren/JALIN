/* =========================================================
   JALIN — AVATAR EDITOR
   JalinAvatarEditor.open({ avatar, name }) -> Promise<avatar | null>
   Resolves with a sanitized avatar object when the person saves, or null when they cancel.
   The editor never talks to a server: the caller decides how to persist the result.

   Safety notes (frontend side of the future upload flow; the server must repeat all of this):
   - type is checked by MIME, extension AND file signature ("magic bytes"); SVG is refused on purpose
   - size is capped (5 MB) and decoded pixels are capped (36 MP) so a huge file cannot freeze the tab
   - the picture is never stored as uploaded: it is cropped and re-drawn on a canvas, which strips
     metadata (EXIF/GPS) and any hidden payload, then exported as a small 320 x 320 WebP/JPEG
========================================================= */
(function () {
    "use strict";
    const A = window.JalinAvatar;
    const MAX_BYTES = 5 * 1024 * 1024;
    const MAX_PIXELS = 36e6;
    const MIN_SIDE = 96;
    const OUT = 320;
    const ZOOM_MAX = 4;
    const EXTS = [".jpg", ".jpeg", ".png", ".webp"];
    const TYPES = ["image/jpeg", "image/png", "image/webp"];
    const UNSUPPORTED = "That file type isn’t supported. Please choose a JPG, PNG or WebP image.";

    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const ic = (n, c = "") => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const mb = (n) => (n / 1048576).toFixed(1).replace(/\.0$/, "");

    /* ---------- File validation ---------- */

    async function sniff(file) {
        const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const is = (...bytes) => bytes.every((v, i) => b[i] === v);
        if (is(0xFF, 0xD8, 0xFF)) return "image/jpeg";
        if (is(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) return "image/png";
        if (is(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
        return null;
    }

    async function validate(file) {
        if (!file) return UNSUPPORTED;
        const name = String(file.name || "").toLowerCase();
        if (!EXTS.some((e) => name.endsWith(e)) || !TYPES.includes(file.type)) return UNSUPPORTED;
        if (file.size === 0) return "That file is empty. Please choose a different image.";
        if (file.size > MAX_BYTES) return `That image is ${mb(file.size)} MB. Please choose one under ${mb(MAX_BYTES)} MB.`;
        let real = null;
        try { real = await sniff(file); } catch (e) { /* unreadable */ }
        if (!real) return "That file doesn’t look like a real JPG, PNG or WebP image. Please try another one.";
        return null;
    }

    async function decode(file) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.decoding = "async";
        img.src = url;
        try { await img.decode(); }
        catch (e) { URL.revokeObjectURL(url); throw new Error("decode"); }
        return { url, img, w: img.naturalWidth, h: img.naturalHeight, name: file.name };
    }

    /* ---------- Editor ---------- */

    function open({ avatar, name }) {
        const initial = A.sanitize(avatar);
        const draft = Object.assign({}, initial);
        const state = { tab: initial.type, prevType: initial.type === "photo" ? "initials" : initial.type, src: null, zoom: 1, nx: 0, ny: 0, S: 0, C: 0 };
        let result = null;

        const dlg = document.createElement("dialog");
        dlg.className = "av-dialog";
        dlg.setAttribute("aria-labelledby", "avTitle");
        dlg.innerHTML = `
        <div class="av-shell">
            <header class="av-head">
                <div><h2 id="avTitle">Customize your avatar</h2><p>Choose how you appear across JALIN.</p></div>
                <button type="button" class="x" data-act="cancel" aria-label="Close without saving">${ic("close")}</button>
            </header>

            <div class="av-body">
                <section class="av-left" aria-label="Avatar preview">
                    <div class="av-stage">
                        <div class="av-big avatar" id="avBig" role="img" aria-label="Your avatar preview"></div>
                        <div class="av-crop" id="avCrop" tabindex="0" role="group" hidden
                             aria-label="Photo position and zoom" aria-describedby="avCropHelp">
                            <img class="av-crop-img" id="avCropImg" alt="" draggable="false">
                            <span class="av-mask" aria-hidden="true"></span>
                        </div>
                    </div>
                    <p class="hint av-help" id="avCropHelp" hidden>Drag the photo to move it. Pinch, scroll or use the slider to zoom. With the keyboard: arrow keys move, plus and minus zoom.</p>
                    <div class="av-sizes" aria-hidden="true" id="avSizes"></div>
                    <p class="hint av-sizes-cap" aria-hidden="true">How it looks at smaller sizes</p>
                </section>

                <section class="av-right">
                    <div class="seg av-tabs" role="tablist" aria-label="Avatar style">
                        <button type="button" role="tab" id="avTab-photo" data-tab="photo" aria-controls="avPanel-photo">Photo</button>
                        <button type="button" role="tab" id="avTab-preset" data-tab="preset" aria-controls="avPanel-preset">Illustrated</button>
                        <button type="button" role="tab" id="avTab-initials" data-tab="initials" aria-controls="avPanel-initials">Initials</button>
                    </div>

                    <p class="err av-err" id="avErr" role="alert"></p>

                    <div role="tabpanel" id="avPanel-photo" aria-labelledby="avTab-photo" tabindex="-1">
                        <div id="avPhotoEmpty" class="av-drop">
                            <button type="button" class="btn" data-act="pick">${ic("upload")} Upload a photo</button>
                            <p class="hint">JPG, PNG or WebP, up to ${mb(MAX_BYTES)} MB. You can also drop an image anywhere in this window.</p>
                            <button type="button" class="btn-ghost" data-act="removePhoto" id="avRemovePhoto" hidden>Remove current photo</button>
                        </div>
                        <div id="avPhotoEdit" hidden>
                            <label class="lbl av-zoom-lbl" for="avZoom">Zoom <output id="avZoomOut" for="avZoom">100%</output></label>
                            <div class="av-zoom">
                                <button type="button" class="av-step" data-act="zoomOut" aria-label="Zoom out">${ic("minus")}</button>
                                <input type="range" id="avZoom" min="100" max="${ZOOM_MAX * 100}" step="1" value="100">
                                <button type="button" class="av-step" data-act="zoomIn" aria-label="Zoom in">${ic("plus")}</button>
                            </div>
                            <div class="row av-photo-actions">
                                <button type="button" class="btn-ghost" data-act="resetCrop">${ic("undo")} Reset crop</button>
                                <button type="button" class="btn-ghost" data-act="pick">Choose another</button>
                                <button type="button" class="btn-ghost" data-act="discardSrc">Remove image</button>
                            </div>
                            <p class="hint" id="avFileName"></p>
                        </div>
                    </div>

                    <div role="tabpanel" id="avPanel-preset" aria-labelledby="avTab-preset" tabindex="-1" hidden>
                        <div class="av-presets" role="radiogroup" aria-label="Illustrated design" id="avPresets"></div>
                    </div>

                    <div role="tabpanel" id="avPanel-initials" aria-labelledby="avTab-initials" tabindex="-1" hidden>
                        <p class="av-initials-note">Your initials, <strong id="avIni"></strong>, come from your display name. Change the name on your profile and they follow.</p>
                    </div>

                    <fieldset class="av-colors">
                        <legend>Background colour</legend>
                        <div class="av-swatches" id="avSwatches"></div>
                        <p class="hint" id="avBgName" aria-live="polite"></p>
                    </fieldset>
                </section>
            </div>

            <footer class="av-foot">
                <button type="button" class="btn-ghost" data-act="cancel">Cancel</button>
                <button type="button" class="btn" data-act="save" id="avSave" disabled>Save avatar</button>
            </footer>
            <input type="file" id="avFile" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden>
        </div>`;

        const $ = (s) => dlg.querySelector(s);
        const $$ = (s) => [...dlg.querySelectorAll(s)];
        const big = $("#avBig"), crop = $("#avCrop"), cropImg = $("#avCropImg"), sizes = $("#avSizes");
        const zoomIn = $("#avZoom"), zoomOut = $("#avZoomOut"), saveBtn = $("#avSave"), errEl = $("#avErr");

        /* ----- helpers ----- */
        const showErr = (m) => { errEl.textContent = m || ""; };
        const cropMode = () => state.tab === "photo" && !!state.src;
        const effective = () => {
            const d = Object.assign({}, draft);
            if (cropMode()) d.type = "photo";
            return d;
        };
        const norm = (d) => JSON.stringify(A.sanitize(d));
        const isDirty = () => cropMode() || norm(effective()) !== norm(initial);

        /* ----- crop geometry (all offsets stored as fractions of the circle so resizing is safe) ----- */
        function measure() {
            const r = crop.getBoundingClientRect();
            state.S = r.width || 0;
            state.C = state.S * 0.84;
        }
        const scaleNow = () => (state.C / Math.min(state.src.w, state.src.h)) * state.zoom;
        function clampView() {
            state.zoom = clamp(state.zoom, 1, ZOOM_MAX);
            const sc = scaleNow(), hw = state.src.w * sc / 2, hh = state.src.h * sc / 2;
            const mx = Math.max(0, hw - state.C / 2) / state.C, my = Math.max(0, hh - state.C / 2) / state.C;
            state.nx = clamp(state.nx, -mx, mx);
            state.ny = clamp(state.ny, -my, my);
        }
        function placeImg(img, k) {   // k = size of target circle / size of crop circle
            const sc = scaleNow() * k, w = state.src.w * sc, h = state.src.h * sc;
            const C = state.C * k, S = state.S * k;
            img.style.width = w + "px"; img.style.height = h + "px";
            img.style.transform = `translate(${S / 2 + state.nx * C - w / 2}px, ${S / 2 + state.ny * C - h / 2}px)`;
        }
        function paintCrop() {
            if (!cropMode()) return;
            if (!state.S) measure();
            clampView();
            placeImg(cropImg, 1);
            $$("#avSizes .av-mini img").forEach((img) => {
                // each mini circle is exactly the crop circle, scaled down
                const s = +img.parentElement.dataset.s, sc = scaleNow() * (s / state.C);
                const w = state.src.w * sc, h = state.src.h * sc;
                img.style.width = w + "px"; img.style.height = h + "px";
                img.style.transform = `translate(${s / 2 + state.nx * s - w / 2}px, ${s / 2 + state.ny * s - h / 2}px)`;
            });
            zoomIn.value = String(Math.round(state.zoom * 100));
            zoomOut.textContent = Math.round(state.zoom * 100) + "%";
            zoomIn.setAttribute("aria-valuetext", Math.round(state.zoom * 100) + " percent");
        }
        function setZoom(z) {
            const old = state.zoom;
            state.zoom = clamp(z, 1, ZOOM_MAX);
            const r = state.zoom / old;     // keep what is under the circle centre in place
            state.nx *= r; state.ny *= r;
            paintCrop();
        }

        /* ----- rendering ----- */
        function renderPreviews() {
            const c = A.colorOf(draft.bg);
            sizes.replaceChildren();
            if (cropMode()) {
                [72, 44, 30].forEach((s) => {
                    const m = document.createElement("span");
                    m.className = "av-mini"; m.dataset.s = s;
                    m.style.cssText = `width:${s}px;height:${s}px;background:${c.bg}`;
                    const im = document.createElement("img"); im.alt = ""; im.src = state.src.url; im.draggable = false;
                    m.appendChild(im); sizes.appendChild(m);
                });
            } else {
                [72, 44, 30].forEach((s) => sizes.appendChild(A.make(effective(), name, s)));
            }
        }

        function render() {
            const crp = cropMode();
            crop.hidden = !crp;
            big.hidden = crp;
            $("#avCropHelp").hidden = !crp;
            if (!crp) A.apply(big, effective(), name);
            else { cropImg.src = state.src.url; crop.style.background = A.colorOf(draft.bg).bg; }

            // tabs
            $$(".av-tabs [role=tab]").forEach((t) => {
                const on = t.dataset.tab === state.tab;
                t.setAttribute("aria-selected", String(on));
                t.tabIndex = on ? 0 : -1;
                $("#avPanel-" + t.dataset.tab).hidden = !on;
            });
            // photo panel
            $("#avPhotoEmpty").hidden = !!state.src;
            $("#avPhotoEdit").hidden = !state.src;
            $("#avRemovePhoto").hidden = !draft.photo || !!state.src || draft.type !== "photo";
            if (state.src) $("#avFileName").textContent = state.src.name + " · " + state.src.w + " × " + state.src.h + " px";
            // preset + swatch checked state
            $$("#avPresets input").forEach((i) => (i.checked = draft.type === "preset" && i.value === draft.preset));
            $$("#avPresets .avatar").forEach((chip) => A.apply(chip, { type: "preset", preset: chip.dataset.id, bg: draft.bg }, name));
            $$("#avSwatches input").forEach((i) => (i.checked = i.value === draft.bg));
            $("#avBgName").textContent = A.colorOf(draft.bg).label;

            renderPreviews();
            measure(); paintCrop();
            saveBtn.disabled = !isDirty();
        }

        /* ----- build static pieces ----- */
        $("#avIni").textContent = A.initialsOf(name);
        $("#avPresets").innerHTML = A.PRESETS.map((p) => `
            <label class="av-preset"><input type="radio" name="avPreset" value="${esc(p.id)}" class="sr-only">
            <span class="avatar" data-id="${esc(p.id)}"></span><span class="sr-only">${esc(p.label)}</span></label>`).join("");
        $("#avSwatches").innerHTML = A.COLORS.map((c) => `
            <label class="av-swatch" title="${esc(c.label)}"><input type="radio" name="avBg" value="${esc(c.id)}" class="sr-only">
            <span style="background:${c.bg}"></span><span class="sr-only">${esc(c.label)}</span></label>`).join("");

        /* ----- tab behaviour ----- */
        function setTab(t, focusTab) {
            if (state.tab === "photo" && t !== "photo" && draft.type !== "photo") state.prevType = draft.type;
            state.tab = t;
            if (t === "preset") { draft.type = "preset"; draft.preset = draft.preset || initial.preset || A.PRESETS[0].id; }
            else if (t === "initials") { draft.type = "initials"; }
            else if (draft.photo || state.src) { draft.type = "photo"; }
            showErr("");
            render();
            if (focusTab) $("#avTab-" + t).focus();
        }
        $$(".av-tabs [role=tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
        $(".av-tabs").addEventListener("keydown", (e) => {
            const order = ["photo", "preset", "initials"], i = order.indexOf(state.tab);
            const next = { ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 }[e.key];
            if (next !== undefined) { e.preventDefault(); setTab(order[next], true); }
        });

        $("#avPresets").addEventListener("change", (e) => {
            if (!e.target.matches("input")) return;
            draft.type = "preset"; draft.preset = e.target.value; render();
        });
        $("#avSwatches").addEventListener("change", (e) => {
            if (!e.target.matches("input")) return;
            draft.bg = e.target.value; render();
        });

        /* ----- file handling ----- */
        async function handleFile(file) {
            showErr("");
            const problem = await validate(file);
            if (problem) { showErr(problem); return; }
            let loaded;
            try { loaded = await decode(file); }
            catch (e) { showErr("We couldn’t read that image. It may be damaged. Please try another one."); return; }
            if (loaded.w < MIN_SIDE || loaded.h < MIN_SIDE) {
                URL.revokeObjectURL(loaded.url);
                showErr(`That image is too small (${loaded.w} × ${loaded.h} px). Please use one at least ${MIN_SIDE} px on each side.`); return;
            }
            if (loaded.w * loaded.h > MAX_PIXELS) {
                URL.revokeObjectURL(loaded.url);
                showErr("That image has too many pixels to open safely. Please choose a smaller one."); return;
            }
            if (state.src) URL.revokeObjectURL(state.src.url);
            state.src = loaded; state.zoom = 1; state.nx = 0; state.ny = 0;
            setTab("photo");
            requestAnimationFrame(() => { measure(); paintCrop(); crop.focus(); });
        }
        const fileInput = $("#avFile");
        fileInput.addEventListener("change", () => { const f = fileInput.files[0]; fileInput.value = ""; if (f) handleFile(f); });

        dlg.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); dlg.classList.add("is-drop"); } });
        dlg.addEventListener("dragleave", (e) => { if (e.target === dlg || !dlg.contains(e.relatedTarget)) dlg.classList.remove("is-drop"); });
        dlg.addEventListener("drop", (e) => {
            e.preventDefault(); dlg.classList.remove("is-drop");
            const f = e.dataTransfer.files[0];
            if (f) handleFile(f);
        });

        /* ----- pointer / wheel / keyboard on the crop stage ----- */
        const ptrs = new Map();
        let lastDist = 0;
        const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
        crop.addEventListener("pointerdown", (e) => {
            crop.setPointerCapture(e.pointerId);
            ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (ptrs.size === 2) lastDist = dist();
            crop.classList.add("is-drag");
        });
        crop.addEventListener("pointermove", (e) => {
            const p = ptrs.get(e.pointerId); if (!p) return;
            const dx = e.clientX - p.x, dy = e.clientY - p.y;
            p.x = e.clientX; p.y = e.clientY;
            if (ptrs.size === 1) { state.nx += dx / state.C; state.ny += dy / state.C; paintCrop(); }
            else if (ptrs.size === 2) { const d = dist(); if (lastDist) setZoom(state.zoom * d / lastDist); lastDist = d; }
        });
        const endPtr = (e) => { ptrs.delete(e.pointerId); lastDist = 0; if (!ptrs.size) crop.classList.remove("is-drag"); };
        crop.addEventListener("pointerup", endPtr);
        crop.addEventListener("pointercancel", endPtr);
        crop.addEventListener("wheel", (e) => { e.preventDefault(); setZoom(state.zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
        crop.addEventListener("keydown", (e) => {
            const step = (e.shiftKey ? 24 : 8) / state.C;
            const act = {
                ArrowLeft: () => (state.nx -= step), ArrowRight: () => (state.nx += step),
                ArrowUp: () => (state.ny -= step), ArrowDown: () => (state.ny += step),
                "+": () => setZoom(state.zoom * 1.1), "=": () => setZoom(state.zoom * 1.1),
                "-": () => setZoom(state.zoom / 1.1), "_": () => setZoom(state.zoom / 1.1),
                "0": () => { state.zoom = 1; state.nx = 0; state.ny = 0; }
            }[e.key];
            if (act) { e.preventDefault(); act(); paintCrop(); }
        });
        zoomIn.addEventListener("input", () => setZoom(+zoomIn.value / 100));
        new ResizeObserver(() => { if (cropMode()) { measure(); paintCrop(); } }).observe(crop);

        /* ----- render the cropped image ----- */
        function renderCrop() {
            const cv = document.createElement("canvas");
            cv.width = cv.height = OUT;
            const ctx = cv.getContext("2d");
            if (!ctx) throw new Error("canvas");
            ctx.fillStyle = A.colorOf(draft.bg).bg;
            ctx.fillRect(0, 0, OUT, OUT);
            ctx.imageSmoothingQuality = "high";
            const sc = scaleNow(), r = state.C / 2 / sc;                      // radius in source pixels
            const ix = state.src.w / 2 - (state.nx * state.C) / sc;            // circle centre in source pixels
            const iy = state.src.h / 2 - (state.ny * state.C) / sc;
            ctx.drawImage(state.src.img, ix - r, iy - r, r * 2, r * 2, 0, 0, OUT, OUT);
            let url = cv.toDataURL("image/webp", 0.86);
            if (!url.startsWith("data:image/webp")) url = cv.toDataURL("image/jpeg", 0.9);   // Safari: no WebP export
            for (let q = 0.8; url.length > 300000 && q > 0.4; q -= 0.15) url = cv.toDataURL("image/jpeg", q);
            if (!/^data:image\/(webp|jpeg);base64,/.test(url)) throw new Error("export");
            return url;
        }

        /* ----- actions ----- */
        function close(value) { result = value; if (dlg.open) dlg.close(); }
        dlg.addEventListener("click", (e) => {
            const b = e.target.closest("[data-act]"); if (!b) return;
            const act = b.dataset.act;
            if (act === "cancel") close(null);
            else if (act === "pick") fileInput.click();
            else if (act === "zoomIn") setZoom(state.zoom * 1.15);
            else if (act === "zoomOut") setZoom(state.zoom / 1.15);
            else if (act === "resetCrop") { state.zoom = 1; state.nx = 0; state.ny = 0; paintCrop(); crop.focus(); }
            else if (act === "discardSrc") {
                URL.revokeObjectURL(state.src.url); state.src = null; showErr("");
                if (!draft.photo) { draft.type = state.prevType === "preset" ? "preset" : "initials"; if (draft.type === "preset") draft.preset = draft.preset || initial.preset || A.PRESETS[0].id; }
                render(); $("#avPhotoEmpty .btn").focus();
            } else if (act === "removePhoto") {
                draft.photo = null; draft.type = state.prevType === "preset" ? "preset" : "initials";
                if (draft.type === "preset") draft.preset = draft.preset || initial.preset || A.PRESETS[0].id;
                render(); $("#avPhotoEmpty .btn").focus();
            } else if (act === "save") {
                const out = effective();
                if (cropMode()) {
                    try { out.photo = renderCrop(); out.type = "photo"; }
                    catch (err) { showErr("We couldn’t prepare that photo. Please try another image."); return; }
                }
                if (out.type !== "photo") delete out.photo;
                if (out.type !== "preset") delete out.preset;
                const clean = A.sanitize(out);
                if (out.type === "photo" && clean.type !== "photo") { showErr("That photo is too large to save. Please zoom out or choose a smaller image."); return; }
                close(clean);
            }
        });

        return new Promise((resolve) => {
            dlg.addEventListener("close", () => {
                if (state.src) URL.revokeObjectURL(state.src.url);
                document.body.classList.remove("is-locked");
                dlg.remove();
                resolve(result);
            });
            document.body.appendChild(dlg);
            document.body.classList.add("is-locked");
            dlg.showModal();
            render();
            $("#avTab-" + state.tab).focus();
        });
    }

    window.JalinAvatarEditor = { open, validate, limits: { MAX_BYTES, MAX_PIXELS, MIN_SIDE } };
})();
