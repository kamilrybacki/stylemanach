/**
 * Domain model of the Design Lifecycle Engine.
 * Presentation code depends on these types and on the service adapter only,
 * never on a concrete data source.
 */

import type { ComponentDraft } from "./foundation-input";

export type Id = string;
export type IsoDate = string;
export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Where a record comes from. Demonstration records are never presented as production verification. */
export type Provenance = "demonstration" | "production";

export interface Actor {
  name: string;
  kind: "human" | "agent";
}

export interface Project {
  id: Id;
  name: string;
  description: string;
  owner: string;
  contractRevision: string;
  updatedAt: IsoDate;
  provenance: Provenance;
}

export const PROJECT_NAME_MAX = 80;
export const PROJECT_DESCRIPTION_MAX = 200;
export const PROJECT_OWNER_MAX = 80;

/** Input for a new, empty project. The identifier is derived from the name. */
export interface CreateProjectInput {
  name: string;
  description?: string;
  owner?: string;
}

/** A visual reference. `fixture` media is drawn by the demonstration renderer; `image` is any URL. */
export type Media =
  | { kind: "fixture"; key: string; variant: string; width: number; height: number }
  | { kind: "image"; url: string; width: number; height: number };

export const ARTIFACT_TYPES = [
  "wireframe",
  "mockup",
  "screenshot",
  "concept",
  "flow",
  "component-specimen",
  "state-design",
  "responsive",
] as const;
export type ArtifactType = (typeof ARTIFACT_TYPES)[number];

/** Outcome of one executed rule. `unknown` is never a success. */
export type FindingResult = "passed" | "failed" | "unknown" | "not-applicable";
/** Roll-up of a revision's latest validation run. */
export type ValidationStatus = "passed" | "failed" | "unknown" | "not-run";

export interface ArtifactRevision {
  id: Id;
  artifactId: Id;
  number: number;
  createdAt: IsoDate;
  author: Actor;
  summary: string;
  media: Media;
  contractRevision: string;
  validationStatus: ValidationStatus;
  validationRunId?: Id;
}

export interface DesignArtifact {
  id: Id;
  projectId: Id;
  name: string;
  type: ArtifactType;
  description: string;
  /** Project-level grouping, such as a product area. */
  group: string;
  tags: string[];
  importance: "primary" | "standard";
  componentIds: Id[];
  decisionIds: Id[];
  tokenIds: Id[];
  missingRequirements: string[];
  revisions: ArtifactRevision[];
  currentRevisionId: Id;
  createdAt: IsoDate;
  updatedAt: IsoDate;
  provenance: Provenance;
}

export type EvidenceKind = "specification" | "design" | "implementation" | "test";
export type EvidenceStatus = "current" | "stale" | "invalid";

export interface ArtifactEvidence {
  id: Id;
  projectId: Id;
  kind: EvidenceKind;
  title: string;
  /** Locator of the evidence in its source system. */
  ref: string;
  status: EvidenceStatus;
  capturedAt: IsoDate;
  contractRevision: string;
  note?: string;
  artifactId?: Id;
  componentId?: Id;
  stateId?: Id;
  provenance: Provenance;
}

export type TokenFamily = "color" | "typography" | "spacing" | "radius" | "elevation" | "border";

export interface TypographyValue {
  fontFamily: string;
  fontSize: string;
  fontWeight: number;
  lineHeight: string;
  letterSpacing: string;
}

export interface DesignToken {
  id: Id;
  projectId: Id;
  family: TokenFamily;
  description: string;
  value: string | TypographyValue;
}

export interface BrandIdentity {
  projectId: Id;
  name: string;
  statement: string;
  direction: string;
  tone: string[];
  logos: { id: Id; label: string; usage: string; media?: Media }[];
  motifs: { id: Id; label: string; description: string; media?: Media }[];
  iconography: { summary: string; rules: string[]; media?: Media };
  layout: { title: string; description: string }[];
  geometry: { title: string; description: string }[];
}

export type VerificationType = "deterministic" | "human-review" | "advisory";

export interface DesignPrinciple {
  id: Id;
  projectId: Id;
  title: string;
  description: string;
  rationale: string;
  scope: string;
  verification: VerificationType;
  ruleIds: Id[];
  decisionIds: Id[];
}

export type Severity = "error" | "warning" | "info";

export interface ValidationRule {
  id: Id;
  projectId: Id;
  description: string;
  severity: Severity;
  scope: string;
  parameters: { [key: string]: JsonValue };
  requiredCapabilities: string[];
  principleId?: Id;
  remediation: string;
  revision: string;
}

