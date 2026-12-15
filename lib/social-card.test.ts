import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampText, evenSpaces, socialCardEyebrow, socialCardUrl, socialImagePath, socialTitleSize } from "./social-card.ts";

describe("socialImagePath", () => {
  it("names the home card", () => {
    assert.equal(socialImagePath("/"), "/og/home.png");
  });

  it("mirrors a nested route", () => {
    assert.equal(socialImagePath("/stacks/anthropic/"), "/og/stacks/anthropic.png");
    assert.equal(socialImagePath("/tools/compare/a-vs-b/"), "/og/tools/compare/a-vs-b.png");
  });
});

describe("socialCardEyebrow", () => {
  it("labels each kind of page", () => {
    assert.equal(socialCardEyebrow("/"), "Enterprise AI landscape");
    assert.equal(socialCardEyebrow("/stacks/"), "Vendor stacks");
    assert.equal(socialCardEyebrow("/stacks/anthropic/"), "Vendor stack");
    assert.equal(socialCardEyebrow("/tools/"), "Tool catalog");
    assert.equal(socialCardEyebrow("/tools/langgraph/"), "Tool profile");
    assert.equal(socialCardEyebrow("/tools/compare/"), "Comparisons");
    assert.equal(socialCardEyebrow("/tools/compare/a-vs-b/"), "Head to head");
    assert.equal(socialCardEyebrow("/agents/"), "Category");
    assert.equal(socialCardEyebrow("/use/"), "Stack layer");
    assert.equal(socialCardEyebrow("/privacy/"), "How this site works");
  });

  it("falls back to the site name for an unmapped route", () => {
    assert.equal(socialCardEyebrow("/something-new/"), "enterpriseai.tools");
  });
});

describe("clampText", () => {
  it("leaves short text alone and collapses whitespace", () => {
    assert.equal(clampText("  a   short\nline ", 40), "a short line");
  });

  it("cuts at a word boundary and adds an ellipsis", () => {
    const out = clampText("Claude models, apps, Claude Code and the Developer Platform", 30);
    assert.ok(out.length <= 30);
    assert.equal(out, "Claude models, apps, Claude…");
  });
});

describe("socialTitleSize", () => {
  it("shrinks as titles grow", () => {
    assert.ok(socialTitleSize("LangGraph") > socialTitleSize("Everything Anthropic makes, on one page"));
    assert.ok(socialTitleSize("Everything Anthropic makes, on one page") > socialTitleSize("x".repeat(90)));
  });
});

describe("evenSpaces", () => {
  it("swaps each run of spaces for a no-break space plus a break opportunity", () => {
    assert.equal(evenSpaces("a  b c"), "a ​b ​c");
  });
});

describe("socialCardUrl", () => {
  it("shows the bare host on the home page and drops the trailing slash elsewhere", () => {
    assert.equal(socialCardUrl("enterpriseai.tools", "/"), "enterpriseai.tools");
    assert.equal(socialCardUrl("enterpriseai.tools", "/stacks/anthropic/"), "enterpriseai.tools/stacks/anthropic");
  });

  it("cuts a long route to one line", () => {
    const out = socialCardUrl("enterpriseai.tools", `/tools/compare/${"x".repeat(80)}/`, 52);
    assert.equal(out.length, 52);
    assert.ok(out.endsWith("…"));
  });
});
