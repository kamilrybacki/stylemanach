import {
  defineFoundationsInputSchema,
  proposeComponentInputSchema,
  type ComponentDraft,
  type ParsedFoundationsInput,
  type ParsedProposeComponentInput,
} from "@/domain/foundation-input";
import type {
  Actor,
  BrandIdentity,
  ChangeProposal,
  ComponentContract,
  ComponentState,
  CoverageCell,
  DesignDecision,
  DesignPrinciple,
  DesignToken,
  Id,
  Project,
  ValidationRule,
} from "@/domain/types";
import { ServiceError } from "../adapter";
import type { Store } from "./demo-service";

/**
 * The foundation write paths: a project's brand, tokens, principles, rules and decisions in one
 * idempotent batch, and a new component as a proposal. Kept out of `demo-service.ts` so that file
 * stays small; every function here works on the store it is handed and nothing else.
 */

const issueText = (error: { issues: { path: PropertyKey[]; message: string }[] }): string =>
  error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.map(String).join(".") || "input"}: ${issue.message}`)
    .join(" ");

const findProject = (db: Store, projectId: Id): Project => {
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) throw new ServiceError("not-found", `Project ${projectId} does not exist.`);
  return project;
};

/** Lowercase ASCII words joined by hyphens; accents are folded and other symbols dropped. */
export const slugOf = (name: string): string =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Structural equality that ignores key order (Postgres jsonb reorders keys) and undefined values. */
export const sameValue = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => sameValue(a[key], b[key]));
  }
  return Object.is(a, b);
};

const without = (value: object, keys: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));

const duplicates = (ids: readonly string[]): string[] =>
  ids.filter((id, index) => ids.indexOf(id) !== index);

/** True when one dotted id is a proper prefix of the other; the DTCG tree cannot hold both. */
const nests = (a: string, b: string): boolean => a.startsWith(`${b}.`) || b.startsWith(`${a}.`);

interface Plan<S> {
  readonly added: S[];
  readonly conflicts: string[];
}

/** Splits a batch into new records and records that already exist; differing content conflicts. */
const plan = <T extends { id: Id }, S extends { id: Id }>(
  input: readonly T[],
  stored: readonly S[],
  ignored: readonly string[],
  build: (item: T) => S,
): Plan<S> => {
  const added: S[] = [];
  const conflicts: string[] = [];
  for (const item of input) {
    const existing = stored.find((s) => s.id === item.id);
    if (!existing) added.push(build(item));
    else if (!sameValue(without(existing, ignored), item)) conflicts.push(item.id);
  }
  return { added, conflicts };
};

const assertBatch = (
  input: ParsedFoundationsInput,
  existingTokens: readonly DesignToken[],
): void => {
  const repeated = [
    ...duplicates((input.tokens ?? []).map((t) => t.id)),
    ...duplicates((input.principles ?? []).map((p) => p.id)),
    ...duplicates((input.rules ?? []).map((r) => r.id)),
    ...duplicates((input.decisions ?? []).map((d) => d.id)),
  ];
  if (repeated.length > 0)
    throw new ServiceError("invalid", `Ids repeated in one batch: ${repeated.join(", ")}.`);

  const batch = (input.tokens ?? []).map((t) => t.id);
  const all = [...new Set([...existingTokens.map((t) => t.id), ...batch])];
  const clashes = batch.flatMap((id) =>
    all.filter((other) => other !== id && nests(id, other)).map((other) => `${id} / ${other}`),
  );
  if (clashes.length > 0)
    throw new ServiceError(
      "invalid",
      `A token id cannot be the prefix of another (${[...new Set(clashes)].join(", ")}); give modes sibling ids such as color.surface.canvas.dark.`,
    );
};

interface Next {
  readonly principles: readonly DesignPrinciple[];
  readonly rules: readonly ValidationRule[];
  readonly decisions: readonly DesignDecision[];
}

const assertReferences = (projectId: Id, input: ParsedFoundationsInput, next: Next): void => {
  const own = <T extends { projectId: Id; id: Id }>(rows: readonly T[]) =>
    new Set(rows.filter((r) => r.projectId === projectId).map((r) => r.id));
  const principles = own(next.principles);
  const rules = own(next.rules);
  const decisions = own(next.decisions);
  const missing: string[] = [];
  for (const p of input.principles ?? []) {
    for (const id of p.ruleIds) if (!rules.has(id)) missing.push(`${p.id} → rule ${id}`);
    for (const id of p.decisionIds)
      if (!decisions.has(id)) missing.push(`${p.id} → decision ${id}`);
  }
  for (const r of input.rules ?? [])
    if (r.principleId && !principles.has(r.principleId))
      missing.push(`${r.id} → principle ${r.principleId}`);
  for (const d of input.decisions ?? [])
    for (const id of d.principleIds)
      if (!principles.has(id)) missing.push(`${d.id} → principle ${id}`);
  if (missing.length > 0)
    throw new ServiceError(
      "invalid",
      `References to records that do not exist: ${missing.join("; ")}.`,
    );
};

/**
 * Writes a project's foundations. An idempotent create: records that already exist with the same
 * content are left alone, new ones are added, and a record that exists with different content
 * makes the whole batch a `conflict` that writes nothing. Mutates `db` only after every check passed.
 */
export function defineFoundations(db: Store, projectId: Id, raw: unknown): void {
  const project = findProject(db, projectId);
  const parsed = defineFoundationsInputSchema.safeParse(raw);
  if (!parsed.success) throw new ServiceError("invalid", issueText(parsed.error));
  const input = parsed.data;
  const own = <T extends { projectId: Id }>(rows: readonly T[]) =>
    rows.filter((r) => r.projectId === projectId);

  assertBatch(input, own(db.tokens));

  const tokens = plan(input.tokens ?? [], own(db.tokens), ["projectId"], (t): DesignToken => ({
    ...t,
    projectId,
  }));
  const principles = plan(
    input.principles ?? [],
    own(db.principles),
    ["projectId"],
    (p): DesignPrinciple => ({ ...p, projectId }),
  );
  const rules = plan(
    input.rules ?? [],
    own(db.rules),
    ["projectId", "revision"],
    (r): ValidationRule => {
      const { principleId, ...rest } = r;
      return {
        ...rest,
        ...(principleId === undefined ? {} : { principleId }),
        projectId,
        revision: project.contractRevision,
      };
    },
  );
  const decisions = plan(
    input.decisions ?? [],
    own(db.decisions),
    ["projectId", "componentIds", "artifactIds", "history", "supersedes", "supersededBy"],
    (d): DesignDecision => ({
      ...d,
      projectId,
      componentIds: [],
      artifactIds: [],
      history: [
        {
          revision: "1",
          date: d.date,
          author: d.authors[0] ?? "Unknown",
          note: "Recorded through the foundations write path.",
        },
      ],
    }),
  );

  const existingBrand = db.brands.find((b) => b.projectId === projectId);
  const brandConflict =
    input.brand !== undefined &&
    existingBrand !== undefined &&
    !sameValue(without(existingBrand, ["projectId"]), input.brand);

  const conflicts = [
    ...(brandConflict ? ["brand"] : []),
    ...tokens.conflicts.map((id) => `token ${id}`),
    ...principles.conflicts.map((id) => `principle ${id}`),
    ...rules.conflicts.map((id) => `rule ${id}`),
    ...decisions.conflicts.map((id) => `decision ${id}`),
  ];
  if (conflicts.length > 0)
    throw new ServiceError(
      "conflict",
      `Already defined with different content: ${conflicts.join(", ")}. Nothing was written.`,
    );

  const next: Next = {
    principles: [...db.principles, ...principles.added],
    rules: [...db.rules, ...rules.added],
    decisions: [...db.decisions, ...decisions.added],
  };
  assertReferences(projectId, input, next);

  db.tokens = [...db.tokens, ...tokens.added];
  db.principles = [...next.principles];
  db.rules = [...next.rules];
  db.decisions = [...next.decisions];
  if (input.brand && !existingBrand) {
    const brand: BrandIdentity = { ...input.brand, projectId };
    db.brands = [...db.brands, brand];
  }
}

// ---------------------------------------------------------------------------------------------
// Components

const missingCell = (requirement: string): CoverageCell => ({
  status: "missing",
  evidenceIds: [],
  missing: [requirement],
});

const keyOf = (kind: string, name: string): string => {
  const key = slugOf(name);
  if (!key) throw new ServiceError("invalid", `A ${kind} name needs at least one letter or digit.`);
  return key;
};

const assertDraft = (db: Store, projectId: Id, input: ParsedProposeComponentInput): void => {
  const known = new Set(db.tokens.filter((t) => t.projectId === projectId).map((t) => t.id));
  const unknown = input.tokenIds.filter((id) => !known.has(id));
  if (unknown.length > 0)
    throw new ServiceError(
      "invalid",
      `Tokens that do not exist in this project: ${unknown.join(", ")}.`,
    );

  const variants = input.variants.map((v) => keyOf("variant", v.name));
  const states = input.states.map((s) => keyOf("state", s.name));
  const props = input.props.map((p) => p.name.toLowerCase());
  for (const [kind, keys] of [
    ["variant", variants],
    ["state", states],
    ["prop", props],
  ] as const) {
    const repeated = duplicates(keys);
    if (repeated.length > 0)
      throw new ServiceError("invalid", `Repeated ${kind} names: ${repeated.join(", ")}.`);
  }
  for (const state of input.states) {
    const used = state.variants.map((name) => keyOf("variant", name));
    const repeated = duplicates(used);
    if (repeated.length > 0)
      throw new ServiceError(
        "invalid",
        `State “${state.name}” repeats the variants: ${repeated.join(", ")}.`,
      );
    for (const [index, name] of state.variants.entries())
      if (!variants.includes(used[index]!))
        throw new ServiceError(
          "invalid",
          `State “${state.name}” refers to the variant “${name}”, which the proposal does not declare.`,
        );
  }
};

/** Builds the open new-component proposal. Creates no component; approval does. */
export function buildComponentProposal(
  db: Store,
  projectId: Id,
  raw: unknown,
  context: { proposalId: Id; targetContractRevision: string; createdAt: string },
): ChangeProposal {
  findProject(db, projectId);
  const parsed = proposeComponentInputSchema.safeParse(raw);
  if (!parsed.success) throw new ServiceError("invalid", issueText(parsed.error));
  const { motivation, author, ...draft } = parsed.data;
  const componentId = `cmp.${keyOf("component", draft.name)}`;

  if (db.components.some((c) => c.projectId === projectId && c.id === componentId))
    throw new ServiceError("conflict", `Component ${componentId} already exists.`);
  const open = db.proposals.find(
    (p) =>
      p.projectId === projectId &&
      p.status === "open" &&
      p.change?.kind === "add-component" &&
      p.change.componentId === componentId,
  );
  if (open)
    throw new ServiceError("conflict", `Proposal ${open.id} already proposes ${componentId}.`);
  assertDraft(db, projectId, parsed.data);

  const summary = {
    id: componentId,
    name: draft.name,
    lifecycle: "draft",
    version: "0.1.0",
    variants: draft.variants.map((v) => v.name),
    states: draft.states.map((s) => s.name),
  };
  return {
    id: context.proposalId,
    projectId,
    type: "new-component",
    title: `Register component ${draft.name}`,
    status: "open",
    motivation,
    author,
    createdAt: context.createdAt,
    targetContractRevision: context.targetContractRevision,
    componentIds: [componentId],
    existingContract: null,
    proposedContract: summary,
    diff: [{ path: `/components/${componentId}`, op: "add", after: summary }],
    compatibility: {
      level: "additive",
      notes: [
        "A new draft component. Every state starts with a declared specification and no design, implementation or test evidence.",
      ],
    },
    evidenceIds: [],
    change: { kind: "add-component", componentId, draft },
  };
}

/** The draft contract an approved new-component proposal creates. Nothing in it is verified. */
export function contractFromDraft(input: {
  projectId: Id;
  componentId: Id;
  draft: ComponentDraft;
  proposalId: Id;
  contractRevision: string;
  author: Actor;
  date: string;
}): ComponentContract {
  const { projectId, componentId, draft, proposalId } = input;
  const variants = draft.variants.map((v) => ({
    id: `${componentId}/variant.${slugOf(v.name)}`,
    name: v.name,
    description: v.description,
  }));
  const states: ComponentState[] = draft.states.map((s) => ({
    id: `${componentId}/state.${slugOf(s.name)}`,
    name: s.name,
    description: s.description,
    required: s.required,
    variantIds: s.variants.map((name) => `${componentId}/variant.${slugOf(name)}`),
    coverage: {
      specification: {
        status: "declared",
        evidenceIds: [],
        reason: `Declared by approved proposal ${proposalId}.`,
        missing: ["Release in the next contract revision."],
      },
      design: missingCell("A registered visual reference for this state."),
      implementation: missingCell(
        "An implementation reference, such as a story or a source location.",
      ),
      test: missingCell("A passing test run that exercises this state."),
    },
  }));
  return {
    id: componentId,
    projectId,
    name: draft.name,
    category: draft.category,
    lifecycle: "draft",
    version: "0.1.0",
    summary: draft.summary,
    contractRevision: input.contractRevision,
    variants,
    states,
    props: draft.props.map(({ default: fallback, ...prop }) =>
      fallback === undefined ? prop : { ...prop, default: fallback },
    ),
    tokenIds: draft.tokenIds,
    behaviour: draft.behaviour,
    decisionIds: [],
    history: [
      {
        version: "0.1.0",
        date: input.date,
        author: input.author,
        note: `Created from approved proposal ${proposalId}.`,
      },
    ],
    updatedAt: input.date,
  };
}
