import { describe, expect, it } from "vitest";

import type { ElementSpec } from "@/domain/design-spec";
import {
  applyDefinition,
  buildCollection,
  validateDefinition,
  withCss,
} from "@/design-system/collection";
import { CSS_PROPERTIES, cssText, mergeCss, validateCss } from "@/design-system/element-css";
import { ENGINE_VOCABULARY, tokenVar, vocabularyFor } from "@/design-system/vocabulary";

const AUTHOR = { name: "agent", kind: "agent" as const };
const NOW = "2026-12-13T10:00:00Z";
const ctx = { projectId: "p", author: AUTHOR, now: NOW };

describe("tokenVar", () => {
  it("turns dotted ids into hyphenated custom properties and leaves plain names alone", () => {
    expect(tokenVar("color.surface.canvas.dark")).toBe("--color-surface-canvas-dark");
    expect(tokenVar("paper")).toBe("--paper");
    expect(tokenVar("font-mono")).toBe("--font-mono");
  });
});

describe("validateCss", () => {
  const v = ENGINE_VOCABULARY;

  it("accepts tokens, lengths and keywords for known states", () => {
    const css = {
      default: {
        "background-color": "var(--paper)",
        color: "var(--foreground)",
        "border-width": "1px",
        "font-family": "var(--font-mono)",
        "font-size": "14px",
        "font-weight": "600",
        "letter-spacing": "-0.02em",
        "text-transform": "uppercase",
        "padding-block": "8px",
        "padding-inline": "0",
      },
      hover: { "text-decoration-line": "underline" },
    };
    expect(validateCss(css, v)).toEqual([]);
  });

  it("refuses an unknown state, property and token", () => {
    expect(validateCss({ wobbling: {} }, v)[0]).toMatch(/wobbling/);
    expect(validateCss({ default: { "box-shadow": "none" } }, v)[0]).toMatch(/box-shadow/);
    expect(validateCss({ default: { color: "var(--nope)" } }, v)[0]).toMatch(/not a valid value/);
    expect(validateCss({ default: { "font-family": "var(--paper)" } }, v)[0]).toMatch(/valid/);
  });

  it("refuses declarations that could escape the style attribute", () => {
    for (const value of [
      "red;position:fixed",
      "url(x)",
      "var(--paper) }",
      "@import",
      "/*x*/",
      "a\\b",
    ]) {
      expect(validateCss({ default: { color: value } }, v), value).not.toEqual([]);
    }
  });

  it("refuses written-out colours and out-of-range lengths", () => {
    expect(validateCss({ default: { color: "#fff" } }, v)).not.toEqual([]);
    expect(validateCss({ default: { color: "rgb(0 0 0)" } }, v)).not.toEqual([]);
    expect(validateCss({ default: { "font-size": "400px" } }, v)).not.toEqual([]);
    expect(validateCss({ default: { "font-size": "12" } }, v)).not.toEqual([]);
    expect(validateCss({ default: { "padding-block": "-4px" } }, v)).not.toEqual([]);
  });

  it("refuses values that are not strings and shapes that are not objects", () => {
    expect(validateCss({ default: { color: 4 } }, v)).not.toEqual([]);
    expect(validateCss([], v)).not.toEqual([]);
    expect(validateCss({ default: "color:red" }, v)).not.toEqual([]);
    expect(validateCss(null, v)).not.toEqual([]);
  });

  it("does not treat inherited names as allowed properties", () => {
    expect(validateCss({ default: { constructor: "x" } }, v)).not.toEqual([]);
    expect(Object.hasOwn(CSS_PROPERTIES, "toString")).toBe(false);
    expect(validateCss({ default: { __proto__x: "x" } }, v)).not.toEqual([]);
  });
});

describe("mergeCss", () => {
  const existing = { default: { color: "var(--foreground)" }, hover: { color: "var(--cobalt)" } };

  it("replaces only the states given and keeps the rest", () => {
    const next = mergeCss(existing, { hover: { "font-weight": "700" } });
    expect(next).toEqual({
      default: { color: "var(--foreground)" },
      hover: { "font-weight": "700" },
    });
  });

  it("clears a state given as empty and does not change its inputs", () => {
    const next = mergeCss(existing, { hover: {} });
    expect(next).toEqual({ default: { color: "var(--foreground)" } });
    expect(existing.hover).toEqual({ color: "var(--cobalt)" });
  });

  it("keeps everything when nothing is given", () => {
    expect(mergeCss(existing, undefined)).toEqual(existing);
    expect(mergeCss(undefined, undefined)).toEqual({});
  });
});

