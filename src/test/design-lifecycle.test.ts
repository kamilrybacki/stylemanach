import { describe, expect, it } from "vitest";
import { summarizeCoverage, summarizeFindings } from "@/domain/rules";
import { toDtcg } from "@/domain/token-formats";
import type {
  ComponentContract,
  CoverageStatus,
  FindingResult,
  ValidationFinding,
} from "@/domain/types";
import { ServiceError } from "@/services/adapter";
import { createDemoService } from "@/services/demo/demo-service";

const PROJECT = "halden-monitor";
const author = { name: "Test Reviewer", kind: "human" as const };
const finding = (result: FindingResult, i: number): ValidationFinding => ({
  id: `F${i}`,
  ruleId: `rule.${i}`,
  result,
  severity: "error",
  message: "",
  componentIds: [],
});
const findings = (...results: FindingResult[]) => results.map(finding);

const component = (
  rows: {
    required: boolean;
    cells: [CoverageStatus, CoverageStatus, CoverageStatus, CoverageStatus];
  }[],
): ComponentContract => ({
  id: "cmp.test",
  projectId: PROJECT,
  name: "Test",
  category: "Test",
  lifecycle: "draft",
  version: "0.0.1",
  summary: "",
  contractRevision: "r1",
  variants: [],
  props: [],
  tokenIds: [],
  behaviour: [],
  decisionIds: [],
  history: [],
  updatedAt: "2026-01-01T00:00:00Z",
  states: rows.map((row, i) => ({
    id: `s${i}`,
    name: `S${i}`,
    description: "",
    required: row.required,
    variantIds: [],
    coverage: {
      specification: { status: row.cells[0], evidenceIds: [] },
      design: { status: row.cells[1], evidenceIds: [] },
      implementation: { status: row.cells[2], evidenceIds: [] },
      test: { status: row.cells[3], evidenceIds: [] },
    },
  })),
});

describe("validation roll-up", () => {
  it("never reports an unknown result as passed", () => {
    expect(summarizeFindings(findings("passed", "passed", "unknown"))).toBe("unknown");
  });
  it("fails when any rule failed, even next to unknown results", () => {
    expect(summarizeFindings(findings("passed", "unknown", "failed"))).toBe("failed");
  });
  it("passes only when rules passed and none failed or stayed unknown", () => {
    expect(summarizeFindings(findings("passed", "not-applicable"))).toBe("passed");
    expect(summarizeFindings(findings("not-applicable"))).toBe("not-run");
  });
});

describe("coverage verdict", () => {
  it("is complete only when every cell of every required state is verified or not applicable", () => {
    expect(
      summarizeCoverage(
        component([
          { required: true, cells: ["verified", "verified", "verified", "not-applicable"] },
        ]),
      ).verdict,
    ).toBe("complete");
    expect(
      summarizeCoverage(
        component([{ required: true, cells: ["verified", "verified", "verified", "declared"] }]),
      ).verdict,
    ).toBe("incomplete");
    expect(
      summarizeCoverage(
        component([{ required: true, cells: ["verified", "missing", "verified", "verified"] }]),
      ).verdict,
    ).toBe("incomplete");
  });
  it("needs attention when evidence is stale or invalid", () => {
    expect(
      summarizeCoverage(
        component([{ required: true, cells: ["verified", "verified", "invalid", "missing"] }]),
      ).verdict,
    ).toBe("attention");
    expect(
      summarizeCoverage(
        component([{ required: true, cells: ["verified", "verified", "verified", "stale"] }]),
      ).verdict,
    ).toBe("attention");
  });
  it("counts recorded cells of required states only", () => {
    const summary = summarizeCoverage(
      component([
        { required: true, cells: ["verified", "verified", "declared", "missing"] },
        { required: false, cells: ["declared", "missing", "missing", "missing"] },
      ]),
    );
    expect(summary.requiredCells).toBe(4);
    expect(summary.counts).toMatchObject({ verified: 2, declared: 1, missing: 1 });
    expect(summary.verdict).toBe("incomplete");
  });
});

