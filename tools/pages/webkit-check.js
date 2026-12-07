const fs = require("fs");
const path = require("path");

let pw;
try {
    pw = require("playwright");
} catch (error) {
    pw = require("@playwright/test");
}

const base = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "") + "/";
const engine = pw[process.env.BROWSER || "webkit"];
const outDir = path.resolve("webkit-shots");
const pages = [
    "index.html",
    "about.html",
    "The team.html",
    "our cars.html",
    "Technical.html",
    "media.html",
    "sponsors.html",
    "Support us.html",
    "contact.html"
];
const sizes = [
    ["desktop", { width: 1440, height: 900 }],
    ["phone", { width: 390, height: 844 }]
];
const slug = file => file.replace(/\.html$/, "").replace(/\s+/g, "-").toLowerCase();

const checkPage = async (browser, file, name, viewport) => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    await context.route(/formspree\.io/, route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message.slice(0, 160)));
    await page.goto(base + encodeURI(file), { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(outDir, `${slug(file)}-${name}-top.png`) });
    await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach(img => { img.loading = "eager"; }));
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    let shot = 0;
    for (let y = 0; y < height; y += Math.round(viewport.height * 0.6)) {
        await page.evaluate(top => window.scrollTo(0, top), y);
        await page.waitForTimeout(250);
        if (y % (viewport.height * 3) < viewport.height * 0.6 && shot < 12) {
            await page.screenshot({ path: path.join(outDir, `${slug(file)}-${name}-${String(shot).padStart(2, "0")}.png`) });
            shot += 1;
        }
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(outDir, `${slug(file)}-${name}-bottom.png`) });
    const result = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        broken: [...document.images]
            .filter(img => img.getAttribute("src") && img.complete && img.naturalWidth === 0)
            .map(img => img.currentSrc || img.getAttribute("src"))
    }));
    await context.close();
    return { errors, ...result };
};

(async () => {
    fs.mkdirSync(outDir, { recursive: true });
    const browser = await engine.launch();
    let failed = 0;
    for (const file of pages) {
        const problems = [];
        for (const [name, viewport] of sizes) {
            try {
                const r = await checkPage(browser, file, name, viewport);
                if (r.errors.length) problems.push(`${name} page errors: ${r.errors.slice(0, 3).join(" | ")}`);
                if (r.broken.length) problems.push(`${name} broken images: ${r.broken.slice(0, 5).join(", ")}`);
                if (r.overflow > 0) problems.push(`${name} horizontal overflow: ${r.overflow}px`);
            } catch (error) {
                problems.push(`${name} load failed: ${error.message.split("\n")[0]}`);
            }
        }
        if (problems.length) failed += 1;
        console.log(`${problems.length ? "FAIL" : "PASS"}  ${file}`);
        problems.forEach(line => console.log(`      ${line}`));
    }
    await browser.close();
    console.log(`\n${pages.length - failed}/${pages.length} pages passed in ${process.env.BROWSER || "webkit"}. Screenshots: ${outDir}`);
    process.exit(failed ? 1 : 0);
})();
