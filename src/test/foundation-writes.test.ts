import { describe, expect, it } from "vitest";
import type { DefineFoundationsInput, ProposeComponentInput } from "@/domain/foundation-input";
import { summarizeCoverage } from "@/domain/rules";
import { toDtcg } from "@/domain/token-formats";
import { createDemoServiceWithState } from "@/services/demo/demo-service";

const author = { name: "Test Author", kind: "agent" as const };

const setup = async (name = "Alpha Lab") => {
  const demo = createDemoServiceWithState();
  const project = await demo.service.projects.create({ name }, author);
  return { ...demo, id: project.id };
};

const foundations = (): DefineFoundationsInput => ({
  brand: {
    name: "Alpha",
    statement: "Calm instruments.",
    direction: "Flat, square and neutral.",
    tone: ["calm", "precise"],
    logos: [{ id: "logo.mark", label: "Mark", usage: "Navigation header only." }],
    motifs: [{ id: "motif.grid", label: "Grid", description: "A 4px grid." }],
    iconography: { summary: "Line icons.", rules: ["Stroke is 1.5px."] },
    layout: [{ title: "Sidebar", description: "256px wide." }],
    geometry: [{ title: "Corners", description: "Radius is 0." }],
  },
  tokens: [
    {
      id: "color.surface.canvas.light",
      family: "color",
      value: "#F2F2F2",
      description: "Canvas, light.",
    },
    {
      id: "color.surface.canvas.dark",
      family: "color",
      value: "#0D0D0D",
      description: "Canvas, dark.",
    },
    { id: "radius.none", family: "radius", value: "0", description: "Square corners." },
    {
      id: "typography.body",
      family: "typography",
      value: {
        fontFamily: "Space Grotesk",
        fontSize: "16px",
        fontWeight: 400,
        lineHeight: "24px",
        letterSpacing: "0",
      },
      description: "Body text.",
    },
  ],
  rules: [
    {
      id: "rule.tokens-only",
      description: "Colours come from tokens.",
      severity: "error",
      scope: "all components",
      parameters: { allowLiteralColours: false },
      requiredCapabilities: ["css-analysis"],
      principleId: "principle.tokens",
      remediation: "Replace the literal with a token.",
    },
  ],
  principles: [
    {
      id: "principle.tokens",
      title: "Tokens only",
      description: "Every colour is a token.",
      rationale: "One place to change a colour.",
      scope: "all components",
      verification: "deterministic",
      ruleIds: ["rule.tokens-only"],
      decisionIds: ["DDR-001"],
    },
  ],
  decisions: [
    {
      id: "DDR-001",
      title: "Use hex tokens",
      status: "accepted",
      date: "2026-12-01",
      authors: ["Test Author"],
      context: "Sources use several colour spaces.",
      decision: "Store colours as hex.",
      rationale: "Hex is what DTCG consumers expect.",
      alternatives: [{ title: "Keep oklch", outcome: "Rejected: not portable." }],
      consequences: ["The original oklch lives in the description."],
      principleIds: ["principle.tokens"],
    },
  ],
});

const component = (overrides: Partial<ProposeComponentInput> = {}): ProposeComponentInput => ({
  name: "Status Badge",
  category: "Feedback",
  summary: "Shows a state with a label and an icon.",
  motivation: "Migrated from the source design system.",
  variants: [
    { name: "Default", description: "Neutral." },
    { name: "Compact", description: "Dense lists." },
  ],
  states: [
    { name: "Idle", description: "No interaction.", required: true, variants: [] },
    { name: "Focus", description: "Keyboard focus.", required: true, variants: ["Default"] },
    { name: "Disabled", description: "Not available.", required: false, variants: [] },
  ],
  props: [{ name: "tone", type: "ok | warn | error", required: true, description: "The status." }],
  tokenIds: ["color.surface.canvas.light"],
  behaviour: ["The label is always shown next to the icon."],
  author,
  ...overrides,
});