describe("protected contracts in the service adapter", () => {
  it("proposing a state opens a proposal and leaves the contract unchanged", async () => {
    const service = createDemoService();
    const before = (await service.components.inspect(PROJECT, "cmp.button"))?.component.states
      .length;
    const proposal = await service.components.proposeState(PROJECT, {
      componentId: "cmp.button",
      name: "Selected",
      description: "Chosen",
      required: true,
      motivation: "Needed",
      author,
    });
    expect(proposal.status).toBe("open");
    expect((await service.components.inspect(PROJECT, "cmp.button"))?.component.states.length).toBe(
      before,
    );
  });

  it("adds the state only on approval, with its evidence still missing", async () => {
    const service = createDemoService();
    const proposal = await service.components.proposeState(PROJECT, {
      componentId: "cmp.button",
      name: "Selected",
      description: "Chosen",
      required: true,
      motivation: "Needed",
      author,
    });
    await service.proposals.review(PROJECT, proposal.id, { decision: "approved", note: "" });
    const state = (await service.components.inspect(PROJECT, "cmp.button"))?.component.states.find(
      (s) => s.name === "Selected",
    );
    expect(state?.coverage.specification.status).toBe("declared");
    expect(state?.coverage.design.status).toBe("missing");
    expect(state?.coverage.test.status).toBe("missing");
  });

  it("rejecting leaves the contract unchanged", async () => {
    const service = createDemoService();
    const proposal = await service.components.proposeState(PROJECT, {
      componentId: "cmp.button",
      name: "Selected",
      description: "Chosen",
      required: true,
      motivation: "Needed",
      author,
    });
    await service.proposals.review(PROJECT, proposal.id, {
      decision: "rejected",
      note: "Not needed",
    });
    expect(
      (await service.components.inspect(PROJECT, "cmp.button"))?.component.states.some(
        (s) => s.name === "Selected",
      ),
    ).toBe(false);
  });

  it("refuses to decide a proposal twice", async () => {
    const service = createDemoService();
    await service.proposals.review(PROJECT, "CP-031", { decision: "approved", note: "" });
    expect(() =>
      service.proposals.review(PROJECT, "CP-031", {
        decision: "rejected",
        note: "changed my mind",
      }),
    ).toThrow(ServiceError);
    expect(() =>
      service.proposals.review(PROJECT, "CP-027", { decision: "rejected", note: "" }),
    ).toThrow(/already approved/);
  });

  it("records a registered visual reference as declared, never as verified", async () => {
    const service = createDemoService();
    await service.evidence.registerStateReference(PROJECT, {
      componentId: "cmp.data-table",
      stateId: "cmp.data-table/state.permission-denied",
      media: { kind: "image", url: "data:image/png;base64,AA==", width: 10, height: 10 },
      ref: "upload://x.png",
      author,
    });
    const state = (
      await service.components.inspect(PROJECT, "cmp.data-table")
    )?.component.states.find((s) => s.id.endsWith("permission-denied"));
    expect(state?.coverage.design.status).toBe("declared");
    expect(state?.specimen?.kind).toBe("image");
  });

  it("opens one proposal per finding that points at an unknown component", async () => {
    const service = createDemoService();
    const proposal = await service.validation.proposeFromFinding(PROJECT, {
      runId: "RUN-0145",
      findingId: "RUN-0145/F10",
      author,
    });
    expect(proposal.type).toBe("new-component");
    expect(proposal.status).toBe("open");
    expect(() =>
      service.validation.proposeFromFinding(PROJECT, {
        runId: "RUN-0145",
        findingId: "RUN-0145/F10",
        author,
      }),
    ).toThrow(/already covers/);
  });
});

