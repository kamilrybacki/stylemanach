import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import type { ElementSpec } from "@/domain/design-spec";
import {
  applyDefinition,
  buildCollection,
  nextUnlocks,
  slotIds,
  validateDefinition,
} from "@/design-system/collection";
import { DESIGN_ELEMENTS, HTML_INPUT_TYPES } from "@/design-system/html-elements";
import { COLOUR_TOKENS } from "@/design-system/style-guide";

const AUTHOR = { name: "agent", kind: "agent" as const };

function spec(slotId: string, patch: Partial<ElementSpec> = {}): ElementSpec {
  return {
    projectId: "p",
    slotId,
    look: "A flat square control on paper.",
    tokens: ["paper", "border"],
    states: ["default", "focus"],
    css: {},
    author: AUTHOR,
    updatedAt: "2026-12-06T00:00:00Z",
    ...patch,
  };
}

describe("collection slots", () => {
  it("has one slot per design element and per input type", () => {
    const ids = slotIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(DESIGN_ELEMENTS.length + HTML_INPUT_TYPES.length);
    expect(ids).toContain("html:button");
    expect(ids).toContain("input:range");
    expect(ids).not.toContain("html:script");
  });

  it("unlocks what the interface already builds and locks the rest", () => {
    const { slots } = buildCollection([]);
    const by = (id: string) => slots.find((s) => s.id === id);
    expect(by("html:button")).toMatchObject({ status: "unlocked", basis: "built" });
    expect(by("input:text")).toMatchObject({ status: "unlocked", basis: "built" });
    expect(by("html:dialog")).toMatchObject({ status: "locked", basis: "none", spec: null });
  });

  it("sketches an element with a look only and unlocks it once tokens and states are given", () => {
    const sketch = spec("html:dialog", { tokens: [], states: [] });
    expect(buildCollection([sketch]).slots.find((s) => s.id === "html:dialog")).toMatchObject({
      status: "sketched",
      missing: ["tokens", "states"],
    });
    const done = buildCollection([spec("html:dialog")]).slots.find((s) => s.id === "html:dialog");
    expect(done).toMatchObject({ status: "unlocked", basis: "specified", missing: [] });
  });

  it("ignores specs for slots that do not exist", () => {
    const before = buildCollection([]).progress;
    expect(buildCollection([spec("html:nope")]).progress).toEqual(before);
  });
});

describe("collection progress", () => {
  it("counts every slot exactly once and rolls up per set", () => {
    const c = buildCollection([spec("html:dialog"), spec("html:meter", { tokens: [] })]);
    const { unlocked, sketched, locked, total } = c.progress;
    expect(unlocked + sketched + locked).toBe(total);
    expect(total).toBe(c.slots.length);
    expect(c.sets.reduce((n, s) => n + s.total, 0)).toBe(total);
    const interactive = c.sets.find((s) => s.group === "interactive");
    expect(interactive).toMatchObject({ total: 3, sketched: 0 });
  });

  it("marks a set complete only when every slot in it is unlocked", () => {
    const c = buildCollection([
      spec("html:details"),
      spec("html:summary"),
      spec("html:dialog", { tokens: [] }),
    ]);
    expect(c.sets.find((s) => s.group === "interactive")?.complete).toBe(false);
    const full = buildCollection([spec("html:details"), spec("html:summary"), spec("html:dialog")]);
    expect(full.sets.find((s) => s.group === "interactive")?.complete).toBe(true);
  });

  it("grows the percentage and the rank as designs are completed", () => {
    const base = buildCollection([]);
    const more = buildCollection(
      slotIds()
        .filter((id) => base.slots.find((s) => s.id === id)?.status === "locked")
        .map((id) => spec(id)),
    );
    expect(more.progress.percent).toBe(100);
    expect(more.progress.percent).toBeGreaterThan(base.progress.percent);
    expect(more.rank).not.toBe(base.rank);
  });
});

