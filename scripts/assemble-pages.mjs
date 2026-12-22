import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const siteDir = join(root, "site");

async function pathExists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function renderInline(value) {
  const tokens = [];
  let output = escapeHtml(value).replace(/`([^`]+)`/g, (_match, code) => {
    const token = `@@CODE${tokens.length}@@`;
    tokens.push(`<code>${code}</code>`);
    return token;
  });

  output = output
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, href) => `<a href="${href}">${label}</a>`);

  return tokens.reduce((current, token, index) => current.replace(`@@CODE${index}@@`, token), output);
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function renderTable(lines, headingId) {
  const [headerLine, , ...bodyLines] = lines;
  const headers = splitTableRow(headerLine);
  const rows = bodyLines.map(splitTableRow);

  const name = headingId ? `aria-labelledby="${headingId}"` : 'aria-label="Data table"';

  return `<div class="table-overflow" role="region" tabindex="0" ${name}>
<table>
  <thead><tr>${headers.map((header) => `<th scope="col">${renderInline(header)}</th>`).join("")}</tr></thead>
  <tbody>
    ${rows
      .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell)}</td>`).join("")}</tr>`)
      .join("\n    ")}
  </tbody>
</table>
</div>`;
}

function startsBlock(line, nextLine = "") {
  return (
    line.startsWith("#") ||
    line.startsWith("```") ||
    /^[-*] /.test(line) ||
    /^\d+\. /.test(line) ||
    (line.startsWith("|") && nextLine.startsWith("|"))
  );
}

function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let index = 0;
  let headingId;

  while (index < lines.length) {
    const line = lines[index];
    const nextLine = lines[index + 1] ?? "";

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const code = [];
      index += 1;

      while (index < lines.length && !lines[index].startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }

      html.push(`<pre><code class="language-${escapeHtml(language)}">${escapeHtml(code.join("\n"))}</code></pre>`);
      index += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      headingId = slugify(text);
      html.push(`<h${level} id="${headingId}">${renderInline(text)}</h${level}>`);
      index += 1;
      continue;
    }

    if (line.startsWith("|") && nextLine.startsWith("|")) {
      const tableLines = [];
      while (index < lines.length && lines[index].startsWith("|")) {
        tableLines.push(lines[index]);
        index += 1;
      }
      html.push(renderTable(tableLines, headingId));
      continue;
    }

    if (/^[-*] /.test(line)) {
      const items = [];
      while (index < lines.length && /^[-*] /.test(lines[index])) {
        const item = lines[index].replace(/^[-*]\s+/, "");
        const checkbox = /^\[([ xX])\]\s+/.exec(item);
        items.push(
          checkbox
            ? `<li><strong>${checkbox[1] === " " ? "Pending" : "Complete"}</strong> — ${renderInline(item.slice(checkbox[0].length))}</li>`
            : `<li>${renderInline(item)}</li>`
        );
        index += 1;
      }
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\d+\. /.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\. /.test(lines[index])) {
        items.push(`<li>${renderInline(lines[index].replace(/^\d+\.\s+/, ""))}</li>`);
        index += 1;
      }
      html.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() !== "" && !startsBlock(lines[index], lines[index + 1] ?? "")) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    html.push(`<p>${renderInline(paragraph.join(" "))}</p>`);
  }

  return html.join("\n");
}

function removeLeadingTitle(markdown, title) {
  const normalized = markdown.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  if (lines[0]?.trim() !== `# ${title}`) {
    return normalized;
  }

  let start = 1;
  while (lines[start]?.trim() === "") {
    start += 1;
  }

  return lines.slice(start).join("\n");
}

function documentShell({ title, body, rootHref, description, landing = false }) {
  const links = [
    ["Home", ""],
    ["User Guide", "docs/user-guide/"],
    ["Documentation", "docs/"],
    ["Benchmark", "benchmark/"],
    ["TypeDoc", "typedoc/"],
    ["Coverage", "coverage/"]
  ];
  const navigation = landing ? "" : `
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <nav class="site-nav" aria-label="Documentation">
      ${links.map(([label, path]) => {
        const current = title === label || (title === "Benchmark Protocol" && label === "Benchmark");
        return `<a href="${rootHref}${path}"${current ? ' aria-current="page"' : ""}>${label}</a>`;
      }).join("\n      ")}
    </nav>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}${landing ? "" : " | Frontend Performance Lab"}</title>
    <link rel="stylesheet" href="${rootHref}site.css" />
  </head>
  <body${landing ? ' class="landing"' : ""}>
    ${navigation}
    <main id="main-content" tabindex="-1">
      <h1>${escapeHtml(title)}</h1>
      ${description ? `<p class="lead">${escapeHtml(description)}</p>` : ""}
      ${body}
    </main>
  </body>
</html>
`;
}

async function writeMarkdownPage({ source, target, title, description, rootHref }) {
  const markdown = await readFile(source, "utf8");
  const bodyMarkdown = removeLeadingTitle(markdown, title);
  await mkdir(target, { recursive: true });
  await writeFile(
    join(target, "index.html"),
    documentShell({
      title,
      description,
      body: renderMarkdown(bodyMarkdown),
      rootHref
    })
  );
}

