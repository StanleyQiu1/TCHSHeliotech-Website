import { test, expect, open } from "./site.mjs";

test("the first mouse click on Send is not lost when the last field's error appears", async ({ page, size }) => {
    test.skip(size === "phone", "touch taps do not blur before the click");
    await open(page, "contact");
    await page.route("https://formspree.io/**", route => route.abort());
    const form = page.locator("[data-ct-form]");
    await form.locator("#name").fill("A");
    await form.locator("#email").fill("a@b.co");
    await form.locator("#message-field").fill("   ");
    const send = form.locator(".ct-submit");
    await send.scrollIntoViewIfNeeded();
    const box = await send.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(form.locator(".ct-status")).toHaveText(/needs? attention/);
});
