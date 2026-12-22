import { test, expect, PAGES, open, scrollThrough, scrollTo, bottom } from "./site.mjs";

const MENU = ["about.html", "our cars.html", "Technical.html", "The team.html", "media.html", "contact.html", "sponsors.html"];

for (const { file, slug } of PAGES) {
    test.describe(slug, () => {
        test("loads clean and passes the page rules after a full scroll", async ({ page, problems }) => {
            await open(page, file);
            await expect(page.locator("main#main")).toBeVisible();
            await expect(page).toHaveTitle(/HelioTech/i);
            await scrollThrough(page);
            const report = await page.evaluate(() => {
                const out = { overflow: document.documentElement.scrollWidth - window.innerWidth, broken: [], missingAlt: [], emdash: [], lexendBody: [] };
                for (const image of document.querySelectorAll("img")) {
                    const src = image.currentSrc || image.getAttribute("src");
                    if (!image.hasAttribute("alt")) out.missingAlt.push(src);
                    if (image.complete && src && image.naturalWidth === 0) out.broken.push(src);
                }
                const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                const seen = new Set();
                let node;
                while ((node = walker.nextNode())) {
                    const text = node.textContent.trim();
                    const parent = node.parentElement;
                    if (!text || !parent || seen.has(parent) || parent.closest("script, style, .visually-hidden")) continue;
                    seen.add(parent);
                    if (text.includes("—")) out.emdash.push(text.slice(0, 60));
                    const words = parent.textContent.trim().split(/\s+/).length;
                    if (getComputedStyle(parent).fontFamily.includes("Lexend") && words > 9 && !parent.closest("nav, .site-header, .site-footer")) out.lexendBody.push(text.slice(0, 60));
                }
                return out;
            });
            expect(report.overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
            expect(report.broken, "broken images").toEqual([]);
            expect(report.missingAlt, "images without alt").toEqual([]);
            expect(report.emdash, "em dashes in copy").toEqual([]);
            expect(report.lexendBody, "body copy set in Lexend").toEqual([]);
            expect(problems).toEqual([]);
        });

        test("navigation shows the pages, and the menu opens and closes on Escape", async ({ page, problems }) => {
            await open(page, file);
            const toggle = page.locator(".site-header .nav-toggle");
            const header = page.locator(".site-header");
            if (!(await toggle.isVisible())) {
                const bar = page.getByRole("navigation", { name: "Primary" });
                for (const name of ["About", "Our Cars", "Technical", "Team", "Media"]) await expect(bar.getByRole("link", { name })).toBeVisible();
                await expect(header.getByRole("link", { name: "Contact us" })).toBeVisible();
                expect(problems).toEqual([]);
                return;
            }
            await expect(toggle).toHaveAttribute("aria-expanded", "false");
            await toggle.click();
            await expect(header).toHaveClass(/menu-open/);
            await expect(toggle).toHaveAttribute("aria-expanded", "true");
            const links = page.locator("#navigation a");
            await expect(links.first()).toBeVisible();
            const hrefs = await links.evaluateAll(nodes => nodes.map(node => decodeURIComponent(node.getAttribute("href") || "")));
            for (const target of MENU) expect(hrefs.some(href => href.split("#")[0] === target.replace(".html", "")), `menu links to ${target}`).toBe(true);
            await page.keyboard.press("Escape");
            await expect(header).not.toHaveClass(/menu-open/);
            await expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(problems).toEqual([]);
        });

        test("reveal footer sits still under the page and ends fully in view", async ({ page, problems }) => {
            await open(page, file);
            const footer = page.locator(".site-footer");
            await expect(footer.locator(".footer-wordmark")).toHaveCount(1);
            const max = await bottom(page);
            await scrollTo(page, max - 200);
            const before = await footer.boundingBox();
            await scrollTo(page, max);
            const after = await footer.boundingBox();
            const view = page.viewportSize();
            const mode = await page.evaluate(() => ({
                reveal: document.documentElement.classList.contains("has-footer-reveal"),
                position: getComputedStyle(document.querySelector(".site-footer")).position
            }));
            expect(["fixed", "sticky"], "footer is pinned, not scrolled").toContain(mode.position);
            expect(Math.abs(after.y + Math.min(after.height, view.height) - view.height), "footer ends at the bottom of the window").toBeLessThanOrEqual(2);
            if (mode.reveal) expect(Math.abs(after.y - before.y), "fixed footer does not move while the page slides off it").toBeLessThanOrEqual(2);
            expect(problems).toEqual([]);
        });
    });
}

test("every local link and asset reference resolves", async ({ page, request }, info) => {
    test.skip(info.project.name !== "chromium-desktop", "checked once");
    const targets = new Set();
    for (const { file } of PAGES) {
        await open(page, file);
        const found = await page.evaluate(() => {
            const out = [];
            for (const node of document.querySelectorAll("a[href], img[src], source[src], link[href], script[src], [data-model-src]")) {
                const raw = node.getAttribute("href") || node.getAttribute("src") || node.getAttribute("data-model-src");
                if (!raw || /^(mailto:|tel:|#|javascript:|data:)/.test(raw)) continue;
                const url = new URL(raw, location.href);
                if (url.origin === location.origin) out.push(url.origin + url.pathname);
            }
            for (const node of document.querySelectorAll("img[srcset], source[srcset]")) {
                for (const part of node.getAttribute("srcset").split(",")) {
                    const url = new URL(part.trim().split(/\s+/)[0], location.href);
                    if (url.origin === location.origin) out.push(url.origin + url.pathname);
                }
            }
            return out;
        });
        found.forEach(url => targets.add(url));
    }
    const missing = [];
    for (const url of targets) {
        const response = await request.head(url);
        if (response.status() >= 400) missing.push(`${response.status()} ${url}`);
    }
    expect(missing).toEqual([]);
});
