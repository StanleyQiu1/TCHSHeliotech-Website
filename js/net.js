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
        doubt: false,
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

    var PROBE_LIMIT = 6000;
    var PROBE_KEEP = 600000;
    var OBSERVE_BYTES = 120000;
    var siteRoot = document.currentScript && document.currentScript.src ? new URL("..", document.currentScript.src).href : new URL(".", document.baseURI).href;
    var probe = { rtt: null, down: null, done: false, timedOut: false };

    net.probe = probe;
    net.budget = function (bytes, floor) {
        if (!(probe.down > 0)) return floor;
        return Math.max(floor, Math.round(bytes * 8 / (probe.down * 1e6) * 1000 * 3));
    };

    net.settled = function (ms) {
        return Promise.race([net.probeReady, new Promise(function (resolve) { setTimeout(resolve, ms); })]);
    };

    function probeUrl(name) {
        return siteRoot + name + "?t=" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    function measured(url, started, headAt, endAt) {
        var entries = performance.getEntriesByName ? performance.getEntriesByName(url) : [];
        var entry = entries[entries.length - 1];
        if (entry && entry.requestStart > 0 && entry.responseStart >= entry.requestStart && entry.responseEnd >= entry.responseStart) {
            return { head: entry.responseStart - entry.requestStart, body: entry.responseEnd - entry.responseStart };
        }
        return { head: headAt - started, body: endAt - headAt };
    }

    function roundTrip(url, signal) {
        var started = performance.now();
        return fetch(url, { cache: "no-store", credentials: "same-origin", signal: signal }).then(function (res) {
            var headAt = performance.now();
            if (!res.ok) throw new Error("probe " + res.status);
            return res.arrayBuffer().then(function (body) {
                var endAt = performance.now();
                return new Promise(function (resolve) {
                    setTimeout(function () {
                        var trip = measured(url, started, headAt, endAt);
                        trip.bytes = body.byteLength;
                        resolve(trip);
                    }, 0);
                });
            });
        });
    }

    function rate(bytes, ms) {
        return Math.round(bytes * 8 / (Math.max(1, ms) * 1000) * 100) / 100;
    }

    function observed() {
        var spans = performance.getEntriesByType("resource").filter(function (entry) {
            return entry.transferSize > 1000 && entry.responseStart > 0;
        }).map(function (entry) {
            return [entry.responseStart, entry.responseEnd, entry.transferSize];
        }).sort(function (a, b) { return a[0] - b[0]; });
        var bytes = 0;
        var busy = 0;
        var reach = 0;
        spans.forEach(function (span) {
            bytes += span[2];
            busy += Math.max(0, span[1] - Math.max(reach, span[0]));
            reach = Math.max(reach, span[1]);
        });
        return bytes >= OBSERVE_BYTES ? rate(bytes, busy) : 0;
    }

    function judge() {
        if (probe.rtt !== null && probe.rtt > 450) net.flag("probe-rtt");
        if (probe.down !== null && probe.down < 1.5) net.flag("probe-speed");
    }

    function parsed() {
        return new Promise(function (resolve) {
            if (document.readyState !== "loading") resolve();
            else document.addEventListener("DOMContentLoaded", resolve, { once: true });
        });
    }

    net.probeReady = new Promise(function (resolve) {
        var settled = false;
        var control = "AbortController" in window ? new AbortController() : null;
        var signal = control ? control.signal : undefined;
        var timer = setTimeout(function () { settle("probe-timeout"); }, PROBE_LIMIT);

        function settle(reason) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            probe.timedOut = reason === "probe-timeout";
            probe.done = true;
            if (reason) {
                net.flag(reason);
                if (control) control.abort();
            } else {
                keep();
            }
            resolve(probe);
        }

        function keep() {
            try { sessionStorage.setItem("hx-probe", JSON.stringify({ at: Date.now(), rtt: probe.rtt, down: probe.down })); } catch (e) {}
        }

        try {
            var kept = JSON.parse(sessionStorage.getItem("hx-probe") || "null");
            if (kept && Date.now() - kept.at < PROBE_KEEP && typeof kept.rtt === "number" && typeof kept.down === "number") {
                probe.rtt = kept.rtt;
                probe.down = kept.down;
                judge();
                settled = true;
                clearTimeout(timer);
                probe.done = true;
                return resolve(probe);
            }
        } catch (e) {}

        if (!window.fetch) return settle("");

        var trips = [];
        function ping() {
            return roundTrip(probeUrl("net-probe-small.txt"), signal).then(function (trip) {
                trips.push(trip.head);
                if (trips.length < 2) return ping();
            });
        }

        ping().then(function () {
            probe.rtt = Math.round(Math.min.apply(null, trips));
            judge();
            return parsed();
        }).then(function () {
            probe.down = observed();
            if (probe.down >= 1.5) return;
            return roundTrip(probeUrl("net-probe.bin"), signal).then(function (trip) {
                probe.down = Math.max(observed(), rate(trip.bytes, trip.head - probe.rtt + trip.body));
            });
        }).then(function () {
            judge();
            settle("");
        }).catch(function () {
            settle("probe-failed");
        });
    });

    window.HXNet = net;

    if (forced === "lite") reasons.push("forced");
    if (conn) {
        if (conn.saveData) reasons.push("save-data");
        var guessedSlow = /^(slow-2g|2g|3g)$/.test(conn.effectiveType || "") || (conn.downlink && conn.downlink < 1.5) || conn.rtt >= 600;
        if (guessedSlow && !probe.done) {
            net.doubt = true;
            setTimeout(function () {
                if (!(Math.max(probe.down, observed()) >= 1.5)) net.flag("slow-link");
            }, 1500);
        }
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
