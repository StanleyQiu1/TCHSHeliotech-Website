import { test, expect, PAGES, open, frames } from "./site.mjs";

for (const { file, slug } of PAGES) {
    test.describe(`${slug} accessibility`, () => {
        test("one h1, landmarks, heading order and names for every control", async ({ page }) => {
            await open(page, file);
            const report = await page.evaluate(() => {
                const shown = el => {
                    const style = getComputedStyle(el);
                    return style.display !== "none" && style.visibility !== "hidden" && !el.closest("[aria-hidden='true'], [hidden], [inert]");
                };
                const nameOf = el => {
                    const labelled = el.getAttribute("aria-labelledby");
                    const fromIds = labelled ? labelled.split(/\s+/).map(id => document.getElementById(id)?.textContent || "").join(" ") : "";
                    const image = el.querySelector("img[alt]");
                    return (el.getAttribute("aria-label") || fromIds || el.textContent || el.getAttribute("title") || (image && image.alt) || "").trim();
                };
                const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(shown);
                const skips = [];
                let last = 0;
                for (const heading of headings) {
                    const level = Number(heading.tagName[1]);
                    if (last && level > last + 1) skips.push(`h${last} to h${level}: ${heading.textContent.trim().slice(0, 40)}`);
                    last = level;
                }
                const navs = [...document.querySelectorAll("nav")].filter(shown);
                const navNames = navs.map(nameOf);
                const unnamed = [...document.querySelectorAll("a[href], button, [role='button'], summary")].filter(shown).filter(el => !nameOf(el)).map(el => el.outerHTML.slice(0, 80));
                const unlabelled = [...document.querySelectorAll("input:not([type='hidden']), select, textarea")].filter(shown).filter(el => !(el.labels && el.labels.length) && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")).map(el => el.name || el.id);
                const ids = {};
                document.querySelectorAll("[id]").forEach(el => { ids[el.id] = (ids[el.id] || 0) + 1; });
                return {
                    lang: document.documentElement.lang,
                    h1: headings.filter(h => h.tagName === "H1").length,
                    firstHeading: headings[0] ? headings[0].tagName : "",
                    skips,
                    main: document.querySelectorAll("main").length,
                    header: document.querySelectorAll("body > header, body > .site-header, header.site-header").length,
                    footer: document.querySelectorAll("footer").length,
                    navNames,
                    unnamed,
                    unlabelled,
                    duplicateIds: Object.keys(ids).filter(id => ids[id] > 1)
                };
            });
            expect(report.lang, "html lang").toBe("en");
            expect(report.h1, "visible h1 count").toBe(1);
            expect(report.firstHeading, "first heading").toBe("H1");
            expect(report.skips, "skipped heading levels").toEqual([]);
            expect(report.main, "main landmarks").toBe(1);
            expect(report.header, "site header").toBeGreaterThanOrEqual(1);
            expect(report.footer, "footer").toBeGreaterThanOrEqual(1);
            expect(new Set(report.navNames).size, `nav labels ${report.navNames.join(" | ")}`).toBe(report.navNames.length);
            expect(report.unnamed, "controls without a name").toEqual([]);
            expect(report.unlabelled, "fields without a label").toEqual([]);
            expect(report.duplicateIds, "duplicate ids").toEqual([]);
        });

        test("every keyboard stop shows focus", async ({ page, size, browserName }) => {
            test.skip(size === "phone", "no hardware keyboard on the phone size");
            const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
            await open(page, file);
            await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
            const missing = [];
            for (let stop = 0; stop < 30; stop++) {
                await page.keyboard.press(tab);
                const state = await page.evaluate(() => {
                    const el = document.activeElement;
                    if (!el || el === document.body) return null;
                    const props = ["outlineStyle", "outlineWidth", "outlineColor", "boxShadow", "borderTopColor", "borderBottomColor", "backgroundColor", "color", "textDecorationLine", "opacity"];
                    const look = () => [el, el.parentElement].flatMap(node => [null, "::before", "::after"].map(pseudo => {
                        const style = getComputedStyle(node, pseudo);
                        return props.map(prop => style[prop]).join("|");
                    })).join("/");
                    const focused = look();
                    el.blur();
                    const resting = look();
                    el.focus();
                    return { ok: focused !== resting, what: el.outerHTML.slice(0, 80) };
                });
                if (!state) break;
                if (!state.ok) missing.push(state.what);
            }
            expect(missing, "focused elements without a visible focus ring").toEqual([]);
        });

        test("reduced motion: content shows at once and nothing travels", async ({ browser, size }) => {
            test.skip(size !== "desktop", "one size is enough for this check");
            const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
            const page = await context.newPage();
            await open(page, file);
            await frames(page, 4);
            const report = await page.evaluate(() => ({
                hidden: document.querySelectorAll(".rv, .pg-title.is-armed").length,
                moving: document.getAnimations().filter(a => {
                    const frames = a.effect && a.effect.getKeyframes ? a.effect.getKeyframes() : [];
                    return a.playState === "running" && frames.some(f => f.transform || f.translate);
                }).length
            }));
            expect(report.hidden, "elements waiting on a reveal").toBe(0);
            expect(report.moving, "running movement animations").toBe(0);
            await context.close();
        });

        test("with images blocked the headings still read", async ({ browser, size }) => {
            test.skip(size !== "desktop", "one size is enough for this check");
            const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
            await context.route(/\.(svg|png|jpe?g|webp|avif|gif)(\?|$)/, route => route.request().resourceType() === "image" ? route.abort() : route.continue());
            const page = await context.newPage();
            await open(page, file);
            await page.waitForFunction(() => document.documentElement.classList.contains("no-img") || !document.querySelector(".et"));
            const unreadable = await page.evaluate(() => [...document.querySelectorAll(".et")].filter(el => {
                if (el.closest("[aria-hidden='true']") || !el.getClientRects().length) return false;
                const text = el.querySelector(".visually-hidden") || el;
                const box = text.getBoundingClientRect();
                return !el.textContent.trim() || box.width < 2 || box.height < 2;
            }).map(el => el.outerHTML.slice(0, 80)));
            expect(unreadable, "headings that vanish without images").toEqual([]);
            await context.close();
        });

        test("without JavaScript the page is uncovered and every story reads", async ({ browser, size }) => {
            test.skip(size === "narrow", "desktop and phone cover this");
            test.skip(slug === "support", "this page only redirects to sponsors");
            const context = await browser.newContext({ javaScriptEnabled: false, viewport: size === "phone" ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
            const page = await context.newPage();
            await page.goto(encodeURI(file));
            expect(await page.locator("#page-transition").evaluateAll(nodes => nodes.filter(n => getComputedStyle(n).display !== "none").length), "loading cover").toBe(0);
            const hidden = await page.locator(".model-story, .ab-panel-desc").evaluateAll(nodes => nodes.filter(n => getComputedStyle(n).opacity !== "1" || !n.getBoundingClientRect().height).length);
            expect(hidden, "hidden story text").toBe(0);
            await context.close();
        });

        test("when scripts fail to load the page still reads and its links work", async ({ browser, size }) => {
            test.skip(size !== "phone", "the phone menu is the part that needs a script");
            test.skip(slug === "support", "this page only redirects to sponsors");
            const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
            await context.route(/\.js(\?|$)/, route => route.abort());
            const page = await context.newPage();
            await page.goto(encodeURI(file));
            await expect(page.locator(".navbar-links a").first()).toBeVisible();
            await expect(page.locator(".nav-toggle")).toBeHidden();
            await expect.poll(() => page.locator(".model-story, .ab-panel-desc, #page-transition").evaluateAll(nodes => nodes.filter(n => n.id ? getComputedStyle(n).display !== "none" : getComputedStyle(n).opacity !== "1").length)).toBe(0);
            await context.close();
        });

        for (const width of [320, 820]) test(`at ${width}px no card text spills out of its box`, async ({ browser, size }) => {
            test.skip(size !== "phone", "one project per engine is enough for this check");
            const context = await browser.newContext({ viewport: { width, height: 800 } });
            const page = await context.newPage();
            await open(page, file);
            await page.evaluate(() => document.fonts.ready);
            const spills = await page.evaluate(() => [...document.querySelectorAll(".ab-panel, .ab-facts div, .sp-go, .cars-car-head")].flatMap(box => {
                const edge = box.getBoundingClientRect();
                const clips = getComputedStyle(box).overflowY !== "visible";
                return [...box.querySelectorAll("h2, h3, p, dt, dd")].filter(el => {
                    if (getComputedStyle(el).opacity === "0") return false;
                    const range = document.createRange();
                    range.selectNodeContents(el);
                    const text = range.getBoundingClientRect();
                    return text.width > 1 && (text.right > edge.right + 1 || (clips && text.top < edge.top - 1));
                }).map(el => el.textContent.trim().slice(0, 30));
            }));
            expect(spills, "text outside its box").toEqual([]);
            await context.close();
        });

        test("keyboard focus in the footer is not behind the page", async ({ page, size, browserName }) => {
            test.skip(size === "phone", "no hardware keyboard on the phone size");
            await open(page, file);
            await page.locator(".site-footer a").first().evaluate(el => el.focus({ preventScroll: true }));
            await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
            await expect.poll(() => page.evaluate(() => {
                const el = document.activeElement;
                const box = el.getBoundingClientRect();
                const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
                return Boolean(hit && (el === hit || el.contains(hit)));
            })).toBe(true);
        });
    });
}

test("a script that never answers cannot hold the intro over the home page", async ({ page, size }) => {
    test.skip(size !== "phone", "one size is enough for this check");
    await page.route(/gsap/, () => {});
    await page.goto("index.html", { waitUntil: "commit" });
    await expect(page.locator("html")).toHaveClass(/intro-on/);
    await expect(page.locator("html")).not.toHaveClass(/intro-on/, { timeout: 7_000 });
    await expect(page.locator("h1").first()).toBeVisible();
});

test("the car write-ups come back when the car picker script fails", async ({ page, size }) => {
    test.skip(size !== "phone", "one size is enough for this check");
    await page.route(/js\/garage\.js/, route => route.abort());
    await open(page, "our cars.html");
    await expect(page.locator("html")).not.toHaveClass(/garage-gate/);
    await expect(page.locator("[data-garage-walk].vehicle-story").first()).toBeVisible();
});

test("a message that cannot be sent says so on the contact page", async ({ page, size }) => {
    test.skip(size !== "desktop", "one size is enough for this check");
    await page.route(url => url.hostname !== "localhost", route => route.abort());
    await open(page, "contact.html");
    await page.locator("form [name='name']").fill("Test visitor");
    await page.locator("form [name='email']").fill("visitor@example.com");
    await page.locator("form [name='message']").fill("Checking the form.");
    await page.locator(".ct-submit").click();
    await expect(page.locator("form")).toContainText("Your message did not send.");
    await expect(page).toHaveURL(/contact/);
});

test("a script that never answers leaves the page links in reach", async ({ page, size }) => {
    test.skip(size !== "phone", "one size is enough for this check");
    await page.route(/gsap/, () => {});
    await page.goto("about.html", { waitUntil: "commit" });
    await expect(page.locator(".navbar-links a").first()).toBeVisible({ timeout: 14_000 });
});

for (const file of ["index.html", "about.html", "our cars.html", "The team.html"]) {
    test(`${file} still shows when the connection check never answers`, async ({ page, size }) => {
        test.skip(size !== "phone", "one size is enough for this check");
        await page.route(/js\/net\.js/, () => {});
        await page.goto(encodeURI(file), { waitUntil: "commit" });
        await expect(page.locator("h1").first()).toBeVisible({ timeout: 6_000 });
        await expect(page.locator(".navbar-links a").first()).toBeVisible({ timeout: 14_000 });
    });
}
