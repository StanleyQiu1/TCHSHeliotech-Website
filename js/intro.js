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

    var MIN_SHOW_MS = 450;
    var GIVE_UP_MS = 10000;
    var EASE = "cubic-bezier(.76,0,.24,1)";
    var aborter = window.AbortController ? new AbortController() : null;
    var finished = false;
    var opened = false;
    var cleaned = false;
    var stopped = false;
    var video = el.querySelector("video");
    var mark = el.querySelector(".intro-mark");
    var shownAt = performance.now();
    var giveUp;

    if (window.HX && window.HX.stop) {
        window.HX.stop();
        stopped = true;
    }

    function panel(edge) {
        var node = document.createElement("div");
        node.style.cssText = "position:absolute;left:0;right:0;height:50.2%;background:#000;" + edge + ":0;will-change:transform";
        el.insertBefore(node, el.firstChild);
        return node;
    }

    function cleanup() {
        if (cleaned) return;
        cleaned = true;
        root.classList.remove("intro-on");
        if (stopped && window.HX && window.HX.start) window.HX.start();
        el.remove();
        warmLater();
    }

    function fallbackOpen() {
        el.classList.add("is-done");
        window.setTimeout(cleanup, 650);
    }

    function open() {
        if (opened) return;
        opened = true;
        try {
            if (!mark || !mark.animate) return fallbackOpen();
            el.inert = true;
            el.style.pointerEvents = "none";
            el.style.background = "transparent";
            el.style.transition = "none";
            mark.style.position = "relative";
            mark.style.zIndex = "1";
            mark.style.willChange = "transform, opacity";
            var top = panel("top");
            var bottom = panel("bottom");
            var timing = { duration: 720, easing: EASE, fill: "forwards" };
            var anims = [
                top.animate([{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], timing),
                bottom.animate([{ transform: "translateY(0)" }, { transform: "translateY(100%)" }], timing),
                mark.animate(
                    [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.12)" }],
                    { duration: 420, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }
                )
            ];
            window.setTimeout(cleanup, 1800);
            Promise.all(anims.map(function (animation) { return animation.finished; })).then(cleanup, cleanup);
        } catch (e) {
            cleanup();
        }
    }

    function finish() {
        if (finished) return;
        finished = true;
        window.clearTimeout(giveUp);
        document.removeEventListener("keydown", onKey);
        el.removeEventListener("pointerdown", finish);
        if (aborter) aborter.abort();
        try {
            sessionStorage.setItem("hx-intro", "1");
        } catch (e) {}
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(open);
        });
        window.setTimeout(open, 120);
    }

    function onKey(event) {
        if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            finish();
        }
    }

    el.addEventListener("pointerdown", finish);
    document.addEventListener("keydown", onKey);
    giveUp = window.setTimeout(finish, GIVE_UP_MS);

    if (window.HXNet && window.HXNet.onChange) window.HXNet.onChange(finish);

    if (video) {
        var started = video.play();
        if (started && started.catch) started.catch(function () {});
    }

    var settled = window.HXNet && window.HXNet.probeReady ? window.HXNet.probeReady : Promise.resolve();
    var warm = settled.then(function () {
        if (finished || !window.HXPreload) return;
        return window.HXPreload.run(null, aborter && aborter.signal);
    }).catch(function () {});
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : Promise.resolve();
    var loaded = document.readyState === "complete" ? Promise.resolve() : new Promise(function (resolve) {
        window.addEventListener("load", resolve, { once: true });
    });
    Promise.all([warm, fonts, loaded]).then(function () {
        var wait = Math.max(0, MIN_SHOW_MS - (performance.now() - shownAt));
        window.setTimeout(finish, wait);
    });
})();
