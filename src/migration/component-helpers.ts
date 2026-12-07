import type { ProposeComponentInput } from "@/domain/foundation-input";
import { MIGRATION_AUTHOR } from "./types";

export type ComponentDef = Omit<ProposeComponentInput, "author">;

/** Attributes a migrated component to the migration agent; it is only ever proposed, never approved. */
export const component = (def: ComponentDef): ProposeComponentInput => ({
  ...def,
  author: MIGRATION_AUTHOR,
});

export const state = (
  name: string,
  description: string,
  required = false,
): ComponentDef["states"][number] => ({ name, description, required, variants: [] });

export const prop = (
  name: string,
  type: string,
  description: string,
  required = false,
  defaultValue?: string,
): ComponentDef["props"][number] => ({
  name,
  type,
  required,
  description,
  ...(defaultValue === undefined ? {} : { default: defaultValue }),
});
