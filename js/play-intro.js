/* Bring the signing avatar into view before mobile playback begins. */
(function () {
    "use strict";
    window.JalinPlayIntro = {
        begin(stage, start) {
            if (!window.matchMedia("(max-width: 900px)").matches || !stage) {
                start();
                return () => {};
            }
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            stage.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
            const timer = setTimeout(() => {
                if (stage.isConnected) start();
            }, reduced ? 350 : 1000);
            return () => clearTimeout(timer);
        }
    };
})();