describe("next unlocks", () => {
  it("lists sketches first, then visual elements before structural ones", () => {
    const c = buildCollection([spec("html:dialog", { tokens: [], states: [] })]);
    const next = nextUnlocks(c, { limit: 500 });
    expect(next[0]?.id).toBe("html:dialog");
    const firstStructural = next.findIndex((s) => s.relevance === "structural");
    const lastVisual = next.map((s) => s.relevance).lastIndexOf("visual");
    expect(lastVisual).toBeLessThan(firstStructural);
    expect(next.every((s) => s.status !== "unlocked")).toBe(true);
  });

  it("filters by group and honours the limit", () => {
    const c = buildCollection([]);
    const next = nextUnlocks(c, { group: "tabular", limit: 2 });
    expect(next).toHaveLength(2);
    expect(next.every((s) => s.group === "tabular")).toBe(true);
  });
});

describe("definition validation", () => {
  const ok = {
    slotId: "html:dialog",
    look: "A square plate over a dimmed page.",
    tokens: ["plate"],
  };

  it("accepts a partial definition", () => {
    expect(validateDefinition(ok)).toEqual({ ok: true, errors: [] });
  });

  it("rejects an unknown slot, an empty definition and unknown tokens or states", () => {
    expect(validateDefinition({ slotId: "html:nope", look: "x" }).errors[0]).toMatch(/unknown/i);
    expect(validateDefinition({ slotId: "html:dialog" }).errors[0]).toMatch(/at least one/i);
    expect(validateDefinition({ ...ok, tokens: ["hotpink"] }).errors[0]).toMatch(/hotpink/);
    expect(validateDefinition({ ...ok, states: ["wobbling"] }).errors[0]).toMatch(/wobbling/);
  });

  it("refuses looks that break the identity or write colour values", () => {
    expect(validateDefinition({ ...ok, look: "Rounded with a soft shadow." }).ok).toBe(false);
    expect(validateDefinition({ ...ok, look: "Filled #ff0000 on hover." }).ok).toBe(false);
    expect(validateDefinition({ ...ok, look: "Uses oklch(0.5 0.1 20)." }).ok).toBe(false);
  });

  it.each([
    "Rounded corners",
    "round corners",
    "border-radius 8px",
    "pill-shaped",
    "semi-transparent overlay",
    "50% opacity",
    "frosted backdrop",
    "glowing edge",
    "elevated card",
    "a drop shadow",
    "sh\u200badow",
    "Filled color-mix(in srgb, red, blue)",
  ])("refuses %s", (look) => {
    expect(validateDefinition({ ...ok, look }).ok).toBe(false);
  });

  it("accepts a look that says what the style does not have", () => {
    expect(
      validateDefinition({ ...ok, look: "Flat and square, no shadows or gradients." }).ok,
    ).toBe(true);
    expect(validateDefinition({ ...ok, look: "No border and a shadow." }).ok).toBe(false);
  });

  it("refuses empty token or state lists", () => {
    expect(validateDefinition({ slotId: "html:dialog", tokens: [] }).errors[0]).toMatch(/empty/);
    expect(validateDefinition({ slotId: "html:dialog", states: [] }).errors[0]).toMatch(/empty/);
  });

  it("refuses a design for an element the interface already builds", () => {
    expect(
      validateDefinition({ slotId: "html:button", look: "Another button." }).errors[0],
    ).toMatch(/already built/i);
  });

  it("uses only tokens that exist", () => {
    const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");
    for (const token of COLOUR_TOKENS) expect(css, token).toContain(`--color-${token}`);
  });
});

describe("applying a definition", () => {
  const now = "2026-12-06T10:00:00Z";

  it("creates a spec with default added to the states", () => {
    const next = applyDefinition(
      null,
      {
        slotId: "html:dialog",
        look: "  A plate.  ",
        tokens: ["plate", "plate"],
        states: ["focus"],
      },
      { projectId: "p", author: AUTHOR, now },
    );
    expect(next).toMatchObject({
      look: "A plate.",
      tokens: ["plate"],
      states: ["default", "focus"],
      updatedAt: now,
    });
  });

  it("completes an existing spec without losing what it already has", () => {
    const existing = spec("html:dialog", { tokens: [], states: [] });
    const next = applyDefinition(
      existing,
      { slotId: "html:dialog", tokens: ["plate"] },
      { projectId: "p", author: AUTHOR, now },
    );
    expect(next.look).toBe(existing.look);
    expect(next.tokens).toEqual(["plate"]);
    expect(Object.isFrozen(existing)).toBe(false);
    expect(existing.tokens).toEqual([]);
  });
});
