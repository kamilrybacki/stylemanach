import { describe, expect, it } from "vitest";
import { componentNameProblem, isValidUax31Identifier } from "./names";

describe("isValidUax31Identifier", () => {
  it.each(["Button", "PageHeader", "_private", "a1", "Ünïcode", "コンポーネント", "A_b_C"])(
    "accepts %s",
    (name) => {
      expect(isValidUax31Identifier(name)).toBe(true);
    },
  );

  it.each(["", "1abc", "@Button", "page-header", "page header", "dle.page-header", "a$b", "$a"])(
    "rejects %j",
    (name) => {
      expect(isValidUax31Identifier(name)).toBe(false);
    },
  );
});

describe("componentNameProblem", () => {
  it("returns null for a usable name", () => {
    expect(componentNameProblem("StatusBadge")).toBeNull();
  });

  it("explains why an invalid identifier is rejected", () => {
    expect(componentNameProblem("status-badge")).toMatch(/UAX #31/);
  });

  it("rejects the reserved Surface name", () => {
    expect(componentNameProblem("Surface")).toMatch(/reserved/i);
  });

  it("does not treat a different casing of Surface as reserved", () => {
    expect(componentNameProblem("surface")).toBeNull();
  });
});
