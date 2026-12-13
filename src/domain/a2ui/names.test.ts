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

  it.each(["Button", "PageHeader", "_private", "Ünïcode", "コンポーネント"])(
    "keeps the valid name %j usable",
    (name) => {
      expect(componentNameProblem(name)).toBeNull();
    },
  );

  it.each(["", " ", "   ", "\t", " \t\n "])(
    "rejects the blank name %j with an explicit blank-name message",
    (name) => {
      const problem = componentNameProblem(name);
      expect(problem).toMatch(/blank/i);
      expect(problem).not.toMatch(/UAX #31/);
      expect(problem).not.toMatch(/leading or trailing whitespace/i);
    },
  );

  it.each([" Button", "Button ", "  Button  ", "\tButton", "Button\n"])(
    "rejects the padded name %j with an explicit whitespace message",
    (name) => {
      const problem = componentNameProblem(name);
      expect(problem).toMatch(/leading or trailing whitespace/i);
      expect(problem).toContain(name);
      expect(problem).not.toMatch(/UAX #31/);
      expect(problem).not.toMatch(/blank/i);
    },
  );

  it("explains why an invalid identifier is rejected", () => {
    expect(componentNameProblem("status-badge")).toMatch(/UAX #31/);
  });

  it.each(["@", "@Button", "@Surface", "@status-badge"])(
    "rejects the @-prefixed name %j as a reserved envelope prefix",
    (name) => {
      const problem = componentNameProblem(name);
      expect(problem).toContain(name);
      expect(problem).toContain("@");
      expect(problem).toMatch(/envelope/i);
      expect(problem).not.toMatch(/UAX #31/);
    },
  );

  it.each(["@Button ", "@Button\t", "@ Button "])(
    "keeps the @ prefix diagnostic ahead of whitespace for %j",
    (name) => {
      const problem = componentNameProblem(name);
      expect(problem).toContain(name);
      expect(problem).toMatch(/envelope/i);
      expect(problem).not.toMatch(/UAX #31/);
      expect(problem).not.toMatch(/leading or trailing whitespace/i);
      expect(problem).not.toMatch(/blank/i);
    },
  );

  it("rejects the reserved Surface name", () => {
    expect(componentNameProblem("Surface")).toMatch(/reserved/i);
  });

  it("rejects the reserved __proto__ name", () => {
    expect(componentNameProblem("__proto__")).toMatch(/reserved/i);
  });

  it("does not treat a different casing of Surface as reserved", () => {
    expect(componentNameProblem("surface")).toBeNull();
  });
});
