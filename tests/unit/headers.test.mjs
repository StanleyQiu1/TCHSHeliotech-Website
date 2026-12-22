import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHeaders, applyHeaders } from "../serve.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const rules = parseHeaders(readFileSync(join(ROOT, "_headers"), "utf8"));
const control = path => applyHeaders(rules, path)["cache-control"];

test("every path gets one cache policy, never two joined", () => {
    for (const path of ["/site.css", "/css/pages/about.css", "/script.js", "/js/lite.js", "/js/vendor/gsap-3.15.1.min.js", "/js/vendor/three.core.min.js", "/js/vendor/draco-gltf/draco_decoder.wasm", "/fonts/exo-2-400.woff2", "/images/gallery/a.webp", "/models/heliotech-car.glb", "/video/a.mp4", "/net-probe.bin"]) {
        const value = control(path);
        assert.ok(value, `${path} has no Cache-Control`);
        assert.ok((value.match(/max-age/g) || []).length <= 1, `${path} got joined policies: ${value}`);
    }
});

test("pages stay cached for five minutes at most, so a deploy shows soon", () => {
    for (const path of ["/index.html", "/our%20cars.html", "/about.html"]) assert.equal(control(path), "public, max-age=300");
});

test("versioned vendor files and fonts are immutable, probes are never stored", () => {
    assert.match(control("/js/vendor/three-0.183.0.module.min.js"), /immutable/);
    assert.doesNotMatch(control("/js/vendor/three.core.min.js"), /immutable/);
    assert.match(control("/fonts/lexend-exa-var.woff2"), /immutable/);
    assert.equal(control("/net-probe.bin"), "no-store");
    assert.doesNotMatch(control("/script.js"), /immutable/);
});

test("every own script and stylesheet a page loads carries a version", () => {
    const pages = readdirSync(ROOT).filter(file => file.endsWith(".html"));
    for (const page of pages) {
        const html = readFileSync(join(ROOT, page), "utf8");
        for (const [, url] of html.matchAll(/(?:href|src)="([^"#:]+\.(?:css|js))(?:"|\?)/g)) {
            if (url.includes("vendor/")) continue;
            assert.match(html, new RegExp(`${url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\?v=\\d+`), `${page} loads ${url} without ?v=`);
        }
    }
});
