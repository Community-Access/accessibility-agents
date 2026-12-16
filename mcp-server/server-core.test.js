/**
 * A11y Agent Team — MCP Server Tests
 *
 * Tests for server-core.js: path validation, contrast calculation,
 * HTML analysis helpers, ZIP/Office parsing, PDF parsing, and MCP tool
 * integration via the SDK client.
 *
 * Run:  node --test server-core.test.js
 */

import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { join, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { writeFile, mkdir, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { McpServer } from "./lib/mcp-lite.js";

// Import the public export for path validation
import { validateFilePath, createServer } from "./server-core.js";

// =========================================================================
// Path Validation (CWE-22 / CWE-59)
// =========================================================================

describe("validateFilePath", () => {
  const cwd = process.cwd();
  const home = homedir();

  it("allows files under cwd for reads", () => {
    const result = validateFilePath(join(cwd, "package.json"));
    assert.equal(result, resolve(cwd, "package.json"));
  });

  it("allows files under home directory for reads", () => {
    const result = validateFilePath(join(home, "somefile.txt"));
    assert.equal(result, resolve(home, "somefile.txt"));
  });

  it("rejects paths outside home and cwd for reads", () => {
    // Use a path guaranteed to be outside both
    const outsidePath =
      process.platform === "win32" ? "Z:\\nonexistent\\evil.txt" : "/tmp/evil.txt";

    // Only reject if it's actually outside home and cwd
    const resolved = resolve(outsidePath);
    const underHome =
      resolved === home || resolved.startsWith(home + sep);
    const underCwd = resolved === cwd || resolved.startsWith(cwd + sep);

    if (!underHome && !underCwd) {
      assert.throws(() => validateFilePath(outsidePath), /must be within/);
    }
  });

  it("rejects traversal sequences", () => {
    // Try to escape cwd via ../../../
    const traversal = join(cwd, "..", "..", "..", "etc", "passwd");
    const resolved = resolve(traversal);
    const underHome =
      resolved === home || resolved.startsWith(home + sep);
    const underCwd = resolved === cwd || resolved.startsWith(cwd + sep);

    if (!underHome && !underCwd) {
      assert.throws(() => validateFilePath(traversal), /must be within/);
    }
  });

  it("restricts writes to cwd only", () => {
    // Writes under home (but not cwd) should fail
    if (!home.startsWith(cwd) && !cwd.startsWith(home)) {
      assert.throws(
        () => validateFilePath(join(home, "test.txt"), { write: true }),
        /current working directory/
      );
    }
  });

  it("allows writes under cwd", () => {
    const result = validateFilePath(join(cwd, "test-output.txt"), {
      write: true,
    });
    assert.ok(result.startsWith(cwd));
  });
});

// =========================================================================
// Contrast Calculation (via check_contrast tool)
// =========================================================================

describe("check_contrast tool", () => {
  let server;
  let callTool;

  before(async () => {
    server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      if (!tool) throw new Error(`Tool not found: ${name}`);
      return tool.handler(args, {});
    };
  });

  it("calculates black on white as 21:1", async () => {
    const result = await callTool("check_contrast", {
      foreground: "#000000",
      background: "#ffffff",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("21:1"), `Expected 21:1 ratio, got: ${text}`);
    assert.ok(text.includes("PASS"));
  });

  it("calculates white on white as 1:1", async () => {
    const result = await callTool("check_contrast", {
      foreground: "#ffffff",
      background: "#ffffff",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("1:1"), `Expected 1:1 ratio, got: ${text}`);
    assert.ok(text.includes("FAIL"));
  });

  it("handles 3-digit hex", async () => {
    const result = await callTool("check_contrast", {
      foreground: "#000",
      background: "#fff",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("21:1"));
  });

  it("reports fail for low contrast", async () => {
    const result = await callTool("check_contrast", {
      foreground: "#777777",
      background: "#888888",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("FAIL"));
  });

  it("handles invalid input gracefully", async () => {
    const result = await callTool("check_contrast", {
      foreground: "not-a-color",
      background: "#fff",
    });
    const text = result.content[0].text;
    // Invalid colors produce NaN ratio and FAIL verdicts
    assert.ok(text.includes("NaN") || text.includes("FAIL"));
  });
});

// =========================================================================
// Heading Structure Analysis
// =========================================================================

describe("check_heading_structure tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("detects proper heading hierarchy", async () => {
    const html = "<h1>Title</h1><h2>Section</h2><h3>Sub</h3>";
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("H1: Title"));
    assert.ok(text.includes("No heading issues"));
  });

  it("detects skipped heading levels", async () => {
    const html = "<h1>Title</h1><h3>Skipped</h3>";
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("Skipped heading level"));
  });

  it("detects multiple H1 elements", async () => {
    const html = "<h1>First</h1><h1>Second</h1>";
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("2") && text.includes("h1"));
  });

  it("detects missing H1", async () => {
    const html = "<h2>No H1</h2>";
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("No <h1>"));
  });

  it("reports an empty heading as a 2.4.6 finding", async () => {
    const html = "<h1>Title</h1><h2>Products</h2><h3></h3><h3>  <span></span> </h3>";
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("H3: (empty)"));
    const empty = result.structuredContent.findings.filter((f) => f.rule === "empty-heading");
    assert.equal(empty.length, 2);
    assert.equal(empty[0].wcag, "2.4.6 AA");
    assert.ok(empty[0].summary.startsWith("Empty heading: <h3> has no text."));
  });

  it("does not report a heading named by image alt or aria-label", async () => {
    const html = '<h1>Title</h1><h2><img src="logo.png" alt="Store news"></h2>' +
      '<h2 aria-label="Offers"></h2><h2 aria-labelledby="x"></h2>';
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(!text.includes("Empty heading"));
    assert.ok(text.includes("No heading issues"));
  });

  it("reports a heading whose only image has empty alt", async () => {
    const html = '<h1>Title</h1><h2><img src="x.png" alt=""></h2>';
    const result = await callTool("check_heading_structure", { html });
    assert.ok(result.content[0].text.includes("Empty heading: <h2>"));
  });

  it("finds the planted empty heading in example/index.html", async () => {
    const html = readFileSync(new URL("../example/index.html", import.meta.url), "utf8");
    const result = await callTool("check_heading_structure", { html });
    assert.ok(result.content[0].text.includes("Empty heading: <h4>"));
  });

  it("handles no headings", async () => {
    const html = "<p>No headings here</p>";
    const result = await callTool("check_heading_structure", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("No headings"));
  });
});

