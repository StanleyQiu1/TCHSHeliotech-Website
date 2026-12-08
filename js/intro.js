(function () {
    var root = document.documentElement;
    var el = document.querySelector(".intro");
    if (!el) return;
    if (!root.classList.contains("intro-on")) {
        el.remove();
        return;
    }
    var video = el.querySelector("video");
    var finished = false;
    var stopped = false;

    if (window.HX && window.HX.stop) {
        window.HX.stop();
        stopped = true;
    }

    function finish() {
        if (finished) return;
        finished = true;
        try {
            sessionStorage.setItem("hx-intro", "1");
        } catch (e) {}
        el.classList.add("is-done");
        window.setTimeout(function () {
            root.classList.remove("intro-on");
            if (stopped && window.HX && window.HX.start) window.HX.start();
            el.remove();
        }, 700);
    }

    el.addEventListener("pointerdown", finish);
    video.addEventListener("ended", finish);
    video.addEventListener("error", finish);
    var sources = video.querySelectorAll("source");
    if (sources.length) sources[sources.length - 1].addEventListener("error", finish);
    var startGuard = window.setTimeout(finish, 1500);
    video.addEventListener("playing", function () {
        window.clearTimeout(startGuard);
        window.setTimeout(finish, 6000);
    });

    var started = video.play();
    if (started && started.catch) started.catch(finish);
})();
