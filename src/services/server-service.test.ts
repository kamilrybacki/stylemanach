import { describe, expect, it } from "vitest";
import { createServerService } from "./server-service";

describe("server service", () => {
  it("runs in memory when no database is configured", async () => {
    const service = createServerService({});
    expect((await service.projects.list()).length).toBeGreaterThan(0);
  });

  it("refuses to run in memory when persistence is required", async () => {
    const service = createServerService({ REQUIRE_PERSISTENCE: "1" });
    await expect(service.projects.list()).rejects.toThrow(/DATABASE_URL/);
  });

  it("retries opening after a failure instead of remembering it", async () => {
    const env: NodeJS.ProcessEnv = { REQUIRE_PERSISTENCE: "1" };
    const service = createServerService(env);
    await expect(service.projects.list()).rejects.toThrow();
    delete env["REQUIRE_PERSISTENCE"];
    expect((await service.projects.list()).length).toBeGreaterThan(0);
  });
});
