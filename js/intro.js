(function () {
    var root = document.documentElement;
    var el = document.querySelector(".intro");
    if (!el) return;
    if (!root.classList.contains("intro-on")) {
        el.remove();
        return;
    }

    window.clearTimeout(window.hxIntroTimer);

    var MIN_SHOW_MS = 450;
    var CLIP_WAIT_MS = 600;
    var GIVE_UP_MS = 5000;
    var EASE = "cubic-bezier(.76,0,.24,1)";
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
        try {
            sessionStorage.setItem("hx-intro", "1");
        } catch (e) {}
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(open);
        });
        window.setTimeout(open, 120);
    }

    function onKey(event) {
        if (event.key === "Tab") return finish();
        if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            finish();
        }
    }

    el.addEventListener("pointerdown", finish);
    document.addEventListener("keydown", onKey);
    giveUp = window.setTimeout(finish, GIVE_UP_MS);

    if (window.HXNet && window.HXNet.onChange) window.HXNet.onChange(finish);

    var clip = new Promise(function (resolve) {
        if (!video || (!video.paused && video.readyState > 2)) return resolve();
        video.addEventListener("playing", function () {
            shownAt = performance.now();
            resolve();
        }, { once: true });
    });

    if (video) {
        var started = video.play();
        if (started && started.catch) started.catch(function () {});
    }

    var hero = document.querySelector(".hx-hero-media img");
    var photo = hero && hero.decode ? hero.decode().catch(function () {}) : Promise.resolve();
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : Promise.resolve();
    var parsed = document.readyState !== "loading" && document.readyState !== "interactive" ? Promise.resolve() : new Promise(function (resolve) {
        document.addEventListener("DOMContentLoaded", resolve, { once: true });
    });
    Promise.all([photo, fonts, parsed]).then(function () {
        return Promise.race([clip, new Promise(function (resolve) { window.setTimeout(resolve, CLIP_WAIT_MS); })]);
    }).then(function () {
        var wait = Math.max(0, MIN_SHOW_MS - (performance.now() - shownAt));
        window.setTimeout(finish, wait);
    });
})();
