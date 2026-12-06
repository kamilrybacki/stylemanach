import type {
  ChangeProposal,
  DesignDecision,
  IntegrationWorkspace,
  McpTool,
  Project,
} from "@/domain/types";
import {
  CODE_AGENT,
  CONTRACT,
  DESIGN_AGENT,
  HALDEN_ID,
  KESTREL_ID,
  MARTA,
  OSKAR,
  day,
  specimen,
} from "./shared";

export const PROJECTS: Project[] = [
  {
    id: HALDEN_ID,
    name: "Halden Monitor",
    description: "Industrial monitoring platform for process plants.",
    owner: "Halden Industrial",
    contractRevision: CONTRACT,
    updatedAt: day("2026-11-30", "10:42"),
    provenance: "demonstration",
  },
  {
    id: KESTREL_ID,
    name: "Kestrel Field",
    description: "Mobile inspection app. Project in its first week.",
    owner: "Halden Industrial",
    contractRevision: "r1",
    updatedAt: day("2026-12-01", "11:15"),
    provenance: "demonstration",
  },
];

const decision = (d: Omit<DesignDecision, "projectId">): DesignDecision => ({
  projectId: HALDEN_ID,
  ...d,
});

export const DECISIONS: DesignDecision[] = [
  decision({
    id: "DDR-011",
    title: "Acknowledging a critical alarm requires confirmation",
    status: "proposed",
    date: day("2026-11-10"),
    authors: ["Oskar Hale"],
    context:
      "Operators acknowledge alarms from the dashboard banner, the alarm list and the mobile view. Two incident reviews found critical alarms acknowledged by a mis-click during bulk selection.",
    decision:
      "Acknowledging or shelving a critical alarm opens a confirm Dialog that names the alarm and records an optional comment. Warnings and notices are acknowledged directly.",
    rationale:
      "The confirmation costs one interaction on the rare critical path and removes the accidental path entirely. It also gives the audit trail a place for a comment.",
    alternatives: [
      {
        title: "Undo within 10 seconds",
        outcome:
          "Rejected: an acknowledged alarm stops escalating immediately; undo cannot recall a suppressed escalation.",
      },
      {
        title: "Hold-to-acknowledge",
        outcome: "Rejected: not discoverable and not operable with gloves on touch devices.",
      },
    ],
    consequences: [
      "Dialog needs a destructive confirm state with test evidence before this can be accepted.",
      "Button on touch viewports must meet the 44 px target.",
      "The alert interaction flow becomes the reference for this behaviour.",
    ],
    componentIds: ["cmp.dialog", "cmp.alert", "cmp.button"],
    artifactIds: ["ART-012", "ART-004", "ART-009"],
    principleIds: ["PRN-004", "PRN-006"],
    history: [
      {
        revision: "2",
        date: day("2026-11-22"),
        author: "Oskar Hale",
        note: "Adds the comment field and the mobile consequence.",
      },
      { revision: "1", date: day("2026-11-10"), author: "Oskar Hale", note: "Proposed." },
    ],
  }),
  decision({
    id: "DDR-009",
    title: "Tables paginate; they do not scroll infinitely",
    status: "accepted",
    date: day("2026-09-20"),
    authors: ["Marta Lindqvist"],
    context:
      "Alarm and incident lists can hold thousands of rows. Operators refer to rows by position during shift handover (“third page, top”).",
    decision:
      "DataTable shows a fixed page of rows with explicit pagination. The header stays visible in every state.",
    rationale:
      "Stable positions make verbal references and screenshots reliable, and every page has a defined loading, empty and error state.",
    alternatives: [
      {
        title: "Infinite scroll",
        outcome: "Rejected: positions shift as rows arrive, and the footer is unreachable.",
      },
      {
        title: "Virtualised single list",
        outcome: "Deferred: reconsider if a page size above 100 is requested.",
      },
    ],
    consequences: [
      "DataTable declares loading, empty and error per page.",
      "Bulk actions apply to the visible page only.",
    ],
    componentIds: ["cmp.data-table"],
    artifactIds: ["ART-004", "ART-008"],
    principleIds: ["PRN-003"],
    history: [
      {
        revision: "1",
        date: day("2026-09-20"),
        author: "Marta Lindqvist",
        note: "Accepted with contract r9.",
      },
    ],
  }),
  decision({
    id: "DDR-007",
    title: "Persistent sidebar navigation",
    status: "accepted",
    date: day("2026-09-11"),
    authors: ["Marta Lindqvist", "Oskar Hale"],
    context:
      "Three navigation structures were explored. The product has six destinations and is used on wide control-room monitors.",
    decision:
      "The application shell uses a persistent 224 px sidebar with labelled items. It collapses to an icon rail only below 1100 px.",
    rationale:
      "All destinations stay visible, the active area is always known, and horizontal space is not the constraint on the target displays.",
    alternatives: [
      {
        title: "Top tabs (concept B)",
        outcome: "Rejected: six tabs overflow at 1280 px with German labels.",
      },
      {
        title: "Icon rail with drawer (concept C)",
        outcome: "Rejected: labels hidden by default conflict with the iconography rules.",
      },
    ],
    consequences: [
      "NavigationItem needs a collapsed state.",
      "Content width is 1152 px at 1440 px.",
    ],
    componentIds: ["cmp.navigation-item"],
    artifactIds: ["ART-011", "ART-001", "ART-002"],
    principleIds: ["PRN-005"],
    history: [
      {
        revision: "2",
        date: day("2026-10-18"),
        author: "Marta Lindqvist",
        note: "Adds the collapse breakpoint.",
      },
      { revision: "1", date: day("2026-09-11"), author: "Marta Lindqvist", note: "Accepted." },
    ],
  }),
  decision({
    id: "DDR-005",
    title: "Dark control-room theme first",
    status: "rejected",
    date: day("2026-09-09"),
    authors: ["Oskar Hale"],
    context:
      "Some control rooms run with dimmed lighting, and several competing products ship dark by default.",
    decision: "Design the dark theme first and derive the light theme from it.",
    rationale: "Proposed to match the darkest environment the product is used in.",
    alternatives: [
      {
        title: "Light first, dark as a token set later",
        outcome:
          "Chosen instead: two of three pilot plants run lit rooms, and status colours hold contrast more easily on light surfaces.",
      },
    ],
    consequences: [
      "A dark token set remains unscheduled.",
      "Status tokens are specified against light surfaces only.",
    ],
    componentIds: [],
    artifactIds: [],
    principleIds: ["PRN-001"],
    history: [
      {
        revision: "1",
        date: day("2026-09-09"),
        author: "Marta Lindqvist",
        note: "Rejected after pilot site survey.",
      },
    ],
  }),
  decision({
    id: "DDR-004",
    title: "Severity is fixed by tokens and shape",
    status: "accepted",
    date: day("2026-09-12"),
    authors: ["Marta Lindqvist"],
    context:
      "Early screens used red for critical alarms, for destructive buttons and for a chart series. Operators could not tell which red mattered.",
    decision:
      "Each severity has one colour token pair and one glyph shape: triangle for critical, diamond for warning, dot for OK and notice, ring for offline. Status colours are not used for anything else.",
    rationale:
      "A closed mapping can be checked by rule and survives monochrome displays and reduced colour vision.",
    alternatives: [
      { title: "Colour only, with a legend", outcome: "Rejected: fails PRN-001." },
      { title: "Icon-only badges", outcome: "Superseded: see DDR-003." },
    ],
    consequences: [
      "StatusBadge and Alert share the mapping.",
      "Charts may use the critical colour only for limit lines.",
    ],
    componentIds: ["cmp.status-badge", "cmp.alert"],
    artifactIds: ["ART-001", "ART-010"],
    principleIds: ["PRN-001", "PRN-004"],
    supersedes: "DDR-003",
    history: [
      {
        revision: "1",
        date: day("2026-09-12"),
        author: "Marta Lindqvist",
        note: "Accepted with contract r9. Supersedes DDR-003.",
      },
    ],
  }),
  decision({
    id: "DDR-003",
    title: "Icon-only status badges in tables",
    status: "superseded",
    date: day("2026-09-04"),
    authors: ["Oskar Hale"],
    context: "Dense tables had little room for a status column.",
    decision: "Show status as a coloured icon without text in table rows.",
    rationale: "Saves roughly 70 px per row.",
    alternatives: [{ title: "Abbreviated labels", outcome: "Not explored at the time." }],
    consequences: ["Status could not be read without colour; replaced by DDR-004."],
    componentIds: ["cmp.status-badge"],
    artifactIds: [],
    principleIds: ["PRN-001"],
    supersededBy: "DDR-004",
    history: [
      {
        revision: "2",
        date: day("2026-09-12"),
        author: "Marta Lindqvist",
        note: "Superseded by DDR-004.",
      },
      { revision: "1", date: day("2026-09-04"), author: "Oskar Hale", note: "Accepted." },
    ],
  }),
  decision({
    id: "DDR-002",
    title: "Toasts for alarm notifications",
    status: "deprecated",
    date: day("2026-09-02"),
    authors: ["Oskar Hale"],
    context: "The prototype announced new alarms with a toast in the lower right corner.",
    decision: "New alarms appear as a toast for eight seconds.",
    rationale: "Fast to build during the prototype.",
    alternatives: [
      { title: "Persistent alert row", outcome: "Adopted later as the Alert component." },
    ],
    consequences: [
      "Alarms disappeared without action. Deprecated when Alert 1.0.0 shipped; no screen may use it.",
    ],
    componentIds: ["cmp.alert"],
    artifactIds: [],
    principleIds: ["PRN-004"],
    history: [
      {
        revision: "2",
        date: day("2026-09-25"),
        author: "Marta Lindqvist",
        note: "Deprecated with Alert 1.0.0.",
      },
      {
        revision: "1",
        date: day("2026-09-02"),
        author: "Oskar Hale",
        note: "Accepted for the prototype.",
      },
    ],
  }),
  decision({
    id: "DDR-001",
    title: "A 4 px spacing scale with eight steps",
    status: "accepted",
    date: day("2026-09-01"),
    authors: ["Marta Lindqvist"],
    context: "The first mockups used eleven different gaps between 6 and 40 px.",
    decision:
      "Spacing uses eight tokens from 4 to 64 px. Any other gap fails validation as a warning.",
    rationale:
      "A short scale is easy for people and agents to choose from and can be verified from layout geometry.",
    alternatives: [{ title: "8 px base", outcome: "Rejected: too coarse inside controls." }],
    consequences: [
      "rule.spacing.scale enforces the scale.",
      "Optical corrections need a proposal.",
    ],
    componentIds: [],
    artifactIds: ["ART-010"],
    principleIds: ["PRN-002"],
    history: [
      {
        revision: "1",
        date: day("2026-09-01"),
        author: "Marta Lindqvist",
        note: "Accepted with contract r8.",
      },
    ],
  }),
];