function docsIndexPage() {
  return documentShell({
    title: "Documentation",
    description: "Start with the User Guide, then use the focused references for measurement, profiling, traces, and results.",
    rootHref: "../",
    body: `<section class="deck" aria-label="Documentation pages">
      <a href="./user-guide/"><strong>User Guide</strong><span>Setup, review path, benchmark workflow, testing strategy, documentation map, and troubleshooting.</span></a>
      <a href="../benchmark/"><strong>Benchmark Protocol</strong><span>Canonical scenarios, fixed inputs, and measurement rules for both apps.</span></a>
      <a href="./metrics/"><strong>Metrics</strong><span>Signals captured by the app panels, build output, coverage, and manual result templates.</span></a>
      <a href="./profiling-notes/"><strong>Profiling Notes</strong><span>How to inspect the slow and optimized implementations without changing the comparison.</span></a>
      <a href="./browser-trace-export/"><strong>Browser Trace Export</strong><span>Manual Chrome and Edge DevTools trace workflow for focused benchmark scenarios.</span></a>
      <a href="./results-before-after/"><strong>Results Before and After</strong><span>Placeholders for real browser measurements. No invented performance numbers.</span></a>
      <a href="../typedoc/"><strong>TypeDoc</strong><span>Generated reference for the public benchmark and performance helper APIs.</span></a>
      <a href="../coverage/"><strong>Coverage</strong><span>Generated Vitest coverage report for shared utilities and both applications.</span></a>
    </section>`
  });
}

async function main() {
  await mkdir(siteDir, { recursive: true });
  await cp(join(root, "scripts", "pages.css"), join(siteDir, "site.css"));
  await rm(join(siteDir, "docs"), { recursive: true, force: true });
  await rm(join(siteDir, "benchmark"), { recursive: true, force: true });
  await mkdir(join(siteDir, "docs"), { recursive: true });
  await mkdir(join(siteDir, "benchmark"), { recursive: true });
  await writeFile(join(siteDir, "docs", "index.html"), docsIndexPage());
  await writeMarkdownPage({
    source: join(root, "docs", "user-guide.md"),
    target: join(siteDir, "docs", "user-guide"),
    title: "User Guide",
    description: "Practical setup, review, benchmarking, testing, and troubleshooting for the performance lab.",
    rootHref: "../../"
  });
  await writeMarkdownPage({
    source: join(root, "docs", "metrics.md"),
    target: join(siteDir, "docs", "metrics"),
    title: "Metrics",
    description: "Runtime, bundle, coverage, and manual measurement fields used by the lab.",
    rootHref: "../../"
  });
  await writeMarkdownPage({
    source: join(root, "docs", "profiling-notes.md"),
    target: join(siteDir, "docs", "profiling-notes"),
    title: "Profiling Notes",
    description: "Measurement workflow and implementation notes for the slow and optimized apps.",
    rootHref: "../../"
  });
  await writeMarkdownPage({
    source: join(root, "docs", "browser-trace-export.md"),
    target: join(siteDir, "docs", "browser-trace-export"),
    title: "Browser Trace Export",
    description: "Manual DevTools trace export workflow for focused benchmark scenarios.",
    rootHref: "../../"
  });
  await writeMarkdownPage({
    source: join(root, "docs", "results-before-after.md"),
    target: join(siteDir, "docs", "results-before-after"),
    title: "Results Before and After",
    description: "Manual result placeholders that must be filled only with real browser measurements.",
    rootHref: "../../"
  });
  await writeMarkdownPage({
    source: join(root, "benchmark", "README.md"),
    target: join(siteDir, "benchmark"),
    title: "Benchmark Protocol",
    description: "Deterministic benchmark scenarios and measurement rules for both apps.",
    rootHref: "../"
  });
  await writeFile(join(siteDir, ".nojekyll"), "");

  const coverageExists = await pathExists(join(siteDir, "coverage", "index.html"));
  const typedocExists = await pathExists(join(siteDir, "typedoc", "index.html"));
  const slowExists = await pathExists(join(siteDir, "slow", "index.html"));
  const optimizedExists = await pathExists(join(siteDir, "optimized", "index.html"));

  if (await pathExists(join(root, "LICENSE"))) {
    await cp(join(root, "LICENSE"), join(siteDir, "LICENSE"));
  }

  await writeFile(
    join(siteDir, "index.html"),
    documentShell({
      title: "Frontend Performance Lab",
      rootHref: "./",
      landing: true,
      description: "A portfolio-grade React performance case study with intentionally slow and optimized implementations, benchmark instrumentation, a practical User Guide, coverage, TypeDoc output, and reproducible measurement notes.",
      body: `<section class="deck" aria-label="Site sections">
        ${slowExists ? '<a href="./slow/"><strong>Slow App</strong><span>Baseline implementation with deliberate render, bundle, and list pressure.</span></a>' : ""}
        ${optimizedExists ? '<a href="./optimized/"><strong>Optimized App</strong><span>The same UI with targeted memoization, virtualization, lazy loading, and state locality.</span></a>' : ""}
        <a href="./docs/user-guide/"><strong>User Guide</strong><span>Practical setup, review, benchmark, testing, and troubleshooting workflow.</span></a>
        <a href="./benchmark/"><strong>Benchmark Protocol</strong><span>Canonical scenarios and measurement rules for both apps.</span></a>
        <a href="./docs/"><strong>Documentation</strong><span>Focused metrics, profiling, trace export, and result references.</span></a>
        ${coverageExists ? '<a href="./coverage/"><strong>Coverage</strong><span>HTML coverage generated by Vitest and the V8 provider.</span></a>' : ""}
        ${typedocExists ? '<a href="./typedoc/"><strong>TypeDoc</strong><span>Documentation for benchmark, profiling, data, and performance helper APIs.</span></a>' : ""}
      </section>`
    })
  );
}

await main();
