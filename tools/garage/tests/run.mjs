import { existsSync } from "node:fs";
import { CASES } from "./cases.mjs";
import { Skip, BASE_URL } from "./lib.mjs";

const PLAYWRIGHT = process.env.PLAYWRIGHT_MODULE || ["/opt/node-tools/node_modules/playwright/index.mjs"].find(existsSync) || "playwright";
const { chromium, webkit } = await import(PLAYWRIGHT).catch(error => {
    console.error(`cannot load Playwright from ${PLAYWRIGHT}: ${error.message}. Install it (npm i -D playwright) or set PLAYWRIGHT_MODULE to its index.mjs`);
    process.exit(2);
});

const SIZES = [
    { name: "desktop", width: 1440, height: 900, touch: false, context: { viewport: { width: 1440, height: 900 } } },
    { name: "phone", width: 390, height: 844, touch: true, context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } }
];

const BROWSERS = {
    chromium: { type: chromium, options: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } },
    webkit: { type: webkit, options: {} }
};

function option(name, fallback) {
    const index = process.argv.indexOf(`--${name}`);
    return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const browserArg = option("browser", "all");
const caseFilter = option("case", "").split(",").filter(Boolean).map(Number);
const sizeFilter = option("size", "");
const names = browserArg === "all" ? Object.keys(BROWSERS) : browserArg.split(",");
const unknown = names.filter(name => !BROWSERS[name]);
if (unknown.length) {
    console.error(`unknown browser: ${unknown.join(", ")} (use chromium, webkit or all)`);
    process.exit(2);
}

try {
    const response = await fetch(BASE_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
} catch (error) {
    console.error(`site not reachable at ${BASE_URL}: ${error.message}. Start it with: cd /root/work/site && python3 -m http.server 3000`);
    process.exit(2);
}

const cases = CASES.filter(item => !caseFilter.length || caseFilter.includes(item.id));
const sizes = SIZES.filter(size => !sizeFilter || size.name === sizeFilter);
const rows = [];

for (const name of names) {
    const { type, options } = BROWSERS[name];
    let browser;
    try {
        browser = await type.launch(options);
    } catch (error) {
        const missing = /Executable doesn't exist|browserType\.launch.*(not found|install)|Host system is missing dependencies/i.test(error.message);
        const reason = missing
            ? `${name} is not installed here; run "npx playwright install ${name}" (plus "install-deps" on Linux) and re-run`
            : `${name} failed to launch: ${error.message.split("\n")[0]}`;
        console.log(`SKIP ${name}: ${reason}`);
        for (const size of sizes) for (const item of cases) rows.push({ browser: name, size: size.name, item, status: missing ? "SKIP" : "FAIL", detail: missing ? `${name} not installed` : reason, ms: 0 });
        continue;
    }
    for (const size of sizes) {
        for (const item of cases) {
            const started = Date.now();
            let status = "PASS";
            let detail = "";
            try {
                detail = await item.run(browser, size, name);
            } catch (error) {
                if (error instanceof Skip) status = "SKIP";
                else status = "FAIL";
                detail = error.message.split("\n")[0];
            }
            const row = { browser: name, size: size.name, item, status, detail, ms: Date.now() - started };
            rows.push(row);
            console.log(`${status} ${name} ${size.name} ${item.id}. ${item.name} (${(row.ms / 1000).toFixed(1)} s) ${detail}`);
        }
    }
    await browser.close();
}

const columns = [
    ["browser", row => row.browser],
    ["size", row => row.size],
    ["case", row => `${row.item.id}. ${row.item.name}`],
    ["result", row => row.status],
    ["time", row => (row.ms ? `${(row.ms / 1000).toFixed(1)}s` : "-")],
    ["detail", row => (row.detail.length > 110 ? `${row.detail.slice(0, 107)}...` : row.detail)]
];
const widths = columns.map(([title, get]) => Math.max(title.length, ...rows.map(row => get(row).length)));
const line = cells => `| ${cells.map((cell, index) => cell.padEnd(widths[index])).join(" | ")} |`;
console.log("");
console.log(line(columns.map(([title]) => title)));
console.log(`|${widths.map(width => "-".repeat(width + 2)).join("|")}|`);
rows.forEach(row => console.log(line(columns.map(([, get]) => get(row)))));
const count = status => rows.filter(row => row.status === status).length;
console.log(`\n${count("PASS")} passed, ${count("FAIL")} failed, ${count("SKIP")} skipped`);
process.exit(count("FAIL") ? 1 : 0);