const proposal = (p: Omit<ChangeProposal, "projectId">): ChangeProposal => ({
  projectId: HALDEN_ID,
  ...p,
});

export const PROPOSALS: ChangeProposal[] = [
  proposal({
    id: "CP-032",
    type: "new-component",
    title: "Register component Sparkline",
    status: "open",
    author: CODE_AGENT,
    createdAt: day("2026-11-30", "10:51"),
    targetContractRevision: "r15",
    motivation:
      "Revision r3 of the equipment detail view shows three secondary signals as compact trend lines. Validation run RUN-0145 reports them as unregistered. The pattern is likely to recur in the mobile view.",
    sourceArtifactId: "ART-002",
    sourceFindingId: "RUN-0145/F05",
    componentIds: [],
    existingContract: null,
    proposedContract: {
      id: "cmp.sparkline",
      name: "Sparkline",
      category: "Data display",
      lifecycle: "draft",
      version: "0.1.0",
      props: { data: "number[]", tone: '"neutral" | "warning"' },
      states: ["default", "no-data"],
      tokens: ["color.action.primary", "color.status.warning"],
    },
    diff: [
      {
        path: "/components/cmp.sparkline",
        op: "add",
        after: { name: "Sparkline", version: "0.1.0", lifecycle: "draft" },
      },
      { path: "/components/cmp.sparkline/states", op: "add", after: ["default", "no-data"] },
      {
        path: "/components/cmp.sparkline/tokens",
        op: "add",
        after: ["color.action.primary", "color.status.warning"],
      },
    ],
    compatibility: {
      level: "additive",
      notes: [
        "No existing contract changes.",
        "The no-data state has no design reference yet and would enter the registry as declared.",
      ],
    },
    evidenceIds: ["EV-A007"],
    proposedSpecimen: specimen("sparkline/proposed"),
  }),
  proposal({
    id: "CP-031",
    type: "new-state",
    title: "MetricCard: add state “breached”",
    status: "open",
    author: CODE_AGENT,
    createdAt: day("2026-11-28", "10:55"),
    targetContractRevision: "r15",
    motivation:
      "The dashboard needs to show that a metric is beyond its limit. Revision r3 draws this as a critical outline and surface, which the current contract does not declare. Validation run RUN-0142 fails on it.",
    sourceArtifactId: "ART-001",
    sourceFindingId: "RUN-0142/F06",
    componentIds: ["cmp.metric-card"],
    existingContract: {
      id: "cmp.metric-card",
      version: "1.0.0",
      states: ["default", "loading", "stale", "no-data"],
      behaviour: ["Colour is not used to signal limits."],
    },
    proposedContract: {
      id: "cmp.metric-card",
      version: "1.1.0",
      states: ["default", "loading", "stale", "no-data", "breached"],
      behaviour: ["A breached card uses the critical token pair and a 4 px leading bar."],
      props: { limit: "number | undefined" },
    },
    diff: [
      { path: "/states/-", op: "add", after: "breached" },
      { path: "/props/limit", op: "add", after: "number | undefined" },
      {
        path: "/behaviour/0",
        op: "change",
        before: "Colour is not used to signal limits.",
        after: "A breached card uses the critical token pair and a 4 px leading bar.",
      },
      { path: "/version", op: "change", before: "1.0.0", after: "1.1.0" },
    ],
    compatibility: {
      level: "non-breaking",
      notes: [
        "New optional prop; existing usages keep rendering the default state.",
        "Touches PRN-004: a breached card competes with the alert row. Needs human review.",
      ],
    },
    evidenceIds: ["EV-A002"],
    existingSpecimen: specimen("metric-card/default"),
    proposedSpecimen: specimen("metric-card/breached"),
    change: {
      kind: "add-state",
      componentId: "cmp.metric-card",
      state: {
        name: "Breached",
        description: "Value is beyond its configured limit.",
        required: true,
      },
    },
  }),
  proposal({
    id: "CP-029",
    type: "token-modification",
    title: "Darken color.status.warning for small text",
    status: "open",
    author: MARTA,
    createdAt: day("2026-11-25", "15:20"),
    targetContractRevision: "r15",
    motivation:
      "Warning text on the warning surface measures 4.75:1, only just above the 4.5:1 minimum. A darker value gives margin for anti-aliasing on low-density monitors.",
    componentIds: ["cmp.status-badge", "cmp.alert"],
    existingContract: { "color.status.warning": { $type: "color", $value: "#9A5B00" } },
    proposedContract: { "color.status.warning": { $type: "color", $value: "#855000" } },
    diff: [
      { path: "/color/status/warning/$value", op: "change", before: "#9A5B00", after: "#855000" },
    ],
    compatibility: {
      level: "non-breaking",
      notes: [
        "Affects every StatusBadge and Alert in the warning variant.",
        "Existing design evidence for these variants becomes stale when the token changes.",
      ],
    },
    evidenceIds: [],
  }),
  proposal({
    id: "CP-027",
    type: "new-state",
    title: "MetricCard: add state “stale”",
    status: "approved",
    author: DESIGN_AGENT,
    createdAt: day("2026-10-27", "09:40"),
    targetContractRevision: "r13",
    motivation:
      "Values from offline gateways were shown as current. Operators need to see that a reading is old.",
    componentIds: ["cmp.metric-card"],
    existingContract: { id: "cmp.metric-card", version: "0.9.0", states: ["default", "loading"] },
    proposedContract: {
      id: "cmp.metric-card",
      version: "1.0.0",
      states: ["default", "loading", "stale"],
      props: { freshness: "Duration" },
    },
    diff: [
      { path: "/states/-", op: "add", after: "stale" },
      { path: "/props/freshness", op: "add", after: "Duration" },
      { path: "/version", op: "change", before: "0.9.0", after: "1.0.0" },
    ],
    compatibility: {
      level: "non-breaking",
      notes: ["Default freshness of 5 minutes applies to existing usages."],
    },
    evidenceIds: ["EV-metric-card-stale-desi"],
    existingSpecimen: specimen("metric-card/default"),
    proposedSpecimen: specimen("metric-card/stale"),
    review: {
      decision: "approved",
      reviewer: "Marta Lindqvist",
      decidedAt: day("2026-10-30", "11:05"),
      note: "Approved. Released with contract r13.",
    },
  }),
  proposal({
    id: "CP-024",
    type: "contract-modification",
    title: "DataTable: remove prop pageSize",
    status: "rejected",
    author: CODE_AGENT,
    createdAt: day("2026-10-21", "17:02"),
    targetContractRevision: "r13",
    motivation:
      "The implementation agent replaced pagination with a virtualised list while fixing a performance issue and proposed removing the now unused prop.",
    componentIds: ["cmp.data-table"],
    existingContract: {
      id: "cmp.data-table",
      version: "0.7.0",
      props: { pageSize: "number" },
      behaviour: ["Paginates; never scrolls infinitely."],
    },
    proposedContract: {
      id: "cmp.data-table",
      version: "1.0.0",
      props: {},
      behaviour: ["Renders all rows in a virtualised list."],
    },
    diff: [
      { path: "/props/pageSize", op: "remove", before: "number" },
      {
        path: "/behaviour/0",
        op: "change",
        before: "Paginates; never scrolls infinitely.",
        after: "Renders all rows in a virtualised list.",
      },
    ],
    compatibility: {
      level: "breaking",
      notes: [
        "Contradicts accepted decision DDR-009.",
        "Breaks five artifacts that reference paginated tables.",
      ],
    },
    evidenceIds: [],
    review: {
      decision: "rejected",
      reviewer: "Marta Lindqvist",
      decidedAt: day("2026-10-22", "08:30"),
      note: "Rejected. DDR-009 stands; the implementation was reverted to the approved contract.",
    },
  }),
  proposal({
    id: "CP-033",
    type: "validation-rule",
    title: "Raise touch target rule to cover tablets",
    status: "open",
    author: OSKAR,
    createdAt: day("2026-12-01", "13:10"),
    targetContractRevision: "r15",
    motivation:
      "Control-room tablets are 820 px wide and are used with gloves. The current rule stops at 600 px.",
    componentIds: ["cmp.button"],
    existingContract: {
      id: "rule.touch-target.min",
      revision: "1",
      parameters: { maxViewport: "600px" },
    },
    proposedContract: {
      id: "rule.touch-target.min",
      revision: "2",
      parameters: { maxViewport: "900px" },
    },
    diff: [
      { path: "/parameters/maxViewport", op: "change", before: "600px", after: "900px" },
      { path: "/revision", op: "change", before: "1", after: "2" },
    ],
    compatibility: {
      level: "non-breaking",
      notes: [
        "No current artifact is between 600 and 900 px wide.",
        "Future tablet artifacts will be held to 44 px targets.",
      ],
    },
    evidenceIds: [],
  }),
];

