import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.SITE_PORT || 3100);
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

const SIZES = {
    desktop: { viewport: { width: 1440, height: 900 } },
    narrow: { viewport: { width: 700, height: 900 } },
    phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
};

const projects = [];
for (const browserName of ["chromium", "webkit"]) {
    for (const [size, use] of Object.entries(SIZES)) {
        projects.push({
            name: `${browserName}-${size}`,
            use: { browserName, ...use, launchOptions: browserName === "chromium" ? { args: GL } : {} },
            metadata: { size }
        });
    }
}

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: true,
    workers: Number(process.env.WORKERS || 4),
    retries: 1,
    timeout: 90_000,
    expect: {
        timeout: 15_000,
        toHaveScreenshot: { maxDiffPixelRatio: 0.015, threshold: 0.25, animations: "disabled", caret: "hide", scale: "css" }
    },
    snapshotPathTemplate: `${process.env.SHOTS || "{testDir}/__screenshots__"}/{projectName}/{arg}{ext}`,
    reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
    outputDir: "test-results",
    use: {
        baseURL: `http://localhost:${PORT}/`,
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        colorScheme: "dark"
    },
    projects,
    webServer: {
        command: `node serve.mjs ${PORT}`,
        url: `http://localhost:${PORT}/index.html`,
        reuseExistingServer: true,
        timeout: 20_000
    }
});