describe("creating a project", () => {
  it("creates an empty r0 project with a slug id and lists it", async () => {
    const service = createDemoService();
    const project = await service.projects.create(
      { name: "Kestrel Ops", description: "Field tools", owner: "Ops team" },
      author,
    );
    expect(project).toMatchObject({
      id: "kestrel-ops",
      name: "Kestrel Ops",
      description: "Field tools",
      owner: "Ops team",
      contractRevision: "r0",
      provenance: "demonstration",
    });
    expect(Number.isNaN(Date.parse(project.updatedAt))).toBe(false);
    expect((await service.projects.list()).map((p) => p.id)).toContain("kestrel-ops");
    expect((await service.projects.get("kestrel-ops"))?.name).toBe("Kestrel Ops");
  });

  it("slugs the name to lowercase ASCII words joined by hyphens", async () => {
    const service = createDemoService();
    const project = await service.projects.create({ name: "  Café — Plant #2  " }, author);
    expect(project.id).toBe("cafe-plant-2");
  });

  it("defaults the owner to the author when none is given", async () => {
    const service = createDemoService();
    const project = await service.projects.create({ name: "Tidal" }, author);
    expect(project.owner).toBe("Test Reviewer");
    expect(project.description).toBe("");
  });

  it("refuses a name whose identifier is already taken, and creates nothing", async () => {
    const service = createDemoService();
    const before = (await service.projects.list()).length;
    await expect(service.projects.create({ name: "Halden Monitor" }, author)).rejects.toMatchObject(
      { code: "conflict" },
    );
    expect((await service.projects.list()).length).toBe(before);
  });

  it("refuses blank, symbol-only and overlong names as invalid", async () => {
    const service = createDemoService();
    for (const name of ["   ", "!!!", "x".repeat(81)]) {
      await expect(service.projects.create({ name }, author)).rejects.toMatchObject({
        code: "invalid",
      });
    }
    await expect(service.projects.create({ name: "x".repeat(80) }, author)).resolves.toBeDefined();
  });

  it("refuses an overlong description or owner", async () => {
    const service = createDemoService();
    await expect(
      service.projects.create({ name: "Long Desc", description: "d".repeat(201) }, author),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      service.projects.create({ name: "Long Owner", owner: "o".repeat(81) }, author),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("gives a name in a non-Latin script a stable id instead of refusing it", async () => {
    const service = createDemoService();
    const first = await service.projects.create({ name: "東京" }, author);
    expect(first.id).toMatch(/^project-[a-z0-9]+$/);
    await expect(service.projects.create({ name: "東京" }, author)).rejects.toMatchObject({
      code: "conflict",
    });
    const other = await service.projects.create({ name: "大阪" }, author);
    expect(other.id).not.toBe(first.id);
  });
});

describe("an empty project", () => {
  it("answers every read without throwing and invents no coverage or results", async () => {
    const service = createDemoService();
    await service.projects.create({ name: "Empty Plant" }, author);
    const id = "empty-plant";
    expect(await service.components.list(id)).toEqual([]);
    expect((await service.artifacts.list(id)).artifacts).toEqual([]);
    expect(await service.decisions.list(id)).toEqual([]);
    expect(await service.proposals.list(id)).toEqual([]);
    expect(await service.evidence.list(id)).toEqual([]);
    expect(await service.designSystem.specs(id)).toEqual([]);
    expect((await service.validation.workspace(id)).runs).toEqual([]);
    expect((await service.a2ui.exportCatalog(id)).exported).toEqual([]);
    expect(await service.foundations.get(id)).toBeDefined();
    // The integrations workspace describes the service (endpoints, tools, capabilities), not a
    // project's data, so it is the same for every project and shows nothing of another project.
    expect(await service.integrations.workspace(id)).toEqual(
      await service.integrations.workspace(PROJECT),
    );
  });
});

describe("demonstration data", () => {
  it("labels every validation run and evidence record as demonstration", async () => {
    const service = createDemoService();
    const { runs } = await service.validation.workspace(PROJECT);
    const evidence = await service.evidence.list(PROJECT);
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.every((r) => r.run.provenance === "demonstration")).toBe(true);
    expect(evidence.every((e) => e.provenance === "demonstration")).toBe(true);
  });

  it("stores for each revision the status its own findings roll up to", async () => {
    const service = createDemoService();
    const { artifacts } = await service.artifacts.list(PROJECT);
    const { runs } = await service.validation.workspace(PROJECT);
    for (const artifact of artifacts) {
      for (const revision of artifact.revisions) {
        const run = runs.find((r) => r.run.id === revision.validationRunId);
        expect(revision.validationStatus, revision.id).toBe(
          run ? summarizeFindings(run.run.findings) : "not-run",
        );
      }
    }
  });
});

describe("token export", () => {
  it("nests tokens by identifier in DTCG form", () => {
    const dtcg = toDtcg([
      {
        id: "color.status.ok",
        projectId: PROJECT,
        family: "color",
        value: "#2E7D4F",
        description: "Running",
      },
    ]);
    expect(dtcg).toEqual({
      color: { status: { ok: { $type: "color", $value: "#2E7D4F", $description: "Running" } } },
    });
  });
});
