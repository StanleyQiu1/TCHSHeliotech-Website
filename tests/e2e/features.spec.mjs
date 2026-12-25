import { test, expect, open, scrollTo, frames } from "./site.mjs";

async function reach(page, selector, offset = 0) {
    const y = await page.evaluate(([css, extra]) => {
        const node = document.querySelector(css);
        return node ? Math.round(node.getBoundingClientRect().top + window.scrollY + extra) : null;
    }, [selector, offset]);
    expect(y, `${selector} exists`).not.toBeNull();
    await scrollTo(page, y);
    return y;
}

test.describe("loader", () => {
    test("intro plays on first visit, then gets out of the way", async ({ page, problems }) => {
        await page.addInitScript(() => sessionStorage.setItem("hx-net", "full"));
        await page.goto("index.html", { waitUntil: "commit" });
        const intro = page.locator(".intro");
        await expect(page.locator("html")).toHaveClass(/intro-on/);
        await expect(intro).toBeVisible();
        await expect(intro).toHaveCount(0, { timeout: 25_000 });
        await expect(page.locator("html")).not.toHaveClass(/intro-on/);
        await expect(page.locator(".hx-hero")).toBeVisible();
        expect(problems).toEqual([]);
    });

    test("intro never opens with the logo half lit", async ({ page, problems }) => {
        await page.addInitScript(() => {
            sessionStorage.setItem("hx-net", "full");
            new MutationObserver(() => {
                const video = document.querySelector(".intro-video");
                if (video && document.querySelector(".intro").children.length > 1 && !window.hxOpenedAt) {
                    window.hxOpenedAt = { ended: video.ended, time: video.currentTime };
                }
            }).observe(document, { childList: true, subtree: true });
        });
        await page.goto("index.html", { waitUntil: "commit" });
        await expect(page.locator(".intro")).toHaveCount(0, { timeout: 25_000 });
        const at = await page.evaluate(() => window.hxOpenedAt);
        expect(!at || at.time < 0.1 || at.time > 1.2, JSON.stringify(at)).toBe(true);
        expect(problems).toEqual([]);
    });

    test("intro is skipped on the next page load in the same tab", async ({ page, problems }) => {
        await open(page, "index.html");
        await expect(page.locator(".intro")).toHaveCount(0);
        await expect(page.locator("html")).not.toHaveClass(/intro-on/);
        expect(problems).toEqual([]);
    });
});

test.describe("home featured reel", () => {
    test("arrow keys step the side scroller", async ({ page, problems }) => {
        await open(page, "index.html");
        await reach(page, "#featured");
        const reel = page.locator("#featured");
        await expect(reel).toHaveClass(/is-3d/);
        const now = reel.locator(".hx-reel-now");
        await expect(now).toHaveText("01");
        await reel.locator(".hx-reel-card a").first().focus();
        await page.keyboard.press("ArrowRight");
        await expect(now).toHaveText("02");
        await page.keyboard.press("ArrowRight");
        await expect(now).toHaveText("03");
        await page.keyboard.press("ArrowLeft");
        await expect(now).toHaveText("02");
        expect(problems).toEqual([]);
    });

    test("a sideways wheel moves the reel and never reaches browser back", async ({ page, problems, size }) => {
        test.skip(size === "phone", "no wheel on phones");
        await open(page, "index.html");
        await reach(page, "#featured");
        const reel = page.locator("#featured");
        await expect(reel).toHaveClass(/is-3d/);
        const box = await reel.boundingBox();
        await page.mouse.move(box.x + box.width / 2, Math.min(box.y + box.height / 2, page.viewportSize().height / 2));
        const url = page.url();
        const before = await page.evaluate(() => window.scrollY);
        for (let i = 0; i < 6; i++) await page.mouse.wheel(220, 0);
        await expect(reel.locator(".hx-reel-now")).not.toHaveText("01");
        expect(page.url()).toBe(url);
        expect(Math.abs((await page.evaluate(() => window.scrollY)) - before), "sideways wheel does not scroll the page").toBeLessThan(4);
        expect(problems).toEqual([]);
    });
});

test.describe("home results", () => {
    test("each placing shows a wreath, gold for first and silver for second", async ({ page, problems }) => {
        await open(page, "index.html");
        await reach(page, "#results");
        const rows = page.locator("#results .rs-w");
        await expect(rows).toHaveCount(4);
        const colors = await rows.evaluateAll(items => items.map(item => [item.dataset.place, getComputedStyle(item.querySelector(".rs-laurel")).color]));
        const gold = colors.filter(([place]) => place === "1").map(([, color]) => color);
        const silver = colors.filter(([place]) => place === "2").map(([, color]) => color);
        expect(gold.length).toBe(2);
        expect(silver.length).toBe(2);
        expect(new Set(gold).size).toBe(1);
        expect(gold[0]).not.toBe(silver[0]);
        expect(await page.locator("#results canvas").count()).toBe(0);
        expect(problems).toEqual([]);
    });
});

