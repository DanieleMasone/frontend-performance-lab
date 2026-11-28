import { expect, test, type Page } from "@playwright/test";
import { openSection } from "./support";

async function expectInternalLinksToResolve(page: Page) {
  const hrefs = (await page.locator("a[href]").evaluateAll((links) =>
    links
      .map((link) => link.getAttribute("href"))
      .filter((href) => Boolean(href))
  )) as string[];
  const current = new URL(page.url());
  const targets = [...new Set(hrefs)]
    .map((href) => new URL(href, current))
    .filter((target) => target.origin === current.origin);

  expect(targets.length).toBeGreaterThan(0);

  for (const target of targets) {
    const response = await page.request.get(target.toString());
    expect(response.ok(), `${target.href} should resolve`).toBe(true);
    expect(target.pathname.endsWith(".md"), `${target.href} should not expose raw markdown`).toBe(false);
    if (target.hash) {
      const id = decodeURIComponent(target.hash.slice(1));
      const found = await page.evaluate(
        ({ html, id }) => Boolean(new DOMParser().parseFromString(html, "text/html").getElementById(id)),
        { html: await response.text(), id }
      );
      expect(found, `${target.href} should identify a generated heading`).toBe(true);
    }
  }
}

test.describe("Pages navigation", () => {
  test.beforeEach(async ({ page }) => {
    await openSection(page);
  });

  test("root page loads and links to published sections", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Frontend Performance Lab" })).toBeVisible();

    const links = [
      { name: /^slow app\b/i, href: "./slow/" },
      { name: /^optimized app\b/i, href: "./optimized/" },
      { name: /^user guide\b/i, href: "./docs/user-guide/" },
      { name: /^benchmark protocol\b/i, href: "./benchmark/" },
      { name: /^documentation\b/i, href: "./docs/" },
      { name: /^coverage\b/i, href: "./coverage/" },
      { name: /^typedoc\b/i, href: "./typedoc/" }
    ];

    for (const link of links) {
      await expect(page.getByRole("link", { name: link.name })).toHaveAttribute("href", link.href);
    }
  });

  test("root links point to real generated HTML pages", async ({ page }) => {
    await expectInternalLinksToResolve(page);
  });

  test("docs index exposes the guide and focused references", async ({ page }) => {
    await openSection(page, "docs");

    await expect(page.getByRole("heading", { name: "Documentation" })).toBeVisible();
    const directory = page.getByRole("region", { name: "Documentation pages" });
    await expect(directory.getByRole("link", { name: /^user guide\b/i })).toHaveAttribute("href", "./user-guide/");
    await expect(directory.getByRole("link", { name: /^browser trace export\b/i })).toHaveAttribute(
      "href",
      "./browser-trace-export/"
    );
    await expectInternalLinksToResolve(page);
  });

  test("user guide links to the complete published documentation set", async ({ page }) => {
    await openSection(page, "docs/user-guide");

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "User Guide", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Benchmark Workflow" })).toBeVisible();
    await expect(page.locator('a[href="/frontend-performance-lab/benchmark/"]').first()).toBeVisible();
    await expectInternalLinksToResolve(page);
  });

  test("generated documentation headings and internal links resolve", async ({ page }) => {
    const sections = [
      "docs/metrics",
      "docs/profiling-notes",
      "docs/browser-trace-export",
      "docs/results-before-after",
      "benchmark"
    ];

    for (const section of sections) {
      await openSection(page, section);
      await expect(page.locator("h1")).toHaveCount(1);
      await expectInternalLinksToResolve(page);
    }
  });

  test("coverage badge source exposes a measured line percentage", async ({ page }) => {
    const response = await page.request.get("./coverage/coverage-summary.json");
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("application/json");
    const { total: { lines } } = await response.json();
    expect(lines.total).toBeGreaterThan(0);
    expect(typeof lines.pct).toBe("number");
    expect(lines.pct).toBeGreaterThan(0);
    expect(lines.pct).toBeLessThanOrEqual(100);
  });

  test("slow and optimized app routes load from the generated artifact", async ({ page }) => {
    await openSection(page, "slow");
    await expect(page.getByRole("heading", { name: /slow implementation/i })).toBeVisible();

    await openSection(page, "optimized");
    await expect(page.getByRole("heading", { name: /optimized implementation/i })).toBeVisible();
  });
});
