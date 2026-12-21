const { chromium, webkit } = require("playwright");
const engine = process.env.BROWSER === "webkit" ? webkit : chromium;
const base = process.argv[2];

const scrollTo = (page, y) => page.evaluate(v => (window.HX && HX.lenis ? HX.lenis.scrollTo(v, { immediate: true }) : scrollTo(0, v)), y);

(async () => {
    const browser = await engine.launch();
    let failed = 0;
    const expect = (name, ok, detail) => {
        if (!ok) failed = 1;
        console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
    };
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
        const page = await browser.newPage({ viewport: vp });
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.route(/cdn\.|jspm|gstatic/, route => route.abort());

        await page.goto(`${base}/index.html`, { waitUntil: "load" });
        await page.waitForTimeout(4500);
        const rs = await page.evaluate(() => document.querySelectorAll("#results .rs-w").length);
        expect(`${vp.width} results has 4 placings`, rs === 4, rs);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(`${vp.width} results no horizontal overflow`, overflow <= 0, overflow);

        await page.goto(`${base}/media.html`, { waitUntil: "load" });
        await page.waitForTimeout(1500);
        const fly = await page.evaluate(() => {
            const s = document.querySelector(".md-fly");
            return { top: s.getBoundingClientRect().top + scrollY, height: s.offsetHeight, photos: s.querySelectorAll(".md-fly-photo").length };
        });
        expect(`${vp.width} media has fly-by photos`, fly.photos >= 8, fly);
        const textInside = await page.evaluate(() => [...document.querySelector(".md-fly").querySelectorAll("*")].filter(el => el.childElementCount === 0 && el.textContent.trim() && !el.closest(".visually-hidden")).length);
        expect(`${vp.width} media section shows no text besides the title`, textInside === 0, textInside);
        let maxVisible = 0;
        let minVisible = 99;
        for (let q = 0; q <= 1.001; q += 0.05) {
            await scrollTo(page, fly.top + (fly.height - vp.height) * q);
            await page.waitForTimeout(250);
            const visible = await page.evaluate(() => [...document.querySelectorAll(".md-fly-photo")].filter(photo => {
                const r = photo.getBoundingClientRect();
                return r.bottom > 0 && r.top < innerHeight;
            }).length);
            maxVisible = Math.max(maxVisible, visible);
            minVisible = Math.min(minVisible, visible);
        }
        expect(`${vp.width} media photos pass through (min ${minVisible}, max ${maxVisible} on screen)`, minVisible >= 2 && maxVisible <= 7, { minVisible, maxVisible });
        const titleCentered = await page.evaluate(() => {
            const r = document.querySelector(".md-fly-title").getBoundingClientRect();
            return Math.abs(r.left + r.width / 2 - innerWidth / 2) < 2;
        });
        expect(`${vp.width} media title centered`, titleCentered, {});
        expect(`${vp.width} no page errors`, errors.length === 0, errors);
        await page.close();
    }
    await browser.close();
    process.exit(failed);
})();