export const DECISION_STATUSES = [
  "proposed",
  "accepted",
  "rejected",
  "superseded",
  "deprecated",
] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];

export interface DesignDecision {
  id: Id;
  projectId: Id;
  title: string;
  status: DecisionStatus;
  date: IsoDate;
  authors: string[];
  context: string;
  decision: string;
  rationale: string;
  alternatives: { title: string; outcome: string }[];
  consequences: string[];
  componentIds: Id[];
  artifactIds: Id[];
  principleIds: Id[];
  supersedes?: Id;
  supersededBy?: Id;
  history: { revision: string; date: IsoDate; author: string; note: string }[];
}

export const COVERAGE_DIMENSIONS = ["specification", "design", "implementation", "test"] as const;
export type CoverageDimension = (typeof COVERAGE_DIMENSIONS)[number];
export type CoverageStatus =
  "missing" | "declared" | "verified" | "invalid" | "stale" | "not-applicable";

export interface CoverageCell {
  status: CoverageStatus;
  evidenceIds: Id[];
  /** What is still required, for missing or declared cells. */
  missing?: string[];
  /** Why the cell is invalid, stale or not applicable. */
  reason?: string;
}

export interface ComponentVariant {
  id: Id;
  name: string;
  description: string;
  specimen?: Media;
}

export interface ComponentState {
  id: Id;
  name: string;
  description: string;
  required: boolean;
  /** Variants the state applies to. Empty means every variant. */
  variantIds: Id[];
  specimen?: Media;
  coverage: Record<CoverageDimension, CoverageCell>;
}

export type Lifecycle = "draft" | "experimental" | "stable" | "deprecated";

export interface ContractProp {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  description: string;
}

export interface ComponentContract {
  id: Id;
  projectId: Id;
  name: string;
  category: string;
  lifecycle: Lifecycle;
  version: string;
  summary: string;
  contractRevision: string;
  specimen?: Media;
  variants: ComponentVariant[];
  states: ComponentState[];
  props: ContractProp[];
  tokenIds: Id[];
  behaviour: string[];
  decisionIds: Id[];
  history: { version: string; date: IsoDate; author: Actor; note: string }[];
  updatedAt: IsoDate;
}

/** Rectangle in the artifact's own pixel coordinates. Present only when the validator reported it. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ValidationFinding {
  id: Id;
  ruleId: Id;
  result: FindingResult;
  severity: Severity;
  message: string;
  componentIds: Id[];
  target?: string;
  expected?: string;
  actual?: string;
  remediation?: string;
  region?: Region;
  /** Set by the validator when the finding points at something the contract does not know yet. */
  suggestsProposal?: { type: "new-component" | "new-state"; subject: string; componentId?: Id };
}

export interface ValidationRun {
  id: Id;
  projectId: Id;
  artifactId: Id;
  revisionId: Id;
  contractRevision: string;
  executedAt: IsoDate;
  engine: string;
  inputCapabilities: string[];
  findings: ValidationFinding[];
  provenance: Provenance;
}

export const PROPOSAL_TYPES = [
  "new-component",
  "new-state",
  "new-variant",
  "contract-modification",
  "token-modification",
  "design-principle",
  "validation-rule",
  "design-decision",
  "component-deprecation",
] as const;
export type ProposalType = (typeof PROPOSAL_TYPES)[number];
export type ProposalStatus = "open" | "approved" | "rejected";

export interface DiffEntry {
  path: string;
  op: "add" | "remove" | "change";
  before?: JsonValue;
  after?: JsonValue;
}

export interface ChangeProposal {
  id: Id;
  projectId: Id;
  type: ProposalType;
  title: string;
  status: ProposalStatus;
  motivation: string;
  author: Actor;
  createdAt: IsoDate;
  targetContractRevision: string;
  sourceArtifactId?: Id;
  sourceFindingId?: Id;
  componentIds: Id[];
  existingContract: JsonValue;
  proposedContract: JsonValue;
  diff: DiffEntry[];
  compatibility: { level: "additive" | "non-breaking" | "breaking"; notes: string[] };
  evidenceIds: Id[];
  existingSpecimen?: Media;
  proposedSpecimen?: Media;
  review?: {
    decision: "approved" | "rejected";
    reviewer: string;
    decidedAt: IsoDate;
    note: string;
  };
  /** Machine-applicable change, executed by the service when the proposal is approved. */
  change?: ProposalChange;
}

