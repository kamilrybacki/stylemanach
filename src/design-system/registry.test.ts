import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { INTERFACE_COMPONENTS } from "@/design-system/registry";

const SRC = join(process.cwd(), "src");
const DLE_DIR = join(SRC, "components", "dle");

/** PascalCase component exports of every `components/dle/*.tsx`, keyed by file. */
function exportedComponents(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const file of readdirSync(DLE_DIR).filter(
    (f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"),
  )) {
    const text = readFileSync(join(DLE_DIR, file), "utf8");
    const names = [...text.matchAll(/^export (?:function|const) ([A-Z][a-z]\w*)/gm)].map(
      (m) => m[1] as string,
    );
    found.set(`components/dle/${file}`, names);
  }
  return found;
}

/** True for `export function X`, `export const X` and `export { X, ... }`. */
function exportsName(text: string, name: string): boolean {
  if (new RegExp(`export (?:function|const) ${name}\\b`).test(text)) return true;
  return [...text.matchAll(/export \{([^}]*)\}/g)].some((m) =>
    (m[1] ?? "").split(",").some(
      (part) =>
        part
          .trim()
          .split(/\s+as\s+/)
          .pop() === name,
    ),
  );
}

const registeredNames = () =>
  new Set(INTERFACE_COMPONENTS.flatMap((c) => c.name.split("/").map((n) => n.trim())));

describe("interface component registry", () => {
  it("has unique ids and names", () => {
    const ids = INTERFACE_COMPONENTS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = INTERFACE_COMPONENTS.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("points every entry at a source file that exists", () => {
    const missing = INTERFACE_COMPONENTS.filter((c) => !existsSync(join(SRC, c.source))).map(
      (c) => `${c.id} -> ${c.source}`,
    );
    expect(missing).toEqual([]);
  });

  it("names, in each entry's source, a component that file really exports", () => {
    const stale: string[] = [];
    for (const entry of INTERFACE_COMPONENTS) {
      const text = readFileSync(join(SRC, entry.source), "utf8");
      for (const name of entry.name.split("/").map((n) => n.trim())) {
        if (!exportsName(text, name)) {
          stale.push(`${entry.id}: ${name} is not exported by ${entry.source}`);
        }
      }
    }
    expect(stale).toEqual([]);
  });

  it("registers every component exported from components/dle", () => {
    const registered = registeredNames();
    const unregistered: string[] = [];
    for (const [file, names] of exportedComponents()) {
      for (const name of names) {
        if (!registered.has(name)) unregistered.push(`${name} (${file})`);
      }
    }
    expect(unregistered).toEqual([]);
  });
});
