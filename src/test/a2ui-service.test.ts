import { describe, expect, it } from "vitest";
import { ServiceError } from "@/services/adapter";
import { createDemoService } from "@/services/demo/demo-service";

const PROJECT = "halden-monitor";

describe("service.a2ui", () => {
  it("exports the project's catalog from its own contracts", async () => {
    const service = createDemoService();
    const contracts = await service.components.list(PROJECT);
    const { catalog, exported, findings } = await service.a2ui.exportCatalog(PROJECT);
    const approved = contracts.filter(
      (c) => c.lifecycle === "stable" || c.lifecycle === "deprecated",
    );
    expect(exported.length).toBe(approved.length);
    expect(Object.keys(catalog.components ?? {}).sort()).toEqual([...exported]);
    expect(findings.some((f) => f.ruleId === "a2ui.export.lifecycle-skipped")).toBe(true);
  });

  it("exports the same catalog id until contracts change", async () => {
    const service = createDemoService();
    const a = await service.a2ui.exportCatalog(PROJECT);
    const b = await service.a2ui.exportCatalog(PROJECT);
    expect(a.catalog.catalogId).toBe(b.catalog.catalogId);
  });

  it("includes experimental components only on request", async () => {
    const service = createDemoService();
    const base = await service.a2ui.exportCatalog(PROJECT);
    const withExp = await service.a2ui.exportCatalog(PROJECT, { includeExperimental: true });
    const experimental = (await service.components.list(PROJECT))
      .filter((c) => c.lifecycle === "experimental")
      .map((c) => c.name);
    expect(experimental.length).toBeGreaterThan(0);
    for (const name of experimental) {
      expect(base.exported).not.toContain(name);
      expect(withExp.exported).toContain(name);
    }
    expect(withExp.exported.length).toBe(base.exported.length + experimental.length);
    expect(withExp.catalog.catalogId).not.toBe(base.catalog.catalogId);
  });

  it("validates a message stream against the project catalog", async () => {
    const service = createDemoService();
    const { catalog, exported } = await service.a2ui.exportCatalog(PROJECT);
    const stray = {
      version: "1.0",
      createSurface: { surfaceId: "s", catalogId: catalog.catalogId },
    };
    const bad = {
      version: "1.0",
      updateComponents: { surfaceId: "s", components: [{ id: "root", component: "NotInCatalog" }] },
    };
    expect(exported).not.toContain("NotInCatalog");
    const report = await service.a2ui.validateMessages(PROJECT, [stray, bad]);
    expect(report.valid).toBe(false);
    expect(report.findings.map((f) => f.ruleId)).toContain("a2ui.message.schema");
  });

  it("accepts a surface built from the service's own catalog", async () => {
    const service = createDemoService();
    const { catalog } = await service.a2ui.exportCatalog(PROJECT);
    expect(Object.keys(catalog.components ?? {})).toContain("Button");
    const report = await service.a2ui.validateMessages(PROJECT, [
      { version: "1.0", createSurface: { surfaceId: "s", catalogId: catalog.catalogId } },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "s",
          components: [{ id: "root", component: "Button", label: "Save" }],
        },
      },
    ]);
    expect(report).toEqual({ valid: true, findings: [] });
  });

  it("accepts an empty stream", async () => {
    const report = await createDemoService().a2ui.validateMessages(PROJECT, []);
    expect(report).toEqual({ valid: true, findings: [] });
  });

  it("rejects an unknown project", () => {
    expect(() => createDemoService().a2ui.exportCatalog("nope")).toThrow(ServiceError);
  });
});