// =========================================================================
// Link Text Analysis
// =========================================================================

describe("check_link_text tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("passes good link text", async () => {
    const html = '<a href="/about">About our company</a>';
    const result = await callTool("check_link_text", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("No link text issues"));
  });

  it("detects ambiguous link text", async () => {
    const html = '<a href="/page">click here</a>';
    const result = await callTool("check_link_text", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("Ambiguous"));
  });

  it("detects links with no accessible name", async () => {
    const html = '<a href="/page"></a>';
    const result = await callTool("check_link_text", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("no accessible name"));
  });

  it("accepts aria-label on links", async () => {
    const html = '<a href="/page" aria-label="Go to product page"><img src="icon.png"></a>';
    const result = await callTool("check_link_text", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("No link text issues"));
  });

  it("detects read more as ambiguous", async () => {
    const html = '<a href="/more">Read more</a>';
    const result = await callTool("check_link_text", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("Ambiguous"));
  });
});

// =========================================================================
// Form Label Analysis
// =========================================================================

describe("check_form_labels tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("passes properly labeled inputs", async () => {
    const html = '<label for="email">Email</label><input type="text" id="email">';
    const result = await callTool("check_form_labels", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("All inputs have accessible labels"));
  });

  it("detects unlabeled inputs", async () => {
    const html = '<input type="text" name="search">';
    const result = await callTool("check_form_labels", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("no accessible label"));
  });

  it("accepts aria-label as valid label", async () => {
    const html = '<input type="text" aria-label="Search">';
    const result = await callTool("check_form_labels", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("All inputs have accessible labels"));
  });

  it("warns about placeholder-only inputs", async () => {
    const html = '<input type="text" placeholder="Search...">';
    const result = await callTool("check_form_labels", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("placeholder"));
  });

  it("skips hidden and submit inputs", async () => {
    const html =
      '<input type="hidden" name="csrf"><input type="submit" value="Go">';
    const result = await callTool("check_form_labels", { html });
    const text = result.content[0].text;
    assert.ok(text.includes("No form inputs"));
  });
});

// =========================================================================
// Guidelines Reference
// =========================================================================

describe("get_accessibility_guidelines tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  const components = [
    "modal",
    "tabs",
    "accordion",
    "combobox",
    "carousel",
    "form",
    "live-region",
    "navigation",
    "general",
  ];

  for (const component of components) {
    it(`returns guidelines for ${component}`, async () => {
      const result = await callTool("get_accessibility_guidelines", {
        component,
      });
      const text = result.content[0].text;
      assert.ok(text.length > 50, `Guidelines for ${component} should be substantial`);
      assert.ok(!text.includes("No guidelines found"));
    });
  }
});

// =========================================================================
// Server creation and tool registration
// =========================================================================

