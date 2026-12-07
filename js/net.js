(function () {
    var root = document.documentElement;
    var nav = navigator;
    var conn = nav.connection || nav.mozConnection || nav.webkitConnection || null;
    var listeners = [];
    var reasons = [];
    var forced = "";

    try {
        var asked = new URLSearchParams(location.search).get("net");
        if (asked === "lite" || asked === "full") sessionStorage.setItem("hx-net", asked);
        forced = sessionStorage.getItem("hx-net") || "";
    } catch (e) {}

    function median(values) {
        var sorted = values.slice().sort(function (a, b) { return a - b; });
        return sorted[Math.floor(sorted.length / 2)];
    }

    var net = {
        lite: false,
        reasons: reasons,
        forced: forced,
        onChange: function (fn) {
            listeners.push(fn);
        },
        flag: function (reason) {
            if (forced === "full" || reasons.indexOf(reason) !== -1) return;
            reasons.push(reason);
            if (net.lite) return;
            net.lite = true;
            root.classList.add("net-lite");
            listeners.slice().forEach(function (fn) {
                try { fn(net); } catch (e) {}
            });
        },
        timeout: function (promise, ms, label) {
            return new Promise(function (resolve, reject) {
                var timer = setTimeout(function () {
                    reject(new Error((label || "load") + " timed out"));
                }, ms);
                promise.then(function (value) {
                    clearTimeout(timer);
                    resolve(value);
                }, function (error) {
                    clearTimeout(timer);
                    reject(error);
                });
            });
        },
        monitor: function (isActive, onLag) {
            var last = 0;
            var deltas = [];
            var strikes = 0;
            var stopped = false;
            function tick(now) {
                if (stopped) return;
                if (last && isActive() && !document.hidden) {
                    var delta = now - last;
                    if (delta < 250) deltas.push(delta);
                    if (deltas.length >= 45) {
                        strikes = median(deltas) > 42 ? strikes + 1 : 0;
                        deltas = [];
                        if (strikes >= 2) {
                            stopped = true;
                            onLag();
                            return;
                        }
                    }
                } else {
                    deltas = [];
                    strikes = 0;
                }
                last = now;
                requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
            return function () { stopped = true; };
        }
    };

    window.HXNet = net;

    if (forced === "lite") reasons.push("forced");
    if (conn) {
        if (conn.saveData) reasons.push("save-data");
        if (/^(slow-2g|2g|3g)$/.test(conn.effectiveType || "")) reasons.push("slow-link");
        else if (conn.downlink && conn.downlink < 1.5) reasons.push("slow-link");
        else if (conn.rtt && conn.rtt >= 600) reasons.push("slow-link");
    }
    if (nav.deviceMemory && nav.deviceMemory <= 2) reasons.push("low-memory");
    if (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) reasons.push("few-cores");
    if (window.matchMedia && matchMedia("(prefers-reduced-data: reduce)").matches) reasons.push("reduced-data");
    if (forced === "full") reasons.length = 0;
    if (reasons.length) {
        net.lite = true;
        root.classList.add("net-lite");
    }

    function measureThroughput() {
        var rates = [];
        var entries = performance.getEntriesByType("resource");
        for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            if (entry.transferSize > 150000 && entry.responseEnd - entry.responseStart > 50) rates.push(entry.transferSize * 8 / (entry.responseEnd - entry.responseStart));
        }
        if (rates.length >= 3 && median(rates) < 1200) net.flag("slow-throughput");
        var nav0 = performance.getEntriesByType("navigation")[0];
        if (nav0 && performance.now() > 9000) net.flag("slow-load");
    }

    function probeFrames(done) {
        var deltas = [];
        var last = 0;
        var started = performance.now();
        function step(now) {
            if (last) deltas.push(now - last);
            last = now;
            if (deltas.length >= 40 || now - started > 2000) {
                var steady = deltas.slice(8);
                if (steady.length >= 15 && median(steady) > 40) net.flag("slow-frames");
                done();
            } else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    net.ready = new Promise(function (resolve) {
        var finished = false;
        function finish() {
            if (finished) return;
            finished = true;
            resolve(net);
        }
        setTimeout(finish, 2600);
        function start() {
            try { measureThroughput(); } catch (e) {}
            if (document.hidden || forced) return finish();
            probeFrames(finish);
        }
        if (document.readyState === "complete") start();
        else window.addEventListener("load", start, { once: true });
    });
})();
