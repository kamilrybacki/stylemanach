import { ServiceError } from "@/services/adapter";
import type { DesignLifecycleService } from "@/services/adapter";
import { MIGRATION_PLANS } from "./plans";
import { MIGRATION_AUTHOR } from "./types";
import type { MigrationPlan } from "./types";

export interface ProjectReport {
  readonly projectCreated: boolean;
  readonly tokens: number;
  /** Component proposals opened by this run. */
  readonly proposed: number;
  /** Components left alone because a proposal or a component already exists. */
  readonly skipped: number;
}

export type MigrationReport = Readonly<Record<string, ProjectReport>>;

export type MigrationService = Pick<
  DesignLifecycleService,
  "projects" | "foundations" | "components" | "proposals"
>;

/** Matches the title the service gives a new-component proposal. */
const proposalTitle = (name: string): string => `Register component ${name}`;

async function migrateProject(
  service: MigrationService,
  plan: MigrationPlan,
): Promise<ProjectReport> {
  const exists = (await service.projects.get(plan.projectId)) !== null;
  if (!exists) await service.projects.create(plan.project, MIGRATION_AUTHOR);

  const foundations = await service.foundations.define(plan.projectId, plan.foundations);

  // A proposal in any state counts: a component a person already rejected is not asked again.
  const known = new Set(
    (await service.proposals.list(plan.projectId)).map((proposal) => proposal.title),
  );
  let proposed = 0;
  let skipped = 0;
  for (const component of plan.components) {
    if (known.has(proposalTitle(component.name))) {
      skipped += 1;
      continue;
    }
    try {
      await service.components.proposeComponent(plan.projectId, {
        ...component,
        author: MIGRATION_AUTHOR,
      });
      proposed += 1;
    } catch (cause) {
      // The component already exists as an approved contract: nothing to do.
      if (cause instanceof ServiceError && cause.code === "conflict") skipped += 1;
      else throw cause;
    }
  }
  return { projectCreated: !exists, tokens: foundations.tokens.length, proposed, skipped };
}

/**
 * Writes the Holm and Splicedock design systems through the service's write paths. It is
 * idempotent (a second run changes nothing) and never approves anything: components stay open
 * proposals for a person to decide. It writes only through `DesignLifecycleService`, so it runs
 * against any adapter; point it at a local or test service, not at a live instance by accident.
 */
export async function runMigration(
  service: MigrationService,
  plans: readonly MigrationPlan[] = MIGRATION_PLANS,
): Promise<MigrationReport> {
  const entries: [string, ProjectReport][] = [];
  for (const plan of plans) entries.push([plan.projectId, await migrateProject(service, plan)]);
  return Object.fromEntries(entries);
}
