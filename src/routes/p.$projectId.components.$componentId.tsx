import { Link, createFileRoute, notFound, stripSearchParams } from "@tanstack/react-router";
import { ArrowLeft, Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ARTIFACT_TYPE_LABEL } from "@/components/dle/artifact-meta";
import { ProposeStateDialog, RegisterReferenceDialog } from "@/components/dle/component-dialogs";
import {
  CoverageCellInspector,
  CoverageMatrix,
  coverageGapText,
  type CellKey,
} from "@/components/dle/coverage";
import { EvidenceList } from "@/components/dle/evidence";
import { SpecimenPlate } from "@/components/dle/media";
import {
  CodeBlock,
  DemoMark,
  EmptyNote,
  Label,
  Mono,
  SectionHeading,
  Segmented,
  formatDate,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { Button } from "@/components/ui/button";
import { summarizeCoverage } from "@/domain/rules";
import { tokenValueText } from "@/domain/token-formats";
import { COVERAGE_DIMENSIONS, type ComponentState, type CoverageDimension } from "@/domain/types";
import { service } from "@/services";

const searchSchema = z.object({
  cell: z.string().default("").catch(""),
  sheet: z.string().default("all").catch("all"),
  contract: z.string().default("table").catch("table"),
});

export const Route = createFileRoute("/p/$projectId/components/$componentId")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: async ({ params }) => {
    const inspection = await service.components.inspect(params.projectId, params.componentId);
    if (!inspection) throw notFound();
    return inspection;
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.component.name} — Component Atlas`
      : "Component — Component Atlas";
    const description = loaderData?.component.summary ?? "Component contract, states and coverage.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: ComponentWorkspace,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="The component could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { projectId, componentId } = Route.useParams();
  return (
    <div className="pt-10">
      <EmptyNote title="Component not found">
        No component with the identifier {componentId} is registered.{" "}
        <Link
          to="/p/$projectId/components"
          params={{ projectId }}
          className="underline underline-offset-4"
        >
          Back to the atlas
        </Link>
      </EmptyNote>
    </div>
  );
}

const SECTIONS = [
  ["specimens", "Specimens"],
  ["states", "States"],
  ["variants", "Variants"],
  ["contract", "Contract"],
  ["coverage", "Coverage"],
  ["evidence", "Evidence"],
  ["decisions", "Decisions"],
  ["history", "History"],
] as const;

const SHEET_DIMENSIONS: CoverageDimension[] = ["specification", "implementation", "test"];

function ComponentWorkspace() {
  const { projectId } = Route.useParams();
  const { component, evidence, decisions, proposals, artifacts, tokens } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  const [proposeOpen, setProposeOpen] = useState(false);
  const [referenceFor, setReferenceFor] = useState<ComponentState | null>(null);

  const summary = summarizeCoverage(component);
  const [cellState, cellDimension] = search.cell.split("|");
  const dimension = COVERAGE_DIMENSIONS.find((d) => d === cellDimension);
  const cellKey: CellKey | null = cellState && dimension ? { stateId: cellState, dimension } : null;
  const variantName = (id: string) => component.variants.find((v) => v.id === id)?.name ?? id;
  const sheetStates =
    search.sheet === "documented" ? component.states.filter((s) => s.specimen) : component.states;
  const openProposals = proposals.filter((p) => p.status === "open");
  const contractJson = JSON.stringify(
    {
      id: component.id,
      name: component.name,
      version: component.version,
      lifecycle: component.lifecycle,
      contractRevision: component.contractRevision,
      props: Object.fromEntries(
        component.props.map((p) => [
          p.name,
          { type: p.type, required: p.required, ...(p.default ? { default: p.default } : {}) },
        ]),
      ),
      variants: component.variants.map((v) => v.id),
      states: component.states.map((s) => ({ id: s.id, required: s.required })),
      tokens: component.tokenIds,
      behaviour: component.behaviour,
    },
    null,
    2,
  );

  return (
    <>
      <header className="grid grid-cols-12 gap-x-6 gap-y-6 pb-6 pt-8 md:pt-10">
        <div className="col-span-12 min-w-0 lg:col-span-7">
          <Link
            to="/p/$projectId/components"
            params={{ projectId }}
            className="label-caps flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Component Atlas
          </Link>
          <h1 className="display mt-4 text-[clamp(2.75rem,8vw,7rem)] wrap-break-word">
            {component.name}
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed">{component.summary}</p>
        </div>
        <div className="col-span-12 lg:col-span-5">
          <SpecimenPlate
            media={component.specimen}
            label={`${component.name} specimen`}
            className="aspect-9/5 w-full"
            padding={24}
          />
        </div>
      </header>

      <dl className="grid grid-cols-2 border-y border-rule-strong sm:grid-cols-4 lg:grid-cols-7">
        {(
          [
            ["Identifier", <Mono key="a">{component.id}</Mono>],
            ["Version", <Mono key="b">{component.version}</Mono>],
            ["Lifecycle", <Status key="c" value={component.lifecycle} />],
            ["Category", component.category],
            ["Contract", <Mono key="d">{component.contractRevision}</Mono>],
            ["Updated", <Mono key="e">{formatDate(component.updatedAt)}</Mono>],
            ["Coverage", <Status key="f" value={summary.verdict} />],
          ] as const
        ).map(([term, value]) => (
          <div
            key={term}
            className="border-b border-r px-3 py-2 last:border-r-0 lg:border-b-0 first:pl-0"
          >
            <dt className="label-caps text-muted-foreground">{term}</dt>
            <dd className="mt-0.5 text-[13px]">{value}</dd>
          </div>
        ))}
      </dl>

      <nav
        aria-label="On this page"
        className="sticky top-[5.3rem] z-30 -mx-4 overflow-x-auto border-b bg-background px-4 md:-mx-8 md:px-8"
      >
        <ol className="flex gap-x-6 py-2">
          {SECTIONS.map(([id, label], i) => (
            <li key={id} className="shrink-0">
              <a href={`#${id}`} className="label-caps text-muted-foreground hover:text-foreground">
                <span className="font-mono tracking-normal">{String(i + 1).padStart(2, "0")}</span>{" "}
                {label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {openProposals.length ? (
        <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-foreground/40 px-3 py-2 text-[13px]">
          <Status
            value="open"
            label={`${openProposals.length} open proposal${openProposals.length === 1 ? "" : "s"}`}
            className="font-medium"
          />
          {openProposals.map((p) => (
            <Link
              key={p.id}
              to="/p/$projectId/proposals/$proposalId"
              params={{ projectId, proposalId: p.id }}
              className="underline underline-offset-4"
            >
              {p.id} {p.title}
            </Link>
          ))}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-16 pt-10">
        <section aria-labelledby="specimens">
          <SectionHeading
            index="01"
            title="Visual specimens"
            id="specimens"
            aside={
              <Mono className="text-muted-foreground">
                {component.variants.filter((v) => v.specimen).length + (component.specimen ? 1 : 0)}{" "}
                registered
              </Mono>
            }
          />
          <ul className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <li>
              <SpecimenPlate
                media={component.specimen}
                label={`${component.name} primary specimen`}
                className="aspect-9/5 w-full"
              />
              <p className="mt-2 font-medium">Primary specimen</p>
              <Label>Component</Label>
            </li>
            {component.variants.map((variant) => (
              <li key={variant.id}>
                <SpecimenPlate
                  media={variant.specimen}
                  label={`${component.name}, variant ${variant.name}`}
                  className="aspect-9/5 w-full"
                />
                <p className="mt-2 font-medium">{variant.name}</p>
                <Label>Variant</Label>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="states">
          <SectionHeading
            index="02"
            title="State specimen sheet"
            id="states"
            aside={
              <>
                <Segmented
                  label="States shown"
                  value={search.sheet === "documented" ? "documented" : "all"}
                  onChange={(sheet) => set({ sheet })}
                  options={[
                    { value: "all", label: "All states" },
                    { value: "documented", label: "Documented" },
                  ]}
                />
                <Button variant="outline" size="sm" onClick={() => setProposeOpen(true)}>
                  <Plus /> Propose state
                </Button>
              </>
            }
          />
          {sheetStates.length === 0 ? (
            <p className="mt-5 text-[13px] text-muted-foreground">
              No state has a registered visual reference.
            </p>
          ) : (
            <ol className="mt-5 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {sheetStates.map((state, i) => (
                <li key={state.id} className="min-w-0">
                  <div className="flex items-baseline justify-between pb-1.5">
                    <Mono className="text-muted-foreground">{String(i + 1).padStart(2, "0")}</Mono>
                    <Label>{state.required ? "Required" : "Optional"}</Label>
                  </div>
                  <SpecimenPlate
                    media={state.specimen}
                    label={`${component.name}, state ${state.name}`}
                    emptyLabel="No visual reference"
                    className="aspect-9/5 w-full"
                  />
                  <div className="mt-2.5 flex items-baseline justify-between gap-3">
                    <h3 className="heading text-xl">{state.name}</h3>
                    {state.specimen ? (
                      <Status
                        value={state.coverage.design.status}
                        label={`Design ${state.coverage.design.status.replace("-", " ")}`}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReferenceFor(state)}
                        className="cursor-pointer text-xs underline underline-offset-4"
                      >
                        Register visual reference
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] text-muted-foreground">{state.description}</p>
                  <dl className="mt-2.5 divide-y border-y text-xs">
                    <div className="flex items-baseline justify-between gap-3 py-1.5">
                      <dt className="label-caps text-muted-foreground">Variants</dt>
                      <dd>
                        {state.variantIds.length
                          ? state.variantIds.map(variantName).join(", ")
                          : "All"}
                      </dd>
                    </div>
                    {SHEET_DIMENSIONS.map((d) => (
                      <div key={d} className="flex items-baseline justify-between gap-3 py-1.5">
                        <dt className="label-caps text-muted-foreground">{d}</dt>
                        <dd>
                          <button
                            type="button"
                            onClick={() => {
                              set({ cell: `${state.id}|${d}` });
                              document.getElementById("coverage")?.scrollIntoView();
                            }}
                            className="cursor-pointer underline-offset-4 hover:underline"
                            aria-label={`${state.name}, ${d}: inspect`}
                          >
                            <Status value={state.coverage[d].status} />
                          </button>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="variants">
          <SectionHeading
            index="03"
            title="Variants"
            id="variants"
            aside={<Mono className="text-muted-foreground">{component.variants.length}</Mono>}
          />
          {component.variants.length === 0 ? (
            <p className="mt-4 text-[13px] text-muted-foreground">No variants are declared.</p>
          ) : (
            <ul className="mt-4 divide-y border-y">
              {component.variants.map((variant) => (
                <li
                  key={variant.id}
                  className="grid grid-cols-1 items-baseline gap-x-6 gap-y-1 py-2.5 text-[13px] md:grid-cols-12"
                >
                  <span className="font-semibold md:col-span-2">{variant.name}</span>
                  <Mono className="text-muted-foreground md:col-span-4">{variant.id}</Mono>
                  <span className="md:col-span-4">{variant.description}</span>
                  <span className="md:col-span-2 md:justify-self-end">
                    {variant.specimen ? (
                      <Status value="current" label="Specimen registered" />
                    ) : (
                      <Status value="missing" label="No specimen" />
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="contract">
          <SectionHeading
            index="04"
            title="Contract"
            id="contract"
            aside={
              <Segmented
                label="Contract view"
                value={search.contract === "json" ? "json" : "table"}
                onChange={(contract) => set({ contract })}
                options={[
                  { value: "table", label: "Table" },
                  { value: "json", label: "JSON" },
                ]}
              />
            }
          />
          <p className="mt-4 max-w-2xl text-[13px] text-muted-foreground">
            Approved at contract{" "}
            <Mono className="text-foreground">{component.contractRevision}</Mono>. The contract is
            protected: it changes only through a reviewed proposal, never by an implementation.
          </p>
          {search.contract === "json" ? (
            <CodeBlock
              className="mt-4"
              label={`${component.id}@${component.version}`}
              code={contractJson}
            />
          ) : (
            <div className="mt-4 grid grid-cols-12 gap-x-6 gap-y-8">
              <div className="col-span-12 overflow-x-auto lg:col-span-8">
                <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-rule-strong">
                      {["Property", "Type", "Required", "Default", "Description"].map((h) => (
                        <th
                          key={h}
                          scope="col"
                          className="label-caps py-2 pr-3 font-medium text-muted-foreground"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {component.props.map((p) => (
                      <tr key={p.name} className="border-b align-baseline">
                        <td className="py-2 pr-3">
                          <Mono className="font-medium">{p.name}</Mono>
                        </td>
                        <td className="py-2 pr-3">
                          <Mono className="text-muted-foreground">{p.type}</Mono>
                        </td>
                        <td className="py-2 pr-3">{p.required ? "Yes" : "No"}</td>
                        <td className="py-2 pr-3">
                          <Mono>{p.default ?? "—"}</Mono>
                        </td>
                        <td className="py-2">{p.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="col-span-12 grid content-start gap-6 lg:col-span-4">
                <div>
                  <Label>Behaviour</Label>
                  <ul className="mt-2 divide-y border-y text-[13px]">
                    {component.behaviour.map((rule) => (
                      <li key={rule} className="py-2">
                        {rule}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <Label>Tokens</Label>
                  <ul className="mt-2 divide-y border-y text-[13px]">
                    {tokens.map((t) => (
                      <li
                        key={t.id}
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-1.5"
                      >
                        <span
                          className="size-4 border"
                          style={
                            t.family === "color" && typeof t.value === "string"
                              ? { backgroundColor: t.value }
                              : undefined
                          }
                          aria-hidden="true"
                        />
                        <Mono>{t.id}</Mono>
                        <Mono className="truncate text-muted-foreground">{tokenValueText(t)}</Mono>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="coverage">
          <SectionHeading
            index="05"
            title="State coverage"
            id="coverage"
            aside={
              <span className="flex items-center gap-3 text-[13px]">
                <Status value={summary.verdict} className="font-medium" />
                <span className="hidden text-muted-foreground sm:inline">
                  {coverageGapText(summary)}
                </span>
                <DemoMark />
              </span>
            }
          />
          <div className="mt-5 grid grid-cols-12 gap-x-6 gap-y-6">
            <div className="col-span-12 lg:col-span-8">
              <CoverageMatrix
                component={component}
                selected={cellKey}
                onSelect={(cell) => set({ cell: `${cell.stateId}|${cell.dimension}` })}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Each cell reflects recorded evidence only. The verdict counts the{" "}
                {summary.requiredCells} cells of {summary.requiredStates} required state
                {summary.requiredStates === 1 ? "" : "s"}; no percentage is estimated.
              </p>
            </div>
            <div className="col-span-12 lg:col-span-4">
              <CoverageCellInspector component={component} cellKey={cellKey} evidence={evidence} />
            </div>
          </div>
        </section>

        <section aria-labelledby="evidence">
          <SectionHeading
            index="06"
            title="Evidence"
            id="evidence"
            aside={<Mono className="text-muted-foreground">{evidence.length} records</Mono>}
          />
          <div className="mt-4 grid grid-cols-12 gap-x-6 gap-y-6">
            <div className="col-span-12 lg:col-span-8">
              <EvidenceList
                evidence={evidence}
                emptyText="No evidence has been registered for this component."
              />
            </div>
            <div className="col-span-12 lg:col-span-4">
              <Label>Used in artifacts</Label>
              <ul className="mt-2 divide-y border-y text-[13px]">
                {artifacts.length === 0 ? (
                  <li className="py-2 text-muted-foreground">
                    No artifact references this component.
                  </li>
                ) : null}
                {artifacts.map((a) => (
                  <li
                    key={a.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3 py-2"
                  >
                    <Mono>{a.id}</Mono>
                    <span>
                      <Link
                        to="/p/$projectId/designs/$artifactId"
                        params={{ projectId, artifactId: a.id }}
                        className="underline-offset-4 hover:underline"
                      >
                        {a.name}
                      </Link>{" "}
                      <span className="text-muted-foreground">· {ARTIFACT_TYPE_LABEL[a.type]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="decisions">
          <SectionHeading index="07" title="Related decisions" id="decisions" />
          <ul className="mt-4 divide-y border-y">
            {decisions.length === 0 ? (
              <li className="py-2.5 text-[13px] text-muted-foreground">
                No decision references this component.
              </li>
            ) : null}
            {decisions.map((d) => (
              <li
                key={d.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-4 py-2.5"
              >
                <Mono>{d.id}</Mono>
                <Link
                  to="/p/$projectId/decisions/$decisionId"
                  params={{ projectId, decisionId: d.id }}
                  className="heading text-lg underline-offset-4 hover:underline"
                >
                  {d.title}
                </Link>
                <span className="flex items-center gap-4">
                  <Mono className="hidden text-muted-foreground sm:inline">
                    {formatDate(d.date)}
                  </Mono>
                  <Status value={d.status} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="history">
          <SectionHeading index="08" title="Revision history" id="history" />
          <ol className="mt-4 divide-y border-y">
            {component.history.map((entry) => (
              <li
                key={entry.version}
                className="grid grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1 py-2.5 text-[13px] md:grid-cols-[5rem_7rem_minmax(0,1fr)_auto]"
              >
                <Mono className="font-medium">{entry.version}</Mono>
                <Mono className="text-muted-foreground">{formatDate(entry.date)}</Mono>
                <span className="col-span-2 md:col-span-1">{entry.note}</span>
                <span className="col-span-2 text-muted-foreground md:col-span-1">
                  {entry.author.name} ({entry.author.kind})
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <ProposeStateDialog
        projectId={projectId}
        component={component}
        open={proposeOpen}
        onOpenChange={setProposeOpen}
      />
      <RegisterReferenceDialog
        projectId={projectId}
        component={component}
        state={referenceFor}
        onClose={() => setReferenceFor(null)}
      />
    </>
  );
}
