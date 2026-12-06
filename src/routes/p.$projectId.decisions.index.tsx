import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import {
  EmptyNote,
  Label,
  Mono,
  PageHeader,
  SearchField,
  Segmented,
  formatDate,
  titleCase,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { DECISION_STATUSES } from "@/domain/types";
import { service } from "@/services";

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  status: z.string().default("all").catch("all"),
});

export const Route = createFileRoute("/p/$projectId/decisions/")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: ({ params }) => service.decisions.list(params.projectId),
  head: () => ({
    meta: [
      { title: "Design Decisions — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "Design Decision Records: the context, rationale and consequences behind the design system.",
      },
      { property: "og:title", content: "Design Decisions — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "Design Decision Records: the context, rationale and consequences behind the design system.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DecisionIndex,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="Decisions could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

function DecisionIndex() {
  const { projectId } = Route.useParams();
  const decisions = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });
  const q = search.q.trim().toLowerCase();
  const shown = decisions
    .filter(
      (d) =>
        (search.status === "all" || d.status === search.status) &&
        (!q || `${d.id} ${d.title} ${d.decision}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.id.localeCompare(a.id));
  const used = DECISION_STATUSES.filter((s) => decisions.some((d) => d.status === s));

  return (
    <>
      <PageHeader
        index="04"
        section="Decisions"
        title="Design Decisions"
        lede="Why the design system is the way it is. Each record keeps the context, the choice and what it cost."
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            {used.map((s) => (
              <span key={s}>
                <Mono className="text-foreground">
                  {decisions.filter((d) => d.status === s).length}
                </Mono>{" "}
                <Label>{s}</Label>
              </span>
            ))}
          </p>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b py-3">
        <SearchField
          label="Search decisions"
          placeholder="Search identifier or text"
          value={search.q}
          onChange={(value) => set({ q: value })}
        />
        <Segmented
          label="Status"
          value={search.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            ...used.map((s) => ({ value: s as string, label: titleCase(s) })),
          ]}
        />
      </div>
      {decisions.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No decisions have been recorded">
            Decisions enter the archive through proposals of type design decision.
          </EmptyNote>
        </div>
      ) : shown.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No decision matches these filters" />
        </div>
      ) : (
        <ol className="divide-y border-b">
          {shown.map((d) => {
            const quiet =
              d.status === "superseded" || d.status === "deprecated" || d.status === "rejected";
            return (
              <li key={d.id}>
                <Link
                  to="/p/$projectId/decisions/$decisionId"
                  params={{ projectId, decisionId: d.id }}
                  className="group grid grid-cols-12 items-baseline gap-x-6 gap-y-1 py-5 -outline-offset-2 hover:bg-paper"
                >
                  <span className="col-span-12 md:col-span-2">
                    <span
                      className={`heading text-3xl tabular-nums md:text-4xl ${quiet ? "text-muted-foreground" : ""}`}
                    >
                      {d.id.replace("DDR-", "")}
                    </span>
                    <Mono className="ml-2 text-muted-foreground">{d.id}</Mono>
                  </span>
                  <span className="col-span-12 md:col-span-6">
                    <span
                      className={`heading block text-2xl underline-offset-4 group-hover:underline md:text-[1.75rem] ${quiet ? "text-muted-foreground" : ""}`}
                    >
                      {d.title}
                    </span>
                    <span className="mt-1.5 block max-w-2xl text-[13px] text-muted-foreground">
                      {d.decision}
                    </span>
                  </span>
                  <span className="col-span-6 md:col-span-2">
                    <Status value={d.status} />
                    {d.supersededBy ? (
                      <Mono className="mt-0.5 block text-muted-foreground">
                        by {d.supersededBy}
                      </Mono>
                    ) : null}
                    {d.supersedes ? (
                      <Mono className="mt-0.5 block text-muted-foreground">
                        supersedes {d.supersedes}
                      </Mono>
                    ) : null}
                  </span>
                  <span className="col-span-6 text-right md:col-span-2">
                    <Mono>{formatDate(d.date)}</Mono>
                    <span className="block text-xs text-muted-foreground">
                      {d.componentIds.length} component{d.componentIds.length === 1 ? "" : "s"} ·{" "}
                      {d.artifactIds.length} artifact{d.artifactIds.length === 1 ? "" : "s"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
