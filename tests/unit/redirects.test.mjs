import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const rules = readFileSync(join(ROOT, "_redirects"), "utf8").trim().split("\n").map(line => line.split(" "));
const taken = new Set(readdirSync(ROOT).flatMap(name => ["/" + name, "/" + name.replace(/\.html$/, "")]).map(path => path.toLowerCase()));

test("old Google site addresses forward for good to real pages and never cover one", () => {
    const sources = rules.map(([from]) => from);
    assert.equal(new Set(sources).size, sources.length);
    for (const [from, to, code] of rules) {
        assert.equal(code, "301", from);
        assert.ok(!taken.has(from.toLowerCase()), `${from} is a real page`);
        const [path, id] = decodeURIComponent(to).split("#");
        const file = join(ROOT, path === "/" ? "index.html" : `${path}.html`);
        assert.ok(existsSync(file), `${from} goes to a missing page`);
        assert.ok(!sources.includes(to), `${from} forwards twice`);
        if (id) assert.ok(readFileSync(file, "utf8").includes(`id="${id}"`), `${to} has no such section`);
    }
});
