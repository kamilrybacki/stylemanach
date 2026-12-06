import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import htmlTags from "html-tags";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import {
  DESIGN_ELEMENTS,
  HTML_ELEMENTS,
  HTML_ELEMENTS_IN_USE,
  HTML_INPUT_TYPES,
  HTML_INPUT_TYPES_IN_USE,
} from "@/design-system/html-elements";

const SRC = join(process.cwd(), "src");

/** `svg` and `math` are added in case the reference list omits them. */
const REFERENCE_TAGS = new Set<string>([...htmlTags, "svg", "math"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") && !path.endsWith(".test.tsx") ? [path] : [];
  });
}

interface JsxScan {
  tags: Set<string>;
  inputTypes: Set<string>;
}

/** Reads every non-test .tsx file and collects the lowercase JSX tags and literal `<input type>` values. */
function scanJsx(): JsxScan {
  const tags = new Set<string>();
  const inputTypes = new Set<string>();

  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, "utf8");
    const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

    const visit = (node: ts.Node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const name = node.tagName.getText(tree);
        if (/^[a-z][a-z0-9]*$/.test(name)) {
          tags.add(name);
          if (name === "input") {
            const typeAttr = node.attributes.properties.find(
              (attr): attr is ts.JsxAttribute =>
                ts.isJsxAttribute(attr) && attr.name.getText(tree) === "type",
            );
            // An input without a type attribute is a text input.
            if (!typeAttr) inputTypes.add("text");
            else if (typeAttr.initializer && ts.isStringLiteral(typeAttr.initializer)) {
              inputTypes.add(typeAttr.initializer.text);
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return { tags, inputTypes };
}

describe("HTML element inventory", () => {
  it("lists every element of the reference set exactly once", () => {
    const listed = HTML_ELEMENTS.map((el) => el.tag);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...new Set(listed)].sort()).toEqual([...REFERENCE_TAGS].sort());
  });

  it("describes every element", () => {
    for (const el of HTML_ELEMENTS) {
      expect(el.purpose.trim(), el.tag).not.toBe("");
    }
  });

  it("excludes only metadata and scripting from the design elements", () => {
    expect(DESIGN_ELEMENTS.every((el) => el.relevance !== "non-visual")).toBe(true);
    expect(HTML_ELEMENTS.filter((el) => el.relevance === "non-visual").map((el) => el.tag)).toEqual(
      expect.arrayContaining(["head", "meta", "script", "style", "title"]),
    );
    expect(DESIGN_ELEMENTS.map((el) => el.tag)).toEqual(
      expect.arrayContaining(["button", "table", "img", "svg", "dialog"]),
    );
  });

  it("only marks listed elements as in use", () => {
    const listed = new Set(HTML_ELEMENTS.map((el) => el.tag));
    for (const tag of HTML_ELEMENTS_IN_USE) expect(listed.has(tag), tag).toBe(true);
    for (const el of HTML_ELEMENTS) expect(el.inUse, el.tag).toBe(HTML_ELEMENTS_IN_USE.has(el.tag));
  });

  it("matches the elements the interface renders in JSX", () => {
    const rendered = [...scanJsx().tags].filter((tag) => REFERENCE_TAGS.has(tag));
    // An element must be registered as in use before it appears in JSX, and vice versa.
    expect(rendered.sort()).toEqual([...HTML_ELEMENTS_IN_USE].sort());
  });
});

describe("HTML input type inventory", () => {
  it("lists each input type once with a description", () => {
    const types = HTML_INPUT_TYPES.map((t) => t.type);
    expect(new Set(types).size).toBe(types.length);
    for (const t of HTML_INPUT_TYPES) expect(t.purpose.trim(), t.type).not.toBe("");
  });

  it("covers the standard input types", () => {
    expect(HTML_INPUT_TYPES.map((t) => t.type).sort()).toEqual(
      [
        "button",
        "checkbox",
        "color",
        "date",
        "datetime-local",
        "email",
        "file",
        "hidden",
        "image",
        "month",
        "number",
        "password",
        "radio",
        "range",
        "reset",
        "search",
        "submit",
        "tel",
        "text",
        "time",
        "url",
        "week",
      ].sort(),
    );
  });

  it("matches the literal input types the interface renders", () => {
    const registered = new Set(HTML_INPUT_TYPES.map((t) => t.type));
    for (const type of HTML_INPUT_TYPES_IN_USE) expect(registered.has(type), type).toBe(true);
    expect([...scanJsx().inputTypes].sort()).toEqual([...HTML_INPUT_TYPES_IN_USE].sort());
  });
});
