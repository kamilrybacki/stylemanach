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
    await expect(
      svc.designSystem.defineElement(PROJECT, { slotId: "html:dialog", tokens: ["plate"] }),
    ).rejects.toThrow(ServiceError);
    expect(saves).toEqual([]);
  });

  it("reads a spec stored before css existed as having no css, and keeps it across a write", async () => {
    const repo = createMemoryRepo();
    const first = await createPersistentService(repo);
    await first.designSystem.defineElement(PROJECT, define("A plate."), agent);
    const stored = await repo.load();
    const legacy = (stored?.specs ?? []).map(({ css: _css, ...rest }) => rest);
    await repo.save({ specs: legacy as never });
    const svc = await createPersistentService(repo);
    expect(await svc.designSystem.specs(PROJECT)).toMatchObject([{ look: "A plate.", css: {} }]);
    const next = await svc.designSystem.defineElement(PROJECT, {
      slotId: "html:dialog",
      css: { default: { "font-weight": "700" } },
    });
    expect(next.css).toEqual({ default: { "font-weight": "700" } });
    expect(next.look).toBe("A plate.");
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

  describe("foundations and component proposals", () => {
    const tokens = [
      { id: "color.surface.canvas.light", family: "color" as const, value: "#F2F2F2" },
      { id: "radius.none", family: "radius" as const, value: "0" },
    ].map((t) => ({ ...t, description: `Token ${t.id}.` }));
    const proposal = {
      name: "Status Badge",
      category: "Feedback",
      summary: "Shows a state.",
      motivation: "Migrated from a source design system.",
      variants: [{ name: "Default", description: "Neutral." }],
      states: [{ name: "Idle", description: "No interaction.", required: true, variants: [] }],
      props: [],
      tokenIds: ["color.surface.canvas.light"],
      behaviour: ["The label is always shown."],
      author: agent,
    };

    it("saves tokens under tokens and keeps them across a restart", async () => {
      const repo = createMemoryRepo();
      const { repo: flaky, saves } = flakyRepo(repo);
      const first = await createPersistentService(flaky);
      await first.projects.create({ name: "Kiln Works" }, agent);
      saves.length = 0;
      await first.foundations.define("kiln-works", { tokens });
      expect(saves).toEqual([["tokens"]]);
      const second = await createPersistentService(repo);
      const read = await second.foundations.get("kiln-works");
      expect(read.tokens.map((t) => t.id)).toEqual(tokens.map((t) => t.id));
    });

    it("repeating an identical foundations write saves nothing", async () => {
      const { repo, saves } = flakyRepo(createMemoryRepo());
      const svc = await createPersistentService(repo);
      await svc.projects.create({ name: "Kiln Works" }, agent);
      await svc.foundations.define("kiln-works", { tokens });
      saves.length = 0;
      await svc.foundations.define("kiln-works", { tokens });
      expect(saves).toEqual([]);
    });

    it("saves nothing when a foundations write is refused", async () => {
      const { repo, saves } = flakyRepo(createMemoryRepo());
      const svc = await createPersistentService(repo);
      await svc.projects.create({ name: "Kiln Works" }, agent);
      await svc.foundations.define("kiln-works", { tokens });
      saves.length = 0;
      const changed = [{ ...tokens[0]!, value: "#000000" }];
      await expect(svc.foundations.define("kiln-works", { tokens: changed })).rejects.toMatchObject(
        { code: "conflict" },
      );
      await expect(
        svc.foundations.define("kiln-works", {
          tokens: [{ ...tokens[0]!, value: "oklch(0.9 0 0)" }],
        }),
      ).rejects.toMatchObject({ code: "invalid" });
      expect(saves).toEqual([]);
      const read = await svc.foundations.get("kiln-works");
      expect(read.tokens.find((t) => t.id === tokens[0]!.id)?.value).toBe("#F2F2F2");
    });

    it("rolls foundations back and reports it when saving fails", async () => {
      const flaky = flakyRepo(createMemoryRepo());
      const svc = await createPersistentService(flaky.repo);
      await svc.projects.create({ name: "Kiln Works" }, agent);
      flaky.failNext();
      await expect(svc.foundations.define("kiln-works", { tokens })).rejects.toThrow(
        /could not be saved/i,
      );
      expect((await svc.foundations.get("kiln-works")).tokens).toEqual([]);
      await svc.foundations.define("kiln-works", { tokens });
      expect((await svc.foundations.get("kiln-works")).tokens).toHaveLength(2);
    });

    it("saves a component proposal under proposals, rolls back on failure, and survives a restart", async () => {
      const repo = createMemoryRepo();
      const flaky = flakyRepo(repo);
      const svc = await createPersistentService(flaky.repo);
      await svc.projects.create({ name: "Kiln Works" }, agent);
      await svc.foundations.define("kiln-works", { tokens });
      flaky.saves.length = 0;
      flaky.failNext();
      await expect(svc.components.proposeComponent("kiln-works", proposal)).rejects.toThrow(
        /could not be saved/i,
      );
      expect(await svc.proposals.list("kiln-works")).toEqual([]);
      const made = await svc.components.proposeComponent("kiln-works", proposal);
      expect(flaky.saves.at(-1)).toEqual(["proposals"]);
      const reloaded = await createPersistentService(repo);
      expect(await reloaded.proposals.list("kiln-works")).toMatchObject([
        { id: made.id, status: "open", type: "new-component" },
      ]);
    });
  });

  it("lists every method, and each resolves on the service", async () => {
    const svc = await createPersistentService(createMemoryRepo());
    for (const path of [...READ_METHODS, ...WRITE_METHODS]) {
      expect(typeof resolveMethod(svc, path)).toBe("function");
    }
  });
});
