import { buildCatalog } from "@/domain/a2ui/catalog";
import { validateA2uiMessages } from "@/domain/a2ui/validate";
import type { ElementSpec } from "@/domain/design-spec";
import { PROJECT_DESCRIPTION_MAX, PROJECT_NAME_MAX, PROJECT_OWNER_MAX } from "@/domain/types";
import { toDesignMd, toDtcg } from "@/domain/token-formats";
import { applyDefinition, validateDefinition, withCss } from "@/design-system/collection";
import { vocabularyFor } from "@/design-system/vocabulary";
import type {
  Actor,
  ArtifactEvidence,
  BrandIdentity,
  ChangeProposal,
  ComponentContract,
  ComponentState,
  CoverageCell,
  DesignArtifact,
  DesignDecision,
  DesignPrinciple,
  DesignToken,
  Foundations,
  Id,
  Project,
  Session,
  ValidationRule,
  ValidationRun,
} from "@/domain/types";
import { ServiceError, type DesignLifecycleService } from "../adapter";
import { buildComponentProposal, contractFromDraft, defineFoundations } from "./foundation-writes";
import { ARTIFACTS, ARTIFACT_EVIDENCE } from "./fixtures/artifacts";
import { COMPONENTS, COMPONENT_EVIDENCE } from "./fixtures/components";
import {
  BRAND,
  KESTREL_BRAND,
  KESTREL_PRINCIPLES,
  KESTREL_TOKENS,
  PRINCIPLES,
  TOKENS,
} from "./fixtures/foundations";
import { DECISIONS, INTEGRATION_WORKSPACE, PROJECTS, PROPOSALS } from "./fixtures/records";
import { RULES, RUNS } from "./fixtures/validation";

export interface Store {
  projects: Project[];
  artifacts: DesignArtifact[];
  evidence: ArtifactEvidence[];
  components: ComponentContract[];
  tokens: DesignToken[];
  brands: BrandIdentity[];
  principles: DesignPrinciple[];
  rules: ValidationRule[];
  runs: ValidationRun[];
  decisions: DesignDecision[];
  proposals: ChangeProposal[];
  specs: ElementSpec[];
}

const SESSION: Session = {
  user: { name: "Marta Lindqvist", role: "Design system maintainer" },
  canReview: true,
  adapter: {
    name: "Demonstration adapter",
    provenance: "demonstration",
    note: "Fixtures served from memory. Changes last until the page is reloaded and are not verification results.",
  },
};

const byProject = <T extends { projectId: Id }>(items: T[], projectId: Id) =>
  items.filter((item) => item.projectId === projectId);
const missingCell = (requirement: string): CoverageCell => ({
  status: "missing",
  evidenceIds: [],
  missing: [requirement],
});
const now = () => new Date().toISOString();

/** Lowercase ASCII words joined by hyphens; accents are folded and other symbols dropped. */
const asciiSlug = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Short deterministic hash (FNV-1a) so a name in a non-Latin script still gets a stable id. */
const shortHash = (text: string) => {
  let hash = 0x811c9dc5;
  for (const ch of text) {
    hash ^= ch.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36).padStart(6, "0").slice(0, 8);
};

/**
 * The identifier of a project is a slug of its name. A name with letters or digits that have no
 * ASCII form (for example "東京") gets `project-<hash>`; a name with neither yields an empty id.
 */
const projectSlug = (name: string) => {
  const ascii = asciiSlug(name);
  if (ascii) return ascii;
  return /[\p{L}\p{N}]/u.test(name) ? `project-${shortHash(name.normalize("NFC"))}` : "";
};

/**
 * In-memory implementation of the service contract, backed by labelled demonstration fixtures.
 * Replace it with an API-backed implementation in `src/services/index.ts`; no view imports this file.
 */
export function createDemoService(): DesignLifecycleService {
  return createDemoServiceWithState().service;
}

/** The seed data every fresh store starts from. */
export function seedStore(): Store {
  return structuredClone({
    projects: PROJECTS,
    artifacts: ARTIFACTS,
    evidence: [...ARTIFACT_EVIDENCE, ...COMPONENT_EVIDENCE],
    components: COMPONENTS,
    tokens: [...TOKENS, ...KESTREL_TOKENS],
    brands: [BRAND, KESTREL_BRAND],
    principles: [...PRINCIPLES, ...KESTREL_PRINCIPLES],
    rules: RULES,
    runs: RUNS,
    decisions: DECISIONS,
    proposals: PROPOSALS,
    specs: [],
  });
}