describe("createServer", () => {
  it("returns an MCP server instance", () => {
    const server = createServer();
    assert.ok(server instanceof McpServer);
  });

  it("registers all expected tools", () => {
    const server = createServer();
    const tools = server._registeredTools;

    const expectedCore = [
      "check_contrast",
      "get_accessibility_guidelines",
      "check_heading_structure",
      "check_link_text",
      "check_form_labels",
      "check_color_blindness",
      "check_reading_level",
    ];
    const expectedDocument = [
      "scan_office_document",
      "scan_pdf_document",
      "extract_document_metadata",
      "batch_scan_documents",
      "fix_document_metadata",
      "fix_document_headings",
    ];
    const expectedMedia = [
      "validate_caption_file",
    ];
    const expectedStatement = [
      "generate_accessibility_statement",
    ];
    const expectedCaching = [
      "check_audit_cache",
      "update_audit_cache",
    ];
    const expectedPlaywright = [
      "run_axe_scan",
      "run_playwright_a11y_tree",
      "run_playwright_keyboard_scan",
      "run_playwright_contrast_scan",
      "run_playwright_viewport_scan",
    ];
    const expectedPdf = ["run_verapdf_scan", "convert_pdf_form_to_html"];

    const allExpected = [
      ...expectedCore,
      ...expectedDocument,
      ...expectedMedia,
      ...expectedStatement,
      ...expectedCaching,
      ...expectedPlaywright,
      ...expectedPdf,
    ];

    for (const name of allExpected) {
      assert.ok(name in tools, `Tool "${name}" should be registered`);
    }

    const toolCount = Object.keys(tools).length;
    assert.ok(
      toolCount >= allExpected.length,
      `Expected at least ${allExpected.length} tools, got ${toolCount}`
    );
  });
});

// =========================================================================
// check_color_blindness tool
// =========================================================================

