(function () {
    var net = window.HXNet;
    var stories = [].slice.call(document.querySelectorAll(".vehicle-story"));
    if (!net || !stories.length) return;

    var SOURCES = [
        "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer-module.min.js",
        "https://cdn.jsdelivr.net/npm/@google/model-viewer-effects@1.5.0/dist/model-viewer-effects.min.js"
    ];
    var LIBRARY_LIMIT = 20000;
    var MODEL_LIMIT = 35000;
    var pending = null;
    var started = false;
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
        if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("importmap")) {
            return Promise.all(SOURCES.map(function (url) { return import(url); }));
        }
        SOURCES.forEach(function (url) {
            var tag = document.createElement("script");
            tag.type = "module";
            tag.src = url;
            document.head.append(tag);
        });
        return customElements.whenDefined("model-viewer");
    }

    function loadLibrary() {
        if (!pending) {
            pending = net.timeout(fetchLibrary(), LIBRARY_LIMIT, "3D viewer");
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
        clearTimeout(part.timer);
        part.timer = setTimeout(function () {
            if (modelDone(part)) return;
            show(part, "Still loading", "The 3D model is taking a while on this connection.", { label: "Try again", run: function () { retry(part); } });
        }, MODEL_LIMIT);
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
        parts.forEach(function (part) {
            if (part.title) part.title.textContent = "Loading 3D model";
            if (part.text) part.text.textContent = "Loading the vehicle.";
            watchModel(part);
        });
        loadLibrary().catch(function () {
            started = false;
            parts.forEach(function (part) {
                clearTimeout(part.timer);
                show(part, "3D viewer unavailable", "The viewer could not load on this connection.", { label: "Try again", run: begin });
            });
        });
    }

    function pause() {
        parts.forEach(function (part) {
            show(part, "3D model paused", "Saved to spare your connection. The page works fine without it.", { label: "Load 3D model", run: begin });
        });
    }

    function onNear(entries) {
        if (started || !entries.some(function (entry) { return entry.isIntersecting; })) return;
        watcher.disconnect();
        if (net.lite) pause();
        else begin();
    }

    var watcher = "IntersectionObserver" in window
        ? new IntersectionObserver(onNear, { rootMargin: "1400px 0px" })
        : { observe: function () { begin(); }, disconnect: function () {} };
    parts.forEach(function (part) { watcher.observe(part.story); });

    if (net.lite) pause();
    net.onChange(function () {
        if (!started) pause();
    });
})();
