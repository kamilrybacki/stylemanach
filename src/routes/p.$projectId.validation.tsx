import { Link, createFileRoute, useRouter, stripSearchParams } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { ARTIFACT_TYPE_LABEL } from "@/components/dle/artifact-meta";
import { FindingList, FindingSummary, RESULT_ORDER } from "@/components/dle/findings";
import {
  DemoMark,
  EmptyNote,
  Facts,
  Label,
  Mono,
  PageHeader,
  Segmented,
  TextTabs,
  formatDate,
  formatDateTime,
} from "@/components/dle/primitives";
import { useActor } from "@/components/dle/project";
import { Status, StatusGlyph } from "@/components/dle/status";
import {
  FIT,
  ViewerControls,
  ViewerStage,
  useFullscreen,
  type Annotation,
  type ViewTransform,
} from "@/components/dle/viewer";
import { Button } from "@/components/ui/button";
import { countFindings, summarizeFindings } from "@/domain/rules";
import type { ValidationFinding } from "@/domain/types";
import { cn } from "@/lib/utils";
import { service } from "@/services";

const searchSchema = z.object({
  run: z.string().default("").catch(""),
  result: z.string().default("all").catch("all"),
  finding: z.string().default("").catch(""),
  scope: z.string().default("current").catch("current"),
});

