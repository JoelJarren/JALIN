/* =========================================================
   JALIN — Public Sign Translator
   Text input, letter tiles, sequential playback, and site language controls.
========================================================= */
(function () {
    "use strict";
    const $ = (s, r = document) => r.querySelector(s);
    const root = $("#translator");
    if (!root) return;

    // --- Existing elements ---
    const input = $("#trInput"), tiles = $("#trTiles"), count = $("#trCount");
    const play = $("#trPlay"), clear = $("#trClear"), now = $("#trNow");
    const letterBadge = $("#trLetter"), stage = $("#modelStage");
    const STEP_MS = 650;
    const history = window.JalinTranslatorHistory.bind(input);
    let timer = null, cancelIntro = null, idx = 0, seq = [];

    // --- Existing functions ---

    function build() {
        stop(true);
        const text = input.value;
        count.textContent = text.length;
        tiles.replaceChildren();
        if (!text.trim()) {
            const p = document.createElement("p");
            p.className = "tr-empty";
            p.textContent = "Your phrase appears here, one letter at a time.";
            tiles.appendChild(p);
        } else {
            [...text].forEach((c) => {
                const s = document.createElement("span");
                s.className = /\s/.test(c) ? "tr-tile gap" : "tr-tile";
                if (s.className === "tr-tile") s.textContent = c.toUpperCase();
                tiles.appendChild(s);
            });
        }
        play.disabled = !text.trim();
    }

    function emit(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail })); }

    function stop(silent) {
        cancelIntro?.(); cancelIntro = null;
        if (timer !== null || play.getAttribute("aria-pressed") === "true") emit("jalin:sign-stop", {});
        clearTimeout(timer); timer = null;
        tiles.querySelectorAll(".is-active").forEach((t) => t.classList.remove("is-active"));
        letterBadge.classList.remove("is-on");
        play.textContent = "Play signing";
        play.setAttribute("aria-pressed", "false");
        if (!silent) now.textContent = "Stopped.";
    }

    function step() {
        tiles.querySelectorAll(".is-active").forEach((t) => t.classList.remove("is-active"));
        if (idx >= seq.length) {
            stop(true);
            now.textContent = "Finished.";
            emit("jalin:sign-end", { text: input.value });
            return;
        }
        const el = seq[idx];
        el.classList.add("is-active");
        letterBadge.textContent = el.textContent;
        letterBadge.classList.add("is-on");
        now.textContent = "Signing " + el.textContent;
        emit("jalin:sign", { letter: el.textContent, index: idx, total: seq.length, text: input.value });
        idx += 1;
        timer = setTimeout(step, STEP_MS);
    }

    play.addEventListener("click", () => {
        if (play.getAttribute("aria-pressed") === "true") return stop();
        seq = [...tiles.querySelectorAll(".tr-tile:not(.gap)")];
        if (!seq.length) return;
        history.played();
        idx = 0;
        play.textContent = "Stop";
        play.setAttribute("aria-pressed", "true");
        now.textContent = "Preparing signing…";
        cancelIntro = window.JalinPlayIntro.begin(stage, step);
    });
    clear.addEventListener("click", () => { input.value = ""; build(); input.focus(); });
    input.addEventListener("input", build);

    const recognition = window.JalinSignRecognition.mount($("#landingSignRecognition"));
    root.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
        stop(true);
        recognition.stop();
        root.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        $("#trModeText").hidden = button.dataset.mode !== "text";
        $("#trModeSign").hidden = button.dataset.mode !== "sign";
    }));

    build();
})();
