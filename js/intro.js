(function () {
    var root = document.documentElement;
    var el = document.querySelector(".intro");
    var idle = function (fn) { return window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 300); };
    function warmLater() {
        var ready = window.HXNet && window.HXNet.probeReady ? window.HXNet.probeReady : Promise.resolve();
        ready.then(function () {
            if (!window.HXPreload || (window.HXNet && window.HXNet.lite)) return;
            idle(function () { window.HXPreload.later(); });
        });
    }
    if (!el) return;
    if (!root.classList.contains("intro-on")) {
        el.remove();
        if (document.readyState === "complete") warmLater();
        else window.addEventListener("load", warmLater, { once: true });
        return;
    }

    var PERIOD_MS = 4933;
    var PEAK = 2.45;
    var GIVE_UP_MS = 15000;
    var aborter = window.AbortController ? new AbortController() : null;
    var finished = false;
    var loaded = false;
    var stopped = false;
    var video = el.querySelector("video");
    var lastTime = 0;

    if (window.HX && window.HX.stop) {
        window.HX.stop();
        stopped = true;
    }

    function finish() {
        if (finished) return;
        finished = true;
        if (aborter) aborter.abort();
        video.pause();
        try {
            sessionStorage.setItem("hx-intro", "1");
        } catch (e) {}
        window.setTimeout(function () {
            el.classList.add("is-done");
            window.setTimeout(function () {
                root.classList.remove("intro-on");
                if (stopped && window.HX && window.HX.start) window.HX.start();
                el.remove();
                warmLater();
            }, 650);
        }, 700);
    }

    function watchLoop() {
        if (finished) return;
        var t = video.currentTime;
        if (loaded && lastTime < PEAK && t >= PEAK) finish();
        lastTime = t;
        window.requestAnimationFrame(watchLoop);
    }

    var started = video.play();
    if (started && started.catch) started.catch(function () {});
    window.requestAnimationFrame(watchLoop);

    el.addEventListener("pointerdown", finish);
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" || event.key === "Enter" || event.key === " ") finish();
    });
    window.setTimeout(finish, GIVE_UP_MS);

    if (window.HXNet && window.HXNet.onChange) window.HXNet.onChange(finish);

    var settled = window.HXNet && window.HXNet.probeReady ? window.HXNet.probeReady : Promise.resolve();
    var warm = settled.then(function () {
        if (finished || !window.HXPreload) return;
        return window.HXPreload.run(null, aborter && aborter.signal);
    });
    warm.catch(function () {}).then(function () {
        loaded = true;
        window.setTimeout(finish, PERIOD_MS + 300);
    });
})();
