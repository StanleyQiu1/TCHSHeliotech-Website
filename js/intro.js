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

    function makeRays() {
        var width = el.clientWidth;
        var height = el.clientHeight;
        var box = mark.getBoundingClientRect();
        var sunX = box.left + box.width * 0.4426;
        var sunY = box.top + box.height * 0.5082;
        var far = Math.hypot(Math.max(sunX, width - sunX), Math.max(sunY, height - sunY));
        var scale = Math.min(window.devicePixelRatio || 1, 2, 2600 / Math.max(width, height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        if (video) ctx.drawImage(video, box.left, box.top, box.width, box.height);

        var seed = 1123456;
        function random() {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        }

        var SPARKS = 90;
        var COUNT = Math.round(Math.min(760, Math.max(360, far * 0.8)));
        var rays = [];
        var widths = [];
        var order = [];
        var total = 0;
        var i;
        for (i = 0; i < SPARKS; i++) {
            var from = far * (0.08 + random() * 0.7);
            rays.push({
                angle: random() * Math.PI * 2,
                from: from,
                near: from,
                tip: from + far * (0.07 + random() * 0.2),
                neck: 0.5,
                half: (0.9 + Math.pow(random(), 2) * 1.8) / far,
                start: 0.34 * Math.pow(random(), 0.8),
                grow: 0.12
            });
        }
        for (i = 0; i < COUNT; i++) {
            widths.push(0.4 + Math.pow(random(), 1.5) * 1.6);
            total += widths[i];
            order.push([random(), i]);
        }
        order.sort(function (a, b) { return a[0] - b[0]; });
        var angle = 0;
        var middles = widths.map(function (size) {
            var share = size / total * Math.PI * 2;
            angle += share;
            return { angle: angle - share / 2, half: share / 2 + 0.7 / far };
        });
        order.forEach(function (entry, place) {
            rays.push({
                angle: middles[entry[1]].angle,
                from: far * (0.1 + random() * 0.6),
                near: 0,
                tip: far * 1.3,
                neck: 0.9,
                half: middles[entry[1]].half,
                start: 0.16 + 0.7 * Math.pow(place / COUNT, 0.6),
                grow: 0.1
            });
        });
        rays.forEach(function (ray) {
            ray.x = Math.cos(ray.angle);
            ray.y = Math.sin(ray.angle);
        });

        function trace(ray, t) {
            var out = 1 - Math.pow(1 - clamp((t - ray.start) / ray.grow), 3);
            var near = ray.from + (ray.near - ray.from) * out;
            var tip = ray.from + (ray.tip - ray.from) * out;
            var neck = near + (tip - near) * (0.5 + (ray.neck - 0.5) * out);
            var side = ray.half * neck;
            var x = sunX + ray.x * neck;
            var y = sunY + ray.y * neck;
            ctx.moveTo(sunX + ray.x * near, sunY + ray.y * near);
            ctx.lineTo(x + ray.y * side, y - ray.x * side);
            ctx.lineTo(sunX + ray.x * tip, sunY + ray.y * tip);
            ctx.lineTo(x - ray.y * side, y + ray.x * side);
            ctx.closePath();
        }

        function draw(t) {
            var bright = [[], [], [], []];
            ctx.globalCompositeOperation = "destination-out";
            ctx.fillStyle = "#000";
            ctx.beginPath();
            rays = rays.filter(function (ray) {
                if (t <= ray.start) return true;
                trace(ray, t);
                var cooled = (t - ray.start) / 0.14;
                if (cooled < 1) bright[Math.floor(cooled * 4)].push(ray);
                return cooled < 1;
            });
            ctx.fill();
            if (t >= 0.965) ctx.clearRect(0, 0, width, height);
            ctx.globalCompositeOperation = "source-over";
            bright.forEach(function (group, step) {
                if (!group.length) return;
                ctx.fillStyle = "rgba(214,226,255," + (0.52 - step * 0.13) + ")";
                ctx.beginPath();
                group.forEach(function (ray) { trace(ray, t); });
                ctx.fill();
            });
        }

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
            var rays = makeRays();
            var last;
            var played = 0;
            el.inert = true;
            el.style.pointerEvents = "none";
            el.style.background = "transparent";
            el.style.transition = "none";
            mark.style.visibility = "hidden";
            el.appendChild(rays.canvas);
            window.setTimeout(cleanup, 1800);
            window.requestAnimationFrame(function frame(now) {
                if (cleaned) return;
                if (last !== undefined) played += Math.min(now - last, 50);
                last = now;
                if (played >= OPEN_MS) return cleanup();
                rays.draw(played / OPEN_MS);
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
