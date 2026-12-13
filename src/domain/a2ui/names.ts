/**
 * Naming rules for A2UI catalog components (`catalog_definition.json`):
 * names must be UAX #31 identifiers, must not start with `@` (reserved for
 * envelope fields) and must not be `Surface`. `__proto__` is also refused: it would corrupt a
 * plain-object schema map.
 */

const UAX31_IDENTIFIER = /^[\p{XID_Start}_]\p{XID_Continue}*$/u;

/** Component names a catalog may never define. */
export const RESERVED_COMPONENT_NAMES: readonly string[] = ["Surface", "__proto__"];

export function isValidUax31Identifier(name: string): boolean {
  return UAX31_IDENTIFIER.test(name);
}

/** Returns why `name` cannot be a catalog component name, or `null` when it can. */
export function componentNameProblem(name: string): string | null {
  if (RESERVED_COMPONENT_NAMES.includes(name)) {
    return `"${name}" is a reserved A2UI component name`;
  }
  if (name.startsWith("@")) {
    return `"${name}" starts with "@", a prefix reserved for A2UI envelope fields; define the component without it`;
  }
  if (name.trim().length === 0) {
    return "the A2UI component name is blank; a component name needs at least one visible character";
  }
  if (name !== name.trim()) {
    return `"${name}" has leading or trailing whitespace; remove it before defining the A2UI component name`;
  }
  if (!isValidUax31Identifier(name)) {
    return `"${name}" is not a valid UAX #31 identifier`;
  }
  return null;
}