describe("check_color_blindness tool", () => {
  let callTool;
  before(() => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("simulates color blindness for a pair of colors", async () => {
    const result = await callTool("check_color_blindness", {
      colors: ["#FF0000", "#00FF00"],
    });
    const data = JSON.parse(result.content[0].text);
    assert.ok(data.protanopia, "Should have protanopia simulation");
    assert.ok(data.deuteranopia, "Should have deuteranopia simulation");
    assert.ok(data.tritanopia, "Should have tritanopia simulation");
    assert.ok(data.achromatopsia, "Should have achromatopsia simulation");
    assert.ok(data.protanopia[0].simulated.length === 2, "Should return simulated color pair");
    assert.ok(typeof data.protanopia[0].deltaE === "number", "Should return deltaE");
  });

  it("handles three or more colors", async () => {
    const result = await callTool("check_color_blindness", {
      colors: ["#FF0000", "#00FF00", "#0000FF"],
    });
    const data = JSON.parse(result.content[0].text);
    // 3 colors = 3 pairs
    assert.strictEqual(data.protanopia.length, 3);
  });
});

// =========================================================================
// check_reading_level tool
// =========================================================================

describe("check_reading_level tool", () => {
  let callTool;
  before(() => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("analyzes simple text at a low reading level", async () => {
    const result = await callTool("check_reading_level", {
      text: "The cat sat on the mat. The dog ran in the park. It was a nice day.",
    });
    const data = JSON.parse(result.content[0].text);
    assert.ok(data.scores.fleschReadingEase.score > 60, "Simple text should be easy to read");
    assert.ok(data.scores.fleschKincaidGrade < 10, "Simple text should be low grade level");
    assert.ok(data.statistics.words > 0, "Should count words");
    assert.ok(data.statistics.sentences > 0, "Should count sentences");
  });

  it("returns WCAG 3.1.5 pass/fail", async () => {
    const result = await callTool("check_reading_level", {
      text: "Click the button to submit your form. Enter your name and email address.",
    });
    const data = JSON.parse(result.content[0].text);
    assert.strictEqual(data.wcag.criterion, "3.1.5 Reading Level (AAA)");
    assert.ok(typeof data.wcag.passes === "boolean");
  });
});

// =========================================================================
// generate_accessibility_statement tool
// =========================================================================

describe("generate_accessibility_statement tool", () => {
  let callTool;
  before(() => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("generates a W3C model statement", async () => {
    const result = await callTool("generate_accessibility_statement", {
      organization: "Test Corp",
      websiteUrl: "https://example.com",
      contactEmail: "a11y@example.com",
      conformanceStatus: "partially",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("# Accessibility Statement"));
    assert.ok(text.includes("Test Corp"));
    assert.ok(text.includes("partially conformant"));
    assert.ok(text.includes("a11y@example.com"));
    assert.ok(!text.includes("Enforcement"), "W3C format should not include EU enforcement section");
  });

  it("generates an EU model statement with enforcement section", async () => {
    const result = await callTool("generate_accessibility_statement", {
      organization: "EU Org",
      websiteUrl: "https://eu-example.com",
      contactEmail: "contact@eu-example.com",
      conformanceStatus: "fully",
      format: "eu",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("fully conformant"));
    assert.ok(text.includes("Enforcement"), "EU format should include enforcement section");
    assert.ok(text.includes("Annual Review"), "EU format should include annual review");
  });

  it("includes known limitations when provided", async () => {
    const result = await callTool("generate_accessibility_statement", {
      organization: "Test",
      websiteUrl: "https://example.com",
      contactEmail: "test@example.com",
      conformanceStatus: "partially",
      knownLimitations: [
        { description: "Video captions incomplete", wcag: "1.2.2", workaround: "Transcripts available" },
      ],
    });
    const text = result.content[0].text;
    assert.ok(text.includes("Video captions incomplete"));
    assert.ok(text.includes("1.2.2"));
    assert.ok(text.includes("Transcripts available"));
  });
});

// =========================================================================
// Office document scanning (integration with test fixtures)
// =========================================================================

describe("scan_office_document tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("rejects unsupported file types", async () => {
    const result = await callTool("scan_office_document", {
      filePath: "/tmp/test.txt",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("Unsupported"));
  });

  it("handles missing files gracefully", async () => {
    const result = await callTool("scan_office_document", {
      filePath: join(process.cwd(), "nonexistent.docx"),
    });
    const text = result.content[0].text;
    assert.ok(
      text.includes("Cannot read") || text.includes("ENOENT"),
      `Expected read error, got: ${text}`
    );
  });
});

// =========================================================================
// PDF scanning
// =========================================================================

describe("scan_pdf_document tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("rejects non-PDF files", async () => {
    const result = await callTool("scan_pdf_document", {
      filePath: "/tmp/test.docx",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("must be a .pdf"));
  });

  it("handles missing files gracefully", async () => {
    const result = await callTool("scan_pdf_document", {
      filePath: join(process.cwd(), "nonexistent.pdf"),
    });
    const text = result.content[0].text;
    assert.ok(
      text.includes("Cannot read") || text.includes("ENOENT"),
      `Expected read error, got: ${text}`
    );
  });

  // A tagged PDF laid out the way WeasyPrint and most current writers save
  // one: the catalog, page, structure tree, Info and font objects sit in a
  // compressed object stream, and the page content is compressed (issue #297).
  // With `bookmark`, an outline item with that /Title comes first in the
  // object stream; `infoTitle: null` leaves /Title out of the Info dictionary.
  function compressedTaggedPdf({ infoTitle = "(Repro)", bookmark = null } = {}) {
    const outlines = bookmark === null ? "" : " /Outlines 12 0 R";
    const objects = [
      ...(bookmark === null ? [] : [
        [13, `<< /Title (${bookmark}) /Parent 12 0 R >>`],
        [12, "<< /Type /Outlines /First 13 0 R /Last 13 0 R /Count 1 >>"],
      ]),
      [1, `<< /Type /Catalog /Pages 2 0 R /MarkInfo << /Marked true >> /StructTreeRoot 5 0 R /Lang (en)${outlines} >>`],
      [2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>"],
      [3, "<< /Type /Page /Parent 2 0 R /Contents 8 0 R /Resources << /Font << /F1 6 0 R >> >> /StructParents 0 >>"],
      [4, infoTitle === null ? "<< /Producer (Repro) >>" : `<< /Title ${infoTitle} >>`],
      [5, "<< /Type /StructTreeRoot /K [] >>"],
      [6, "<< /Type /Font /Subtype /TrueType /BaseFont /Repro /FontDescriptor 7 0 R /ToUnicode 10 0 R >>"],
      [7, "<< /Type /FontDescriptor /FontName /Repro /FontFile2 11 0 R >>"],
    ];
    let header = "";
    let body = "";
    for (const [num, obj] of objects) {
      header += `${num} ${body.length} `;
      body += `${obj}\n`;
    }
    const objStm = deflateSync(Buffer.from(header + body, "latin1"));
    const content = deflateSync(Buffer.from("/P << /MCID 0 >> BDC BT /F1 12 Tf 72 720 Td (Hello) Tj ET EMC", "latin1"));
    const stream = (num, dict, data) => Buffer.concat([
      Buffer.from(`${num} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`, "latin1"),
      data,
      Buffer.from("\nendstream\nendobj\n", "latin1"),
    ]);
    return Buffer.concat([
      Buffer.from("%PDF-1.7\n", "latin1"),
      stream(9, `/Type /ObjStm /N ${objects.length} /First ${header.length} /Filter /FlateDecode`, objStm),
      stream(8, "/Filter /FlateDecode", content),
      Buffer.from("trailer\n<< /Root 1 0 R /Info 4 0 R >>\n%%EOF\n", "latin1"),
    ]);
  }

  it("reads tags, title, language, text and fonts from compressed object streams", async () => {
    const file = join(process.cwd(), ".tmp-compressed-tagged.pdf");
    await writeFile(file, compressedTaggedPdf());
    try {
      const result = await callTool("scan_pdf_document", { filePath: file });
      const text = result.content[0].text;
      for (const rule of ["pdf-tagged", "pdf-structure-tree", "pdf-title", "pdf-language", "pdf-text-content", "pdf-fonts", "pdf-unicode"]) {
        assert.ok(!text.includes(`${rule}:`), `Unexpected ${rule} finding: ${text}`);
      }
      assert.match(text, /Tagged: Yes \| Language: en/);
    } finally {
      await rm(file, { force: true });
    }
  });

  it("does not take a bookmark title for the document title", async () => {
    const file = join(process.cwd(), ".tmp-bookmark-title.pdf");
    await writeFile(file, compressedTaggedPdf({ infoTitle: null, bookmark: "Bookmark" }));
    try {
      const scan = (await callTool("scan_pdf_document", { filePath: file })).content[0].text;
      assert.ok(scan.includes("pdf-title:"), `Expected pdf-title finding: ${scan}`);
      const metadata = (await callTool("extract_document_metadata", { filePath: file })).content[0].text;
      assert.match(metadata, /Title: NOT SET/);
      assert.match(metadata, /Title: FAIL/);
    } finally {
      await rm(file, { force: true });
    }
  });

  it("reads the title from the Info dictionary, not from a bookmark before it", async () => {
    const file = join(process.cwd(), ".tmp-info-and-bookmark-title.pdf");
    await writeFile(file, compressedTaggedPdf({ bookmark: "Bookmark" }));
    try {
      const metadata = (await callTool("extract_document_metadata", { filePath: file })).content[0].text;
      assert.match(metadata, /Title: Repro \|/);
      assert.match(metadata, /Title: PASS/);
    } finally {
      await rm(file, { force: true });
    }
  });

  it("does not take a bookmark title for the document title in an uncompressed PDF", async () => {
    const file = join(process.cwd(), ".tmp-uncompressed-bookmark-title.pdf");
    const pdf = Buffer.from(
      "%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R /Outlines 3 0 R >>\nendobj\n" +
      "2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n" +
      "3 0 obj\n<< /Type /Outlines /First 4 0 R /Last 4 0 R /Count 1 >>\nendobj\n" +
      "4 0 obj\n<< /Title (Bookmark) /Parent 3 0 R >>\nendobj\n" +
      "5 0 obj\n<< /Producer (Repro) >>\nendobj\n" +
      "trailer\n<< /Root 1 0 R /Info 5 0 R >>\n%%EOF\n",
      "latin1"
    );
    await writeFile(file, pdf);
    try {
      const scan = (await callTool("scan_pdf_document", { filePath: file })).content[0].text;
      assert.ok(scan.includes("pdf-title:"), `Expected pdf-title finding: ${scan}`);
    } finally {
      await rm(file, { force: true });
    }
  });

  it("still reports an untagged PDF whose Flate stream cannot be inflated", async () => {
    const file = join(process.cwd(), ".tmp-damaged-stream.pdf");
    const pdf = Buffer.from(
      "%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n" +
      "2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n" +
      "3 0 obj\n<< /Filter /FlateDecode /Length 8 >>\nstream\nnot zlib\nendstream\nendobj\n" +
      "trailer\n<< /Root 1 0 R >>\n%%EOF\n",
      "latin1"
    );
    await writeFile(file, pdf);
    try {
      const result = await callTool("scan_pdf_document", { filePath: file });
      const text = result.content[0].text;
      assert.ok(text.includes("pdf-tagged:"), `Expected pdf-tagged finding: ${text}`);
      assert.ok(text.includes("pdf-text-content:"), `Expected pdf-text-content finding: ${text}`);
    } finally {
      await rm(file, { force: true });
    }
  });
});

// =========================================================================
// Batch scanning
// =========================================================================

describe("batch_scan_documents tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("returns empty result for no files", async () => {
    const result = await callTool("batch_scan_documents", { filePaths: [] });
    const text = result.content[0].text;
    assert.ok(text.includes("No files"));
  });

  it("rejects too many files", async () => {
    const paths = Array.from({ length: 51 }, (_, i) => `/tmp/file${i}.docx`);
    const result = await callTool("batch_scan_documents", {
      filePaths: paths,
    });
    const text = result.content[0].text;
    assert.ok(text.includes("Too many") || text.includes("Maximum"));
  });
});

