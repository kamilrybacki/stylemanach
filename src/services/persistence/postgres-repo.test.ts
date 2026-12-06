import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedStore } from "@/services/demo/demo-service";
import { createPersistentService } from "./persistent-service";
import { openPostgresRepo, type PostgresRepo } from "./postgres-repo";

// Needs a real database: TEST_DATABASE_URL=postgres://... bun run test
const DSN = process.env["TEST_DATABASE_URL"];
const suite = DSN ? describe : describe.skip;

const agent = { name: "Test agent", kind: "agent" as const };

suite("postgres repo", () => {
  let repo: PostgresRepo;

  beforeAll(async () => {
    repo = await openPostgresRepo(DSN as string);
  });
  afterAll(async () => {
    await repo.close();
  });
  beforeEach(async () => {
    await repo.clear();
  });

  it("returns null while nothing is stored", async () => {
    expect(await repo.load()).toBeNull();
  });

  it("stores the whole state and loads it back unchanged", async () => {
    const seed = seedStore();
    await repo.save(seed);
    expect(await repo.load()).toEqual(seed);
  });

  it("saves only the arrays it is given", async () => {
    const seed = seedStore();
    await repo.save(seed);
    await repo.save({ specs: [] });
    const loaded = await repo.load();
    expect(loaded?.projects).toEqual(seed.projects);
  });

  it("keeps a design across a restart of the service", async () => {
    const first = await createPersistentService(repo);
    await first.designSystem.defineElement(
      "halden-monitor",
      { slotId: "html:dialog", look: "A plate." },
      agent,
    );
    const second = await createPersistentService(repo);
    expect(await second.designSystem.specs("halden-monitor")).toMatchObject([
      { slotId: "html:dialog", look: "A plate.", author: agent },
    ]);
  });

  it("keeps a created project across a restart of the service", async () => {
    const first = await createPersistentService(repo);
    await first.projects.create({ name: "Kiln Works", owner: "Ops" }, agent);
    const second = await createPersistentService(repo);
    expect(await second.projects.get("kiln-works")).toMatchObject({
      id: "kiln-works",
      owner: "Ops",
      contractRevision: "r0",
    });
  });

  it("opening the repo twice does not fail or lose data", async () => {
    await repo.save(seedStore());
    const again = await openPostgresRepo(DSN as string);
    expect(await again.load()).not.toBeNull();
    await again.close();
  });
});
