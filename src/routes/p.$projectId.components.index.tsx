import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { coverageGapText } from "@/components/dle/coverage";
import { SpecimenPlate } from "@/components/dle/media";
import {
  EmptyNote,
  FilterPanel,
  FilterSelect,
  Label,
  Mono,
  PageHeader,
  SearchField,
  Segmented,
  titleCase,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { summarizeCoverage } from "@/domain/rules";
import { service } from "@/services";

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  category: z.string().default("all").catch("all"),
  lifecycle: z.string().default("all").catch("all"),
  coverage: z.string().default("all").catch("all"),
  view: z.string().default("gallery").catch("gallery"),
});

export const Route = createFileRoute("/p/$projectId/components/")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: ({ params }) => service.components.list(params.projectId),
  head: () => ({
    meta: [
      { title: "Component Atlas — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "Registered components with their visual specimens, variants, states and coverage.",
      },
      { property: "og:title", content: "Component Atlas — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "Registered components with their visual specimens, variants, states and coverage.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ComponentAtlas,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="The atlas could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

function ComponentAtlas() {
  const { projectId } = Route.useParams();
  const components = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const rows = components.map((component) => ({
    component,
    summary: summarizeCoverage(component),
  }));
  const q = search.q.trim().toLowerCase();
  const shown = rows.filter(({ component, summary }) => {
    if (q && !`${component.name} ${component.id} ${component.summary}`.toLowerCase().includes(q))
      return false;
    if (search.category !== "all" && component.category !== search.category) return false;
    if (search.lifecycle !== "all" && component.lifecycle !== search.lifecycle) return false;
    if (search.coverage !== "all" && summary.verdict !== search.coverage) return false;
    return true;
  });
  const categories = [...new Set(components.map((c) => c.category))].sort();
  const lifecycles = [...new Set(components.map((c) => c.lifecycle))];
  const incomplete = rows.filter(
    (r) => r.summary.verdict === "incomplete" || r.summary.verdict === "attention",
  ).length;

  return (
    <>
      <PageHeader
        index="01"
        section="Components"
        title="Component Atlas"
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">{components.length}</Mono> <Label>components</Label>
            </span>
            <span>
              <Mono className="text-foreground">
                {components.reduce((n, c) => n + c.states.length, 0)}
              </Mono>{" "}
              <Label>states</Label>
            </span>
            <span>
              <Mono className="text-foreground">{incomplete}</Mono>{" "}
              <Label>with coverage gaps</Label>
            </span>
          </p>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b py-3">
        <SearchField
          label="Search components"
          placeholder="Search name or identifier"
          value={search.q}
          onChange={(value) => set({ q: value })}
        />
        <FilterPanel
          activeCount={
            [search.category, search.lifecycle, search.coverage].filter((v) => v !== "all").length
          }
        >
          <FilterSelect
            label="Category"
            value={search.category}
            onChange={(category) => set({ category })}
            options={[
              { value: "all", label: "All" },
              ...categories.map((c) => ({ value: c, label: c })),
            ]}
          />
          <FilterSelect
            label="Lifecycle"
            value={search.lifecycle}
            onChange={(lifecycle) => set({ lifecycle })}
            options={[
              { value: "all", label: "All" },
              ...lifecycles.map((l) => ({ value: l, label: titleCase(l) })),
            ]}
          />
          <FilterSelect
            label="Coverage"
            value={search.coverage}
            onChange={(coverage) => set({ coverage })}
            options={[
              { value: "all", label: "All" },
              { value: "complete", label: "Complete" },
              { value: "incomplete", label: "Incomplete" },
              { value: "attention", label: "Needs attention" },
            ]}
          />
        </FilterPanel>
        <div className="sm:ml-auto">
          <Segmented
            label="View"
            value={search.view === "list" ? "list" : "gallery"}
            onChange={(view) => set({ view })}
            options={[
              { value: "gallery", label: "Gallery", icon: "grid" },
              { value: "list", label: "List", icon: "list" },
            ]}
          />
        </div>
      </div>

      {components.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="The component registry is empty">
            Components appear here once a proposal for a new component is approved. Agents can open
            one with the MCP tool create_change_proposal.
          </EmptyNote>
        </div>
      ) : shown.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No component matches these filters" />
        </div>
      ) : search.view === "list" ? (
        <div className="overflow-x-auto pt-6">
          <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-rule-strong">
                {[
                  "Component",
                  "Identifier",
                  "Version",
                  "Category",
                  "Lifecycle",
                  "Variants",
                  "Required states",
                  "Coverage",
                ].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="label-caps px-2 py-2 font-medium text-muted-foreground first:pl-0"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(({ component, summary }) => (
                <tr key={component.id} className="border-b hover:bg-paper">
                  <td className="py-2 pr-2 font-semibold">
                    <Link
                      to="/p/$projectId/components/$componentId"
                      params={{ projectId, componentId: component.id }}
                      className="underline-offset-4 hover:underline"
                    >
                      {component.name}
                    </Link>
                  </td>
                  <td className="px-2">
                    <Mono>{component.id}</Mono>
                  </td>
                  <td className="px-2">
                    <Mono>{component.version}</Mono>
                  </td>
                  <td className="px-2">{component.category}</td>
                  <td className="px-2">
                    <Status value={component.lifecycle} />
                  </td>
                  <td className="px-2">
                    <Mono>{component.variants.length}</Mono>
                  </td>
                  <td className="px-2">
                    <Mono>{summary.requiredStates}</Mono>
                  </td>
                  <td className="px-2">
                    <span className="flex items-center gap-3">
                      <Status value={summary.verdict} />
                      <span className="text-muted-foreground">{coverageGapText(summary)}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-x-8 gap-y-12 pt-8 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map(({ component, summary }, i) => (
            <li key={component.id} className="min-w-0">
              <Link
                to="/p/$projectId/components/$componentId"
                params={{ projectId, componentId: component.id }}
                className="group block -outline-offset-2"
              >
                <div className="flex items-baseline justify-between border-t border-rule-strong pb-2 pt-1.5">
                  <Mono className="text-muted-foreground">
                    {String(i + 1).padStart(2, "0")} · {component.category}
                  </Mono>
                  <Status value={component.lifecycle} />
                </div>
                <SpecimenPlate
                  media={component.specimen}
                  label={`${component.name} specimen`}
                  className="aspect-9/5 w-full group-hover:bg-border"
                />
                <h3 className="heading mt-3 text-3xl underline-offset-4 group-hover:underline">
                  {component.name}
                </h3>
                <p className="mt-1 flex flex-wrap gap-x-3">
                  <Mono>{component.id}</Mono>
                  <Mono className="text-muted-foreground">v{component.version}</Mono>
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 border-t pt-2 text-xs text-muted-foreground">
                  <span>
                    <Mono className="text-foreground">{component.variants.length}</Mono> variant
                    {component.variants.length === 1 ? "" : "s"}
                  </span>
                  <span>
                    <Mono className="text-foreground">{summary.requiredStates}</Mono> required state
                    {summary.requiredStates === 1 ? "" : "s"}
                  </span>
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs">
                  <Status value={summary.verdict} className="font-medium" />
                  <span className="text-muted-foreground">{coverageGapText(summary)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
