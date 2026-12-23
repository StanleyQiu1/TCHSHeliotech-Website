import { test, expect, open } from "./site.mjs";

test("a wrong address returns a real 404 with working styles, images and links", async ({ page, request, problems }) => {
    const response = await page.request.get("no/such/page");
    expect(response.status()).toBe(404);
    await open(page, "no/such/page");
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page.locator(".brand-logo")).toHaveJSProperty("naturalWidth", 404);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const links = await page.locator("a[href^='/']").evaluateAll(nodes => [...new Set(nodes.map(node => node.href))]);
    for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
    expect(problems.filter(line => !/no\/such\/page|status of 404/.test(line))).toEqual([]);
});