// =========================================================================
// Metadata extraction
// =========================================================================

describe("extract_document_metadata tool", () => {
  let callTool;

  before(async () => {
    const server = createServer();
    callTool = async (name, args) => {
      const tool = server._registeredTools[name];
      return tool.handler(args, {});
    };
  });

  it("rejects unsupported file types", async () => {
    const result = await callTool("extract_document_metadata", {
      filePath: "/tmp/test.txt",
    });
    const text = result.content[0].text;
    assert.ok(text.includes("Unsupported"));
  });
});

// =========================================================================
// MCP Prompts
// =========================================================================

describe("MCP Prompts", () => {
  let server;

  before(() => {
    server = createServer();
  });

  it("registers audit-page, check-component, and explain-wcag prompts", () => {
    const prompts = server._registeredPrompts;
    assert.ok("audit-page" in prompts, "audit-page prompt registered");
    assert.ok("check-component" in prompts, "check-component prompt registered");
    assert.ok("explain-wcag" in prompts, "explain-wcag prompt registered");
  });

  it("audit-page returns structured audit instruction", async () => {
    const prompt = server._registeredPrompts["audit-page"];
    const result = await prompt.callback({ url: "https://example.com", level: "AA" }, {});
    assert.ok(result.messages.length > 0);
    const text = result.messages[0].content.text;
    assert.ok(text.includes("WCAG 2.2 Level AA"));
    assert.ok(text.includes("https://example.com"));
    assert.ok(text.includes("run_axe_scan"));
  });

  it("check-component returns guidelines for known component", async () => {
    const prompt = server._registeredPrompts["check-component"];
    const result = await prompt.callback({ component: "modal" }, {});
    const text = result.messages[0].content.text;
    assert.ok(text.includes("Modal"));
    assert.ok(text.includes("<dialog>"));
  });

  it("explain-wcag returns explanation request", async () => {
    const prompt = server._registeredPrompts["explain-wcag"];
    const result = await prompt.callback({ criterion: "1.4.3" }, {});
    const text = result.messages[0].content.text;
    assert.ok(text.includes("1.4.3"));
    assert.ok(text.includes("common violations"));
  });
});

