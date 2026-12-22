import { expect, test } from "@playwright/test";
import { openSection } from "./support";

const pages = [
  ["", "Frontend Performance Lab"],
  ["docs", "Documentation"],
  ["docs/user-guide", "User Guide"],
  ["docs/metrics", "Metrics"],
  ["docs/profiling-notes", "Profiling Notes"],
  ["docs/browser-trace-export", "Browser Trace Export"],
  ["docs/results-before-after", "Results Before and After"],
  ["benchmark", "Benchmark Protocol"],
  ["slow", "Slow implementation"],
  ["optimized", "Optimized implementation"]
];

test.use({ viewport: { width: 320, height: 844 } });

test("first-party pages reflow at 320 pixels with wide content contained", async ({ page }) => {
  for (const [section, heading] of pages) {
    await openSection(page, section, "120");
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    if (section === "slow" || section === "optimized") {
      await page.getByRole("button", { name: "Show chart" }).click();
      await expect(page.getByRole("heading", { name: "Revenue concentration" })).toBeVisible();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, section || "landing").toBeLessThanOrEqual(1);
  }
  await expect(page.getByRole("region", { name: "Scrollable virtual account table" })).toBeVisible();
});

test("generated TypeDoc entry page reflows on mobile", async ({ page }) => {
  await openSection(page, "typedoc");
  await expect(page.getByRole("heading", { name: "frontend-performance-lab", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});
