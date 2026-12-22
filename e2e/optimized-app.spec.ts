import { expect, test } from "@playwright/test";
import {
  expectAppShell,
  metricValue,
  openSection,
  parseMetricNumber,
  runBenchmarkScenario
} from "./support";

test.describe("Optimized app production flow", () => {
  test.beforeEach(async ({ page }) => {
    await openSection(page, "optimized");
  });

  test("app shell and benchmark panel load", async ({ page }) => {
    await expectAppShell(page, /optimized implementation/i, "optimized-benchmark-panel");
    await expect(page.getByLabel("Implementation traits")).toContainText("Virtualized table");
    await expect(page.getByRole("button", { name: /large table scroll/i })).toBeVisible();
  });

  test("search and filter interactions match the slow app controls", async ({ page }) => {
    const search = page.getByRole("searchbox", { name: /search/i });

    await search.fill("enterprise");
    await expect(search).toHaveValue("enterprise");
    await expect(page.getByText(/optimized search input/i)).toBeVisible();

    await page.getByLabel("Region").selectOption("North America");
    await page.getByLabel("Tier").selectOption("Enterprise");
    await expect(page.getByLabel("Region")).toHaveValue("North America");
    await expect(page.getByLabel("Tier")).toHaveValue("Enterprise");
  });

  test("keeps the large dataset virtualized", async ({ page }) => {
    const dataRows = parseMetricNumber(await metricValue(page, "Data rows"));
    const domRows = parseMetricNumber(await metricValue(page, "Rows in DOM"));
    const renderedRows = await page.getByTestId("optimized-row").count();

    await expect(page.getByRole("table", { name: /account portfolio/i })).toHaveAttribute(
      "aria-rowcount",
      String(dataRows + 1)
    );
    expect(dataRows).toBeGreaterThan(1_000);
    expect(domRows).toBeLessThan(dataRows);
    expect(renderedRows).toBeLessThan(60);
  });

  test("lazy chart requests its chunk on demand and shows a loading status", async ({ page }) => {
    const chart = page.getByRole("heading", { name: "Revenue concentration" });
    const requested: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/HeavyRevenueChart-")) requested.push(request.url());
    });

    let releaseChunk!: () => void;
    const chunkGate = new Promise<void>((resolve) => { releaseChunk = resolve; });
    await page.route("**/HeavyRevenueChart-*.js", async (route) => {
      await chunkGate;
      await route.continue();
    });

    await page.reload();
    await expect(page.getByRole("button", { name: "Show chart" })).toBeVisible();
    expect(requested).toEqual([]);

    try {
      await page.getByRole("button", { name: "Show chart" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Loading chart module" })).toBeVisible();
      await expect(chart).toBeHidden();
      expect(requested).toHaveLength(1);
    } finally {
      releaseChunk();
    }

    await expect(chart).toBeVisible();
    await expect(page.getByText("Loading chart module")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Revenue by account health" })).toBeVisible();
  });

  test("benchmark metrics update after virtual table scroll scenario", async ({ page }) => {
    await runBenchmarkScenario(page, /large table scroll/i, /optimized virtual table scroll/i);
  });
});

test("keyboard paging keeps account focus and selection across virtual windows", async ({ page }) => {
  await openSection(page, "optimized");
  const region = page.getByRole("region", { name: "Scrollable virtual account table" });
  const table = page.getByRole("table", { name: "Account portfolio" });
  const last = Number(await table.getAttribute("aria-rowcount"));
  const buttonAt = (index: number) => table.locator(`[aria-rowindex="${index}"]`).getByRole("button");
  const first = buttonAt(2);

  await region.focus();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await page.keyboard.press("Space");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("End");
  await expect(buttonAt(last)).toBeFocused();
  const focusIsVisible = await buttonAt(last).evaluate((button) => {
    const bounds = button.getBoundingClientRect();
    const scrollRegion = button.closest('[role="region"]');
    const header = scrollRegion?.querySelector('[role="columnheader"]');
    return Boolean(scrollRegion && header &&
      bounds.top >= Math.max(0, header.getBoundingClientRect().bottom) &&
      bounds.bottom <= Math.min(innerHeight, scrollRegion.getBoundingClientRect().bottom));
  });
  expect(focusIsVisible).toBe(true);
  await expect(first).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(buttonAt(last - 1)).toBeFocused();
  await page.keyboard.press("PageUp");
  await expect.poll(async () => Number(await table.locator(":focus").evaluate((element) =>
    element.closest('[role="row"]')?.getAttribute("aria-rowindex")
  ))).toBeLessThan(last - 1);
  await page.keyboard.press("PageDown");
  await expect(buttonAt(last - 1)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-pressed", "true");

  for (let index = 3; index <= 25; index += 1) {
    await page.keyboard.press("Tab");
    await expect(buttonAt(index)).toBeFocused();
  }
  for (let index = 24; index >= 2; index -= 1) {
    await page.keyboard.press("Shift+Tab");
    await expect(buttonAt(index)).toBeFocused();
  }
  await page.keyboard.press("Shift+Tab");
  await expect(region).toBeFocused();
});

test("deep scroll, sort, filtering and empty results preserve usable window bounds", async ({ page }) => {
  await openSection(page, "optimized");
  const region = page.getByRole("region", { name: "Scrollable virtual account table" });
  const table = page.getByRole("table", { name: "Account portfolio" });
  const first = table.getByRole("button", { name: /^Select / }).first();
  const account = (await first.innerText()).trim();
  await first.focus();
  await page.keyboard.press("Enter");
  await region.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(region).toBeFocused();
  await expect(table.getByRole("button", { name: `Select ${account}`, exact: true })).toHaveCount(0);

  await page.getByLabel("Sort").selectOption("annualContractValue");
  await expect(table.getByRole("columnheader", { name: "ARR" })).toHaveAttribute("aria-sort", "descending");
  const search = page.getByRole("searchbox");
  await search.fill(account);
  await expect(page.getByRole("status")).toHaveText("1 row");
  await expect(table).toHaveAttribute("aria-rowcount", "2");
  await expect(table.getByRole("button", { name: `Select ${account}`, exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(search).toBeFocused();

  await search.fill("no matching account xyz");
  await expect(page.getByRole("status")).toHaveText("No matching accounts");
  await expect(table).toHaveAttribute("aria-rowcount", "1");
  await expect(table.getByRole("rowheader")).toHaveCount(0);
  await search.clear();
  await expect(table.getByRole("rowheader").first()).toBeVisible();
});
