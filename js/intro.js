document.addEventListener("DOMContentLoaded", () => {
    const intro = document.getElementById("jalinIntro");
    const logo = intro?.querySelector(".intro-content");
    const navbarLogo = document.querySelector(".navbar-brand");
    const SESSION_KEY = "jalinIntroPlayed";

    if (!intro || !logo || !navbarLogo) return;

    // The intro is shown once per browsing session. Returning from Login
    // to the landing page will not replay it.
    if (sessionStorage.getItem(SESSION_KEY) === "true") {
        intro.remove();
        navbarLogo.style.opacity = "1";
        return;
    }

    sessionStorage.setItem(SESSION_KEY, "true");

    let completed = false;
    let movement;

    function finishIntro() {
        if (completed) return;
        completed = true;
        navbarLogo.style.opacity = "1";
        intro.style.transition = "opacity .6s ease";
        intro.style.opacity = "0";
        setTimeout(() => intro.remove(), 650);
    }

    function moveLogo() {
        if (completed) return;
        const start = logo.getBoundingClientRect();
        const target = navbarLogo.getBoundingClientRect();

        if (!start.width || !target.width) {
            finishIntro();
            return;
        }

        logo.style.animation = "none";
        logo.style.position = "fixed";
        logo.style.left = `${start.left}px`;
        logo.style.top = `${start.top}px`;
        logo.style.width = `${start.width}px`;
        logo.style.height = `${start.height}px`;
        logo.style.margin = "0";
        logo.style.transform = "none";
        logo.style.transformOrigin = "top left";
        logo.style.zIndex = "100001";

        const scaleX = target.width / start.width;
        const scaleY = target.height / start.height;

        movement = logo.animate([
            { left: `${start.left}px`, top: `${start.top}px`, transform: "scale(1)" },
            { left: `${target.left}px`, top: `${target.top}px`, transform: `scale(${scaleX}, ${scaleY})` }
        ], {
            duration: 1600,
            easing: "cubic-bezier(.65, 0, .25, 1)",
            fill: "forwards"
        });

        movement.onfinish = finishIntro;
        movement.oncancel = finishIntro;
    }

    // Keep the existing intro timing and logo transition.
    setTimeout(moveLogo, 6000);
    setTimeout(finishIntro, 9500);
});
