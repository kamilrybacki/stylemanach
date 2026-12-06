/**
 * Maps the free-text TypeScript-ish prop types used by component contracts
 * onto A2UI `common_types.json` schemas. Anything not listed is unmappable:
 * the exporter reports it instead of guessing.
 */
import { COMMON_TYPES_URL, type JsonObject } from "./schemas";

/** Absolute, so exported components resolve under the catalog's own `$id`. */
const COMMON = `${COMMON_TYPES_URL}#/$defs`;
const STRING_LITERAL_UNION = /^(?:"[^"\\]*"|'[^'\\]*')(?:\s*\|\s*(?:"[^"\\]*"|'[^'\\]*'))*$/;
const STRING_LITERAL = /"([^"\\]*)"|'([^'\\]*)'/g;

const DIRECT: Readonly<Record<string, JsonObject>> = {
  string: { $ref: `${COMMON}/DynamicString` },
  number: { $ref: `${COMMON}/DynamicNumber` },
  boolean: { $ref: `${COMMON}/DynamicBoolean` },
  ReactNode: { $ref: `${COMMON}/Child` },
  "() => void": { $ref: `${COMMON}/Action` },
  "ReactNode[]": { $ref: `${COMMON}/ChildList` },
};

/** Returns the schema for a contract prop type, or `null` when it has no A2UI equivalent. */
export function mapPropType(type: string): JsonObject | null {
  const trimmed = type.trim();
  const direct = Object.hasOwn(DIRECT, trimmed) ? DIRECT[trimmed] : undefined;
  if (direct) return { ...direct };
  if (STRING_LITERAL_UNION.test(trimmed)) {
    const values = [...trimmed.matchAll(STRING_LITERAL)].map((m) => m[1] ?? m[2] ?? "");
    return { type: "string", enum: values };
  }
  return null;
}
