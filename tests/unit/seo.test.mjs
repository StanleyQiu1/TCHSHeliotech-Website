import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const HTML = readdirSync(ROOT).filter(file => file.endsWith(".html"));
const read = (root, file) => readFileSync(join(root, file), "utf8");
const data = root => JSON.parse(read(root, "index.html").match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test("structured data only states facts the pages show", () => {
    const text = HTML.map(file => read(ROOT, file).replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ")).join(" ").replace(/\s+/g, " ").replace(/&#39;|’/g, "'");
    const [team, site] = data(ROOT)["@graph"];
    const school = team.parentOrganization;
    for (const fact of [team.name, team.alternateName, team.foundingDate, team.email, team.description, school.name, school.address.streetAddress, school.address.addressLocality, school.address.addressRegion]) assert.ok(text.includes(fact), `not on the site: ${fact}`);
    for (const item of team.subjectOf) {
        assert.ok(text.includes(item.headline || item.name), `not on the site: ${item.headline || item.name}`);
        assert.ok(read(ROOT, "media.html").includes(`href="${item.url}"`), `not linked from Media: ${item.url}`);
    }
    assert.deepEqual(team.address, school.address);
    for (const award of team.award) {
        const [, year, division, place] = award.match(/^Solar Car Challenge (\d{4}), (.+), (\w+ place)$/);
        assert.match(text, new RegExp(`${division} ${place} ${year}`, "i"));
    }
    assert.equal(site.publisher["@id"], team["@id"]);
});

test("the domain command fills every address, can be rerun, and refuses stand-ins", () => {
    const dir = mkdtempSync(join(tmpdir(), "seo-"));
    try {
        mkdirSync(join(dir, "tools"));
        copyFileSync(join(ROOT, "tools/domain.mjs"), join(dir, "tools/domain.mjs"));
        for (const file of HTML) copyFileSync(join(ROOT, file), join(dir, file));
        const run = domain => spawnSync("node", [join(dir, "tools/domain.mjs"), domain], { encoding: "utf8" }).status;
        for (const bad of ["", "team.com", "http://team.com", "https://tchsheliotech.pages.dev", "https://example.com", "https://team.com/about"]) assert.equal(run(bad), 1, bad);
        assert.equal(run("https://first.test"), 0);
        assert.equal(run("https://www.second.test"), 0);
        const pages = HTML.filter(file => file !== "404.html" && file !== "Support us.html");
        for (const file of pages) {
            const html = read(dir, file);
            const page = `https://www.second.test/${file === "index.html" ? "" : encodeURI(file.slice(0, -5))}`;
            assert.deepEqual([...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [page]);
            assert.deepEqual([...html.matchAll(/property="og:url" content="([^"]+)"/g)].map(m => m[1]), [page]);
            assert.equal(html.match(/content="https:\/\/www\.second\.test\/images\//g).length, 2);
            assert.doesNotMatch(html, /first\.test|pages\.dev/);
            assert.ok(read(dir, "sitemap.xml").includes(`<loc>${page}</loc>`));
        }
        assert.equal(read(dir, "sitemap.xml").match(/<loc>/g).length, pages.length);
        assert.match(read(dir, "robots.txt"), /^Sitemap: https:\/\/www\.second\.test\/sitemap\.xml$/m);
        const [team] = data(dir)["@graph"];
        assert.deepEqual([team["@id"], team.url, team.logo], ["https://www.second.test/#organization", "https://www.second.test/", "https://www.second.test/images/favicon-192.png"]);
        assert.deepEqual(team.subjectOf.map(item => item.url), data(ROOT)["@graph"][0].subjectOf.map(item => item.url));
        assert.deepEqual(team.sameAs, ["https://www.instagram.com/tchs.helio.tech/"]);
    } finally {
        rmSync(dir, { recursive: true });
    }
});
