(function () {
    var root = document.documentElement;
    var el = document.querySelector(".intro");
    if (!el) return;
    if (!root.classList.contains("intro-on")) {
        el.remove();
        return;
    }

    var MIN_CYCLES = 1;
    var CYCLE_MS = 2400;
    var GIVE_UP_MS = 15000;
    var aborter = window.AbortController ? new AbortController() : null;
    var finished = false;
    var loaded = false;
    var cycles = 0;
    var stopped = false;
    var progress = 0;
    var shown = 0;
    var bar = el.querySelector(".intro-bar i");
    var video = el.querySelector("video");
    var lastTime = 0;

    if (window.HX && window.HX.stop) {
        window.HX.stop();
        stopped = true;
    }

    function paint() {
        shown += (progress - shown) * 0.18;
        if (Math.abs(progress - shown) < 0.002) shown = progress;
        bar.style.transform = "scaleX(" + shown.toFixed(4) + ")";
        if (!finished && shown !== progress) window.requestAnimationFrame(paint);
    }

    function setProgress(value) {
        progress = value;
        window.requestAnimationFrame(paint);
    }

    function finish() {
        if (finished) return;
        finished = true;
        if (aborter) aborter.abort();
        try {
            sessionStorage.setItem("hx-intro", "1");
        } catch (e) {}
        bar.style.transform = "scaleX(1)";
        window.setTimeout(function () {
            el.classList.add("is-done");
            window.setTimeout(function () {
                root.classList.remove("intro-on");
                if (stopped && window.HX && window.HX.start) window.HX.start();
                el.remove();
            }, 650);
        }, 700);
    }

    function maybeFinish() {
        if (loaded && cycles >= MIN_CYCLES) finish();
    }

    function watchLoop() {
        if (finished) return;
        var t = video.currentTime;
        if (t < lastTime - 0.5) {
            cycles += 1;
            maybeFinish();
        }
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
        return window.HXPreload.run(setProgress, aborter && aborter.signal);
    });
    warm.catch(function () {}).then(function () {
        loaded = true;
        window.setTimeout(maybeFinish, 0);
        window.setTimeout(function () {
            if (!finished && cycles < MIN_CYCLES) finish();
        }, CYCLE_MS * (MIN_CYCLES + 1));
    });
})();