describe("foundations.define", () => {
  it("writes the brand, tokens, principles, rules and decisions of a project", async () => {
    const { service, id } = await setup();
    const result = await service.foundations.define(id, foundations());
    expect(result.brand?.name).toBe("Alpha");
    expect(result.tokens.map((t) => t.id)).toContain("color.surface.canvas.dark");
    expect(result.principles.map((p) => p.id)).toEqual(["principle.tokens"]);
    expect(result.rules.map((r) => r.id)).toEqual(["rule.tokens-only"]);
    expect(result.decisions).toEqual([
      { id: "DDR-001", title: "Use hex tokens", status: "accepted" },
    ]);
    const read = await service.foundations.get(id);
    expect(read).toEqual(result);
    expect(read.rules[0]).toMatchObject({ projectId: id, revision: expect.any(String) });
    const inspected = await service.decisions.inspect(id, "DDR-001");
    expect(inspected?.decision).toMatchObject({ projectId: id, componentIds: [], artifactIds: [] });
  });

  it("touches nothing outside the project", async () => {
    const { service, id, getState } = await setup();
    const before = getState();
    await service.foundations.define(id, foundations());
    const after = getState();
    const others = (rows: { projectId: string }[]) => rows.filter((r) => r.projectId !== id);
    expect(others(after.tokens)).toEqual(others(before.tokens));
    expect(others(after.principles)).toEqual(others(before.principles));
    expect(others(after.rules)).toEqual(others(before.rules));
    expect(others(after.decisions)).toEqual(others(before.decisions));
    expect(after.brands.filter((b) => b.projectId !== id)).toEqual(
      before.brands.filter((b) => b.projectId !== id),
    );
  });

  it("is idempotent: the same input a second time changes nothing", async () => {
    const { service, id, getState } = await setup();
    await service.foundations.define(id, foundations());
    const once = getState();
    await service.foundations.define(id, foundations());
    expect(getState()).toEqual(once);
  });

  it("adds only what is new when the batch overlaps what is already there", async () => {
    const { service, id } = await setup();
    await service.foundations.define(id, { tokens: foundations().tokens!.slice(0, 2) });
    const result = await service.foundations.define(id, { tokens: foundations().tokens! });
    expect(result.tokens).toHaveLength(4);
  });

  it("refuses to overwrite a record with different content and writes nothing", async () => {
    const { service, id, getState } = await setup();
    await service.foundations.define(id, foundations());
    const before = getState();
    const changed = foundations();
    changed.tokens = [
      { id: "color.accent.new", family: "color", value: "#C6A553", description: "New." },
      { id: "radius.none", family: "radius", value: "4px", description: "Square corners." },
    ];
    await expect(service.foundations.define(id, changed)).rejects.toMatchObject({
      code: "conflict",
    });
    expect(getState()).toEqual(before);
  });

  it("answers not-found for a project that does not exist", async () => {
    const { service } = await setup();
    await expect(service.foundations.define("missing", foundations())).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it.each([
    [
      "a non-hex colour",
      {
        tokens: [
          { id: "color.a.b", family: "color", value: "oklch(0.86 0.08 118)", description: "x" },
        ],
      },
    ],
    [
      "a malformed token id",
      { tokens: [{ id: "Color_A", family: "color", value: "#000000", description: "x" }] },
    ],
    [
      "an unknown family",
      { tokens: [{ id: "motion.fast", family: "motion", value: "100ms", description: "x" }] },
    ],
    [
      "a typography token without a font",
      { tokens: [{ id: "type.a.b", family: "typography", value: "16px", description: "x" }] },
    ],
    ["an unknown field", { surprise: true }],
    ["a bad decision date", { decisions: [{ ...foundations().decisions![0], date: "yesterday" }] }],
  ])("refuses %s as invalid", async (_label, input) => {
    const { service, id, getState } = await setup();
    const before = getState();
    await expect(
      service.foundations.define(id, input as unknown as DefineFoundationsInput),
    ).rejects.toMatchObject({ code: "invalid" });
    expect(getState()).toEqual(before);
  });

  it.each([
    ["a semicolon", "0; position: fixed"],
    ["a brace", "0} body{display:none"],
    ["url()", "url(https://evil.example/x.png)"],
    ["an at-rule", "@import x"],
    ["a comment", "0/* x */"],
    ["an angle bracket", "<script>"],
  ])("refuses a CSS value with %s", async (_label, value) => {
    const { service, id } = await setup();
    for (const family of ["spacing", "radius", "elevation", "border"] as const)
      await expect(
        service.foundations.define(id, {
          tokens: [{ id: `${family}.test.one`, family, value, description: "x" }],
        }),
      ).rejects.toMatchObject({ code: "invalid" });
    const body = foundations().tokens!.find((t) => t.family === "typography")!;
    const typed = body.value as Record<string, unknown>;
    for (const field of ["fontFamily", "fontSize", "lineHeight", "letterSpacing"])
      await expect(
        service.foundations.define(id, {
          tokens: [
            {
              ...body,
              value: { ...typed, [field]: value },
            } as unknown as NonNullable<DefineFoundationsInput["tokens"]>[number],
          ],
        }),
      ).rejects.toMatchObject({ code: "invalid" });
    expect((await service.foundations.get(id)).tokens).toEqual([]);
  });

  it("still accepts quoted font families and ordinary CSS values", async () => {
    const { service, id } = await setup();
    const result = await service.foundations.define(id, {
      tokens: [
        { id: "spacing.card.pad", family: "spacing", value: "calc(1rem + 2px)", description: "x" },
        { id: "elevation.card.flat", family: "elevation", value: "none", description: "x" },
        {
          id: "typography.mono.code",
          family: "typography",
          value: {
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
            fontSize: "13px",
            fontWeight: 500,
            lineHeight: "1.4",
            letterSpacing: "-0.01em",
          },
          description: "Code.",
        },
      ],
    });
    expect(result.tokens).toHaveLength(3);
  });

  it("refuses duplicate ids inside one batch", async () => {
    const { service, id } = await setup();
    const token = foundations().tokens![2]!;
    await expect(service.foundations.define(id, { tokens: [token, token] })).rejects.toMatchObject({
      code: "invalid",
    });
  });

  it("refuses a token id that is a prefix of another, in the batch or already stored", async () => {
    const { service, id } = await setup();
    const leaf = (tokenId: string) => ({
      id: tokenId,
      family: "color" as const,
      value: "#000000",
      description: "x",
    });
    await expect(
      service.foundations.define(id, {
        tokens: [leaf("color.surface"), leaf("color.surface.canvas")],
      }),
    ).rejects.toMatchObject({ code: "invalid" });
    await service.foundations.define(id, { tokens: [leaf("color.surface.canvas")] });
    await expect(
      service.foundations.define(id, { tokens: [leaf("color.surface")] }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("refuses references to principles, rules and decisions that do not exist", async () => {
    const { service, id } = await setup();
    const input = foundations();
    await expect(service.foundations.define(id, { rules: input.rules! })).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(
      service.foundations.define(id, { principles: input.principles! }),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      service.foundations.define(id, { decisions: input.decisions! }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("exports light and dark modes as sibling DTCG leaves", async () => {
    const { service, id } = await setup();
    await service.foundations.define(id, foundations());
    const { tokens } = await service.foundations.get(id);
    const dtcg = toDtcg(tokens) as {
      color: { surface: { canvas: Record<string, { $value: string }> } };
    };
    expect(dtcg.color.surface.canvas["light"]?.$value).toBe("#F2F2F2");
    expect(dtcg.color.surface.canvas["dark"]?.$value).toBe("#0D0D0D");
  });
});

describe("components.proposeComponent", () => {
  const withTokens = async () => {
    const ctx = await setup();
    await ctx.service.foundations.define(ctx.id, foundations());
    return ctx;
  };

  it("opens a new-component proposal and creates no component", async () => {
    const { service, id } = await withTokens();
    const proposal = await service.components.proposeComponent(id, component());
    expect(proposal).toMatchObject({
      type: "new-component",
      status: "open",
      projectId: id,
      componentIds: ["cmp.status-badge"],
      author,
      change: { kind: "add-component", componentId: "cmp.status-badge" },
    });
    expect(proposal.compatibility.level).toBe("additive");
    expect(await service.components.list(id)).toEqual([]);
    expect((await service.proposals.list(id)).map((p) => p.id)).toEqual([proposal.id]);
  });

  it("refuses a component that already exists, and a second open proposal for the same one", async () => {
    const { service, id } = await withTokens();
    const first = await service.components.proposeComponent(id, component());
    await expect(service.components.proposeComponent(id, component())).rejects.toMatchObject({
      code: "conflict",
    });
    await service.proposals.review(id, first.id, { decision: "approved", note: "ok" });
    await expect(service.components.proposeComponent(id, component())).rejects.toMatchObject({
      code: "conflict",
    });
  });

  it("allows a new proposal after the earlier one was rejected", async () => {
    const { service, id } = await withTokens();
    const first = await service.components.proposeComponent(id, component());
    await service.proposals.review(id, first.id, { decision: "rejected", note: "later" });
    await expect(service.components.proposeComponent(id, component())).resolves.toMatchObject({
      status: "open",
    });
  });

  it("refuses unknown tokens, unknown variant references and repeated names as invalid", async () => {
    const { service, id } = await withTokens();
    const bad: Partial<ProposeComponentInput>[] = [
      { tokenIds: ["color.nope.nothing"] },
      {
        states: [{ name: "Idle", description: "x", required: true, variants: ["Ghost"] }],
      },
      {
        variants: [
          { name: "A", description: "x" },
          { name: "a", description: "y" },
        ],
      },
      {
        states: [
          { name: "Idle", description: "x", required: true, variants: [] },
          { name: "idle", description: "y", required: true, variants: [] },
        ],
      },
      {
        states: [
          { name: "Idle", description: "x", required: true, variants: ["Default", "default"] },
        ],
      },
      { name: "!!!" },
    ];
    for (const override of bad)
      await expect(
        service.components.proposeComponent(id, component(override)),
      ).rejects.toMatchObject({ code: "invalid" });
    expect(await service.proposals.list(id)).toEqual([]);
  });

  it("answers not-found for a project that does not exist", async () => {
    const { service } = await setup();
    await expect(service.components.proposeComponent("missing", component())).rejects.toMatchObject(
      {
        code: "not-found",
      },
    );
  });
});

describe("approving a new-component proposal", () => {
  const approved = async () => {
    const ctx = await setup();
    await ctx.service.foundations.define(ctx.id, foundations());
    const proposal = await ctx.service.components.proposeComponent(ctx.id, component());
    await ctx.service.proposals.review(ctx.id, proposal.id, { decision: "approved", note: "ok" });
    const [created] = await ctx.service.components.list(ctx.id);
    return { ...ctx, proposal, created: created! };
  };

  it("creates a draft contract from the proposal", async () => {
    const { created, id, proposal } = await approved();
    expect(created).toMatchObject({
      id: "cmp.status-badge",
      projectId: id,
      name: "Status Badge",
      category: "Feedback",
      lifecycle: "draft",
      tokenIds: ["color.surface.canvas.light"],
    });
    expect(created.variants.map((v) => v.name)).toEqual(["Default", "Compact"]);
    expect(created.states.map((s) => s.name)).toEqual(["Idle", "Focus", "Disabled"]);
    expect(created.history.at(-1)?.note).toContain(proposal.id);
    const focus = created.states.find((s) => s.name === "Focus")!;
    expect(focus.variantIds).toEqual([created.variants[0]!.id]);
  });

  it("declares the specification and leaves every other cell missing, never verified", async () => {
    const { created } = await approved();
    for (const state of created.states) {
      expect(state.coverage.specification.status).toBe("declared");
      for (const dimension of ["design", "implementation", "test"] as const) {
        expect(state.coverage[dimension].status).toBe("missing");
        expect(state.coverage[dimension].evidenceIds).toEqual([]);
      }
    }
    expect(summarizeCoverage(created).verdict).toBe("incomplete");
  });

  it("keeps a draft component out of the A2UI catalog", async () => {
    const { service, id } = await approved();
    expect((await service.a2ui.exportCatalog(id)).exported).toEqual([]);
  });

  it("creates nothing when the proposal is rejected", async () => {
    const { service, id } = await setup();
    const proposal = await service.components.proposeComponent(id, component({ tokenIds: [] }));
    await service.proposals.review(id, proposal.id, { decision: "rejected", note: "no" });
    expect(await service.components.list(id)).toEqual([]);
  });

  it("answers conflict and leaves the proposal open when the component already exists", async () => {
    const first = await setup();
    await first.service.foundations.define(first.id, foundations());
    const proposal = await first.service.components.proposeComponent(first.id, component());
    const approvedCopy = await setup();
    await approvedCopy.service.foundations.define(approvedCopy.id, foundations());
    const other = await approvedCopy.service.components.proposeComponent(
      approvedCopy.id,
      component(),
    );
    await approvedCopy.service.proposals.review(approvedCopy.id, other.id, {
      decision: "approved",
      note: "ok",
    });
    const [existing] = await approvedCopy.service.components.list(approvedCopy.id);
    // The same component id appears in the first project after the proposal was opened.
    const snapshot = first.getState();
    snapshot.components.push({ ...existing!, projectId: first.id });
    const { service } = createDemoServiceWithState(snapshot);
    expect(() =>
      service.proposals.review(first.id, proposal.id, { decision: "approved", note: "ok" }),
    ).toThrow(expect.objectContaining({ code: "conflict" }));
    const after = await service.proposals.list(first.id);
    expect(after.find((p) => p.id === proposal.id)?.status).toBe("open");
    expect(
      (await service.components.list(first.id)).filter((c) => c.id === "cmp.status-badge"),
    ).toHaveLength(1);
  });

  it("cannot be decided twice", async () => {
    const { service, id, proposal } = await approved();
    // The demo adapter's review throws synchronously, as design-lifecycle.test.ts also expects.
    expect(() =>
      service.proposals.review(id, proposal.id, { decision: "approved", note: "again" }),
    ).toThrow(expect.objectContaining({ code: "conflict" }));
    expect(await service.components.list(id)).toHaveLength(1);
  });
});
