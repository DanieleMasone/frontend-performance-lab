import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openSection, tabUntilFocused } from "./support";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

async function scan(page: Page, state: string) {
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect([...results.passes, ...results.incomplete, ...results.violations, ...results.inapplicable]
    .some(({ id }) => id === "target-size")).toBe(true);
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.slice(0, 5).map(({ target, failureSummary }) => ({ target, failureSummary })),
      count: nodes.length
    })),
    state
  ).toEqual([]);
}

for (const section of ["slow", "optimized"]) {
  test.describe(`${section} accessibility smoke`, () => {
    test("important regions and controls have accessible structure", async ({ page }) => {
      await openSection(page, section);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("region", { name: "Dashboard controls" })).toBeVisible();
      await expect(page.getByRole("searchbox", { name: /search/i })).toBeVisible();
      await expect(page.getByLabel("Region")).toBeVisible();
      await expect(page.getByLabel("Tier")).toBeVisible();
      await expect(page.getByRole("button", { name: /dark mode/i })).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByRole("button", { name: /search\/filter/i })).toBeVisible();

      const table = page.getByRole("table", { name: "Account portfolio" });
      await expect(table.getByRole("columnheader", { name: "Risk" })).toHaveAttribute("aria-sort", "descending");
      await expect(table.getByRole("rowheader").first()).toBeVisible();
    });

    test("keyboard bypass links reach controls and benchmark actions", async ({ page }) => {
      await openSection(page, section);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Skip to dashboard controls" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("region", { name: "Dashboard controls" })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("searchbox", { name: "Search" })).toBeFocused();
      await tabUntilFocused(page, page.getByRole("button", { name: "Dark mode" }));
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Skip to benchmark" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("complementary", { name: "Runtime profile" })).toBeFocused();
      await tabUntilFocused(page, page.getByRole("button", { name: /search\/filter/i }));
    });

    test("account selection is available from the keyboard", async ({ page }) => {
      await openSection(page, section);
      const select = page.getByRole("button", { name: /^Select / }).first();
      await select.focus();
      await page.keyboard.press("Space");
      await expect(select).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Enter");
      await expect(select).toHaveAttribute("aria-pressed", "false");
    });

    test("axe covers both themes and the empty result state", async ({ page }) => {
      await openSection(page, section, "120");
      await page.getByRole("button", { name: "Show chart" }).click();
      await expect(page.getByRole("list", { name: "Revenue by account health" })).toBeVisible();

      await scan(page, `${section} chart and results in light mode`);
      await page.getByRole("button", { name: "Dark mode" }).click();
      await expect(page.getByRole("button", { name: "Dark mode" })).toHaveAttribute("aria-pressed", "true");
      const firstAccount = page.getByRole("button", { name: /^Select / }).first();
      await firstAccount.focus();
      await page.keyboard.press("Space");
      await expect(firstAccount).toHaveAttribute("aria-pressed", "true");
      await scan(page, `${section} chart and selected account in dark mode`);

      await page.getByRole("searchbox").fill("no matching account xyz");
      await expect(page.getByRole("status")).toHaveText("No matching accounts");
      await expect(page.getByRole("rowheader")).toHaveCount(0);
      await scan(page, `${section} empty results`);
    });
  });
}

test("axe covers first-party static pages and their dark theme", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });

  for (const section of ["", "docs", "docs/user-guide", "benchmark", "docs/metrics",
    "docs/profiling-notes", "docs/browser-trace-export", "docs/results-before-after"]) {
    await openSection(page, section);
    await scan(page, section || "landing");
  }

  await page.emulateMedia({ colorScheme: "dark" });
  for (const section of ["", "docs/user-guide", "docs/results-before-after"]) {
    await openSection(page, section);
    await scan(page, `${section || "landing"} in dark mode`);
  }
});

test("documentation bypass and table scrolling work with the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await openSection(page, "benchmark");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const scenarios = page.getByRole("region", { name: "Scenarios", exact: true });
  await page.keyboard.press("Tab");
  await expect(scenarios).toBeFocused();
  await expect(scenarios.getByRole("table")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => scenarios.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  await openSection(page, "docs/results-before-after");
  await expect(page.getByRole("listitem").filter({ hasText: "Pending — Slow app measured" })).toBeVisible();
});
