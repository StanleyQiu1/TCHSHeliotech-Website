(function () {
    var root = document.documentElement;
    var el = document.querySelector(".intro");
    if (!el) return;
    if (!root.classList.contains("intro-on")) {
        el.remove();
        return;
    }

    window.clearTimeout(window.hxIntroTimer);

    var VIDEO_START_BY_MS = 700;
    var GIVE_UP_MS = 5000;
    var OPEN_MS = 180;
    var finished = false;
    var opened = false;
    var cleaned = false;
    var stopped = false;
    var video = el.querySelector("video");
    var mark = el.querySelector(".intro-mark");
    var giveUp;

    if (window.HX && window.HX.stop) {
        window.HX.stop();
        stopped = true;
    }

    function clamp(x) {
        return x < 0 ? 0 : x > 1 ? 1 : x;
    }

    function makeZoom() {
        var width = el.clientWidth;
        var height = el.clientHeight;
        var box = mark.getBoundingClientRect();
        var unit = box.width / 1080;
        var centerX = 479;
        var centerY = 295;
        var sunX = box.left + centerX * unit;
        var sunY = box.top + centerY * unit;
        var far = Math.hypot(Math.max(sunX, width - sunX), Math.max(sunY, height - sunY));
        var zoom = Math.log(far / (37 * unit) * 1.3);
        var density = Math.min(window.devicePixelRatio || 1, 2, 2600 / Math.max(width, height));
        var beams = [
            [4, -80.5, 2.5, -53], [-36.5, -72, -23.75, -47.5], [43.5, -67.5, 28.25, -44.5],
            [-67.25, -44.25, -44, -29.25], [-80.25, -5, -52, -3.5], [-72, 35.5, -47, 23.25], [-44, 66.5, -29, 43]
        ];
        var canvas = document.createElement("canvas");
        var logo = document.createElement("canvas");
        canvas.width = Math.ceil(width * density);
        canvas.height = Math.ceil(height * density);
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
        logo.width = 1080;
        logo.height = 608;
        if (video) logo.getContext("2d").drawImage(video, 0, 0, 1080, 608);
        var ctx = canvas.getContext("2d");

        function draw(t) {
            var grown = Math.exp(zoom * Math.pow(t, 1.5));
            var size = grown * unit;
            ctx.setTransform(density, 0, 0, density, 0, 0);
            ctx.fillStyle = "#000";
            ctx.fillRect(0, 0, width, height);
            ctx.translate(sunX, sunY);
            var shown = 1 - clamp((grown - 2) / 3);
            if (shown) {
                ctx.globalAlpha = shown;
                ctx.drawImage(logo, -centerX * size, -centerY * size, 1080 * size, 608 * size);
                ctx.globalAlpha = 1;
            }
            if (!t) return;
            ctx.globalCompositeOperation = "destination-out";
            ctx.beginPath();
            ctx.arc(0, 0, 38.5 * size * (1 - Math.pow(1 - clamp((t - 0.04) / 0.3), 3)), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = "source-over";
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 5 * unit * Math.pow(grown, 0.62);
            ctx.lineCap = "butt";
            ctx.beginPath();
            ctx.arc(0, 0, 38 * size + ctx.lineWidth / 2 - 0.5 * unit, Math.PI / 2, Math.PI * 2 - 0.4);
            ctx.stroke();
            ctx.lineCap = "round";
            ctx.beginPath();
            beams.forEach(function (beam) {
                ctx.moveTo(beam[0] * size, beam[1] * size);
                ctx.lineTo(beam[2] * size, beam[3] * size);
            });
            ctx.stroke();
        }

        draw(0);
        return { canvas: canvas, draw: draw };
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
            if (!mark) return fallbackOpen();
            var zoom = makeZoom();
            var last;
            var played = 0;
            el.inert = true;
            el.style.pointerEvents = "none";
            el.style.background = "transparent";
            el.style.transition = "none";
            mark.style.visibility = "hidden";
            el.appendChild(zoom.canvas);
            window.setTimeout(cleanup, 1800);
            window.requestAnimationFrame(function frame(now) {
                if (cleaned) return;
                if (last !== undefined) played += Math.min(now - last, 50);
                last = now;
                if (played >= OPEN_MS) return cleanup();
                zoom.draw(played / OPEN_MS);
                window.requestAnimationFrame(frame);
            });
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

    if (window.HXNet && window.HXNet.lite) finish();
    else if (window.HXNet && window.HXNet.onChange) window.HXNet.onChange(finish);

    if (video && !video.ended) {
        var started = video.play();
        if (started && started.catch) started.catch(function () {});
    }

    function finishWithLogo() {
        if (finished) return;
        if (!video || video.ended) return finish();
        var painted = performance.getEntriesByName("first-contentful-paint")[0];
        var startBy = (painted ? painted.startTime : performance.now()) + VIDEO_START_BY_MS;
        var late;

        function waitForEnd() {
            window.clearTimeout(late);
            video.addEventListener("ended", finish);
            window.setTimeout(finish, (video.duration - video.currentTime) * 1000 + 400);
        }

        if (video.currentTime > 0) return waitForEnd();
        video.addEventListener("playing", waitForEnd, { once: true });
        late = window.setTimeout(finish, Math.max(0, startBy - performance.now()));
    }

    var hero = document.querySelector(".hx-hero-media img");
    var photo = hero && hero.decode ? hero.decode().catch(function () {}) : Promise.resolve();
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : Promise.resolve();
    var parsed = document.readyState !== "loading" && document.readyState !== "interactive" ? Promise.resolve() : new Promise(function (resolve) {
        document.addEventListener("DOMContentLoaded", resolve, { once: true });
    });
    Promise.all([photo, fonts, parsed]).then(finishWithLogo);
})();
