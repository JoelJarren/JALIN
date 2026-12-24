/* Camera-based BISINDO fingerspelling recognition shared by both translators. */
(function () {
    "use strict";
    const endpoint = new URL("api/translator/recognize.php", document.baseURI);
    function mount(root) {
        if (!root) return { stop() {} };
        root.innerHTML = `
            <div class="sign-rec-preview">
                <video playsinline muted hidden></video>
                <span class="sign-rec-placeholder">Camera preview</span>
            </div>
            <p class="sign-rec-status" role="status" aria-live="polite">Camera is off.</p>
            <div class="sign-rec-actions">
                <button type="button" data-rec-start>Start camera</button>
                <button type="button" data-rec-stop disabled>Stop camera</button>
            </div>
            <label class="sign-rec-label">Recognized text
                <textarea data-rec-text rows="3" maxlength="500" placeholder="Recognized letters appear here"></textarea>
            </label>
            <div class="sign-rec-actions">
                <button type="button" data-rec-space>Space</button>
                <button type="button" data-rec-back>Backspace</button>
                <button type="button" data-rec-clear>Clear</button>
            </div>
            <p class="sign-rec-help">Fingerspell one letter at a time. Lower your hands between repeated letters. Camera frames are sent to the local recognition service while the camera is on.</p>`;
        const $ = s => root.querySelector(s);
        const video = $("video"), placeholder = $(".sign-rec-placeholder"), status = $(".sign-rec-status");
        const start = $("[data-rec-start]"), stopButton = $("[data-rec-stop]"), output = $("[data-rec-text]");
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        let stream = null, timer = null, controller = null, generation = 0;
        let last = "", count = 0, committed = "", absent = 0, failures = 0;
        const append = s => {
            output.value = (output.value + s).slice(0, 500);
            output.dispatchEvent(new Event("input", { bubbles: true }));
        };
        function stop() {
            generation++;
            clearTimeout(timer);
            controller?.abort(); controller = null;
            stream?.getTracks().forEach(track => track.stop()); stream = null;
            video.srcObject = null; video.hidden = true; placeholder.hidden = false;
            start.disabled = false; stopButton.disabled = true;
            last = committed = ""; count = absent = failures = 0;
            status.textContent = "Camera is off.";
        }
        async function capture(version) {
            if (version !== generation || !root.isConnected) { stop(); return; }
            if (video.readyState < 2 || !video.videoWidth) { timer = setTimeout(() => capture(version), 500); return; }
            try {
                const scale = Math.min(640 / video.videoWidth, 480 / video.videoHeight, 1);
                canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
                canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
                context.setTransform(-1, 0, 0, 1, canvas.width, 0);
                context.drawImage(video, 0, 0, canvas.width, canvas.height);
                const frame = canvas.toDataURL("image/jpeg", 0.75).split(",")[1];
                controller = new AbortController();
                const response = await fetch(endpoint, {
                    method: "POST", credentials: "same-origin", signal: controller.signal,
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify({ frame })
                });
                if (!response.ok) {
                    const error = new Error("Recognition service unavailable");
                    error.status = response.status;
                    throw error;
                }
                const result = await response.json();
                if (version !== generation) return;
                failures = 0;
                const letter = /^[A-Z]$/.test(result.letter || "") ? result.letter : "";
                if (letter) {
                    absent = 0;
                    if (letter === last) count++; else { last = letter; count = 1; }
                    status.textContent = "Detected letter: " + letter + " (" + Math.round(result.confidence * 100) + "%)";
                    if (count >= 3 && letter !== committed) { append(letter); committed = letter; }
                } else {
                    last = ""; count = 0;
                    if (++absent >= 2) committed = "";
                    status.textContent = "Show a clear hand sign to the camera.";
                }
            } catch (error) {
                if (version !== generation) return;
                failures++;
                const delay = error.status === 429 ? 65000 : Math.min(15000, 2000 * failures);
                status.textContent = error.status === 429
                    ? "Camera is on. Recognition is paused briefly."
                    : "Camera is on. Connecting to recognition…";
                timer = setTimeout(() => capture(version), delay);
                return;
            }
            if (version === generation) timer = setTimeout(() => capture(version), 650);
        }
        start.addEventListener("click", async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                status.textContent = "Camera access requires localhost or a secure HTTPS page."; return;
            }
            const version = ++generation;
            start.disabled = true; stopButton.disabled = false;
            status.textContent = "Requesting camera access…";
            try {
                const incoming = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
                if (version !== generation || !root.isConnected) { incoming.getTracks().forEach(t => t.stop()); return; }
                stream = incoming; video.srcObject = stream; video.hidden = false; placeholder.hidden = true;
                await video.play();
                status.textContent = "Camera is on. Connecting to recognition…";
                if (version === generation) capture(version);
            } catch (_) {
                if (version !== generation) return;
                stop(); status.textContent = "Camera access was denied or the camera is unavailable.";
            }
        });
        stopButton.addEventListener("click", stop);
        $("[data-rec-space]").addEventListener("click", () => append(" "));
        $("[data-rec-back]").addEventListener("click", () => { output.value = output.value.slice(0, -1); });
        $("[data-rec-clear]").addEventListener("click", () => { output.value = ""; committed = ""; });
        const observer = new MutationObserver(() => {
            if (!root.isConnected) { stop(); observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); }
        });
        const onVisibility = () => { if (document.hidden) stop(); };
        observer.observe(document.body, { childList: true, subtree: true });
        document.addEventListener("visibilitychange", onVisibility);
        return { stop };
    }
    window.JalinSignRecognition = { mount };
})();