// =========================================================================
// MCP Resources
// =========================================================================

describe("MCP Resources", () => {
  let server;

  before(() => {
    server = createServer();
  });

  it("registers wcag-guidelines and scan-config-template as templates, supported-tools as a resource", () => {
    const templates = server._registeredResourceTemplates;
    assert.ok(templates["wcag-guidelines"], "wcag-guidelines registered as a template");
    assert.ok(templates["scan-config-template"], "scan-config-template registered as a template");
    assert.equal(templates["wcag-guidelines"].resourceTemplate.uriTemplate.toString(), "a11y://guidelines/{component}");
    assert.equal(templates["scan-config-template"].resourceTemplate.uriTemplate.toString(), "a11y://config/{profile}");
    assert.ok(server._registeredResources["a11y://tools"], "supported-tools registered");
  });

  it("wcag-guidelines returns markdown content for modal", async () => {
    const template = server._registeredResourceTemplates["wcag-guidelines"];
    const result = await template.readCallback(new URL("a11y://guidelines/modal"), { component: "modal" }, {});
    assert.ok(result.contents.length > 0);
    assert.ok(result.contents[0].text.includes("Modal"));
    assert.equal(result.contents[0].mimeType, "text/markdown");
  });

  it("supported-tools returns tool listing", async () => {
    const resource = server._registeredResources["a11y://tools"];
    const result = await resource.readCallback(new URL("a11y://tools"), {});
    const text = result.contents[0].text;
    assert.ok(text.includes("check_contrast"));
    assert.ok(text.includes("check_heading_structure"));
  });

  it("scan-config-template returns JSON for moderate profile", async () => {
    const template = server._registeredResourceTemplates["scan-config-template"];
    const result = await template.readCallback(new URL("a11y://config/moderate"), { profile: "moderate" }, {});
    assert.equal(result.contents[0].mimeType, "application/json");
    const config = JSON.parse(result.contents[0].text);
    assert.ok(Array.isArray(config.severity));
    assert.ok(config.severity.includes("critical"));
  });
});

describe("Office and ePub scan configuration", () => {
  it("reads the per-format block that the office config schema defines", async () => {
    const { officeConfigFor } = await import("./server-core.js");
    const defaults = { enabled: true, disabledRules: [], severityFilter: ["error", "warning", "tip"] };
    const parsed = {
      version: "1.0",
      docx: { enabled: true, disabledRules: ["DOCX-E004"], severityFilter: ["error"] },
      pptx: { enabled: false, disabledRules: [], severityFilter: ["error", "warning"] },
    };
    const docx = officeConfigFor("C:/work/report.DOCX", defaults, parsed);
    assert.deepEqual(docx.severityFilter, ["error"]);
    assert.deepEqual(docx.disabledRules, ["DOCX-E004"]);
    assert.equal(officeConfigFor("deck.pptx", defaults, parsed).enabled, false);
    // A format with no block falls back to the defaults.
    assert.deepEqual(officeConfigFor("book.xlsx", defaults, parsed).severityFilter, ["error", "warning", "tip"]);
  });

  it("still honours the older flat shape", async () => {
    const { officeConfigFor } = await import("./server-core.js");
    const cfg = officeConfigFor("a.docx", { severityFilter: ["error", "warning", "tip"] }, { severityFilter: ["error"] });
    assert.deepEqual(cfg.severityFilter, ["error"]);
  });

  it("maps only to rule IDs that exist in the skills' rule sets", async () => {
    const { OFFICE_RULE_ALIASES } = await import("./server-core.js");
    const fs = await import("node:fs");
    const path = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    // fileURLToPath, not URL.pathname: on Windows the pathname is /D:/..., which
    // path.resolve turns into D:\D:\...
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const sets = {
      ".docx": "skills/word-accessibility/references/complete-rule-set.md",
      ".pptx": "skills/powerpoint-accessibility/references/complete-rule-set.md",
      ".xlsx": "skills/excel-accessibility/references/complete-rule-set.md",
    };
    for (const [ext, file] of Object.entries(sets)) {
      const text = fs.readFileSync(path.join(root, file), "utf8");
      for (const id of Object.values(OFFICE_RULE_ALIASES[ext])) {
        assert.ok(text.includes(`| ${id} |`), `${id} is not in ${file}`);
      }
    }
  });
});

describe("wcagFromAxeTags", async () => {
  const { wcagFromAxeTags } = await import("./tools/playwright-tools.js");
  it("maps axe tags to the findings-contract wcag field", () => {
    assert.deepEqual(wcagFromAxeTags(["cat.forms", "wcag2a", "wcag412", "wcag131"]), {
      wcag: "4.1.2 A",
      also: ["1.3.1 A"],
    });
  });
  it("returns n/a when no criterion tag is present", () => {
    assert.deepEqual(wcagFromAxeTags(["best-practice"]), { wcag: "n/a", also: [] });
  });
  it("maps the WCAG 2.2 target-size tag", () => {
    assert.equal(wcagFromAxeTags(["wcag22aa", "wcag258"]).wcag, "2.5.8 AA");
  });
});

