import type { DefineFoundationsInput, ProposeComponentInput } from "@/domain/foundation-input";
import type { CreateProjectInput } from "@/domain/types";

/** One design system to migrate: its project, its foundations and the components to propose. */
export interface MigrationPlan {
  /** The identifier the service derives from `project.name`; checked by the tests. */
  readonly projectId: string;
  readonly project: CreateProjectInput;
  readonly foundations: DefineFoundationsInput;
  readonly components: readonly ProposeComponentInput[];
}

/** Proposals made by a migration are attributed to this agent, never to a person. */
export const MIGRATION_AUTHOR = { name: "Design system migration", kind: "agent" } as const;
