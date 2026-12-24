import { test, expect, open, scrollTo, bottom } from "./site.mjs";

const PHOTO = /gallery\/.*shop-huddle\.webp/;

const closing = page => page.locator(".hx-prefooter-img").evaluate(img => ({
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
