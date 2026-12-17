(function () {
    var CONCURRENCY = 3;
    var IMAGE_BYTES = 160000;

    var ASSETS = [
        { url: "models/heliotech-car.glb", bytes: 700000 },
        { url: "models/cruizer-points.bin?v=1", bytes: 630000 },
        { url: "js/cruizer-scene.js?v=4", bytes: 742000 },
        { url: "js/vendor/model-viewer-4.4.0.min.js", bytes: 1100000 },
        { url: "js/vendor/model-viewer-effects-1.5.0.min.js", bytes: 120000 },
        { url: "js/vendor/three-0.183.0.module.min.js", bytes: 150000 },
        { url: "js/vendor/three.core.min.js", bytes: 500000 }
    ];

    var LATER = [
        "models/Cruizer Chassis Frame-compressed.compressed.glb",
        "models/garage-classified.glb",
        "models/garage-cruiser.glb",
        "models/garage-bay.glb",
        "images/garage/garage-poster-wide.webp",
        "images/garage/garage-poster-narrow.webp"
    ];

    function absolute(path) {
        return new URL(path, document.baseURI).href;
    }

    function fetchWarm(url, onBytes, signal) {
        return fetch(url, { cache: "force-cache", signal: signal }).then(function (response) {
            if (!response.ok) return;
            if (!response.body || !response.body.getReader) {
                return response.arrayBuffer().then(function (buffer) {
                    onBytes(buffer.byteLength);
                });
            }
            var reader = response.body.getReader();
            return (function pump() {
                return reader.read().then(function (step) {
                    if (step.done) return;
                    onBytes(step.value.byteLength);
                    return pump();
                });
            })();
        }).catch(function () {});
    }

    function garageScene() {
        return fetch(absolute("js/garage.js")).then(function (response) {
            return response.ok ? response.text() : "";
        }).then(function (source) {
            var match = source.match(/import\("\.\/(garage-scene\.js\?v=\d+)"\)/);
            return match ? [{ url: "js/" + match[1], bytes: 673000 }] : [];
        }).catch(function () {
            return [];
        });
    }

    function lazyImages() {
        var images = [].slice.call(document.querySelectorAll("img[loading='lazy']"));
        return images.map(function (image) {
            return new Promise(function (resolve) {
                if (image.complete) return (image.decode ? image.decode() : Promise.resolve()).catch(function () {}).then(resolve);
                image.addEventListener("load", function () {
                    (image.decode ? image.decode() : Promise.resolve()).catch(function () {}).then(resolve);
                }, { once: true });
                image.addEventListener("error", resolve, { once: true });
                image.loading = "eager";
            });
        });
    }

    function run(onProgress, signal) {
        var total = 0;
        var done = 0;
        var report = function () {
            if (onProgress) onProgress(total ? Math.min(1, done / total) : 1);
        };

        return Promise.resolve([]).then(function (extra) {
            var queue = ASSETS.concat(extra);
            queue.forEach(function (asset) {
                total += asset.bytes;
            });

            var images = lazyImages();
            images.forEach(function (promise) {
                total += IMAGE_BYTES;
                promise.then(function () {
                    done += IMAGE_BYTES;
                    report();
                });
            });

            var cursor = 0;
            function worker() {
                if (cursor >= queue.length || (signal && signal.aborted)) return Promise.resolve();
                var asset = queue[cursor++];
                var counted = 0;
                return fetchWarm(absolute(asset.url), function (size) {
                    var step = Math.min(size, asset.bytes - counted);
                    if (step <= 0) return;
                    counted += step;
                    done += step;
                    report();
                }, signal).then(function () {
                    done += asset.bytes - counted;
                    report();
                    return worker();
                });
            }

            var workers = [];
            for (var index = 0; index < CONCURRENCY; index++) workers.push(worker());
            return Promise.all(workers.concat(images));
        });
    }

    function later() {
        return garageScene().then(function (extra) {
            var urls = LATER.concat(extra.map(function (asset) { return asset.url; }));
            return urls.reduce(function (chain, url) {
                return chain.then(function () { return fetchWarm(absolute(url), function () {}); });
            }, Promise.resolve());
        });
    }

    window.HXPreload = { run: run, later: later };
})();