describe("playwrightFailure", async () => {
  const { playwrightFailure } = await import("./tools/playwright-tools.js");
  it("replaces the missing-browser banner with one plain sentence", () => {
    const err = new Error(
      "browserType.launch: Executable doesn't exist at C:\\chrome.exe\n" +
        "\u2554\u2550\u2550\u2557\n" +
        "\u2551 Please run the following command to download new browsers: \u2551\n" +
        "\u2551     npx playwright install \u2551\n" +
        "\u255a\u2550\u2550\u255d",
    );
    const text = playwrightFailure(err);
    assert.match(text, /npx playwright install chromium/);
    assert.match(text, /^[\x20-\x7E]+$/);
  });
  it("keeps the words of any other failure, in plain ASCII", () => {
    const err = new Error("net::ERR_CONNECTION_REFUSED \u2014 retry\n\u2550\u2550\u2550");
    assert.equal(playwrightFailure(err), "net::ERR_CONNECTION_REFUSED retry");
  });
});

describe("hosted tool set", () => {
  it("offers only tools that touch no file and fetch no address", async () => {
    const { HOSTED_TOOLS } = await import("./server-core.js");
    const before = process.env.A11Y_MCP_TOOLSET;
    process.env.A11Y_MCP_TOOLSET = "hosted";
    try {
      const names = Object.keys(createServer()._registeredTools).sort();
      assert.deepEqual(names, [...HOSTED_TOOLS].sort());
    } finally {
      if (before === undefined) delete process.env.A11Y_MCP_TOOLSET;
      else process.env.A11Y_MCP_TOOLSET = before;
    }
  });
});

describe("scan_uploaded_document and get_specialist", () => {
  let call;
  let uploadRoot;

  before(async () => {
    const tools = await import("./tools/hosted-document-tools.js");
    uploadRoot = tools.UPLOAD_ROOT;
    const before = process.env.A11Y_MCP_TOOLSET;
    process.env.A11Y_MCP_TOOLSET = "hosted";
    const server = createServer();
    if (before === undefined) delete process.env.A11Y_MCP_TOOLSET;
    else process.env.A11Y_MCP_TOOLSET = before;
    call = (name, args) => server._callTool({ name, arguments: args }, {});
  });

  const b64 = (s) => Buffer.from(s).toString("base64");

  it("scans an uploaded PDF with the PDF scanner and leaves nothing behind", async () => {
    const pdf = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
    const result = await call("scan_uploaded_document", { filename: "handout.pdf", content_base64: b64(pdf) });
    assert.ok(!result.isError, JSON.stringify(result));
    const text = result.content.map((c) => c.text).join("\n");
    assert.match(text, /not tagged/i);
    assert.match(text, /pdf-accessibility/);
    assert.ok(!JSON.stringify(result).includes(uploadRoot), "the temp path leaked into the result");
    const { readdirSync, existsSync } = await import("node:fs");
    // downloads/ holds write_document_alt_text's one-hour files, not uploads.
    const scans = existsSync(uploadRoot) ? readdirSync(uploadRoot).filter((n) => n.startsWith("scan-")) : [];
    assert.equal(scans.length, 0, "the upload was kept");
  });

  it("scans Markdown and HTML uploads", async () => {
    const md = await call("scan_uploaded_document", {
      filename: "notes.md", content_base64: b64("# Notes\n\n![](chart.png)\n") });
    assert.ok(md.structuredContent.findings.some((f) => /alt/i.test(f.rule)));
    const html = await call("scan_uploaded_document", {
      filename: "page.html", content_base64: b64('<h1>T</h1><h3>S</h3><a href="/x">click here</a>') });
    assert.deepEqual(html.structuredContent.scope, ["page.html"]);
    assert.ok(html.structuredContent.findings.length >= 2);
  });

  it("refuses other types, empty files and paths in the name", async () => {
    const exe = await call("scan_uploaded_document", { filename: "x.exe", content_base64: "TVo=" });
    assert.ok(exe.isError && /Unsupported/.test(exe.content[0].text));
    const empty = await call("scan_uploaded_document", { filename: "a.pdf", content_base64: "" });
    assert.ok(empty.isError);
    const sneaky = await call("scan_uploaded_document", {
      filename: "../../etc/passwd.md", content_base64: b64("# Hi\n") });
    assert.ok(!sneaky.isError);
    assert.ok(!JSON.stringify(sneaky).includes("etc/"), "the name kept its path");
  });

  it("returns a specialist's instructions, and the list", async () => {
    const word = await call("get_specialist", { name: "word-accessibility" });
    assert.ok(!word.isError && word.content[0].text.length > 1000);
    const list = await call("get_specialist", {});
    assert.match(list.content[0].text, /word-accessibility/);
    const missing = await call("get_specialist", { name: "../package.json" });
    assert.ok(missing.isError);
  });
});

