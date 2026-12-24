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
    var OPEN_MS = 800;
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

    function smooth(x) {
        x = clamp(x);
        return x * x * (3 - 2 * x);
    }

    function makeCuts() {
        var width = el.clientWidth;
        var height = el.clientHeight;
        var box = mark.getBoundingClientRect();
        var sunX = box.left + box.width * 0.4426;
        var sunY = box.top + box.height * 0.5082;
        var far = Math.hypot(Math.max(sunX, width - sunX), Math.max(sunY, height - sunY));
        var scale = Math.min(window.devicePixelRatio || 1, 2, 2600 / Math.max(width, height));
        var canvas = document.createElement("canvas");
        var black = document.createElement("canvas");
        canvas.width = black.width = Math.ceil(width * scale);
        canvas.height = black.height = Math.ceil(height * scale);
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
        var ctx = canvas.getContext("2d");
        var base = black.getContext("2d");
        base.fillStyle = "#000";
        base.fillRect(0, 0, black.width, black.height);
        base.scale(scale, scale);
        if (video) base.drawImage(video, box.left, box.top, box.width, box.height);

        var seed = 1123456;
        function random() {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        }

        var COUNT = 132;
        var angles = [];
        var total = 0;
        var i;
        for (i = 0; i < COUNT; i++) {
            var gap = 0.35 + Math.pow(random(), 1.6) * 1.9;
            angles.push(total + gap / 2);
            total += gap;
        }
        var cuts = angles.map(function (angle, index) {
            var before = index ? angles[index - 1] : angles[COUNT - 1] - total;
            var after = index < COUNT - 1 ? angles[index + 1] : angles[0] + total;
            var turn = Math.PI * 2 / total;
            var from = far * (0.06 + random() * 0.62);
            var grow = 0.3 + random() * 0.34;
            return {
                x: Math.cos(angle * turn),
                y: Math.sin(angle * turn),
                from: from,
                length: far * (0.06 + random() * 0.16),
                thin: (0.8 + Math.pow(random(), 3) * 2.6) / far,
                full: Math.max(angle - before, after - angle) * turn * 0.56 + 0.002,
                start: 0.2 * from / far + random() * 0.1,
                grow: grow,
                end: grow + 0.42 + random() * 0.2,
                sweepX: Math.cos((angle + after) / 2 * turn),
                sweepY: Math.sin((angle + after) / 2 * turn),
                sweepHalf: (after - angle) / 2 * turn + 0.004,
                sweep: 0.5 + random() * 0.2
            };
        });

        function slit(dx, dy, near, tip, middle, half) {
            var neck = near + (tip - near) * middle;
            var side = half * neck;
            var x = sunX + dx * neck;
            var y = sunY + dy * neck;
            ctx.moveTo(sunX + dx * near, sunY + dy * near);
            ctx.lineTo(x + dy * side, y - dx * side);
            ctx.lineTo(sunX + dx * tip, sunY + dy * tip);
            ctx.lineTo(x - dy * side, y + dx * side);
            ctx.closePath();
        }

        function draw(t) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = "copy";
            ctx.drawImage(black, 0, 0);
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            ctx.beginPath();
            cuts.forEach(function (cut) {
                var shown = clamp((t - cut.start) / 0.3);
                if (!shown) return;
                shown = 1 - Math.pow(1 - shown, 3);
                var grown = clamp((t - cut.grow) / (cut.end - cut.grow));
                var reach = smooth(grown * 1.6);
                var half = cut.thin + (cut.full - cut.thin) * Math.pow(grown, 1.7);
                var tip = cut.from + cut.length * shown;
                slit(cut.x, cut.y, cut.from * (1 - reach), tip + (far * 1.3 - tip) * reach, 0.5 + 0.4 * reach, half);
                var swept = clamp((t - cut.sweep) / 0.28);
                if (swept) slit(cut.sweepX, cut.sweepY, 0, far * 1.5 * Math.pow(swept, 1.5), 0.8, cut.sweepHalf);
            });
            ctx.globalCompositeOperation = "destination-out";
            ctx.fillStyle = "#000";
            ctx.fill();
            var light = 0.42 * (1 - smooth(t / 0.62));
            if (light) {
                ctx.globalCompositeOperation = "destination-over";
                ctx.fillStyle = "rgba(196,212,255," + light + ")";
                ctx.fillRect(0, 0, width, height);
            }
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
            var cuts = makeCuts();
            var last;
            var played = 0;
            el.inert = true;
            el.style.pointerEvents = "none";
            el.style.background = "transparent";
            el.style.transition = "none";
            mark.style.visibility = "hidden";
            el.appendChild(cuts.canvas);
            window.setTimeout(cleanup, 1800);
            window.requestAnimationFrame(function frame(now) {
                if (cleaned) return;
                if (last !== undefined) played += Math.min(now - last, 50);
                last = now;
                if (played >= OPEN_MS) return cleanup();
                cuts.draw(played / OPEN_MS);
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