export const Route = createFileRoute("/p/$projectId/validation")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: ({ params }) => service.validation.workspace(params.projectId),
  head: () => ({
    meta: [
      { title: "Validation — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "Deterministic validation results for submitted design artifacts: executed rules, findings, expected and actual values.",
      },
      { property: "og:title", content: "Validation — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "Deterministic validation results for submitted design artifacts: executed rules, findings, expected and actual values.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ValidationWorkspace,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="Validation results could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

function ValidationWorkspace() {
  const { projectId } = Route.useParams();
  const { runs, rules, components, proposals } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const author = useActor();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  const [view, setView] = useState<ViewTransform>(FIT);
  const [fullscreen, setFullscreen] = useFullscreen();
  const [busy, setBusy] = useState(false);

  const ordered = [...runs].sort((a, b) => b.run.executedAt.localeCompare(a.run.executedAt));
  const requested = ordered.find((r) => r.run.id === search.run);
  const listed = ordered.filter(
    (r) => search.scope === "all" || r.revision.isCurrent || r.run.id === requested?.run.id,
  );
  const selected = requested ?? listed[0];
  const names = new Map(components.map((c) => [c.id, c.name]));

  const createProposal = async (finding: ValidationFinding) => {
    if (!selected) return;
    setBusy(true);
    try {
      const proposal = await service.validation.proposeFromFinding(projectId, {
        runId: selected.run.id,
        findingId: finding.id,
        author,
      });
      await router.invalidate();
      toast(`Opened ${proposal.id}`, { description: proposal.title });
    } catch (cause) {
      toast("The proposal could not be opened", {
        description: cause instanceof Error ? cause.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  };

  if (runs.length === 0) {
    return (
      <>
        <PageHeader index="05" section="Validation" title="Validation" />
        <div className="pt-8">
          <EmptyNote title="No validation runs yet">
            Runs appear when a structured artifact is submitted and the service executes the
            project's rules against it.
          </EmptyNote>
        </div>
      </>
    );
  }

  const findings = selected?.run.findings ?? [];
  const counts = countFindings(findings);
  const shownFindings =
    search.result === "all" ? findings : findings.filter((f) => f.result === search.result);
  const annotations: Annotation[] = findings.flatMap((f) =>
    f.region && (f.result === "failed" || f.result === "unknown")
      ? [{ id: f.id, label: f.message, region: f.region }]
      : [],
  );
  const numbers = new Map(annotations.map((a, i) => [a.id, i + 1]));

  return (
    <>
      <PageHeader
        index="05"
        section="Validation"
        title="Validation"
        lede="Results come from the service's deterministic rules. An unknown result means a rule could not be evaluated; it is not a pass."
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">{runs.length}</Mono> <Label>runs</Label>
            </span>
            <span>
              <Mono className="text-foreground">{rules.length}</Mono> <Label>rules</Label>
            </span>
          </p>
        }
      />
      <div className="grid grid-cols-12 gap-x-6 gap-y-8 pt-6">
        <section aria-label="Validation runs" className="col-span-12 lg:col-span-4 xl:col-span-3">
          <div className="flex items-center justify-between gap-3 border-b border-rule-strong pb-2">
            <Label>Runs</Label>
            <Segmented
              label="Runs shown"
              value={search.scope === "all" ? "all" : "current"}
              onChange={(scope) => set({ scope })}
              options={[
                { value: "current", label: "Current revisions" },
                { value: "all", label: "All" },
              ]}
            />
          </div>
          <ul className="max-h-[22rem] divide-y overflow-y-auto border-b lg:max-h-none">
            {listed.map(({ run, artifact, revision }) => {
              const c = countFindings(run.findings);
              const active = run.id === selected?.run.id;
              return (
                <li key={run.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      set({ run: run.id, finding: "", result: "all" });
                      setView(FIT);
                    }}
                    className={cn(
                      "grid w-full cursor-pointer gap-1 px-2 py-2.5 text-left -outline-offset-2",
                      active ? "bg-foreground text-background" : "hover:bg-paper",
                    )}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold">{artifact.name}</span>
                      <Mono>r{revision.number}</Mono>
                    </span>
                    <span className="flex items-center justify-between gap-3">
                      <Mono className={active ? "opacity-80" : "text-muted-foreground"}>
                        {run.id} · {formatDate(run.executedAt)}
                      </Mono>
                      <span
                        className="flex items-center gap-2.5 font-mono text-xs tabular-nums"
                        aria-label={`${c.failed} failed, ${c.unknown} unknown, ${c.passed} passed, ${c["not-applicable"]} not applicable`}
                      >
                        {RESULT_ORDER.map((result) => (
                          <span
                            key={result}
                            className={cn(
                              "flex items-center gap-1",
                              c[result] === 0 && "opacity-40",
                            )}
                          >
                            <StatusGlyph
                              value={result}
                              size={8}
                              className={active ? "bg-background outline-2 outline-background" : ""}
                            />
                            {c[result]}
                          </span>
                        ))}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {selected ? (
          <section aria-label="Selected run" className="col-span-12 lg:col-span-8 xl:col-span-9">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-rule-strong pb-2">
              <h2 className="heading text-2xl md:text-3xl">
                <Link
                  to="/p/$projectId/designs/$artifactId"
                  params={{ projectId, artifactId: selected.artifact.id }}
                  search={{ rev: selected.revision.number, tab: "validation" }}
                  className="underline-offset-4 hover:underline"
                >
                  {selected.artifact.name}
                </Link>
                <Mono className="ml-3 align-middle text-muted-foreground">
                  {selected.artifact.id} · r{selected.revision.number}
                  {selected.revision.isCurrent ? " · current" : ""}
                </Mono>
              </h2>
              <span className="flex items-center gap-2">
                <Status value={summarizeFindings(findings)} className="text-[13px] font-medium" />
                {selected.run.provenance === "demonstration" ? <DemoMark /> : null}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-x-6 gap-y-6 pt-5">
              <div
                className={cn(
                  "col-span-12 flex flex-col xl:col-span-7",
                  fullscreen ? "fixed inset-0 z-50 bg-background" : "h-[26rem] xl:h-[34rem]",
                )}
              >
                <div className="flex items-center justify-between gap-3 pb-2">
                  <Label>
                    {ARTIFACT_TYPE_LABEL[selected.artifact.type]} · {annotations.length} located
                    finding{annotations.length === 1 ? "" : "s"}
                  </Label>
                  <ViewerControls
                    view={view}
                    onViewChange={setView}
                    fullscreen={fullscreen}
                    onFullscreenChange={setFullscreen}
                  />
                </div>
                <ViewerStage
                  media={selected.revision.media}
                  label={`${selected.artifact.name}, revision r${selected.revision.number}`}
                  view={view}
                  onViewChange={setView}
                  annotations={annotations}
                  activeAnnotation={search.finding}
                  onAnnotationSelect={(finding) => set({ finding, result: "all" })}
                />
              </div>

              <div className="col-span-12 grid content-start gap-5 xl:col-span-5">
                <FindingSummary findings={findings} provenance={selected.run.provenance} />
                <Facts
                  items={[
                    ["Run", <Mono key="r">{selected.run.id}</Mono>],
                    ["Contract revision", <Mono key="c">{selected.run.contractRevision}</Mono>],
                    ["Executed", <Mono key="e">{formatDateTime(selected.run.executedAt)}</Mono>],
                    ["Engine", <Mono key="g">{selected.run.engine}</Mono>],
                    [
                      "Executed rules",
                      <Mono key="x">
                        {findings.length - counts["not-applicable"]} of {findings.length}
                      </Mono>,
                    ],
                    [
                      "Input capabilities",
                      <Mono key="k">{selected.run.inputCapabilities.join(", ")}</Mono>,
                    ],
                    [
                      "Affected components",
                      [
                        ...new Set(
                          findings
                            .filter((f) => f.result === "failed" || f.result === "unknown")
                            .flatMap((f) => f.componentIds),
                        ),
                      ]
                        .map((id) => names.get(id) ?? id)
                        .join(", ") || "—",
                    ],
                  ]}
                />
              </div>

              <div className="col-span-12">
                <TextTabs
                  label="Findings by result"
                  value={search.result}
                  onChange={(result) => set({ result, finding: "" })}
                  options={[
                    { value: "all", label: "All rules", count: findings.length },
                    { value: "failed", label: "Failed checks", count: counts.failed },
                    { value: "unknown", label: "Unknown", count: counts.unknown },
                    { value: "passed", label: "Passed", count: counts.passed },
                    {
                      value: "not-applicable",
                      label: "Not applicable",
                      count: counts["not-applicable"],
                    },
                  ]}
                />
                {shownFindings.length === 0 ? (
                  <p className="border-b py-4 text-[13px] text-muted-foreground">
                    No rule has this result in this run.
                  </p>
                ) : (
                  <FindingList
                    findings={shownFindings}
                    rules={rules}
                    componentNames={names}
                    activeId={search.finding}
                    onSelect={(finding) => set({ finding })}
                    annotationNumbers={numbers}
                    action={(finding) => {
                      if (!finding.suggestsProposal) return null;
                      const existing = proposals.find((p) => p.sourceFindingId === finding.id);
                      const subject =
                        finding.suggestsProposal.type === "new-state"
                          ? `state “${finding.suggestsProposal.subject}”`
                          : `component ${finding.suggestsProposal.subject}`;
                      return (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
                          <p className="text-muted-foreground">
                            The contract does not know {subject}.
                          </p>
                          {existing ? (
                            <Link
                              to="/p/$projectId/proposals/$proposalId"
                              params={{ projectId, proposalId: existing.id }}
                              className="flex items-center gap-2 underline underline-offset-4"
                            >
                              <Status value={existing.status} hideLabel /> {existing.id}{" "}
                              {existing.title}
                            </Link>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void createProposal(finding)}
                            >
                              Create change proposal
                            </Button>
                          )}
                        </div>
                      );
                    }}
                  />
                )}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
