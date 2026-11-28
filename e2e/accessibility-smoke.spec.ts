import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openSection, tabUntilFocused } from "./support";

const apps = [
  { section: "slow", tableName: undefined },
  { section: "optimized", tableName: /account portfolio/i }
];

for (const app of apps) {
  test.describe(`${app.section} accessibility smoke`, () => {
    test("important regions and controls have accessible structure", async ({ page }) => {
      await openSection(page, app.section);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByLabel("Dashboard controls")).toBeVisible();
      await expect(page.getByRole("searchbox", { name: /search/i })).toBeVisible();
      await expect(page.getByLabel("Region")).toBeVisible();
      await expect(page.getByLabel("Tier")).toBeVisible();
      await expect(page.getByRole("button", { name: /dark mode/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /search\/filter/i })).toBeVisible();

      if (app.tableName) {
        await expect(page.getByRole("table", { name: app.tableName })).toHaveAttribute("aria-rowcount", /\d+/);
      } else {
        await expect(page.getByRole("table")).toBeVisible();
      }
    });

    test("keyboard navigation reaches controls and benchmark actions", async ({ page }) => {
      await openSection(page, app.section);
      await tabUntilFocused(page, page.getByRole("searchbox", { name: /search/i }));
      await tabUntilFocused(page, page.getByRole("button", { name: /dark mode/i }));
      await tabUntilFocused(page, page.getByRole("button", { name: /show chart/i }));
      await page.keyboard.press("Shift+Tab");
      await expect(page.getByRole("link", { name: "Skip to benchmark" })).toBeFocused();
      await page.keyboard.press("Enter");
      await tabUntilFocused(page, page.getByRole("button", { name: /search\/filter/i }), 24);
    });

    test("account selection is available from the keyboard", async ({ page }) => {
      await openSection(page, app.section);
      const select = page.getByRole("button", { name: /^Select / }).first();
      await select.focus();
      await page.keyboard.press("Space");
      await expect(select).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Enter");
      await expect(select).toHaveAttribute("aria-pressed", "false");
    });

    test("automated accessibility checks cover the dashboard in both themes", async ({ page }) => {
      await page.goto(`./${app.section}/?rows=120`);
      await page.getByRole("button", { name: "Show chart" }).click();
      await expect(page.getByRole("list", { name: "Revenue by account health" })).toBeVisible();

      for (const theme of ["light", "dark"]) {
        if (theme === "dark") {
          await page.getByRole("button", { name: "Dark mode" }).click();
        }
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        const violations = results.violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.slice(0, 5).map(({ target }) => target),
          count: nodes.length
        }));
        expect(violations, `${app.section} dashboard in ${theme} mode`).toEqual([]);
      }
    });
  });
}
