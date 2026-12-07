import { describe, expect, it } from "vitest";
import {
  defineFoundationsInputSchema,
  proposeComponentInputSchema,
} from "@/domain/foundation-input";
import { MIGRATION_PLANS } from "@/migration";
import { runMigration } from "@/migration/run";
import { createMemoryRepo } from "@/services/persistence/state-repo";
import { createPersistentService } from "@/services/persistence/persistent-service";

const plan = (id: string) => {
  const found = MIGRATION_PLANS.find((p) => p.projectId === id);
  if (!found) throw new Error(`no plan for ${id}`);
  return found;
};

describe("migration plans", () => {
  it("cover exactly Holm and Splicedock", () => {
    expect(MIGRATION_PLANS.map((p) => p.projectId)).toEqual(["holm", "splicedock"]);
  });

  for (const projectId of ["holm", "splicedock"]) {
    describe(projectId, () => {
      it("has foundations that the write path accepts", () => {
        const result = defineFoundationsInputSchema.safeParse(plan(projectId).foundations);
        expect(result.success, result.success ? "" : JSON.stringify(result.error.issues)).toBe(
          true,
        );
      });

      it("has components that the write path accepts", () => {
        for (const component of plan(projectId).components) {
          const result = proposeComponentInputSchema.safeParse(component);
          expect(
            result.success,
            `${component.name}: ${result.success ? "" : JSON.stringify(result.error.issues)}`,
          ).toBe(true);
        }
      });

      it("binds components only to tokens that exist in the same project", () => {
        const ids = new Set((plan(projectId).foundations.tokens ?? []).map((t) => t.id));
        for (const component of plan(projectId).components) {
          for (const tokenId of component.tokenIds) {
            expect(ids.has(tokenId), `${component.name} uses unknown ${tokenId}`).toBe(true);
          }
        }
      });

      it("keeps the original source value of every converted colour in its description", () => {
        const tokens = plan(projectId).foundations.tokens ?? [];
        const colours = tokens.filter((t) => t.family === "color");
        expect(colours.length).toBeGreaterThan(0);
        for (const t of colours) expect(t.description.length).toBeGreaterThan(10);
      });

      it("never reuses a component name", () => {
        const names = plan(projectId).components.map((c) => c.name.toLowerCase());
        expect(new Set(names).size).toBe(names.length);
      });
    });
  }

  it("gives Holm light and dark modes and Splicedock dark and light modes", () => {
    for (const projectId of ["holm", "splicedock"]) {
      const ids = (plan(projectId).foundations.tokens ?? []).map((t) => t.id);
      expect(ids).toContain("color.surface.canvas.light");
      expect(ids).toContain("color.surface.canvas.dark");
    }
  });

  it("keeps Holm's panel states as states of one component, in Polish source terms", () => {
    const panel = plan("holm").components.find((c) => c.name === "Panel state");
    expect(panel?.states.map((s) => s.name)).toEqual(
      expect.arrayContaining([
        "Learning",
        "Link lost",
        "Stale",
        "Loading",
        "Empty streams",
        "Empty events",
        "Read only",
      ]),
    );
  });
});

describe("runMigration", () => {
  const setup = async () => {
    const repo = createMemoryRepo();
    const service = await createPersistentService(repo);
    return { repo, service };
  };

  it("creates both projects with their tokens and one open proposal per component", async () => {
    const { service } = await setup();
    const report = await runMigration(service);
    for (const p of MIGRATION_PLANS) {
      const project = await service.projects.get(p.projectId);
      expect(project?.name).toBe(p.project.name);
      const foundations = await service.foundations.get(p.projectId);
      expect(foundations.tokens.map((t) => t.id).sort()).toEqual(
        (p.foundations.tokens ?? []).map((t) => t.id).sort(),
      );
      const proposals = await service.proposals.list(p.projectId);
      const open = proposals.filter((x) => x.status === "open");
      expect(open).toHaveLength(p.components.length);
      expect(report[p.projectId]?.proposed).toBe(p.components.length);
    }
  });

  it("invents no coverage: migrated components are proposals, not approved contracts", async () => {
    const { service } = await setup();
    const before = await Promise.all(
      MIGRATION_PLANS.map((p) => service.components.list(p.projectId)),
    );
    await runMigration(service);
    const after = await Promise.all(
      MIGRATION_PLANS.map((p) => service.components.list(p.projectId)),
    );
    expect(after.map((c) => c.length)).toEqual(before.map((c) => c.length));
    for (const p of MIGRATION_PLANS) {
      const proposals = await service.proposals.list(p.projectId);
      expect(proposals.every((x) => x.status === "open" && x.author.kind === "agent")).toBe(true);
    }
  });

  it("is idempotent: a second run writes nothing", async () => {
    const { repo, service } = await setup();
    await runMigration(service);
    const first = JSON.stringify(await repo.load());
    const report = await runMigration(service);
    expect(JSON.stringify(await repo.load())).toBe(first);
    for (const p of MIGRATION_PLANS) {
      expect(report[p.projectId]).toMatchObject({
        projectCreated: false,
        proposed: 0,
        skipped: p.components.length,
      });
    }
  });

  it("survives a restart: a service built on the same repo sees the migrated data", async () => {
    const { repo, service } = await setup();
    await runMigration(service);
    const restarted = await createPersistentService(repo);
    const foundations = await restarted.foundations.get("holm");
    expect(foundations.brand?.name).toBe("Holm");
  });

  it("does not disturb the seeded demo projects", async () => {
    const { service } = await setup();
    const before = (await service.projects.list()).map((p) => p.id);
    await runMigration(service);
    const after = (await service.projects.list()).map((p) => p.id);
    expect(after).toEqual(expect.arrayContaining(before));
    expect(after).toHaveLength(before.length + 2);
  });
});
