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

        test("keyboard reaches the skip link first and every stop shows focus", async ({ page, size, browserName }) => {
            test.skip(size === "phone", "no hardware keyboard on the phone size");
            const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
            await open(page, file);
            await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
            await page.keyboard.press(tab);
            const first = await page.evaluate(() => {
                const el = document.activeElement;
                const box = el.getBoundingClientRect();
                return { cls: el.className, href: el.getAttribute("href"), inView: box.width > 1 && box.height > 1 && box.top >= 0 && box.bottom <= innerHeight };
            });
            expect(first.cls, "first tab stop").toContain("skip-link");
            expect(first.inView, "skip link shows when focused").toBe(true);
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
    });
}