describe("extract_document_images and write_document_alt_text", () => {
  let call;
  const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
    "base64",
  );

  before(async () => {
    const before = process.env.A11Y_MCP_TOOLSET;
    process.env.A11Y_MCP_TOOLSET = "hosted";
    const server = createServer();
    if (before === undefined) delete process.env.A11Y_MCP_TOOLSET;
    else process.env.A11Y_MCP_TOOLSET = before;
    call = (name, args) => server._callTool({ name, arguments: args }, {});
  });

  async function wordFile() {
    const { writeZip } = await import("./lib/zip.js");
    const drawing = (id, descr) =>
      `<w:p><w:r><w:drawing><wp:inline><wp:docPr id="${id}" name="Picture ${id}"${descr ? ` descr="${descr}"` : ""}/>` +
      `<a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rId9"/></pic:blipFill></pic:pic>` +
      `</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    const doc = `<?xml version="1.0"?><w:document xmlns:w="w" xmlns:wp="wp" xmlns:a="a" xmlns:pic="pic" xmlns:r="r"><w:body>` +
      `<w:p><w:r><w:t>Enrollment by term</w:t></w:r></w:p>${drawing(1, "old")}${drawing(2, "")}</w:body></w:document>`;
    const rels = `<?xml version="1.0"?><Relationships><Relationship Id="rId9" Target="media/image1.png"/></Relationships>`;
    const entry = (name, data) => ({ name, method: 0, raw: Buffer.from(data), crc: 0, cSize: 0, uSize: 0 });
    const parts = [entry("[Content_Types].xml", "<Types/>"), entry("word/document.xml", doc),
      entry("word/_rels/document.xml.rels", rels), entry("word/media/image1.png", PNG)];
    // writeZip computes CRCs and sizes for replaced parts, so mark them all replaced.
    return writeZip(parts, new Map(parts.map((p) => [p.name, p.raw])));
  }

  it("returns each picture as an image with its key, place and alt text", async () => {
    const file = await wordFile();
    const result = await call("extract_document_images", { filename: "s.docx", content_base64: file.toString("base64") });
    assert.ok(!result.isError, JSON.stringify(result).slice(0, 300));
    assert.deepEqual(result.structuredContent.items.map((i) => [i.key, i.current_alt]), [["docx:1", "old"], ["docx:2", ""]]);
    const images = result.content.filter((c) => c.type === "image");
    assert.equal(images.length, 2);
    assert.equal(images[0].mimeType, "image/png");
    assert.match(result.content.map((c) => c.text || "").join("\n"), /Enrollment by term/);
  });

  it("writes alt text back by key and escapes it", async () => {
    const file = await wordFile();
    const result = await call("write_document_alt_text", {
      filename: "s.docx", content_base64: file.toString("base64"),
      alts: { "docx:2": "Chart: A & B <compared>", "docx:9": "no such picture", "../x": "bad key" },
    });
    assert.ok(!result.isError, JSON.stringify(result).slice(0, 300));
    const blob = result.content.find((c) => c.type === "resource").resource.blob;
    const { readZip, entryText } = await import("./lib/zip.js");
    const xml = entryText(readZip(Buffer.from(blob, "base64")).find((e) => e.name === "word/document.xml"));
    assert.match(xml, /descr="old"/);
    assert.match(xml, /descr="Chart: A &amp; B &lt;compared&gt;"/);
    assert.match(result.content[0].text, /1 picture/);
  });

  it("refuses PDFs for writing, unknown keys, and private links", async () => {
    const pdf = await call("write_document_alt_text", { filename: "a.pdf", content_base64: Buffer.from("%PDF-1.4").toString("base64"), alts: { "pdf:1": "x" } });
    assert.ok(pdf.isError);
    const file = await wordFile();
    const none = await call("write_document_alt_text", { filename: "s.docx", content_base64: file.toString("base64"), alts: { "docx:7": "x" } });
    assert.ok(none.isError && /matched/.test(none.content[0].text));
    for (const url of ["http://127.0.0.1/a.docx", "http://169.254.169.254/latest", "http://localhost/a.docx",
      "http://[::1]/a.docx", "http://10.0.0.5/a.docx", "file:///etc/passwd", "https://example.com:8443/a.docx"]) {
      const r = await call("extract_document_images", { url });
      assert.ok(r.isError, `${url} was fetched`);
    }
  });

  it("knows which addresses are private", async () => {
    const { isBlockedAddress, directDownloadUrl } = await import("./lib/public-fetch.js");
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      assert.ok(isBlockedAddress(ip), ip);
    }
    for (const ip of ["8.8.8.8", "107.175.91.158", "2606:4700::1111"]) assert.ok(!isBlockedAddress(ip), ip);
    assert.equal(directDownloadUrl("https://drive.google.com/file/d/AbC_1/view?usp=sharing"), "https://drive.google.com/uc?export=download&id=AbC_1");
    assert.match(directDownloadUrl("https://1drv.ms/w/s!abc"), /download=1/);
  });
});
