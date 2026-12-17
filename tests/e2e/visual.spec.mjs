import { test, expect, PAGES, open, scrollTo, stops } from "./site.mjs";

const LIVE = "canvas, video, model-viewer, iframe";

for (const { file, slug } of PAGES) {
    test(`${slug} looks the same as its baseline`, async ({ page, problems }) => {
        test.slow();
        await open(page, file);
        const points = await stops(page);
        const mask = [page.locator(LIVE)];
        for (const [index, y] of points.entries()) {
            await scrollTo(page, y);
            await expect.soft(page, `${slug} at ${y}px`).toHaveScreenshot(`${slug}-${String(index).padStart(2, "0")}.png`, { mask, timeout: 20_000 });
        }
        expect(problems).toEqual([]);
    });
}
