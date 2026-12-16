/**
 * Playwright-based accessibility testing tools for the MCP server.
 *
 * All tools degrade gracefully — if Playwright is not installed, they return
 * a clear error message explaining how to install it. Tools operate read-only
 * against live URLs and never modify files.
 *
 * Dependencies (optional peer):
 *   playwright, @axe-core/playwright
 *
 * Install:
 *   npm install -D playwright @axe-core/playwright && npx playwright install chromium
 */

import { z } from "../lib/schema.js";
import { errorResult, findingsResult, mapSeverity } from "../results.js";
import WCAG22 from "../../skills/a11y-core/schemas/wcag22-criteria.json" with { type: "json" };

/**
 * axe tags a rule with "wcag412" and so on. The findings contract wants one
 * criterion and its level, "4.1.2 A", or "n/a" for a best-practice rule. The
 * level comes from the package's own WCAG 2.2 list, so an obsolete criterion
 * (4.1.1) is never reported.
 */
export function wcagFromAxeTags(tags = []) {
  const criteria = [];
  for (const tag of tags) {
    const m = /^wcag(\d)(\d)(\d+)$/.exec(tag);
    if (!m) continue;
    const sc = `${m[1]}.${m[2]}.${m[3]}`;
    if (WCAG22.criteria[sc]) criteria.push(`${sc} ${WCAG22.criteria[sc].level}`);
  }
  return { wcag: criteria[0] || "n/a", also: criteria.slice(1) };
}

let _playwrightAvailable = null;

async function isPlaywrightAvailable() {
  if (_playwrightAvailable !== null) return _playwrightAvailable;
  try {
    await import("playwright");
    _playwrightAvailable = true;
  } catch {
    _playwrightAvailable = false;
  }
  return _playwrightAvailable;
}

const NOT_INSTALLED_MSG =
  "Playwright is not installed. Install with:\n  npm install -D playwright @axe-core/playwright && npx playwright install chromium";

/**
 * Turn a Playwright failure into text a person can act on. When the browser
 * itself is missing, Playwright's message ends in a box-drawn banner, which a
 * screen reader reads symbol by symbol; say what to run instead. Any other
 * message keeps its words and loses its non-ASCII characters.
 */
export function playwrightFailure(err) {
  const message = String(err?.message ?? err ?? "");
  if (/Executable doesn't exist/i.test(message)) {
    return "Playwright is installed, but the Chromium browser it needs is not. Install it with: npx playwright install chromium";
  }
  return message
    .split(/\r?\n/)
    .map((line) => line.replace(/[^\x20-\x7E]/g, " ").replace(/ {2,}/g, " ").trim())
    .filter((line) => /[A-Za-z0-9]/.test(line))
    .join("\n");
}

/**
 * Parse a computed CSS colour ("rgb(1, 2, 3)", "rgba(1, 2, 3, 0.5)",
 * "rgb(1 2 3 / 50%)" or "transparent") into { r, g, b, a }, or null for a
 * form the scan cannot read, such as oklch().
 */
export function parseCssColor(str) {
  if (String(str).trim() === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(String(str).trim());
  if (!m) return null;
  const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a };
}

/** Paint a colour with alpha over an opaque one. */
function composite(top, below) {
  const mix = (t, b) => t * top.a + b * (1 - top.a);
  return { r: mix(top.r, below.r), g: mix(top.g, below.g), b: mix(top.b, below.b), a: 1 };
}

const CANVAS = { r: 255, g: 255, b: 255, a: 1 };

/**
 * The colour text is drawn on. `layers` are the computed backgrounds of the
 * element and then each ancestor, innermost first, as { color, image }.
 * Transparent and partly transparent layers let the ones below show through,
 * so walk out to the first opaque colour (or the white canvas) and paint the
 * layers back over it. A background image or gradient on the way cannot be
 * read from styles, so the result is { unverified } rather than a guess.
 */
export function effectiveBackground(layers) {
  const seen = [];
  let base = CANVAS;
  for (const layer of layers) {
    if (layer.image && layer.image !== "none") return { unverified: "background image or gradient" };
    const color = parseCssColor(layer.color);
    if (!color) return { unverified: `unreadable background colour ${layer.color}` };
    if (color.a >= 1) {
      base = color;
      break;
    }
    seen.push(color);
  }
  return { color: seen.reduceRight((below, top) => composite(top, below), base) };
}