test.describe("3D vehicle tour", () => {
    test("the home model viewer loads its model", async ({ page, problems }) => {
        await open(page, "index.html");
        await reach(page, ".vehicle-story:has(#car-model)", 100);
        await expect(page.locator(".vehicle-story:has(#car-model)")).toHaveClass(/model-loaded/, { timeout: 45_000 });
        expect(await page.locator("#car-model").evaluate(node => !!node.loaded)).toBe(true);
        expect(problems).toEqual([]);
    });

    for (const [hash, id] of [["classified", "vehicle"], ["cruiser", "chassis-story"]]) {
        test(`every step of the ${hash} tour fits above a phone browser's toolbars`, async ({ page, size }) => {
            test.skip(size !== "phone");
            const bars = 112;
            await page.route(/\.glb/, route => route.abort());
            await page.route(/\/css\/pages\/cars\.css/, async route => {
                const response = await route.fetch();
                await route.fulfill({ response, body: (await response.text()).replaceAll("100svh", `(100vh - ${bars}px)`) });
            });
            await open(page, `our cars.html#${hash}`);
            const steps = page.locator(`#${id} [data-model-step]`);
            await expect(steps).toHaveCount(4);
            for (let i = 0; i < 4; i++) {
                const step = steps.nth(i);
                const y = await step.evaluate(node => {
                    const story = node.closest(".vehicle-story");
                    const middle = (Number(node.dataset.start) + Number(node.dataset.end)) / 2;
                    return Math.round(story.getBoundingClientRect().top + window.scrollY + middle * (story.offsetHeight - window.innerHeight));
                });
                await scrollTo(page, y);
                await expect(step).toHaveClass(/is-active/);
                await expect(step).toHaveCSS("transform", "none");
                const room = await step.evaluate((node, bars) => ({
                    below: window.innerHeight - bars - node.getBoundingClientRect().bottom,
                    above: node.getBoundingClientRect().top - node.closest(".vehicle-story").querySelector("model-viewer").getBoundingClientRect().bottom
                }), bars);
                expect(room.below).toBeGreaterThanOrEqual(16);
                expect(room.above).toBeGreaterThanOrEqual(0);
            }
        });
    }

    for (const [car, id] of [["classified", "car-model"], ["cruiser", "chassis-model"]]) {
        test(`picking the ${car} in the garage opens its tour and loads its model`, async ({ page, problems, size }) => {
            await open(page, "our cars.html");
            await reach(page, "#garage");
            await expect(page.locator("#garage")).toHaveClass(/is-live|is-static/, { timeout: 30_000 });
            const pick = page.locator(`.garage-pick[data-car="${car}"]`);
            if (size === "phone") await pick.tap();
            else await pick.click();
            const story = page.locator(`.vehicle-story:has(#${id})`);
            await expect(story).toBeVisible({ timeout: 15_000 });
            await expect(story).toHaveClass(/model-loaded/, { timeout: 45_000 });
            expect(await page.locator(`#${id}`).evaluate(node => !!node.loaded)).toBe(true);
            expect(problems).toEqual([]);
        });
    }
});

test.describe("our cars garage", () => {
    test("the garage boots live and draws", async ({ page, problems }) => {
        await open(page, "our cars.html");
        await reach(page, "#garage");
        const garage = page.locator("#garage");
        await expect(garage).toHaveClass(/is-live/, { timeout: 30_000 });
        await expect(garage.locator(".garage-canvas")).toBeVisible();
        expect(problems).toEqual([]);
    });
});

test.describe("team subteam folds", () => {
    test("rows fold down from a stack into a list as the page scrolls", async ({ page, problems }) => {
        await open(page, "The team.html");
        const wide = await page.evaluate(() => window.matchMedia("(min-width: 992px)").matches);
        const rows = page.locator(".tm-fold .tm-fold-row");
        await expect(rows.first()).toBeVisible();
        const list = await page.evaluate(() => {
            const node = document.querySelector(".tm-fold");
            const box = node.getBoundingClientRect();
            return { top: Math.round(box.top + window.scrollY), height: Math.round(box.height) };
        });
        const view = page.viewportSize().height;
        const shift = () => rows.nth(1).evaluate(node => {
            const matrix = new DOMMatrixReadOnly(getComputedStyle(node).transform);
            return Math.round(Math.abs(matrix.m42) + Math.abs(matrix.m12) * 100);
        });
        await scrollTo(page, Math.max(0, list.top + list.height * 0.25 - view + 10));
        const folded = await shift();
        await scrollTo(page, list.top + list.height * 1.2 - view);
        await expect.poll(shift).toBeLessThanOrEqual(1);
        if (wide) expect(folded, "second row starts tucked under the first").toBeGreaterThan(20);
        else expect(folded, "no fold below 992px").toBeLessThanOrEqual(1);
        expect(problems).toEqual([]);
    });
});

