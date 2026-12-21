import { test, expect, open } from "./site.mjs";

const LANDINGS = [
    { file: "index.html", slug: "home" },
    { file: "about.html", slug: "about" }
];

const flick = () => {
    const events = [];
    const step = 1000 / 120;
    for (let t = 0; t < 200; t += step) events.push([t, (2 + 43 * (t / 200)) * (1 + .15 * Math.sin(t * 1.7))]);
    for (let t = 200; ; t += step) {
        const delta = 45 * Math.exp(-(t - 200) / 400);
        if (delta < .5) break;
        events.push([t, delta]);
    }
    return events;
};

const VARIANTS = ["1", "2", "3"];

for (const { file, slug } of LANDINGS) for (const variant of VARIANTS) {
    test(`${slug}, scroll ${variant}: a trackpad flick eases into the reveal footer`, async ({ page, size }) => {
        test.skip(size !== "desktop", "the reveal footer is checked at 1440x900");
        await open(page, `${file}?scroll=${variant}`);
        const setup = await page.evaluate(() => ({
            reveal: document.documentElement.classList.contains("has-footer-reveal"),
            position: getComputedStyle(document.querySelector(".site-footer")).position,
            smooth: !!(window.HX && HX.lenis)
        }));
        expect(setup.reveal, "reveal footer is on at 1440x900").toBe(true);
        expect(setup.position, "footer is fixed under the page").toBe("fixed");
        expect(setup.smooth, "smooth scrolling is running").toBe(true);

        const toRoom = room => page.evaluate(gap => HX.lenis.scrollTo(document.documentElement.scrollHeight - innerHeight - gap, { immediate: true, force: true }), room);
        await toRoom(1900);
        await page.mouse.move(720, 450);
        await page.mouse.wheel(0, 40);
        await page.waitForTimeout(1500);
        await toRoom(1500);
        await page.waitForTimeout(800);

        const run = await page.evaluate(events => new Promise(done => {
            const target = document.elementFromPoint(720, 450) || document.body;
            const frames = [];
            const last = events[events.length - 1][0];
            let i = 0;
            let start = 0;
            const tick = now => {
                if (!start) start = now;
                const t = now - start;
                while (i < events.length && events[i][0] <= t) {
                    const event = new WheelEvent("wheel", { deltaY: events[i][1], deltaMode: 0, bubbles: true, cancelable: true, clientX: 720, clientY: 450 });
                    Object.defineProperty(event, "timeStamp", { value: start + events[i][0] });
                    target.dispatchEvent(event);
                    i++;
                }
                frames.push([t, scrollY]);
                if (t < last + 4000) requestAnimationFrame(tick);
                else done({ frames, limit: document.documentElement.scrollHeight - innerHeight });
            };
            requestAnimationFrame(tick);
        }), flick());

        const { frames, limit } = run;
        const end = frames[frames.length - 1][1];
        expect(end, "flick reaches the bottom").toBeGreaterThanOrEqual(limit - 1);
        const at = t => {
            const j = frames.findIndex(f => f[0] >= t);
            if (j <= 0) return frames[Math.max(j, 0)][1];
            const [t0, y0] = frames[j - 1];
            const [t1, y1] = frames[j];
            return y0 + (y1 - y0) * (t - t0) / (t1 - t0);
        };
        const leg = frames.findIndex(f => f[1] >= limit - 600);
        const near = frames.findIndex(f => f[1] >= limit - 60);
        const rest = frames.findIndex((f, i) => frames.slice(i).every(g => Math.abs(g[1] - end) < 1));
        const approach = frames[rest][0] - frames[leg][0];
        const slice = 50;
        const speed = [];
        for (let t = frames[leg][0]; t + slice <= frames[rest][0]; t += slice) speed.push((at(t + slice) - at(t)) / slice * 1000);
        const arrival = (at(frames[near][0]) - at(frames[near][0] - slice)) / slice * 1000;
        const peak = Math.max(...speed);
        let drop = 0;
        for (let i = 1; i < speed.length; i++) drop = Math.max(drop, (speed[i - 1] - speed[i]) / peak);
        expect(approach, "last 600px into the footer takes a soft, live-like time").toBeGreaterThanOrEqual(1200);
        expect(approach, "last 600px into the footer does not drag on").toBeLessThanOrEqual(4000);
        expect(arrival, "speed 60px before the bottom is gentle (px/s)").toBeLessThanOrEqual(600);
        expect(drop, "no sudden check: largest 50ms speed drop as a share of peak").toBeLessThanOrEqual(.6);
    });
}
