import postcss from "postcss";
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const write = process.argv.includes("--write");
const files = execSync("git ls-files -z", { cwd: ROOT }).toString().split("\0").filter(Boolean);
const shipped = file => !/^(tests|tools|docs)\//.test(file) && !file.includes("/vendor/");
const cssFiles = [...new Set([...files.filter(file => file.endsWith(".css") && shipped(file)), ...process.argv.slice(2).filter(arg => arg.endsWith(".css"))])];
const linked = new Set();
const markup = files.filter(file => file.endsWith(".html") && shipped(file)).map(file => readFileSync(join(ROOT, file), "utf8"));
for (const html of markup) for (const match of html.matchAll(/href="([^"?]+\.css)/g)) linked.add(decodeURIComponent(match[1]));
const scripts = files.filter(file => /\.(js|mjs)$/.test(file) && shipped(file)).map(file => readFileSync(join(ROOT, file), "utf8"));
const source = [...markup, ...scripts].join("\n");
const allCss = cssFiles.map(file => readFileSync(join(ROOT, file), "utf8")).join("\n");

const present = new Map();
const seen = token => {
    if (!present.has(token)) {
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        present.set(token, new RegExp(`(^|[^\\w-])${escaped}([^\\w-]|$)`).test(source));
    }
    return present.get(token);
};

function strip(selector) {
    let out = "";
    let depth = 0;
    for (let i = 0; i < selector.length; i++) {
        if (depth === 0 && selector.startsWith(":not(", i)) {
            depth = 1;
            i += 4;
            continue;
        }
        if (depth) {
            if (selector[i] === "(") depth++;
            if (selector[i] === ")") depth--;
            continue;
        }
        out += selector[i];
    }
    return out;
}

function dead(selector) {
    const body = strip(selector);
    if (/:(is|where|has)\([^)]*,/.test(body)) return false;
    const tokens = [...body.matchAll(/[.#](-?[_a-zA-Z][\w-]*)/g)].map(match => match[1]);
    return tokens.some(token => !seen(token));
}

const report = [];
for (const file of cssFiles) {
    const path = join(ROOT, file);
    const text = readFileSync(path, "utf8");
    const root = postcss.parse(text);
    let removed = 0;
    let pruned = 0;
    const before = text.length;
    root.walkRules(rule => {
        if (rule.parent && rule.parent.type === "atrule" && /keyframes$/i.test(rule.parent.name)) return;
        const selectors = rule.selectors;
        const keep = selectors.filter(selector => !dead(selector));
        if (!keep.length) {
            removed++;
            rule.remove();
        } else if (keep.length < selectors.length) {
            pruned += selectors.length - keep.length;
            rule.selectors = keep;
        }
    });
    root.walkAtRules(/keyframes$/i, at => {
        const name = at.params.trim();
        if (!new RegExp(`(animation(-name)?\\s*:[^;]*\\b${name}\\b)`).test(allCss) && !seen(name)) {
            removed++;
            at.remove();
        }
    });
    let changed = true;
    while (changed) {
        changed = false;
        root.walkAtRules(at => {
            if (/^(media|supports|container|layer)$/i.test(at.name) && at.nodes && !at.nodes.some(node => node.type !== "comment")) {
                at.remove();
                changed = true;
            }
        });
    }
    const out = root.toString().replace(/\n{3,}/g, "\n\n");
    report.push({ file, linked: linked.has(file), removedRules: removed, prunedSelectors: pruned, bytesBefore: before, bytesAfter: out.length });
    if (write && out !== text) writeFileSync(path, out);
}
console.table(report);
const sum = key => report.reduce((total, row) => total + row[key], 0);
console.log(`total ${sum("bytesBefore")} -> ${sum("bytesAfter")} bytes, ${sum("removedRules")} rules removed, ${sum("prunedSelectors")} selectors pruned`);
