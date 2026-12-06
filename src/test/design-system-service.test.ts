import { describe, expect, it } from "vitest";
import { ServiceError } from "@/services/adapter";
import { createDemoService } from "@/services/demo/demo-service";

const PROJECT = "halden-monitor";
const agent = { name: "Test agent", kind: "agent" as const };

describe("design system service", () => {
  it("starts with no specs", async () => {
    expect(await createDemoService().designSystem.specs(PROJECT)).toEqual([]);
  });

  it("merges definitions field by field and records the author", async () => {
    const svc = createDemoService();
    await svc.designSystem.defineElement(
      PROJECT,
      { slotId: "html:dialog", look: "A plate." },
      agent,
    );
    const spec = await svc.designSystem.defineElement(
      PROJECT,
      { slotId: "html:dialog", tokens: ["plate"], states: ["focus"] },
      agent,
    );
    expect(spec).toMatchObject({
      look: "A plate.",
      tokens: ["plate"],
      states: ["default", "focus"],
      author: agent,
    });
    expect(await svc.designSystem.specs(PROJECT)).toHaveLength(1);
  });

  it("defaults the author to the signed-in human", async () => {
    const svc = createDemoService();
    const spec = await svc.designSystem.defineElement(PROJECT, {
      slotId: "html:meter",
      look: "A bar.",
    });
    expect(spec.author.kind).toBe("human");
  });

  it("refuses an invalid definition and an unknown project", async () => {
    const svc = createDemoService();
    expect(() =>
      svc.designSystem.defineElement(PROJECT, { slotId: "html:meter", look: "A soft shadow." }),
    ).toThrow(ServiceError);
    expect(() =>
      svc.designSystem.defineElement("nope", { slotId: "html:meter", look: "A bar." }),
    ).toThrow(/does not exist/);
    expect(() => svc.designSystem.specs("nope")).toThrow(/does not exist/);
    expect(await svc.designSystem.specs(PROJECT)).toEqual([]);
  });

  it("keeps specs per project and per service instance", async () => {
    const a = createDemoService();
    const b = createDemoService();
    await a.designSystem.defineElement(PROJECT, { slotId: "html:meter", look: "A bar." });
    expect(await b.designSystem.specs(PROJECT)).toEqual([]);
  });
});
