import type { CatalogResult } from "@/domain/a2ui/catalog";
import type { ValidationReport } from "@/domain/a2ui/validate";
import type { DefineElementInput, ElementSpec } from "@/domain/design-spec";
import type { DefineFoundationsInput, ProposeComponentInput } from "@/domain/foundation-input";
import type {
  Actor,
  ArtifactEvidence,
  ArtifactInspection,
  ChangeProposal,
  ComponentContract,
  ComponentInspection,
  CreateProjectInput,
  DecisionInspection,
  DesignArtifact,
  DesignDecision,
  Foundations,
  Id,
  IntegrationWorkspace,
  Project,
  ProposalInspection,
  ProposeFromFindingInput,
  ProposeStateInput,
  RegisterArtifactInput,
  RegisterStateReferenceInput,
  ReviewProposalInput,
  Session,
  ValidationWorkspace,
} from "@/domain/types";

/**
 * The single seam between the interface and its data source.
 * The production implementation will call the Design Lifecycle Engine API;
 * the demonstration implementation serves fixtures from memory.
 * Every read and every mutation in the interface goes through this contract.
 */
export interface DesignLifecycleService {
  session(): Promise<Session>;

  projects: {
    list(): Promise<Project[]>;
    get(projectId: Id): Promise<Project | null>;
    /**
     * Creates an empty project at contract r0. Throws `invalid` for a name that cannot form an
     * identifier and `conflict` when that identifier is already taken.
     */
    create(input: CreateProjectInput, author?: Actor): Promise<Project>;
  };

  artifacts: {
    list(projectId: Id): Promise<{
      artifacts: DesignArtifact[];
      components: Pick<ComponentContract, "id" | "name">[];
    }>;
    inspect(projectId: Id, artifactId: Id): Promise<ArtifactInspection | null>;
    register(projectId: Id, input: RegisterArtifactInput): Promise<DesignArtifact>;
  };

  components: {
    list(projectId: Id): Promise<ComponentContract[]>;
    inspect(projectId: Id, componentId: Id): Promise<ComponentInspection | null>;
    /** State definitions change approved contracts, so this opens a proposal instead of writing. */
    proposeState(projectId: Id, input: ProposeStateInput): Promise<ChangeProposal>;
    /**
     * Opens a proposal to register a new component. Nothing is created until a reviewer approves
     * it, and then only a draft contract whose states are declared, never verified. Throws
     * `invalid` for an unknown token or a repeated name, and `conflict` when the component exists
     * or already has an open proposal.
     */
    proposeComponent(projectId: Id, input: ProposeComponentInput): Promise<ChangeProposal>;
  };

  foundations: {
    get(projectId: Id): Promise<Foundations>;
    /**
     * Writes a project's brand, tokens, principles, rules and decisions as one idempotent batch.
     * Records that already exist with the same content are kept; one that differs makes the whole
     * batch a `conflict` that writes nothing. Throws `invalid` for malformed input, ids repeated
     * in the batch, a token id that is the prefix of another, or a reference to a record that
     * does not exist.
     */
    define(projectId: Id, input: DefineFoundationsInput): Promise<Foundations>;
  };

  decisions: {
    list(projectId: Id): Promise<DesignDecision[]>;
    inspect(projectId: Id, decisionId: Id): Promise<DecisionInspection | null>;
  };

  validation: {
    workspace(projectId: Id): Promise<ValidationWorkspace>;
    proposeFromFinding(projectId: Id, input: ProposeFromFindingInput): Promise<ChangeProposal>;
  };

  evidence: {
    list(projectId: Id): Promise<ArtifactEvidence[]>;
    /** Registers a design reference. It is recorded as declared, never as verified. */
    registerStateReference(
      projectId: Id,
      input: RegisterStateReferenceInput,
    ): Promise<ArtifactEvidence>;
  };

  proposals: {
    list(projectId: Id): Promise<ChangeProposal[]>;
    inspect(projectId: Id, proposalId: Id): Promise<ProposalInspection | null>;
    review(projectId: Id, proposalId: Id, input: ReviewProposalInput): Promise<ChangeProposal>;
  };

  a2ui: {
    /** The project's approved components as an A2UI v1.0 catalog, with what was left out and why. */
    exportCatalog(
      projectId: Id,
      options?: { includeExperimental?: boolean },
    ): Promise<CatalogResult>;
    /** Checks an agent's A2UI message stream against the project's exported catalog. */
    validateMessages(
      projectId: Id,
      messages: readonly unknown[],
      options?: { includeExperimental?: boolean; complete?: boolean },
    ): Promise<ValidationReport>;
  };

  designSystem: {
    /** The designs filled in so far for elements the interface does not build yet. */
    specs(projectId: Id): Promise<ElementSpec[]>;
    /**
     * Fills in or completes the design of one element. Fields not given keep their value.
     * Throws `invalid` when the definition leaves the style guide; the interface itself is unchanged.
     */
    defineElement(projectId: Id, input: DefineElementInput, author?: Actor): Promise<ElementSpec>;
  };

  integrations: {
    workspace(projectId: Id): Promise<IntegrationWorkspace>;
    export(
      projectId: Id,
      operationId: Id,
    ): Promise<{ filename: string; mime: string; content: string }>;
  };
}

export class ServiceError extends Error {
  constructor(
    public readonly code: "not-found" | "forbidden" | "conflict" | "invalid",
    message: string,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
