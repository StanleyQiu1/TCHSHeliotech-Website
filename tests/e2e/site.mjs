import { test as base, expect } from "@playwright/test";

export const PAGES = [
    { file: "index.html", slug: "home" },
    { file: "about.html", slug: "about" },
    { file: "The team.html", slug: "team" },
    { file: "our cars.html", slug: "cars" },
    { file: "Technical.html", slug: "technical" },
    { file: "media.html", slug: "media" },
    { file: "sponsors.html", slug: "sponsors" },
    { file: "Support us.html", slug: "support" },
    { file: "contact.html", slug: "contact" }
];

const BENIGN = /^ResizeObserver loop/;
const CANCELLED_BY_LEAVING = /^\/localhost:\d+\/.* due to access control checks\.$/;
const IGNORED_FAILURES = /ERR_ABORTED|NS_BINDING_ABORTED|cancelled|Load request cancelled|interrupted|The operation was aborted/i;

export const test = base.extend({
    problems: async ({ page }, use) => {
        const list = [];
        page.on("pageerror", error => {
            if (!BENIGN.test(error.message) && !CANCELLED_BY_LEAVING.test(error.message)) list.push(`pageerror: ${error.message}`);
        });
        page.on("console", message => {
            if (message.type() === "error") list.push(`console: ${message.text()}`);
        });
        page.on("response", response => {
            if (response.status() >= 400) list.push(`http ${response.status()}: ${response.url()}`);
        });
        page.on("requestfailed", request => {
            const reason = request.failure()?.errorText || "";
            if (!IGNORED_FAILURES.test(reason)) list.push(`failed: ${request.url()} ${reason}`);
        });
        await use(list);
    },
    size: async ({}, use, info) => {
        await use(info.project.metadata.size);
    }
});

export { expect };

export async function open(page, file, { intro = false, net = "full" } = {}) {
    await page.addInitScript(({ intro, net }) => {
        try {
            if (!intro) sessionStorage.setItem("hx-intro", "1");
            if (net) sessionStorage.setItem("hx-net", net);
        } catch {}
    }, { intro, net });
    await page.goto(encodeURI(file), { waitUntil: "load" });
    await page.waitForFunction(() => {
        const cover = document.getElementById("page-transition");
        return !cover || cover.classList.contains("is-revealed") || getComputedStyle(cover).display === "none";
    });
    await frames(page, 2);
}

export function frames(page, count = 2) {
    return page.evaluate(n => new Promise(done => {
        const step = () => (n-- <= 0 ? done() : requestAnimationFrame(step));
        step();
    }), count);
}

export async function scrollTo(page, y) {
    await page.evaluate(target => {
        const hx = window.HX;
        if (hx && hx.lenis) hx.lenis.scrollTo(target, { immediate: true, force: true });
        else window.scrollTo(0, target);
    }, y);
    await page.waitForFunction(target => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        return Math.abs(window.scrollY - Math.min(target, max)) < 2;
    }, y);
    await frames(page, 3);
}

export async function scrollThrough(page) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const step = Math.round(page.viewportSize().height * 0.6);
    for (let y = 0; y <= height; y += step) await scrollTo(page, y);
    await scrollTo(page, height);
}

export async function bottom(page) {
    return page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
}

export function stops(page) {
    return page.evaluate(() => {
        const main = document.querySelector("main");
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const out = [0];
        for (const node of main ? main.children : []) {
            const box = node.getBoundingClientRect();
            if (box.height < 40) continue;
            const top = Math.round(box.top + window.scrollY);
            if (top > 0 && top < max) out.push(top);
            if (node.querySelector("[class*='stick']") && box.height > window.innerHeight * 2) {
                for (const part of [0.33, 0.66]) out.push(Math.round(top + (box.height - window.innerHeight) * part));
            }
        }
        out.push(max);
        return [...new Set(out)].filter(y => y >= 0 && y <= max).sort((a, b) => a - b);
    });
}