/** What approving a proposal does. Each kind is applied by the service, never by the caller. */
export type ProposalChange =
  | {
      kind: "add-state";
      componentId: Id;
      state: { name: string; description: string; required: boolean };
    }
  | {
      /** Registers a new draft component; nothing in it counts as verified. */
      kind: "add-component";
      componentId: Id;
      draft: ComponentDraft;
    };

export type IntegrationStatus = "implemented" | "planned";
export type ConnectionStatus = "connected" | "not-connected" | "not-available";

export interface Integration {
  id: Id;
  name: string;
  status: IntegrationStatus;
  connection: ConnectionStatus;
  description: string;
  capabilities: { name: string; status: IntegrationStatus }[];
}

export interface McpTool {
  name: string;
  description: string;
  inputSchema: JsonValue;
  outputSchema: JsonValue;
}

export interface TransferOperation {
  id: Id;
  direction: "import" | "export";
  label: string;
  format: string;
  description: string;
  available: boolean;
  unavailableReason?: string;
}

export interface IntegrationWorkspace {
  api: { baseUrl: string; version: string; auth: string; connection: ConnectionStatus };
  mcp: { endpoint: string; transport: string; connection: ConnectionStatus; tools: McpTool[] };
  agentConfig: JsonValue;
  integrations: Integration[];
  operations: TransferOperation[];
}

export interface Session {
  user: { name: string; role: string };
  canReview: boolean;
  adapter: { name: string; provenance: Provenance; note: string };
}

/* ---------- Aggregated views returned by the service ---------- */

export interface ArtifactInspection {
  artifact: DesignArtifact;
  runs: ValidationRun[];
  rules: ValidationRule[];
  components: Pick<ComponentContract, "id" | "name" | "version" | "lifecycle">[];
  decisions: Pick<DesignDecision, "id" | "title" | "status">[];
  tokens: DesignToken[];
  evidence: ArtifactEvidence[];
  proposals: Pick<ChangeProposal, "id" | "title" | "status" | "type">[];
}

export interface ComponentInspection {
  component: ComponentContract;
  evidence: ArtifactEvidence[];
  decisions: Pick<DesignDecision, "id" | "title" | "status" | "date">[];
  proposals: Pick<ChangeProposal, "id" | "title" | "status" | "type">[];
  artifacts: Pick<DesignArtifact, "id" | "name" | "type">[];
  tokens: DesignToken[];
}

export interface Foundations {
  brand: BrandIdentity | null;
  tokens: DesignToken[];
  principles: DesignPrinciple[];
  rules: ValidationRule[];
  decisions: Pick<DesignDecision, "id" | "title" | "status">[];
}

export interface DecisionInspection {
  decision: DesignDecision;
  components: Pick<ComponentContract, "id" | "name" | "specimen">[];
  artifacts: { id: Id; name: string; type: ArtifactType; media: Media }[];
  principles: Pick<DesignPrinciple, "id" | "title">[];
}

export interface ValidationRunSummary {
  run: ValidationRun;
  artifact: { id: Id; name: string; type: ArtifactType };
  revision: { id: Id; number: number; media: Media; isCurrent: boolean };
}

export interface ValidationWorkspace {
  runs: ValidationRunSummary[];
  rules: ValidationRule[];
  components: Pick<ComponentContract, "id" | "name">[];
  proposals: Pick<ChangeProposal, "id" | "title" | "status" | "sourceFindingId">[];
}

export interface ProposalInspection {
  proposal: ChangeProposal;
  sourceArtifact?: { id: Id; name: string; media: Media; revisionNumber: number };
  components: Pick<ComponentContract, "id" | "name" | "version">[];
  evidence: ArtifactEvidence[];
}

/* ---------- Mutation inputs ---------- */

export interface RegisterArtifactInput {
  name: string;
  type: ArtifactType;
  group: string;
  description: string;
  media: Media;
  author: Actor;
}

export interface ProposeStateInput {
  componentId: Id;
  name: string;
  description: string;
  required: boolean;
  motivation: string;
  author: Actor;
}

export interface ProposeFromFindingInput {
  runId: Id;
  findingId: Id;
  author: Actor;
}

export interface RegisterStateReferenceInput {
  componentId: Id;
  stateId: Id;
  media: Media;
  ref: string;
  author: Actor;
}

export interface ReviewProposalInput {
  decision: "approved" | "rejected";
  note: string;
}