const obj = (properties: Record<string, unknown>, required: string[] = []) =>
  ({ type: "object", properties, required }) as McpTool["inputSchema"];
const tool = (
  name: string,
  description: string,
  inputSchema: McpTool["inputSchema"],
  outputSchema: McpTool["outputSchema"],
): McpTool => ({ name, description, inputSchema, outputSchema });
const S = { type: "string" };

const MCP_TOOLS: McpTool[] = [
  tool(
    "get_design_contract",
    "Returns the current contract revision: tokens, principles, rules and component index.",
    obj(
      {
        project: S,
        revision: { type: "string", description: "Defaults to the current revision." },
      },
      ["project"],
    ),
    obj({
      revision: S,
      tokens: { type: "object" },
      principles: { type: "array" },
      rules: { type: "array" },
      components: { type: "array" },
    }),
  ),
  tool(
    "list_components",
    "Lists registered components with lifecycle and coverage verdict.",
    obj(
      {
        project: S,
        lifecycle: { type: "string", enum: ["draft", "experimental", "stable", "deprecated"] },
      },
      ["project"],
    ),
    obj({ components: { type: "array", items: { type: "object" } } }),
  ),
  tool(
    "get_component_contract",
    "Returns one component contract with variants, states and coverage cells.",
    obj({ project: S, component: S }, ["project", "component"]),
    obj({ contract: { type: "object" } }),
  ),
  tool(
    "register_artifact",
    "Registers a design artifact or a new revision of one.",
    obj(
      {
        project: S,
        name: S,
        type: S,
        artifact: { type: "string", description: "Existing artifact id when adding a revision." },
        media: { type: "object" },
        structure: {
          type: "object",
          description: "Optional structured representation used by validation.",
        },
      },
      ["project", "name", "type", "media"],
    ),
    obj({ artifact: S, revision: S }),
  ),
  tool(
    "validate_artifact",
    "Runs deterministic rules against a structured artifact revision.",
    obj({ project: S, revision: S }, ["project", "revision"]),
    obj({
      run: S,
      contractRevision: S,
      findings: {
        type: "array",
        items: {
          type: "object",
          properties: {
            rule: S,
            result: { type: "string", enum: ["passed", "failed", "unknown", "not-applicable"] },
            region: { type: "object" },
          },
        },
      },
    }),
  ),
  tool(
    "register_evidence",
    "Attaches specification, design, implementation or test evidence to a component state or an artifact.",
    obj(
      {
        project: S,
        kind: { type: "string", enum: ["specification", "design", "implementation", "test"] },
        subject: S,
        ref: S,
      },
      ["project", "kind", "subject", "ref"],
    ),
    obj({ evidence: S, status: S }),
  ),
  tool(
    "create_change_proposal",
    "Opens a proposal. Approved contracts change only when a reviewer approves it.",
    obj(
      {
        project: S,
        type: S,
        title: S,
        motivation: S,
        proposedContract: { type: "object" },
        sourceFinding: S,
      },
      ["project", "type", "title", "motivation", "proposedContract"],
    ),
    obj({ proposal: S, status: { type: "string", enum: ["open"] } }),
  ),
];

