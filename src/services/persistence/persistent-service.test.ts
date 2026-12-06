import { describe, expect, it } from "vitest";
import { ServiceError } from "@/services/adapter";
import { READ_METHODS, WRITE_METHODS, resolveMethod } from "@/services/methods";
import { createMemoryRepo, type StateRepo } from "./state-repo";
import { createPersistentService } from "./persistent-service";

const PROJECT = "halden-monitor";
const agent = { name: "Test agent", kind: "agent" as const };
const define = (look: string, slotId = "html:dialog") => ({ slotId, look });

/** A repo whose save can be made to fail, and that records what was saved. */
function flakyRepo(inner: StateRepo) {
  const saves: string[][] = [];
  let failures = 0;
  const repo: StateRepo = {
    load: () => inner.load(),
    save: async (patch) => {
      saves.push(Object.keys(patch));
      if (failures > 0) {
        failures -= 1;
        throw new Error("connection lost");
      }
      await inner.save(patch);
    },
  };
  return { repo, saves, failNext: (n = 1) => (failures = n) };
}

describe("persistent service", () => {
  it("seeds an empty repo with the fixtures", async () => {
    const repo = createMemoryRepo();
    const svc = await createPersistentService(repo);
    expect((await svc.projects.list()).length).toBeGreaterThan(0);
    const stored = await repo.load();
    expect(stored?.projects.length).toBeGreaterThan(0);
    expect(stored?.specs).toEqual([]);
  });

  it("keeps changes across a restart", async () => {
    const repo = createMemoryRepo();
    const first = await createPersistentService(repo);
    await first.designSystem.defineElement(PROJECT, define("A plate."), agent);
    const second = await createPersistentService(repo);
    expect(await second.designSystem.specs(PROJECT)).toMatchObject([
      { slotId: "html:dialog", look: "A plate.", author: agent },
    ]);
  });

  it("saves only what a write changed, and nothing for reads", async () => {
    const { repo, saves } = flakyRepo(createMemoryRepo());
    const svc = await createPersistentService(repo);
    saves.length = 0;
    await svc.projects.list();
    await svc.designSystem.specs(PROJECT);
    expect(saves).toEqual([]);
    await svc.designSystem.defineElement(PROJECT, define("A plate."));
    expect(saves).toEqual([["specs"]]);
  });

  it("saves a created project under projects and keeps it across a restart", async () => {
    const repo = createMemoryRepo();
    const { repo: flaky, saves } = flakyRepo(repo);
    const first = await createPersistentService(flaky);
    saves.length = 0;
    await first.projects.create({ name: "Kiln Works" }, agent);
    expect(saves).toEqual([["projects"]]);
    const second = await createPersistentService(repo);
    expect((await second.projects.get("kiln-works"))?.contractRevision).toBe("r0");
  });

  it("saves nothing when creating a project is refused", async () => {
    const { repo, saves } = flakyRepo(createMemoryRepo());
    const svc = await createPersistentService(repo);
    saves.length = 0;
    await expect(svc.projects.create({ name: PROJECT }, agent)).rejects.toMatchObject({
      code: "conflict",
    });
    expect(saves).toEqual([]);
  });

  it("does not save when a write is refused", async () => {
    const { repo, saves } = flakyRepo(createMemoryRepo());
    const svc = await createPersistentService(repo);
    saves.length = 0;
    await expect(svc.designSystem.defineElement(PROJECT, define("A soft shadow."))).rejects.toThrow(
      ServiceError,
    );
    expect(saves).toEqual([]);
  });

  it("rolls the change back and reports it when saving fails", async () => {
    const flaky = flakyRepo(createMemoryRepo());
    const svc = await createPersistentService(flaky.repo);
    flaky.failNext();
    await expect(svc.designSystem.defineElement(PROJECT, define("A plate."))).rejects.toThrow(
      /could not be saved/i,
    );
    expect(await svc.designSystem.specs(PROJECT)).toEqual([]);
    await svc.designSystem.defineElement(PROJECT, define("A plate."));
    expect(await svc.designSystem.specs(PROJECT)).toHaveLength(1);
  });

  it("applies concurrent writes one after another and saves each", async () => {
    const repo = createMemoryRepo();
    const svc = await createPersistentService(repo);
    await Promise.all([
      svc.designSystem.defineElement(PROJECT, define("A plate.", "html:dialog")),
      svc.designSystem.defineElement(PROJECT, define("A bar.", "html:meter")),
      svc.designSystem.defineElement(PROJECT, define("A bar.", "html:progress")),
    ]);
    expect((await repo.load())?.specs.map((s) => s.slotId).sort()).toEqual([
      "html:dialog",
      "html:meter",
      "html:progress",
    ]);
  });

  it("persists proposal reviews, which change several records", async () => {
    const repo = createMemoryRepo();
    const svc = await createPersistentService(repo);
    const [pending] = (await svc.proposals.list(PROJECT)).filter((p) => p.status === "open");
    if (!pending) return;
    await svc.proposals.review(PROJECT, pending.id, { decision: "rejected", note: "No." });
    const reloaded = await createPersistentService(repo);
    const after = (await reloaded.proposals.list(PROJECT)).find((p) => p.id === pending.id);
    expect(after?.status).not.toBe("open");
  });

  it("lists every method, and each resolves on the service", async () => {
    const svc = await createPersistentService(createMemoryRepo());
    for (const path of [...READ_METHODS, ...WRITE_METHODS]) {
      expect(typeof resolveMethod(svc, path)).toBe("function");
    }
  });
});
