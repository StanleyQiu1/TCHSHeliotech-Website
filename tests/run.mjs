import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.SITE_PORT || 3100);
const quick = process.argv.includes("--quick");
const extra = process.argv.slice(2).filter(arg => arg !== "--quick");

let server = null;
try {
    const response = await fetch(`http://localhost:${PORT}/index.html`);
    if (!response.ok) throw new Error();
} catch {
    server = await serve({ port: PORT });
}

const env = { ...process.env, SITE_PORT: String(PORT), GARAGE_URL: `http://localhost:${PORT}/our%20cars.html`, PLAYWRIGHT_MODULE: join(HERE, "node_modules/playwright/index.mjs") };
const steps = [
    ["unit tests", "node", ["--test", "unit/cruizer-choreo.test.mjs", "unit/reel-physics.test.mjs"]],
    ["browser tests", "npx", ["playwright", "test", ...(quick ? ["--project=chromium-desktop"] : []), ...extra]],
    ...(quick ? [] : [["garage tests", "node", ["../tools/garage/tests/run.mjs"]]])
];

const results = [];
for (const [name, command, args] of steps) {
    console.log(`\n=== ${name} ===`);
    const run = spawnSync(command, args, { cwd: HERE, env, stdio: "inherit" });
    results.push([name, run.status === 0]);
}

if (server) server.close();
console.log("\n=== summary ===");
for (const [name, ok] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