describe("cssText", () => {
  it("writes declarations in order", () => {
    expect(cssText({ color: "var(--ink)", "font-size": "12px" })).toBe(
      "color:var(--ink);font-size:12px",
    );
    expect(cssText(undefined)).toBe("");
  });
});

describe("definitions with css", () => {
  const base = { slotId: "html:dialog" };

  it("accepts css alone as a definition", () => {
    expect(
      validateDefinition({ ...base, css: { default: { color: "var(--foreground)" } } }).ok,
    ).toBe(true);
  });

  it("reports css problems through validateDefinition", () => {
    const check = validateDefinition({ ...base, css: { default: { color: "#fff" } } });
    expect(check.ok).toBe(false);
  });

  it("applies css per state and normalises a legacy spec without it", () => {
    const legacy = {
      projectId: "p",
      slotId: "html:dialog",
      look: "A plate.",
      tokens: ["plate"],
      states: ["default"],
      author: AUTHOR,
      updatedAt: NOW,
    } as unknown as ElementSpec;
    expect(withCss(legacy).css).toEqual({});
    const next = applyDefinition(
      legacy,
      { ...base, css: { default: { color: "var(--foreground)" } } },
      ctx,
    );
    expect(next.css).toEqual({ default: { color: "var(--foreground)" } });
    const again = applyDefinition(next, { ...base, look: "Still a plate." }, ctx);
    expect(again.css).toEqual(next.css);
  });

  it("does not change a slot's status when css is added", () => {
    const sketch = applyDefinition(null, { ...base, look: "A plate." }, ctx);
    const withStyle = applyDefinition(
      sketch,
      { ...base, css: { default: { color: "var(--foreground)" } } },
      ctx,
    );
    const status = (s: ElementSpec) =>
      buildCollection([s]).slots.find((x) => x.id === "html:dialog")?.status;
    expect(status(sketch)).toBe("sketched");
    expect(status(withStyle)).toBe("sketched");
  });
});

describe("per-project vocabulary", () => {
  const holm = vocabularyFor([
    { id: "color.surface.canvas", family: "color", value: "#fff" },
    { id: "color.ink", family: "color", value: "#000" },
    { id: "typography.body", family: "typography", value: "x" },
    { id: "radius.r1", family: "radius", value: "4px" },
    { id: "elevation.card", family: "elevation", value: "0 1px 2px #0003" },
  ]);

  it("uses the project's token ids and falls back to the engine without tokens", () => {
    expect(holm.tokens).toEqual(["color.surface.canvas", "color.ink", "typography.body"]);
    expect(vocabularyFor([{ id: "radius.r1", family: "radius", value: "4px" }])).toBe(
      ENGINE_VOCABULARY,
    );
    expect(vocabularyFor([])).toBe(ENGINE_VOCABULARY);
  });

  it("is not flat when the project rounds or lifts, and flat when it does not", () => {
    expect(holm.flat).toBe(false);
    expect(ENGINE_VOCABULARY.flat).toBe(true);
    expect(vocabularyFor([{ id: "color.ink", family: "color", value: "#000" }]).flat).toBe(true);
  });

  it("accepts project tokens and refuses engine ones", () => {
    const ok = {
      slotId: "html:dialog",
      tokens: ["color.ink"],
      css: { default: { color: "var(--color-ink)" } },
    };
    expect(validateDefinition(ok, holm).ok).toBe(true);
    expect(validateDefinition({ slotId: "html:dialog", tokens: ["paper"] }, holm).ok).toBe(false);
    expect(
      validateDefinition(
        { slotId: "html:dialog", css: { default: { color: "var(--paper)" } } },
        holm,
      ).ok,
    ).toBe(false);
  });

  it("allows a rounded look only for a project that is not flat", () => {
    const look = { slotId: "html:dialog", look: "A card with a rounded corner." };
    expect(validateDefinition(look, holm).ok).toBe(true);
    expect(validateDefinition(look).ok).toBe(false);
    const square = vocabularyFor([
      { id: "color.ink", family: "color", value: "#000" },
      { id: "radius.none", family: "radius", value: "0" },
    ]);
    expect(validateDefinition(look, square).ok).toBe(false);
  });
});