function luminance({ r, g, b }) {
  const [R, G, B] = [r, g, b].map((c) => {
    c = c / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/** WCAG contrast ratio of a foreground (alpha allowed) over an opaque background. */
export function contrastRatio(fg, bg) {
  const l1 = luminance(composite(fg, bg));
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const cssRgb = ({ r, g, b }) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

/**
 * Validate a URL. Only allows http: and https: schemes.
 * Does not restrict private/internal IPs -- the server should be
 * bound to localhost (default) to limit SSRF exposure.
 */
function validateUrl(urlString) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error("Invalid URL format.");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http: and https: URLs are allowed.");
  }
  return parsed.href;
}

export function registerPlaywrightTools(server) {
  // ---- Tool: run_axe_scan ----
  server.registerTool(
    "run_axe_scan",
    {
      title: "Run axe-core Accessibility Scan",
      description:
        "Run an axe-core scan against a URL or HTML file and return the violations as findings.",
      inputSchema: z.object({
        url: z.string().describe("URL to scan (http or https)"),
        tags: z
          .array(z.string())
          .optional()
          .describe('axe-core tags to filter by (default: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], every WCAG 2.2 A and AA rule)'),
        include: z
          .array(z.string())
          .optional()
          .describe("CSS selectors to include in scan"),
        exclude: z
          .array(z.string())
          .optional()
          .describe("CSS selectors to exclude from scan"),
      }),
    },
    async ({ url, tags, include, exclude }) => {
      if (!(await isPlaywrightAvailable())) {
        return errorResult(NOT_INSTALLED_MSG);
      }
      const safeUrl = validateUrl(url);
      const axeTags = tags || ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

      try {
        const { chromium } = await import("playwright");
        const { default: AxeBuilder } = await import("@axe-core/playwright");
        const browser = await chromium.launch({ headless: true });
        try {
          // @axe-core/playwright refuses a page from browser.newPage(); it
          // needs one opened from a browser context.
          const context = await browser.newContext();
          const page = await context.newPage();
          await page.goto(safeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

          let builder = new AxeBuilder({ page }).withTags(axeTags);
          if (include) for (const sel of include) builder = builder.include(sel);
          if (exclude) for (const sel of exclude) builder = builder.exclude(sel);

          const results = await builder.analyze();
          const violations = results.violations || [];

          if (violations.length === 0) {
            return findingsResult(
              `axe-core scan complete: ${safeUrl}\n\nNo WCAG AA violations found.\nPasses: ${(results.passes || []).length} | Incomplete: ${(results.incomplete || []).length}`,
              [safeUrl],
              [],
              {
                passed: (results.passes || []).map((p) => p.id),
                notes: (results.incomplete || []).length
                  ? [`${results.incomplete.length} checks were incomplete and need manual review.`]
                  : undefined,
              },
            );
          }

          const lines = [
            `axe-core scan complete: ${safeUrl}`,
            `Violations: ${violations.length} | Passes: ${(results.passes || []).length}`,
            "",
          ];

          for (const v of violations) {
            lines.push(`[${v.impact?.toUpperCase() || "UNKNOWN"}] ${v.id}: ${v.help}`);
            lines.push(`  WCAG: ${(v.tags || []).filter(t => t.startsWith("wcag")).join(", ")}`);
            lines.push(`  Info: ${v.helpUrl || ""}`);
            for (const node of (v.nodes || []).slice(0, 3)) {
              lines.push(`  Element: ${(node.target || []).join(" > ")}`);
              if (node.failureSummary) {
                for (const line of node.failureSummary.split("\n").slice(0, 2)) {
                  lines.push(`    ${line.trim()}`);
                }
              }
            }
            if ((v.nodes || []).length > 3) lines.push(`  ... and ${v.nodes.length - 3} more elements`);
            lines.push("");
          }

          const structured = violations.map((v) => {
            const { wcag, also } = wcagFromAxeTags(v.tags);
            const firstNode = (v.nodes || [])[0];
            const out = {
              rule: v.id,
              wcag,
              severity: mapSeverity(v.impact),
              location: firstNode ? (firstNode.target || []).join(" > ") : safeUrl,
              summary: v.help || v.id,
              fix: v.helpUrl ? `${v.help || v.id}. See ${v.helpUrl}` : (v.help || v.id),
            };
            if (firstNode && firstNode.failureSummary) out.evidence = firstNode.failureSummary.slice(0, 500);
            if (also.length) out.evidence = `${out.evidence ? out.evidence + "\n" : ""}Also maps to: ${also.join(", ")}`;
            return out;
          });
          return findingsResult(lines.join("\n"), [safeUrl], structured);
        } finally {
          await browser.close();
        }
      } catch (err) {
        return errorResult(`axe-core scan failed: ${playwrightFailure(err)}`);
      }
    }
  );

  // ---- Tool: run_playwright_a11y_tree ----
  server.registerTool(
    "run_playwright_a11y_tree",
    {
      title: "Get Accessibility Tree",
      description: "Capture the accessibility tree of a page via Playwright. Shows how screen readers perceive the page structure.",
      inputSchema: z.object({
        url: z.string().describe("URL to analyze"),
        root: z.string().optional().describe("CSS selector for subtree root"),
      }),
    },
    async ({ url, root }) => {
      if (!(await isPlaywrightAvailable())) {
        return errorResult(NOT_INSTALLED_MSG);
      }
      const safeUrl = validateUrl(url);
      try {
        const { chromium } = await import("playwright");
        const browser = await chromium.launch({ headless: true });
        try {
          const page = await browser.newPage();
          await page.goto(safeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
          const locator = root ? page.locator(root) : page;
          const snapshot = await locator.ariaSnapshot();
          return findingsResult(`Accessibility Tree: ${safeUrl}\n\n${snapshot}`, [safeUrl], [], {
            notes: ["Accessibility tree snapshot captured; the tree itself is in the text content."],
          });
        } finally {
          await browser.close();
        }
      } catch (err) {
        return errorResult(`Failed to capture a11y tree: ${playwrightFailure(err)}`);
      }
    }
  );

  // ---- Tool: run_playwright_keyboard_scan ----
  server.registerTool(
    "run_playwright_keyboard_scan",
    {
      title: "Keyboard Navigation Scan",
      description: "Test keyboard navigation by tabbing through all interactive elements on a page. Reports focus order, focus visibility, and keyboard traps.",
      inputSchema: z.object({
        url: z.string().describe("URL to test"),
        maxTabs: z.number().optional().describe("Maximum Tab presses (default: 50)"),
      }),
    },
    async ({ url, maxTabs }) => {
      if (!(await isPlaywrightAvailable())) {
        return errorResult(NOT_INSTALLED_MSG);
      }
      const safeUrl = validateUrl(url);
      const limit = Math.min(maxTabs || 50, 200);
      try {
        const { chromium } = await import("playwright");
        const browser = await chromium.launch({ headless: true });
        try {
          const page = await browser.newPage();
          await page.goto(safeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
          const focusOrder = [];
          const seen = new Set();
          let trapped = false;

          for (let i = 0; i < limit; i++) {
            await page.keyboard.press("Tab");
            const info = await page.evaluate(() => {
              const el = document.activeElement;
              if (!el || el === document.body) return null;
              const tag = el.tagName.toLowerCase();
              const role = el.getAttribute("role") || "";
              const label = el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 50) || "";
              const id = el.id || "";
              const outline = getComputedStyle(el).outlineStyle;
              return { tag, role, label, id, outline, selector: el.tagName + (el.id ? `#${el.id}` : "") };
            });
            if (!info) continue;
            const key = `${info.tag}#${info.id}|${info.label}`;
            if (seen.has(key) && focusOrder.length > 2) {
              trapped = focusOrder.length < 3;
              break;
            }
            seen.add(key);
            focusOrder.push(info);
          }

          const lines = [`Keyboard Navigation: ${safeUrl}`, `Interactive elements found: ${focusOrder.length}`, ""];
          if (trapped) lines.push("WARNING: KEYBOARD TRAP DETECTED - focus cycles through fewer than 3 elements", "");
          const structured = [];
          if (trapped) {
            structured.push({
              rule: "keyboard-trap",
              wcag: "2.1.2 A",
              severity: "critical",
              location: safeUrl,
              summary: "Focus cycles through fewer than 3 elements; keyboard users cannot leave the trap.",
              fix: "Ensure focus can move through and out of every component using Tab and Shift+Tab.",
            });
          }
          for (let i = 0; i < focusOrder.length; i++) {
            const f = focusOrder[i];
            const vis = f.outline === "none" ? " [NO VISIBLE FOCUS]" : "";
            lines.push(`${i + 1}. <${f.tag}${f.role ? ` role="${f.role}"` : ""}> "${f.label}"${vis}`);
            if (f.outline === "none") {
              structured.push({
                rule: "focus-visible",
                wcag: "2.4.7 AA",
                severity: "serious",
                location: f.selector || `${safeUrl} tab stop ${i + 1}`,
                summary: `Focused element <${f.tag}> "${f.label}" has no visible focus indicator.`,
                fix: "Give the element a visible focus style (for example an outline) instead of outline: none.",
              });
            }
          }
          return findingsResult(lines.join("\n"), [safeUrl], structured, {
            passed: structured.length === 0 ? ["keyboard-trap", "focus-visible"] : undefined,
            notes: [`${focusOrder.length} interactive elements traversed.`],
          });
        } finally {
          await browser.close();
        }
      } catch (err) {
        return errorResult(`Keyboard scan failed: ${playwrightFailure(err)}`);
      }
    }
  );

  // ---- Tool: run_playwright_contrast_scan ----
  server.registerTool(
    "run_playwright_contrast_scan",
    {
      title: "Visual Contrast Scan",
      description: "Scan a page for text elements that fail WCAG AA contrast requirements by sampling computed styles.",
      inputSchema: z.object({
        url: z.string().describe("URL to scan"),
      }),
    },
    async ({ url }) => {
      if (!(await isPlaywrightAvailable())) {
        return errorResult(NOT_INSTALLED_MSG);
      }
      const safeUrl = validateUrl(url);
      try {
        const { chromium } = await import("playwright");
        const browser = await chromium.launch({ headless: true });
        try {
          const page = await browser.newPage();
          await page.goto(safeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

          const samples = await page.evaluate(() => {
            const textEls = document.querySelectorAll("p, span, a, button, label, li, td, th, h1, h2, h3, h4, h5, h6, input, textarea, select");
            return Array.from(textEls).slice(0, 100).map((el) => {
              const style = getComputedStyle(el);
              const layers = [];
              for (let node = el; node; node = node.parentElement) {
                const s = getComputedStyle(node);
                layers.push({ color: s.backgroundColor, image: s.backgroundImage });
              }
              return {
                tag: el.tagName.toLowerCase(),
                text: (el.textContent || "").trim().slice(0, 40),
                color: style.color,
                layers,
                fontSize: parseFloat(style.fontSize),
                fontWeight: parseInt(style.fontWeight) || 400,
                selector: el.tagName + (el.id ? `#${el.id}` : "") + (el.className ? `.${el.className.split(" ")[0]}` : ""),
              };
            });
          });

          const elements = [];
          const unverified = [];
          for (const s of samples) {
            const fg = parseCssColor(s.color);
            const bg = effectiveBackground(s.layers);
            if (!fg) {
              unverified.push({ ...s, reason: `unreadable text colour ${s.color}` });
              continue;
            }
            if (bg.unverified) {
              unverified.push({ ...s, reason: bg.unverified });
              continue;
            }
            const ratio = contrastRatio(fg, bg.color);
            const isLarge = s.fontSize >= 24 || (s.fontSize >= 18.66 && s.fontWeight >= 700);
            const required = isLarge ? 3.0 : 4.5;
            if (ratio < required) {
              elements.push({
                ...s,
                fgColor: s.color,
                bgColor: cssRgb(bg.color),
                ratio: Math.round(ratio * 100) / 100,
                required,
                isLarge,
              });
            }
          }
          const notes = [`Sampled ${samples.length} text elements; backgrounds are read through transparent layers to the nearest opaque ancestor or the white page.`];
          if (unverified.length) {
            notes.push(
              `Contrast not computed for ${unverified.length} text element${unverified.length === 1 ? "" : "s"}; check by hand: ` +
                unverified.map((u) => `${u.selector} (${u.reason})`).join(", ") + ".",
            );
          }

          if (elements.length === 0) {
            return findingsResult(
              `Contrast scan: ${safeUrl}\n\nNo contrast failures detected in sampled elements.\n${notes.join("\n")}`,
              [safeUrl],
              [],
              { passed: unverified.length ? undefined : ["contrast"], notes },
            );
          }

          const lines = [`Contrast scan: ${safeUrl}`, `Failures: ${elements.length}`, ...notes, ""];
          for (const e of elements) {
            lines.push(`[FAIL] <${e.tag}> "${e.text}" - ${e.ratio}:1 (need ${e.required}:1${e.isLarge ? ", large text" : ""})`);
            lines.push(`  Color: ${e.fgColor} on ${e.bgColor}`);
            lines.push(`  Selector: ${e.selector}`);
            lines.push("");
          }
          const structured = elements.map((e) => ({
            rule: "contrast",
            wcag: "1.4.3 AA",
            severity: "serious",
            location: e.selector,
            summary: `<${e.tag}> "${e.text}" has contrast ${e.ratio}:1 but needs ${e.required}:1${e.isLarge ? " (large text)" : ""}.`,
            fix: `Adjust the colours so the ratio reaches at least ${e.required}:1.`,
            evidence: `${e.fgColor} on ${e.bgColor}`,
          }));
          return findingsResult(lines.join("\n"), [safeUrl], structured, { notes });
        } finally {
          await browser.close();
        }
      } catch (err) {
        return errorResult(`Contrast scan failed: ${playwrightFailure(err)}`);
      }
    }
  );

  // ---- Tool: run_playwright_viewport_scan ----
  server.registerTool(
    "run_playwright_viewport_scan",
    {
      title: "Viewport Reflow Test",
      description: "Load the page at 320, 768, 1024 and 1280 CSS pixels wide and report horizontal scrolling, a WCAG 1.4.10 Reflow check that does not test zoom or text resize.",
      inputSchema: z.object({
        url: z.string().describe("URL to test"),
      }),
    },
    async ({ url }) => {
      if (!(await isPlaywrightAvailable())) {
        return errorResult(NOT_INSTALLED_MSG);
      }
      const safeUrl = validateUrl(url);
      try {
        const { chromium } = await import("playwright");
        const browser = await chromium.launch({ headless: true });
        try {
          const widths = [320, 768, 1024, 1280];
          const results = [];

          for (const width of widths) {
            const page = await browser.newPage({ viewport: { width, height: 800 } });
            await page.goto(safeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
            const info = await page.evaluate(() => ({
              hasHScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
              bodyWidth: document.documentElement.scrollWidth,
              viewportWidth: document.documentElement.clientWidth,
            }));
            results.push({ width, ...info });
            await page.close();
          }

          const lines = [`Viewport Reflow: ${safeUrl}`, ""];
          for (const r of results) {
            const status = r.hasHScroll ? "FAIL - horizontal scroll detected" : "PASS";
            lines.push(`${r.width}px: ${status} (content: ${r.bodyWidth}px)`);
          }
          const structured = results
            .filter((r) => r.hasHScroll)
            .map((r) => ({
              rule: "reflow",
              wcag: "1.4.10 AA",
              severity: "serious",
              location: `${safeUrl} at ${r.width}px viewport`,
              summary: `Content is ${r.bodyWidth}px wide in a ${r.width}px viewport, forcing horizontal scrolling.`,
              fix: "Let the content reflow to the viewport width instead of overflowing horizontally.",
            }));
          return findingsResult(lines.join("\n"), [safeUrl], structured, {
            passed: structured.length === 0 ? ["reflow"] : undefined,
          });
        } finally {
          await browser.close();
        }
      } catch (err) {
        return errorResult(`Viewport test failed: ${playwrightFailure(err)}`);
      }
    }
  );
}
