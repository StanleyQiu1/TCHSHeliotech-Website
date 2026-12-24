import { test, expect, open, scrollTo, bottom } from "./site.mjs";

const PHOTO = /gallery\/.*shop-huddle\.webp/;

const closing = page => page.locator(".hx-prefooter-img:not([aria-hidden])").evaluate(img => ({
    drawn: img.complete && img.naturalWidth > 0,
    blank: img.currentSrc.startsWith("data:")
}));

test("a photo that fails once loads again by itself", async ({ page }) => {
    let asked = 0;
    await page.route(PHOTO, route => (++asked === 1 ? route.abort("connectionreset") : route.continue()));
    await open(page, "about.html");
    await scrollTo(page, await bottom(page));
    await expect.poll(() => closing(page), { timeout: 20_000 }).toEqual({ drawn: true, blank: false });
    expect(asked).toBe(2);
});

test("a photo that keeps failing stops after three tries and never shows a broken icon", async ({ page }) => {
    let asked = 0;
    await page.route(/images\/gallery\//, route => {
        if (PHOTO.test(route.request().url())) asked += 1;
        return route.abort("connectionreset");
    });
    await open(page, "about.html");
    await scrollTo(page, await bottom(page));
    await expect(page.locator(".pg-cover-frame .img-alt")).toHaveText(await page.locator(".pg-cover-frame img").getAttribute("alt"), { timeout: 30_000 });
    await expect.poll(() => asked, { timeout: 30_000 }).toBe(4);
    await page.waitForTimeout(9000);
    expect(asked).toBe(4);
    expect(await closing(page)).toEqual({ drawn: true, blank: true });
    expect(await page.evaluate(() => [...document.images].filter(img => img.complete && !img.naturalWidth && img.currentSrc).length)).toBe(0);
});

test("a failed photo returns when the connection does", async ({ page, context }) => {
    let down = true;
    await page.route(PHOTO, route => (down ? route.abort("internetdisconnected") : route.continue()));
    await open(page, "about.html");
    await context.setOffline(true);
    await scrollTo(page, await bottom(page));
    await expect.poll(() => closing(page), { timeout: 20_000 }).toEqual({ drawn: true, blank: true });
    down = false;
    await context.setOffline(false);
    await expect.poll(() => closing(page), { timeout: 20_000 }).toEqual({ drawn: true, blank: false });
});

test("photos load quietly before they are scrolled to, once each", async ({ page }) => {
    const asked = new Map();
    page.on("request", request => {
        if (PHOTO.test(request.url())) asked.set(request.url(), (asked.get(request.url()) || 0) + 1);
    });
    await open(page, "about.html");
    await expect.poll(() => closing(page), { timeout: 30_000 }).toEqual({ drawn: true, blank: false });
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await scrollTo(page, await bottom(page));
    await page.waitForTimeout(500);
    expect([...asked.values()]).toEqual([1]);
});

test("a slow connection only loads photos that are coming up next", async ({ page }) => {
    await open(page, "about.html", { net: "lite" });
    await page.waitForTimeout(5000);
    expect((await closing(page)).drawn).toBe(false);
});

test("a slow photo shows its blurry preview with the text, then clears it", async ({ page }) => {
    let send;
    const held = new Promise(done => { send = done; });
    await page.route(/cruiser-through-trophies/, async route => {
        await held;
        await route.continue();
    });
    await page.goto("about.html", { waitUntil: "domcontentloaded" });
    const photo = page.locator("img[src*='cruiser-through-trophies']").first();
    await expect.poll(() => photo.evaluate(img => getComputedStyle(img).backgroundImage)).toContain("data:image/svg");
    const before = await photo.boundingBox();
    await page.waitForTimeout(500);
    send();
    await expect.poll(() => photo.evaluate(img => [img.naturalWidth > 0, getComputedStyle(img).backgroundImage, img.classList.contains("is-waiting")])).toEqual([true, "none", false]);
    await expect(page.locator("img[aria-hidden='true'][src^='data:']")).toHaveCount(0);
    expect(await photo.boundingBox()).toEqual(before);
});

test("a photo that never arrives keeps its blurry preview", async ({ page }) => {
    await page.route(/images\/gallery\//, route => route.abort("connectionreset"));
    await open(page, "about.html");
    const photo = page.locator("img[style*='--lq']").first();
    await expect(page.locator(".pg-cover-frame .img-alt")).toBeAttached({ timeout: 30_000 });
    expect(await photo.evaluate(img => getComputedStyle(img).backgroundImage)).toContain("data:image/svg");
});