/** The demo service plus access to its state, so a persistence layer can load and save it. */
export interface DemoServiceState {
  service: DesignLifecycleService;
  /** A deep copy of the current state. */
  getState(): Store;
  /** Replaces the whole state with a deep copy of `next`. */
  setState(next: Store): void;
}

export function createDemoServiceWithState(initial?: Store): DemoServiceState {
  const db: Store = initial ? structuredClone(initial) : seedStore();
  const out = <T>(value: T): Promise<T> => Promise.resolve(structuredClone(value));

  const nextId = (prefix: string, ids: string[], width: number) => {
    const max = ids.reduce((m, id) => Math.max(m, Number(id.slice(prefix.length + 1)) || 0), 0);
    return `${prefix}-${String(max + 1).padStart(width, "0")}`;
  };
  const component = (projectId: Id, id: Id) => {
    const found = byProject(db.components, projectId).find((c) => c.id === id);
    if (!found) throw new ServiceError("not-found", `Component ${id} does not exist.`);
    return found;
  };
  const addProposal = (proposal: ChangeProposal) => {
    db.proposals.unshift(proposal);
    return proposal;
  };
  const proposalId = () =>
    nextId(
      "CP",
      db.proposals.map((p) => p.id),
      3,
    );
  const nextRevision = (projectId: Id) => {
    const current = db.projects.find((p) => p.id === projectId)?.contractRevision ?? "r0";
    return `r${Number(current.slice(1)) + 1}`;
  };

  const foundationsOf = (projectId: Id): Foundations => ({
    brand: db.brands.find((b) => b.projectId === projectId) ?? null,
    tokens: byProject(db.tokens, projectId),
    principles: byProject(db.principles, projectId),
    rules: byProject(db.rules, projectId),
    decisions: byProject(db.decisions, projectId).map(({ id, title, status }) => ({
      id,
      title,
      status,
    })),
  });

  const exportFor = (projectId: Id, options?: { includeExperimental?: boolean }) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) throw new ServiceError("not-found", `Project ${projectId} does not exist.`);
    return buildCatalog({
      project: { id: project.id, name: project.name },
      contracts: byProject(db.components, projectId),
      principles: byProject(db.principles, projectId),
      rules: byProject(db.rules, projectId),
      ...(options?.includeExperimental === undefined
        ? {}
        : { includeExperimental: options.includeExperimental }),
    });
  };

  const service: DesignLifecycleService = {
    session: () => out(SESSION),

    projects: {
      list: () => out(db.projects),
      get: (projectId) => out(db.projects.find((p) => p.id === projectId) ?? null),
      create: async (input, author) => {
        const name = input.name.trim();
        if (name.length === 0 || name.length > PROJECT_NAME_MAX)
          throw new ServiceError(
            "invalid",
            `A project name must be 1 to ${PROJECT_NAME_MAX} characters.`,
          );
        const description = input.description?.trim() ?? "";
        const owner = input.owner?.trim() ?? "";
        if (description.length > PROJECT_DESCRIPTION_MAX)
          throw new ServiceError(
            "invalid",
            `A project description can be at most ${PROJECT_DESCRIPTION_MAX} characters.`,
          );
        if (owner.length > PROJECT_OWNER_MAX)
          throw new ServiceError(
            "invalid",
            `A project owner can be at most ${PROJECT_OWNER_MAX} characters.`,
          );
        const id = projectSlug(name);
        if (id.length === 0)
          throw new ServiceError("invalid", "A project name needs at least one letter or digit.");
        if (db.projects.some((p) => p.id === id))
          throw new ServiceError("conflict", `A project with identifier ${id} already exists.`);
        const project: Project = {
          id,
          name,
          description,
          owner: owner || author?.name || SESSION.user.name,
          contractRevision: "r0",
          updatedAt: now(),
          provenance: "demonstration",
        };
        db.projects.push(project);
        return out(project);
      },
    },

    artifacts: {
      list: (projectId) =>
        out({
          artifacts: byProject(db.artifacts, projectId),
          components: byProject(db.components, projectId).map(({ id, name }) => ({ id, name })),
        }),
      inspect: (projectId, artifactId) => {
        const artifact = byProject(db.artifacts, projectId).find((a) => a.id === artifactId);
        if (!artifact) return out(null);
        return out({
          artifact,
          runs: db.runs.filter((r) => r.artifactId === artifactId),
          rules: byProject(db.rules, projectId),
          components: byProject(db.components, projectId)
            .filter((c) => artifact.componentIds.includes(c.id))
            .map(({ id, name, version, lifecycle }) => ({ id, name, version, lifecycle })),
          decisions: byProject(db.decisions, projectId)
            .filter(
              (d) => artifact.decisionIds.includes(d.id) || d.artifactIds.includes(artifactId),
            )
            .map(({ id, title, status }) => ({ id, title, status })),
          tokens: byProject(db.tokens, projectId).filter((t) => artifact.tokenIds.includes(t.id)),
          evidence: byProject(db.evidence, projectId).filter((e) => e.artifactId === artifactId),
          proposals: byProject(db.proposals, projectId)
            .filter((p) => p.sourceArtifactId === artifactId)
            .map(({ id, title, status, type }) => ({ id, title, status, type })),
        });
      },
      register: (projectId, input) => {
        const project = db.projects.find((p) => p.id === projectId);
        if (!project) throw new ServiceError("not-found", `Project ${projectId} does not exist.`);
        if (!input.name.trim()) throw new ServiceError("invalid", "An artifact needs a name.");
        const id = nextId(
          "ART",
          db.artifacts.map((a) => a.id),
          3,
        );
        const createdAt = now();
        const artifact: DesignArtifact = {
          id,
          projectId,
          name: input.name.trim(),
          type: input.type,
          description: input.description.trim(),
          group: input.group.trim() || "Unsorted",
          tags: [],
          importance: "standard",
          componentIds: [],
          decisionIds: [],
          tokenIds: [],
          missingRequirements: [
            "No structured representation was submitted, so validation has not been run.",
          ],
          revisions: [
            {
              id: `${id}@r1`,
              artifactId: id,
              number: 1,
              createdAt,
              author: input.author,
              summary: "Registered through the web interface.",
              media: input.media,
              contractRevision: project.contractRevision,
              validationStatus: "not-run",
            },
          ],
          currentRevisionId: `${id}@r1`,
          createdAt,
          updatedAt: createdAt,
          provenance: SESSION.adapter.provenance,
        };
        db.artifacts.unshift(artifact);
        return out(artifact);
      },
    },

    components: {
      list: (projectId) => out(byProject(db.components, projectId)),
      inspect: (projectId, componentId) => {
        const found = byProject(db.components, projectId).find((c) => c.id === componentId);
        if (!found) return out(null);
        return out({
          component: found,
          evidence: byProject(db.evidence, projectId).filter((e) => e.componentId === componentId),
          decisions: byProject(db.decisions, projectId)
            .filter((d) => found.decisionIds.includes(d.id) || d.componentIds.includes(componentId))
            .map(({ id, title, status, date }) => ({ id, title, status, date })),
          proposals: byProject(db.proposals, projectId)
            .filter((p) => p.componentIds.includes(componentId))
            .map(({ id, title, status, type }) => ({ id, title, status, type })),
          artifacts: byProject(db.artifacts, projectId)
            .filter((a) => a.componentIds.includes(componentId))
            .map(({ id, name, type }) => ({ id, name, type })),
          tokens: byProject(db.tokens, projectId).filter((t) => found.tokenIds.includes(t.id)),
        });
      },
      proposeState: (projectId, input) => {
        const target = component(projectId, input.componentId);
        const name = input.name.trim();
        if (!name) throw new ServiceError("invalid", "A state needs a name.");
        if (target.states.some((s) => s.name.toLowerCase() === name.toLowerCase()))
          throw new ServiceError(
            "conflict",
            `${target.name} already declares the state “${name}”.`,
          );
        const states = target.states.map((s) => s.name.toLowerCase());
        return out(
          addProposal({
            id: proposalId(),
            projectId,
            type: "new-state",
            title: `${target.name}: add state “${name.toLowerCase()}”`,
            status: "open",
            motivation: input.motivation.trim(),
            author: input.author,
            createdAt: now(),
            targetContractRevision: nextRevision(projectId),
            componentIds: [target.id],
            existingContract: { id: target.id, version: target.version, states },
            proposedContract: {
              id: target.id,
              version: target.version,
              states: [...states, name.toLowerCase()],
            },
            diff: [{ path: "/states/-", op: "add", after: name.toLowerCase() }],
            compatibility: {
              level: "additive",
              notes: [
                input.required
                  ? "Required state: coverage of the component becomes incomplete until evidence is registered."
                  : "Optional state: coverage verdict is unaffected.",
              ],
            },
            evidenceIds: [],
            ...(target.specimen ? { existingSpecimen: target.specimen } : {}),
            change: {
              kind: "add-state",
              componentId: target.id,
              state: { name, description: input.description.trim(), required: input.required },
            },
          }),
        );
      },
      proposeComponent: async (projectId, input) =>
        out(
          addProposal(
            buildComponentProposal(db, projectId, input, {
              proposalId: proposalId(),
              targetContractRevision: nextRevision(projectId),
              createdAt: now(),
            }),
          ),
        ),
    },

    foundations: {
      get: (projectId) => out(foundationsOf(projectId)),
      define: async (projectId, input) => {
        defineFoundations(db, projectId, input);
        return out(foundationsOf(projectId));
      },
    },

    decisions: {
      list: (projectId) => out(byProject(db.decisions, projectId)),
      inspect: (projectId, decisionId) => {
        const decision = byProject(db.decisions, projectId).find((d) => d.id === decisionId);
        if (!decision) return out(null);
        return out({
          decision,
          components: byProject(db.components, projectId)
            .filter((c) => decision.componentIds.includes(c.id))
            .map(({ id, name, specimen }) => ({ id, name, ...(specimen ? { specimen } : {}) })),
          artifacts: byProject(db.artifacts, projectId)
            .filter((a) => decision.artifactIds.includes(a.id))
            .flatMap((a) => {
              const rev = a.revisions.find((r) => r.id === a.currentRevisionId);
              return rev ? [{ id: a.id, name: a.name, type: a.type, media: rev.media }] : [];
            }),
          principles: byProject(db.principles, projectId)
            .filter((p) => decision.principleIds.includes(p.id))
            .map(({ id, title }) => ({ id, title })),
        });
      },
    },

    validation: {
      workspace: (projectId) => {
        const artifacts = byProject(db.artifacts, projectId);
        return out({
          runs: byProject(db.runs, projectId).flatMap((run) => {
            const artifact = artifacts.find((a) => a.id === run.artifactId);
            const revision = artifact?.revisions.find((r) => r.id === run.revisionId);
            if (!artifact || !revision) return [];
            return [
              {
                run,
                artifact: { id: artifact.id, name: artifact.name, type: artifact.type },
                revision: {
                  id: revision.id,
                  number: revision.number,
                  media: revision.media,
                  isCurrent: artifact.currentRevisionId === revision.id,
                },
              },
            ];
          }),
          rules: byProject(db.rules, projectId),
          components: byProject(db.components, projectId).map(({ id, name }) => ({ id, name })),
          proposals: byProject(db.proposals, projectId).map(
            ({ id, title, status, sourceFindingId }) => ({
              id,
              title,
              status,
              ...(sourceFindingId ? { sourceFindingId } : {}),
            }),
          ),
        });
      },
      proposeFromFinding: (projectId, input) => {
        const run = byProject(db.runs, projectId).find((r) => r.id === input.runId);
        const finding = run?.findings.find((f) => f.id === input.findingId);
        if (!run || !finding) throw new ServiceError("not-found", "The finding does not exist.");
        const hint = finding.suggestsProposal;
        if (!hint)
          throw new ServiceError(
            "invalid",
            "This finding does not point at an unknown component or state.",
          );
        const existing = db.proposals.find((p) => p.sourceFindingId === finding.id);
        if (existing)
          throw new ServiceError(
            "conflict",
            `Proposal ${existing.id} already covers this finding.`,
          );
        const base = {
          id: proposalId(),
          projectId,
          status: "open" as const,
          author: input.author,
          createdAt: now(),
          targetContractRevision: nextRevision(projectId),
          sourceArtifactId: run.artifactId,
          sourceFindingId: finding.id,
          evidenceIds: [],
        };
        if (hint.type === "new-state" && hint.componentId) {
          const target = component(projectId, hint.componentId);
          const states = target.states.map((s) => s.name.toLowerCase());
          return out(
            addProposal({
              ...base,
              type: "new-state",
              title: `${target.name}: add state “${hint.subject}”`,
              motivation: `Raised from validation finding ${finding.id}: ${finding.message}`,
              componentIds: [target.id],
              existingContract: { id: target.id, version: target.version, states },
              proposedContract: {
                id: target.id,
                version: target.version,
                states: [...states, hint.subject],
              },
              diff: [{ path: "/states/-", op: "add", after: hint.subject }],
              compatibility: {
                level: "additive",
                notes: ["Compatibility has not been assessed yet."],
              },
              change: {
                kind: "add-state",
                componentId: target.id,
                state: { name: hint.subject, description: "", required: true },
              },
            }),
          );
        }
        return out(
          addProposal({
            ...base,
            type: "new-component",
            title: `Register component ${hint.subject}`,
            motivation: `Raised from validation finding ${finding.id}: ${finding.message}`,
            componentIds: [],
            existingContract: null,
            proposedContract: { name: hint.subject, lifecycle: "draft", version: "0.1.0" },
            diff: [
              {
                path: `/components/${hint.subject}`,
                op: "add",
                after: { name: hint.subject, lifecycle: "draft" },
              },
            ],
            compatibility: {
              level: "additive",
              notes: ["Compatibility has not been assessed yet."],
            },
          }),
        );
      },
    },

    evidence: {
      list: (projectId) => out(byProject(db.evidence, projectId)),
      registerStateReference: (projectId, input) => {
        const target = component(projectId, input.componentId);
        const state = target.states.find((s) => s.id === input.stateId);
        if (!state) throw new ServiceError("not-found", "The state does not exist.");
        const record: ArtifactEvidence = {
          id: nextId(
            "EV-R",
            db.evidence.filter((e) => e.id.startsWith("EV-R-")).map((e) => e.id),
            3,
          ),
          projectId,
          kind: "design",
          title: `Design reference: ${state.name}`,
          ref: input.ref,
          status: "current",
          capturedAt: now(),
          contractRevision: target.contractRevision,
          componentId: target.id,
          stateId: state.id,
          note: `Registered by ${input.author.name}. Not reviewed against the contract.`,
          provenance: SESSION.adapter.provenance,
        };
        db.evidence.push(record);
        state.specimen = input.media;
        // A registered reference is a declaration. Only the service's review can mark it verified.
        state.coverage.design = {
          status: "declared",
          evidenceIds: [record.id],
          missing: ["Review of the visual reference against the contract."],
        };
        return out(record);
      },
    },

    proposals: {
      list: (projectId) => out(byProject(db.proposals, projectId)),
      inspect: (projectId, proposalId) => {
        const proposal = byProject(db.proposals, projectId).find((p) => p.id === proposalId);
        if (!proposal) return out(null);
        const source = byProject(db.artifacts, projectId).find(
          (a) => a.id === proposal.sourceArtifactId,
        );
        const rev = source?.revisions.find((r) => r.id === source.currentRevisionId);
        return out({
          proposal,
          components: byProject(db.components, projectId)
            .filter((c) => proposal.componentIds.includes(c.id))
            .map(({ id, name, version }) => ({ id, name, version })),
          evidence: byProject(db.evidence, projectId).filter((e) =>
            proposal.evidenceIds.includes(e.id),
          ),
          ...(source && rev
            ? {
                sourceArtifact: {
                  id: source.id,
                  name: source.name,
                  media: rev.media,
                  revisionNumber: rev.number,
                },
              }
            : {}),
        });
      },
      review: (projectId, proposalId, input) => {
        if (!SESSION.canReview)
          throw new ServiceError("forbidden", "Only reviewers can decide proposals.");
        const proposal = byProject(db.proposals, projectId).find((p) => p.id === proposalId);
        if (!proposal)
          throw new ServiceError("not-found", `Proposal ${proposalId} does not exist.`);
        // A decided proposal is part of the protected record and cannot be decided again.
        if (proposal.status !== "open")
          throw new ServiceError(
            "conflict",
            `Proposal ${proposal.id} was already ${proposal.status}.`,
          );
        // Approving a new component must not mutate the record if the component is already there.
        if (input.decision === "approved" && proposal.change?.kind === "add-component") {
          const { componentId } = proposal.change;
          if (byProject(db.components, projectId).some((c) => c.id === componentId))
            throw new ServiceError(
              "conflict",
              `Component ${componentId} already exists; proposal ${proposal.id} stays open.`,
            );
        }
        proposal.status = input.decision;
        proposal.review = {
          decision: input.decision,
          reviewer: SESSION.user.name,
          decidedAt: now(),
          note: input.note.trim(),
        };
        if (input.decision === "approved" && proposal.change?.kind === "add-state") {
          const change = proposal.change;
          const target = component(projectId, change.componentId);
          const key = change.state.name.toLowerCase().replace(/\s+/g, "-");
          const state: ComponentState = {
            id: `${target.id}/state.${key}`,
            name: change.state.name,
            description: change.state.description,
            required: change.state.required,
            variantIds: [],
            coverage: {
              specification: {
                status: "declared",
                evidenceIds: [],
                reason: `Declared by approved proposal ${proposal.id}.`,
                missing: ["Release in the next contract revision."],
              },
              design: missingCell("A registered visual reference for this state."),
              implementation: missingCell(
                "An implementation reference, such as a story or a source location.",
              ),
              test: missingCell("A passing test run that exercises this state."),
            },
          };
          if (!target.states.some((s) => s.id === state.id)) target.states.push(state);
        }
        if (input.decision === "approved" && proposal.change?.kind === "add-component") {
          const { componentId, draft } = proposal.change;
          db.components.push(
            contractFromDraft({
              projectId,
              componentId,
              draft,
              proposalId: proposal.id,
              contractRevision: proposal.targetContractRevision,
              author: proposal.author,
              date: now(),
            }),
          );
        }
        return out(proposal);
      },
    },

    a2ui: {
      exportCatalog: (projectId, options) => out(exportFor(projectId, options)),
      validateMessages: (projectId, messages, options) =>
        out(
          validateA2uiMessages(messages, exportFor(projectId, options).catalog, {
            ...(options?.complete === undefined ? {} : { complete: options.complete }),
          }),
        ),
    },

    designSystem: {
      specs: (projectId) => {
        if (!db.projects.some((p) => p.id === projectId))
          throw new ServiceError("not-found", `Project ${projectId} does not exist.`);
        return out(byProject(db.specs, projectId).map(withCss));
      },
      defineElement: (projectId, input, author) => {
        if (!db.projects.some((p) => p.id === projectId))
          throw new ServiceError("not-found", `Project ${projectId} does not exist.`);
        const check = validateDefinition(input, vocabularyFor(byProject(db.tokens, projectId)));
        if (!check.ok) throw new ServiceError("invalid", check.errors.join(" "));
        const found = byProject(db.specs, projectId).find((s) => s.slotId === input.slotId);
        const existing = found ? withCss(found) : null;
        const actor: Actor = author ?? { name: SESSION.user.name, kind: "human" };
        const next = applyDefinition(existing, input, { projectId, author: actor, now: now() });
        db.specs = [
          ...db.specs.filter((s) => !(s.projectId === projectId && s.slotId === input.slotId)),
          next,
        ];
        return out(next);
      },
    },

    integrations: {
      workspace: () => out(INTEGRATION_WORKSPACE),
      export: (projectId, operationId) => {
        const tokens = byProject(db.tokens, projectId);
        if (operationId === "export.tokens.dtcg")
          return out({
            filename: `${projectId}.tokens.json`,
            mime: "application/json",
            content: JSON.stringify(toDtcg(tokens), null, 2),
          });
        if (operationId === "export.design-md")
          return out({
            filename: "DESIGN.md",
            mime: "text/markdown",
            content: toDesignMd(
              db.brands.find((b) => b.projectId === projectId) ?? null,
              tokens,
              byProject(db.principles, projectId),
            ),
          });
        if (operationId === "export.contracts")
          return out({
            filename: `${projectId}.contracts.json`,
            mime: "application/json",
            content: JSON.stringify(byProject(db.components, projectId), null, 2),
          });
        throw new ServiceError(
          "invalid",
          "This operation is not available in the demonstration adapter.",
        );
      },
    },
  };

  return {
    service,
    getState: () => structuredClone(db),
    setState: (next) => {
      Object.assign(db, structuredClone(next));
    },
  };
}
