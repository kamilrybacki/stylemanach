import { Link, createFileRoute, notFound, stripSearchParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ARTIFACT_TYPE_LABEL, currentRevision } from "@/components/dle/artifact-meta";
import { EvidenceList } from "@/components/dle/evidence";
import { FindingList, FindingSummary } from "@/components/dle/findings";
import {
  DemoMark,
  EmptyNote,
  Facts,
  FilterSelect,
  Label,
  Mono,
  Segmented,
  TextTabs,
  formatDate,
  formatDateTime,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import {
  FIT,
  ViewerControls,
  ViewerStage,
  useFullscreen,
  type Annotation,
  type ViewTransform,
} from "@/components/dle/viewer";
import { tokenValueText } from "@/domain/token-formats";
import { cn } from "@/lib/utils";
import { service } from "@/services";

const TABS = ["overview", "validation", "revisions", "relations", "evidence"] as const;
type Tab = (typeof TABS)[number];

const searchSchema = z.object({
  rev: z.number().default(0).catch(0),
  compare: z.number().default(0).catch(0),
  tab: z.string().default("overview").catch("overview"),
  overlay: z.boolean().default(true).catch(true),
  finding: z.string().default("").catch(""),
  pane: z.string().default("preview").catch("preview"),
});

export const Route = createFileRoute("/p/$projectId/designs/$artifactId")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: async ({ params }) => {
    const inspection = await service.artifacts.inspect(params.projectId, params.artifactId);
    if (!inspection) throw notFound();
    return inspection;
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.artifact.name} (${loaderData.artifact.id}) — Design Archive`
      : "Artifact — Design Archive";
    const description = loaderData?.artifact.description ?? "Design artifact inspection workspace.";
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
  component: ArtifactWorkspace,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="The artifact could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { projectId, artifactId } = Route.useParams();
  return (
    <div className="pt-10">
      <EmptyNote title="Artifact not found">
        No artifact with the identifier {artifactId} exists in this project.{" "}
        <Link
          to="/p/$projectId/designs"
          params={{ projectId }}
          className="underline underline-offset-4"
        >
          Back to the archive
        </Link>
      </EmptyNote>
    </div>
  );
}

function ArtifactWorkspace() {
  const { projectId } = Route.useParams();
  const { artifact, runs, rules, components, decisions, tokens, evidence, proposals } =
    Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });
  const [view, setView] = useState<ViewTransform>(FIT);
  const [fullscreen, setFullscreen] = useFullscreen();

  const current = currentRevision(artifact);
  const revision = artifact.revisions.find((r) => r.number === search.rev) ?? current;
  const compare = artifact.revisions.find(
    (r) => r.number === search.compare && r.id !== revision.id,
  );
  const run = runs.find((r) => r.revisionId === revision.id);
  const tab: Tab = TABS.find((t) => t === search.tab) ?? "overview";
  const names = new Map(components.map((c) => [c.id, c.name]));

  const located = (run?.findings ?? []).filter(
    (f) => f.region && (f.result === "failed" || f.result === "unknown"),
  );
  const annotations: Annotation[] = located.flatMap((f) =>
    f.region ? [{ id: f.id, label: f.message, region: f.region }] : [],
  );
  const numbers = new Map(annotations.map((a, i) => [a.id, i + 1]));
  const unlocated = (run?.findings ?? []).filter(
    (f) => !f.region && (f.result === "failed" || f.result === "unknown"),
  ).length;
  const revOptions = [...artifact.revisions]
    .reverse()
    .map((r) => ({
      value: String(r.number),
      label: `r${r.number}${r.id === current.id ? " · current" : ""}`,
    }));

  return (
    <div
      className={cn(
        "-mx-4 flex flex-col md:-mx-8",
        fullscreen ? "fixed inset-0 z-50 mx-0 bg-background md:mx-0" : "lg:h-[calc(100dvh-5.3rem)]",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule-strong px-4 py-2.5 md:px-8">
        <Link
          to="/p/$projectId/designs"
          params={{ projectId }}
          className="label-caps flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Archive
        </Link>
        <h1 className="heading min-w-0 truncate text-xl md:text-2xl">{artifact.name}</h1>
        <Mono className="text-muted-foreground">{artifact.id}</Mono>
        <Status value={revision.validationStatus} />
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <FilterSelect
            label="Revision"
            value={String(revision.number)}
            options={revOptions}
            onChange={(value) =>
              set({
                rev: Number(value),
                finding: "",
                compare: search.compare === Number(value) ? 0 : search.compare,
              })
            }
          />
          {artifact.revisions.length > 1 ? (
            <FilterSelect
              label="Compare"
              value={compare ? String(compare.number) : "0"}
              options={[
                { value: "0", label: "Off" },
                ...revOptions.filter((o) => o.value !== String(revision.number)),
              ]}
              onChange={(value) => set({ compare: Number(value) })}
            />
          ) : null}
          <Segmented
            label="Annotation overlay"
            value={search.overlay ? "on" : "off"}
            onChange={(value) => set({ overlay: value === "on" })}
            options={[
              { value: "on", label: "Annotations" },
              { value: "off", label: "Off" },
            ]}
          />
          <ViewerControls
            view={view}
            onViewChange={setView}
            fullscreen={fullscreen}
            onFullscreenChange={setFullscreen}
          />
        </div>
      </div>

      {fullscreen ? null : (
        <div className="border-b px-4 py-2 lg:hidden">
          <Segmented
            label="Pane"
            value={search.pane === "details" ? "details" : "preview"}
            onChange={(pane) => set({ pane })}
            options={[
              { value: "preview", label: "Preview" },
              { value: "details", label: "Inspection" },
            ]}
          />
        </div>
      )}

      <div
        className={cn(
          "grid min-h-0 grow grid-cols-1",
          fullscreen ? "" : "lg:grid-cols-[minmax(0,1fr)_29rem]",
        )}
      >
        <section
          aria-label="Artifact preview"
          className={cn(
            "min-h-0 min-w-0 flex-col",
            fullscreen
              ? "flex"
              : search.pane === "details"
                ? "hidden lg:flex"
                : "flex h-[70dvh] lg:h-auto",
          )}
        >
          <div
            className={cn(
              "flex min-h-0 grow",
              compare ? "flex-col gap-px bg-border xl:flex-row" : "",
            )}
          >
            <ViewerStage
              media={revision.media}
              label={`${artifact.name}, revision r${revision.number}`}
              view={view}
              onViewChange={setView}
              annotations={search.overlay ? annotations : []}
              activeAnnotation={search.finding}
              onAnnotationSelect={(id) => set({ finding: id, tab: "validation", pane: "details" })}
              caption={
                <Mono>
                  r{revision.number} · {formatDate(revision.createdAt)} ·{" "}
                  {revision.contractRevision}
                </Mono>
              }
            />
            {compare ? (
              <ViewerStage
                media={compare.media}
                label={`${artifact.name}, revision r${compare.number}`}
                view={view}
                onViewChange={setView}
                caption={
                  <Mono>
                    r{compare.number} · {formatDate(compare.createdAt)} · {compare.contractRevision}
                  </Mono>
                }
              />
            ) : null}
          </div>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-1.5 text-xs text-muted-foreground md:px-8 lg:border-b-0">
            {run ? (
              <>
                <span>
                  <Mono className="text-foreground">{annotations.length}</Mono> located finding
                  {annotations.length === 1 ? "" : "s"}
                </span>
                {unlocated ? (
                  <span>
                    <Mono className="text-foreground">{unlocated}</Mono> without geometry, listed in
                    the panel only
                  </span>
                ) : null}
              </>
            ) : (
              <span>No validation run for this revision. Nothing is annotated.</span>
            )}
            {compare ? <span>Both revisions pan and zoom together.</span> : null}
          </p>
        </section>

        {fullscreen ? null : (
          <aside
            aria-label="Inspection"
            className={cn(
              "min-h-0 min-w-0 flex-col border-rule-strong lg:flex lg:border-l",
              search.pane === "details" ? "flex" : "hidden",
            )}
          >
            <div className="px-4 lg:px-5">
              <TextTabs
                label="Inspection sections"
                value={tab}
                onChange={(value) => set({ tab: value })}
                options={[
                  { value: "overview", label: "Overview" },
                  {
                    value: "validation",
                    label: "Validation",
                    ...(run
                      ? {
                          count: run.findings.filter(
                            (f) => f.result === "failed" || f.result === "unknown",
                          ).length,
                        }
                      : {}),
                  },
                  { value: "revisions", label: "Revisions", count: artifact.revisions.length },
                  { value: "relations", label: "Relations" },
                  { value: "evidence", label: "Evidence", count: evidence.length },
                ]}
              />
            </div>
            <div role="tabpanel" className="min-h-0 grow overflow-y-auto px-4 pb-10 pt-4 lg:px-5">
              {tab === "overview" ? (
                <div className="grid gap-6">
                  <p className="text-[15px] leading-relaxed">
                    {artifact.description || "No description."}
                  </p>
                  <Facts
                    items={[
                      ["Identifier", <Mono key="i">{artifact.id}</Mono>],
                      ["Type", ARTIFACT_TYPE_LABEL[artifact.type]],
                      ["Group", artifact.group],
                      [
                        "Revision",
                        <Mono key="r">
                          r{revision.number} of {artifact.revisions.length}
                          {revision.id === current.id ? " · current" : ""}
                        </Mono>,
                      ],
                      [
                        "Validation",
                        <span key="v" className="flex items-center gap-2">
                          <Status value={revision.validationStatus} />
                          {run?.provenance === "demonstration" ? <DemoMark /> : null}
                        </span>,
                      ],
                      ["Contract", <Mono key="c">{revision.contractRevision}</Mono>],
                      ["Modified", <Mono key="m">{formatDateTime(revision.createdAt)}</Mono>],
                      ["Author", `${revision.author.name} (${revision.author.kind})`],
                      ["Tags", artifact.tags.length ? artifact.tags.join(", ") : "—"],
                    ]}
                  />
                  <div>
                    <Label>Missing requirements</Label>
                    {artifact.missingRequirements.length ? (
                      <ul className="mt-2 divide-y border-y text-[13px]">
                        {artifact.missingRequirements.map((item) => (
                          <li key={item} className="flex gap-2.5 py-2">
                            <span
                              className="mt-1.5 size-2 shrink-0 border border-foreground"
                              aria-hidden="true"
                            />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 border-y py-2 text-[13px] text-muted-foreground">
                        None recorded.
                      </p>
                    )}
                  </div>
                  <div>
                    <Label>Referenced components</Label>
                    <ul className="mt-2 divide-y border-y text-[13px]">
                      {components.length === 0 ? (
                        <li className="py-2 text-muted-foreground">None.</li>
                      ) : null}
                      {components.map((c) => (
                        <li key={c.id} className="flex items-baseline justify-between gap-3 py-2">
                          <Link
                            to="/p/$projectId/components/$componentId"
                            params={{ projectId, componentId: c.id }}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {c.name}
                          </Link>
                          <Mono className="text-muted-foreground">
                            {c.id}@{c.version}
                          </Mono>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}

              {tab === "validation" ? (
                run ? (
                  <div className="grid gap-5">
                    <FindingSummary findings={run.findings} provenance={run.provenance} />
                    <Facts
                      items={[
                        ["Run", <Mono key="r">{run.id}</Mono>],
                        ["Executed", <Mono key="e">{formatDateTime(run.executedAt)}</Mono>],
                        ["Contract", <Mono key="c">{run.contractRevision}</Mono>],
                        ["Engine", <Mono key="g">{run.engine}</Mono>],
                        [
                          "Input capabilities",
                          <Mono key="k">{run.inputCapabilities.join(", ")}</Mono>,
                        ],
                      ]}
                    />
                    <FindingList
                      findings={run.findings}
                      rules={rules}
                      componentNames={names}
                      activeId={search.finding}
                      onSelect={(finding) => set({ finding })}
                      annotationNumbers={search.overlay ? numbers : new Map()}
                    />
                    <Link
                      to="/p/$projectId/validation"
                      params={{ projectId }}
                      search={{ run: run.id }}
                      className="text-[13px] underline underline-offset-4"
                    >
                      Open this run in the validation workspace
                    </Link>
                  </div>
                ) : (
                  <EmptyNote title="Not validated">
                    Revision r{revision.number} has no validation run. Validation needs a structured
                    representation of the artifact.
                  </EmptyNote>
                )
              ) : null}

              {tab === "revisions" ? (
                <ol className="divide-y border-y">
                  {[...artifact.revisions].reverse().map((r) => (
                    <li
                      key={r.id}
                      className={cn(
                        "grid gap-1.5 py-3 text-[13px]",
                        r.id === revision.id && "bg-paper",
                      )}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="heading text-xl">
                          r{r.number}
                          {r.id === current.id ? (
                            <Label className="ml-2 align-middle">Current</Label>
                          ) : null}
                        </span>
                        <Status value={r.validationStatus} />
                      </div>
                      <p>{r.summary}</p>
                      <Mono className="text-muted-foreground">
                        {formatDate(r.createdAt)} · {r.contractRevision} · {r.author.name} (
                        {r.author.kind})
                      </Mono>
                      <div className="flex gap-4">
                        <button
                          type="button"
                          disabled={r.id === revision.id}
                          onClick={() =>
                            set({ rev: r.number, compare: 0, finding: "", pane: "preview" })
                          }
                          className="cursor-pointer underline underline-offset-4 disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
                        >
                          {r.id === revision.id ? "Shown" : "View"}
                        </button>
                        {r.id !== revision.id ? (
                          <button
                            type="button"
                            onClick={() => set({ compare: r.number, pane: "preview" })}
                            className="cursor-pointer underline underline-offset-4"
                          >
                            Compare with r{revision.number}
                          </button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}

              {tab === "relations" ? (
                <div className="grid gap-6">
                  <div>
                    <Label>Design decisions</Label>
                    <ul className="mt-2 divide-y border-y text-[13px]">
                      {decisions.length === 0 ? (
                        <li className="py-2 text-muted-foreground">No associated decisions.</li>
                      ) : null}
                      {decisions.map((d) => (
                        <li
                          key={d.id}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-2"
                        >
                          <Mono>{d.id}</Mono>
                          <Link
                            to="/p/$projectId/decisions/$decisionId"
                            params={{ projectId, decisionId: d.id }}
                            className="underline-offset-4 hover:underline"
                          >
                            {d.title}
                          </Link>
                          <Status value={d.status} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <Label>Change proposals</Label>
                    <ul className="mt-2 divide-y border-y text-[13px]">
                      {proposals.length === 0 ? (
                        <li className="py-2 text-muted-foreground">
                          No proposals were raised from this artifact.
                        </li>
                      ) : null}
                      {proposals.map((p) => (
                        <li
                          key={p.id}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-2"
                        >
                          <Mono>{p.id}</Mono>
                          <Link
                            to="/p/$projectId/proposals/$proposalId"
                            params={{ projectId, proposalId: p.id }}
                            className="underline-offset-4 hover:underline"
                          >
                            {p.title}
                          </Link>
                          <Status value={p.status} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <Label>Referenced design tokens</Label>
                    <ul className="mt-2 divide-y border-y text-[13px]">
                      {tokens.length === 0 ? (
                        <li className="py-2 text-muted-foreground">No tokens referenced.</li>
                      ) : null}
                      {tokens.map((t) => (
                        <li
                          key={t.id}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2"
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
                          <Mono className="text-muted-foreground">{tokenValueText(t)}</Mono>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}

              {tab === "evidence" ? (
                <EvidenceList
                  evidence={evidence}
                  emptyText="No evidence has been registered for this artifact."
                />
              ) : null}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
