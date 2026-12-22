(function () {
    var net = window.HXNet;
    var stories = [].slice.call(document.querySelectorAll(".vehicle-story"));
    if (!net || !stories.length) return;

    var SOURCE = new URL("js/vendor/model-viewer-4.4.0.min.js", document.baseURI).href;
    var LIBRARY_LIMIT = 20000;
    var MODEL_LIMIT = 35000;
    var LIBRARY_BYTES = 1220000;
    var MODEL_BYTES = 3000000;
    var HOLD_LIMIT = 8000;
    var garage = document.querySelector("#garage");
    if (garage && !window.HXGarageBooted) {
        window.HXGarageBooted = new Promise(function (resolve) {
            var booted = function () { return /\bis-(live|static|lite)\b/.test(garage.className); };
            if (booted()) return resolve();
            var watch = new MutationObserver(function () {
                if (!booted()) return;
                watch.disconnect();
                resolve();
            });
            watch.observe(garage, { attributes: true, attributeFilter: ["class"] });
        });
    }
    var pending = null;
    var started = false;
    var run = 0;
    var parts = stories.map(function (story) {
        var placeholder = story.querySelector(".model-placeholder");
        if (placeholder) placeholder.setAttribute("aria-live", "polite");
        return {
            story: story,
            viewer: story.querySelector("model-viewer"),
            placeholder: placeholder,
            title: placeholder && placeholder.querySelector("strong"),
            text: placeholder && placeholder.querySelector("p"),
            code: placeholder && placeholder.querySelector("code"),
            button: null,
            timer: 0
        };
    }).filter(function (part) { return part.viewer && part.placeholder; });
    if (!parts.length) return;

    function fetchLibrary() {
        self.ModelViewerElement = self.ModelViewerElement || {};
        self.ModelViewerElement.dracoDecoderLocation = new URL("js/vendor/draco-1.5.6/", document.baseURI).href;
        if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("importmap")) {
            return import(SOURCE);
        }
        var tag = document.createElement("script");
        tag.type = "module";
        tag.src = SOURCE;
        document.head.append(tag);
        return customElements.whenDefined("model-viewer");
    }

    function loadLibrary() {
        if (!pending) {
            pending = net.timeout(fetchLibrary(), net.budget(LIBRARY_BYTES, LIBRARY_LIMIT), "3D viewer");
            pending.catch(function () { pending = null; });
        }
        return pending;
    }

    function show(part, title, message, action) {
        if (part.title) part.title.textContent = title;
        if (part.text) part.text.textContent = message;
        if (part.code) part.code.style.display = "none";
        if (!part.button) {
            part.button = document.createElement("button");
            part.button.type = "button";
            part.button.className = "net-load";
            part.button.addEventListener("click", function () {
                part.button.disabled = true;
                part.button.textContent = "Loading";
                part.action();
            });
            (part.text || part.placeholder).after(part.button);
        }
        part.action = action.run;
        part.button.textContent = action.label;
        part.button.disabled = false;
        part.button.hidden = false;
    }

    function modelDone(part) {
        return part.story.classList.contains("model-loaded");
    }

    function watchModel(part) {
        var mine = run;
        clearTimeout(part.timer);
        part.timer = setTimeout(function () {
            if (mine !== run || modelDone(part)) return;
            show(part, "Still loading", "The 3D model is taking a while on this connection.", { label: "Try again", run: function () { retry(part); } });
        }, net.budget(part.bytes || MODEL_BYTES, MODEL_LIMIT));
        if (part.bytes || part.sized) return;
        var source = part.viewer.getAttribute("src") || part.viewer.getAttribute("data-model-src");
        if (!source || !window.fetch) return;
        part.sized = true;
        fetch(new URL(source, document.baseURI).href, { method: "HEAD" }).then(function (res) {
            var bytes = res.ok ? Number(res.headers.get("content-length")) : 0;
            if (!bytes || modelDone(part)) return;
            part.bytes = bytes;
            if (part.button && !part.button.hidden && !part.button.disabled) return;
            watchModel(part);
        }, function () {});
    }

    function retry(part) {
        if (part.title) part.title.textContent = "Loading 3D model";
        if (part.text) part.text.textContent = "Trying again.";
        watchModel(part);
        loadLibrary().then(function () {
            var source = part.viewer.src;
            if (!source || modelDone(part)) return;
            part.viewer.src = null;
            requestAnimationFrame(function () { part.viewer.src = source; });
        }, function () {
            show(part, "3D viewer unavailable", "The viewer could not load on this connection.", { label: "Try again", run: function () { retry(part); } });
        });
    }

    function begin() {
        if (started) return;
        started = true;
        var mine = ++run;
        parts.forEach(function (part) {
            if (modelDone(part)) return;
            if (part.title) part.title.textContent = "Loading 3D model";
            if (part.text) part.text.textContent = "Loading the vehicle.";
            watchModel(part);
        });
        loadLibrary().catch(function () {
            if (mine !== run) return;
            started = false;
            parts.forEach(function (part) {
                clearTimeout(part.timer);
                show(part, "3D viewer unavailable", "The viewer could not load on this connection.", { label: "Try again", run: begin });
            });
        });
    }

    function pause() {
        parts.forEach(function (part) {
            if (modelDone(part)) return;
            clearTimeout(part.timer);
            show(part, "3D model paused", "Saved to spare your connection. The page works fine without it.", { label: "Load 3D model", run: begin });
        });
    }

    function touring() {
        if (!garage) return false;
        if (garage.classList.contains("is-departing") || garage.classList.contains("is-touring")) return true;
        if (!garage.hasAttribute("data-picked")) return false;
        var box = garage.getBoundingClientRect();
        return box.bottom > 0 && box.top < window.innerHeight;
    }

    function afterTour(next) {
        if (!touring() || !("MutationObserver" in window)) {
            next();
            return;
        }
        var watch = new MutationObserver(function () {
            if (!touring()) finish();
        });
        var limit = setTimeout(finish, HOLD_LIMIT);
        function finish() {
            watch.disconnect();
            clearTimeout(limit);
            next();
        }
        watch.observe(garage, { attributes: true, attributeFilter: ["class", "data-picked"] });
    }

    function onNear(entries) {
        if (started || !entries.some(function (entry) { return entry.isIntersecting; })) return;
        watcher.disconnect();
        net.settled(1500).then(function () {
            if (started) return;
            if (net.lite) {
                pause();
                return;
            }
            afterTour(function () {
                if (started) return;
                if (net.lite) pause();
                else begin();
            });
        });
    }

    var watcher = "IntersectionObserver" in window
        ? new IntersectionObserver(onNear, { rootMargin: "1400px 0px" })
        : { observe: function () { begin(); }, disconnect: function () {} };
    parts.forEach(function (part) { watcher.observe(part.story); });
    var go = function () {
        var near = function () { onNear([{ isIntersecting: true }]); };
        if (window.requestIdleCallback) window.requestIdleCallback(near, { timeout: 2000 });
        else setTimeout(near, 300);
    };
    if (parts.some(function (part) { return !part.story.hasAttribute("data-garage-walk"); })) {
        window.addEventListener("load", go, { once: true });
    } else if (window.HXGarageBooted) {
        window.HXGarageBooted.then(go);
    }

    var warmed = false;
    function later() {
        if (warmed || net.lite || garage || !window.fetch || !document.querySelector("a[href*='our%20cars']")) return;
        warmed = true;
        var take = function (path) {
            return fetch(new URL(path, document.baseURI).href, { priority: "low" }).then(function (res) { return res.ok ? res : null; }, function () { return null; });
        };
        take("our%20cars.html").then(function (res) {
            return res ? res.text() : "";
        }).then(function (page) {
            var entry = page.match(/js\/garage\.js\?v=\d+/);
            return entry ? take(entry[0]) : null;
        }).then(function (res) {
            return res ? res.text() : "";
        }).then(function (source) {
            var scene = source.match(/import\("\.\/(garage-scene\.js\?v=\d+)"\)/);
            var files = ["models/Cruizer Chassis Frame-compressed.compressed.glb", "models/garage-cruiser.glb", "models/garage-classified.glb", "models/garage-bay.glb"];
            if (scene) files.unshift("js/" + scene[1]);
            return files.reduce(function (chain, path) {
                return chain.then(function () {
                    if (net.lite) return;
                    return take(path).then(function (res) { return res && res.arrayBuffer(); });
                });
            }, Promise.resolve());
        }).catch(function () {});
    }

    if (!garage) {
        var settledCars = new Promise(function (resolve) {
            if (parts.every(modelDone)) return resolve();
            var watch = new MutationObserver(function () {
                if (!parts.every(modelDone)) return;
                watch.disconnect();
                resolve();
            });
            parts.forEach(function (part) { watch.observe(part.story, { attributes: true, attributeFilter: ["class"] }); });
            setTimeout(resolve, 20000);
        });
        ["pointerover", "touchstart", "focusin"].forEach(function (type) {
            document.addEventListener(type, function (event) {
                if (event.target.closest && event.target.closest("a[href*='our%20cars']")) later();
            }, { passive: true });
        });
        settledCars.then(function () {
            if (window.requestIdleCallback) window.requestIdleCallback(later, { timeout: 4000 });
            else setTimeout(later, 1000);
        });
    }

    if (net.lite) pause();
    net.onChange(function () {
        if (started && parts.every(modelDone)) return;
        run++;
        started = false;
        pause();
    });
})();