export const INTEGRATION_WORKSPACE: IntegrationWorkspace = {
  api: {
    baseUrl: "https://dle.example.internal/api/v1",
    version: "v1",
    auth: "Bearer token, per project",
    connection: "not-connected",
  },
  mcp: {
    endpoint: "https://dle.example.internal/mcp",
    transport: "Streamable HTTP",
    connection: "not-connected",
    tools: MCP_TOOLS,
  },
  agentConfig: {
    mcpServers: {
      "design-lifecycle": {
        type: "http",
        url: "https://dle.example.internal/mcp",
        headers: { Authorization: "Bearer ${DLE_TOKEN}" },
      },
    },
  },
  integrations: [
    {
      id: "mcp",
      name: "MCP",
      status: "implemented",
      connection: "not-connected",
      description: "Primary interface for coding and design agents.",
      capabilities: [
        { name: "Read contract", status: "implemented" },
        { name: "Register artifacts and evidence", status: "implemented" },
        { name: "Validate", status: "implemented" },
        { name: "Open proposals", status: "implemented" },
        { name: "Subscribe to contract changes", status: "planned" },
      ],
    },
    {
      id: "api",
      name: "HTTP API",
      status: "implemented",
      connection: "not-connected",
      description: "The interface this web application is built against.",
      capabilities: [
        { name: "All read endpoints", status: "implemented" },
        { name: "Review proposals", status: "implemented" },
        { name: "Webhooks", status: "planned" },
      ],
    },
    {
      id: "git",
      name: "Git repositories",
      status: "planned",
      connection: "not-available",
      description: "Sync DESIGN.md and token files; link implementation evidence to commits.",
      capabilities: [
        { name: "Export contract to a branch", status: "planned" },
        { name: "Resolve evidence refs", status: "planned" },
      ],
    },
    {
      id: "figma",
      name: "Figma",
      status: "planned",
      connection: "not-available",
      description: "Import frames as artifacts with structure.",
      capabilities: [
        { name: "Import frames", status: "planned" },
        { name: "Variable sync", status: "planned" },
      ],
    },
    {
      id: "penpot",
      name: "Penpot",
      status: "planned",
      connection: "not-available",
      description: "Import boards as artifacts with structure.",
      capabilities: [{ name: "Import boards", status: "planned" }],
    },
    {
      id: "storybook",
      name: "Storybook",
      status: "planned",
      connection: "not-available",
      description: "Stories as implementation evidence per component state.",
      capabilities: [
        { name: "Story index import", status: "planned" },
        { name: "State mapping", status: "planned" },
      ],
    },
    {
      id: "ci",
      name: "CI/CD systems",
      status: "planned",
      connection: "not-available",
      description: "Validate artifacts and report test evidence from pipelines.",
      capabilities: [
        { name: "Validation gate", status: "planned" },
        { name: "Test evidence upload", status: "planned" },
      ],
    },
  ],
  operations: [
    {
      id: "export.tokens.dtcg",
      direction: "export",
      label: "Design tokens",
      format: "DTCG JSON",
      description:
        "All tokens of the current contract revision in Design Tokens Community Group format.",
      available: true,
    },
    {
      id: "export.design-md",
      direction: "export",
      label: "DESIGN.md",
      format: "Markdown",
      description: "Brand, tokens and principles as one document for repositories and agents.",
      available: true,
    },
    {
      id: "export.contracts",
      direction: "export",
      label: "Component contracts",
      format: "JSON",
      description: "Every component contract with variants, states and coverage.",
      available: true,
    },
    {
      id: "import.tokens.dtcg",
      direction: "import",
      label: "Design tokens",
      format: "DTCG JSON",
      description: "Opens a token modification proposal for each changed token.",
      available: false,
      unavailableReason:
        "Imports change the contract and need the service. Not available in the demonstration adapter.",
    },
    {
      id: "import.design-md",
      direction: "import",
      label: "DESIGN.md",
      format: "Markdown",
      description: "Opens proposals for changed principles and tokens.",
      available: false,
      unavailableReason:
        "Imports change the contract and need the service. Not available in the demonstration adapter.",
    },
  ],
};