test.describe("page transition", () => {
    test("internal links cover, navigate and reveal the next page", async ({ page, problems, size }) => {
        await open(page, "index.html");
        if (size === "desktop") await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "About" }).click();
        else {
            await page.locator(".site-header .nav-toggle").click();
            await page.locator("#navigation").getByRole("link", { name: /About/ }).first().click();
        }
        await expect(page).toHaveURL(/\/about$/);
        await expect(page.locator("#page-transition")).toHaveClass(/is-revealed/);
        await frames(page, 2);
        expect(problems).toEqual([]);
    });
});

test.describe("connection check", () => {
    const guessSlow = () => Object.defineProperty(navigator, "connection", { value: { effectiveType: "3g", downlink: .4, rtt: 700, saveData: false } });

    test("a fast measured speed beats the browser's slow guess", async ({ page, size }) => {
        test.skip(size !== "phone", "one size is enough for this check");
        await page.addInitScript(guessSlow);
        await open(page, "our cars.html", { net: "" });
        await page.waitForFunction(() => performance.now() > 1800 && HXNet.probe.done);
        expect(await page.evaluate(() => HXNet.reasons.filter(reason => /link|probe/.test(reason)))).toEqual([]);
    });

    test("a slow guess still counts when nothing can be measured", async ({ page, size }) => {
        test.skip(size !== "phone", "one size is enough for this check");
        await page.addInitScript(guessSlow);
        await page.addInitScript(() => {
            const read = performance.getEntriesByType.bind(performance);
            performance.getEntriesByType = type => (type === "resource" ? [] : read(type));
        });
        await page.route(/net-probe/, () => {});
        await open(page, "our cars.html", { net: "" });
        await page.waitForFunction(() => HXNet.reasons.includes("slow-link"), null, { timeout: 8_000 });
        await expect(page.locator("html")).toHaveClass(/net-lite/);
    });
});

test("sponsors: each platinum logo opens its paragraph below both logos", async ({ page, size }) => {
    await open(page, "sponsors.html");
    await page.locator("#platinum").scrollIntoViewIfNeeded();
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    for (const [id, other] of [["demo-days", "la-auto-show"], ["la-auto-show", "demo-days"]]) {
        const logo = page.locator(`#${id} summary`);
        const text = page.locator(`#${id} .sp-entry-text`);
        await expect(text).toBeHidden();
        if (size === "phone") await logo.tap();
        else if (size === "narrow") await logo.click();
        else await logo.locator("img").hover();
        await expect(text).toBeVisible();
        await expect(page.locator(`#${other} .sp-entry-text`)).toBeHidden();
        const panel = await text.boundingBox();
        const neighbour = await page.locator(`#${other} img`).boundingBox();
        expect(panel.y).toBeGreaterThan(neighbour.y + neighbour.height);
        const middle = box => box.x + box.width / 2;
        await expect.poll(async () => Math.abs(middle(await logo.locator("img").boundingBox()) - middle(await text.boundingBox()))).toBeLessThan(4);
        await expect.poll(async () => (await page.locator(`#${other} img`).boundingBox()).height).toBeLessThan((await logo.locator("img").boundingBox()).height * .6);
        const next = await page.locator(size === "desktop" ? "#silver .sp-tier-name" : "#gold .sp-tier-name").boundingBox();
        expect(next.y).toBeGreaterThan(panel.y + panel.height);
        if (size === "desktop") expect(await height()).toBe(before);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator(".sp-about[open]")).toHaveCount(0);
    await page.mouse.move(5, 5);
    const about = page.locator("#demo-days summary");
    const press = () => size === "phone" ? about.locator("img").tap() : about.locator("img").click();
    await press();
    await expect(page.locator("#demo-days .sp-entry-text")).toBeVisible();
    await page.waitForTimeout(900);
    await press();
    await page.waitForTimeout(700);
    await expect(page.locator(".sp-about[open]")).toHaveCount(0);
    await press();
    await expect(page.locator("#demo-days .sp-entry-text")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("#demo-days summary").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#demo-days .sp-entry-text")).toBeVisible();
});
