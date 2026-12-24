/* Record completed input pauses and playback for signed-in users. */
(function () {
    "use strict";
    const endpoint = new URL("api/activity/translator.php", document.baseURI);
    const bindings = new Set();
    let signedOut = false;

    function record(action, value) {
        const phrase = value.trim();
        if (signedOut || !phrase || phrase.length > 60) return;
        fetch(endpoint, {
            method: "POST", credentials: "same-origin", keepalive: true,
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ action, phrase })
        }).then(response => { if (response.status === 401) signedOut = true; }).catch(() => {});
    }

    function bind(input, action = "typed") {
        let timer = null, last = "", dirty = false;
        const flush = () => {
            clearTimeout(timer); timer = null;
            const value = input.value.trim();
            if (dirty && value && value !== last) { record(action, value); last = value; }
            dirty = false;
        };
        input.addEventListener("input", () => {
            dirty = true;
            clearTimeout(timer);
            timer = setTimeout(flush, 1500);
        });
        input.addEventListener("blur", flush);
        for (const binding of bindings) if (!binding.input.isConnected) bindings.delete(binding);
        bindings.add({ input, flush });
        return { played() { flush(); record("played", input.value); } };
    }

    window.addEventListener("pagehide", () => { for (const binding of bindings) binding.flush(); });
    window.JalinTranslatorHistory = { bind, record };
})();
