import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { coverageGapText } from "@/components/dle/coverage";
import {
  EmptyNote,
  Facts,
  Label,
  Mono,
  PageHeader,
  SectionHeading,
  TextTabs,
  titleCase,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { buildCollection } from "@/design-system/collection";
import { summarizeCoverage } from "@/domain/rules";
import { COVERAGE_DIMENSIONS } from "@/domain/types";
import { cn } from "@/lib/utils";
import { service } from "@/services";

const searchSchema = z.object({
  component: z.string().default("").catch(""),
  status: z.string().default("all").catch("all"),
});

export const Route = createFileRoute("/p/$projectId/validation")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: async ({ params }) => {
    const [workspace, components, specs] = await Promise.all([
      service.validation.workspace(params.projectId),
      service.components.list(params.projectId),
      service.designSystem.specs(params.projectId),
    ]);
    return {
      rules: workspace.rules,
      components,
      collection: buildCollection(specs),
    };
  },
  head: () => ({
    meta: [
      { title: "Validation — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "Completeness of component state definitions, design-system element specs, and active contract rules.",
      },
      { property: "og:title", content: "Validation — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "Completeness of component state definitions, design-system element specs, and active contract rules.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ValidationWorkspace,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="Validation workspace could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

function ValidationWorkspace() {
  const { projectId } = Route.useParams();
  const { rules, components, collection } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });

  const rows = components.map((component) => ({
    component,
    summary: summarizeCoverage(component),
  }));

  const attentionCount = rows.filter((r) => r.summary.verdict === "attention").length;
  const incompleteCount = rows.filter((r) => r.summary.verdict === "incomplete").length;
  const completeCount = rows.filter((r) => r.summary.verdict === "complete").length;

  const filtered = rows.filter((r) => {
    if (search.status === "all") return true;
    return r.summary.verdict === search.status;
  });

  const selected =
    filtered.find((r) => r.component.id === search.component) ??
    rows.find((r) => r.component.id === search.component) ??
    filtered[0];

  return (
    <>
      <PageHeader
        index="04"
        section="Validation"
        title="Validation"
        lede="Completeness of individual component contracts, state definitions, style specs and active rules. An unknown or missing state is never treated as a pass."
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">{attentionCount + incompleteCount}</Mono>{" "}
              <Label>components with gaps</Label>
            </span>
            <span>
              <Mono className="text-foreground">
                {collection.progress.unlocked}/{collection.progress.total}
              </Mono>{" "}
              <Label>element specs unlocked</Label>
            </span>
            <span>
              <Mono className="text-foreground">{rules.length}</Mono> <Label>rules</Label>
            </span>
          </p>
        }
      />

      <div className="grid gap-12 pt-8">
        <section aria-labelledby="component-completeness">
          <SectionHeading
            index="01"
            title="Component completeness"
            id="component-completeness"
            aside={
              <Link
                to="/p/$projectId/design-system"
                params={{ projectId }}
                className="label-caps text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Element collection ({collection.progress.percent}%)
              </Link>
            }
          />

          <div className="mt-4">
            <TextTabs
              label="Components by completeness"
              value={search.status}
              onChange={(status) => set({ status, component: "" })}
              options={[
                { value: "all", label: "All", count: rows.length },
                { value: "attention", label: "Needs attention", count: attentionCount },
                { value: "incomplete", label: "Incomplete", count: incompleteCount },
                { value: "complete", label: "Complete", count: completeCount },
              ]}
            />
          </div>

          {rows.length === 0 ? (
            <div className="pt-6">
              <EmptyNote title="No components registered">
                Register components to check their state definitions and contract completeness.
              </EmptyNote>
            </div>
          ) : filtered.length === 0 ? (
            <div className="pt-6">
              <EmptyNote title="No component matches this filter" />
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-x-6 gap-y-8 pt-6">
              <ul className="col-span-12 max-h-[24rem] divide-y overflow-y-auto border-y lg:col-span-4 lg:max-h-none xl:col-span-3">
                {filtered.map(({ component, summary }) => {
                  const active = component.id === selected?.component.id;
                  return (
                    <li key={component.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => set({ component: component.id })}
                        className={cn(
                          "grid w-full cursor-pointer gap-1 px-2.5 py-2.5 text-left -outline-offset-2",
                          active ? "bg-accent text-accent-foreground" : "hover:bg-paper",
                        )}
                      >
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate font-semibold">{component.name}</span>
                          <Mono className="text-muted-foreground">{component.id}</Mono>
                        </span>
                        <span className="flex items-center justify-between gap-3 text-xs">
                          <Status value={summary.verdict} />
                          <Mono className="text-muted-foreground">
                            {component.states.length} states
                          </Mono>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {selected ? (
                <div className="col-span-12 grid content-start gap-6 lg:col-span-8 xl:col-span-9">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-rule-strong pb-2">
                    <h3 className="heading text-2xl md:text-3xl">
                      <Link
                        to="/p/$projectId/components/$componentId"
                        params={{ projectId, componentId: selected.component.id }}
                        className="underline-offset-4 hover:underline"
                      >
                        {selected.component.name}
                      </Link>
                      <Mono className="ml-3 align-middle text-muted-foreground">
                        {selected.component.id} · {selected.component.version}
                      </Mono>
                    </h3>
                    <Status value={selected.summary.verdict} className="text-[13px] font-medium" />
                  </div>

                  <Facts
                    items={[
                      ["Lifecycle", <Status key="l" value={selected.component.lifecycle} />],
                      ["Category", selected.component.category],
                      [
                        "Required states",
                        <Mono key="s">
                          {selected.component.states.filter((s) => s.required).length} of{" "}
                          {selected.component.states.length}
                        </Mono>,
                      ],
                      ["Coverage gaps", coverageGapText(selected.summary)],
                      [
                        "Specimens",
                        <Mono key="sp">
                          {selected.component.states.filter((s) => Boolean(s.specimen)).length} of{" "}
                          {selected.component.states.length} states
                        </Mono>,
                      ],
                    ]}
                  />

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-rule-strong">
                          <th className="label-caps py-2 pr-3 font-medium text-muted-foreground">
                            State
                          </th>
                          <th className="label-caps px-2 py-2 font-medium text-muted-foreground">
                            Specimen
                          </th>
                          {COVERAGE_DIMENSIONS.map((dim) => (
                            <th
                              key={dim}
                              className="label-caps px-2 py-2 font-medium text-muted-foreground"
                            >
                              {titleCase(dim)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {selected.component.states.map((state) => (
                          <tr key={state.id} className="border-b align-middle">
                            <td className="py-2.5 pr-3">
                              <span className="font-medium">{state.name}</span>
                              {state.required ? (
                                <Mono className="ml-2 text-muted-foreground">required</Mono>
                              ) : null}
                            </td>
                            <td className="px-2 py-2.5">
                              <Status value={state.specimen ? "verified" : "missing"} />
                            </td>
                            {COVERAGE_DIMENSIONS.map((dim) => (
                              <td key={dim} className="px-2 py-2.5">
                                <Status value={state.coverage[dim].status} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <section aria-labelledby="validation-rules">
          <SectionHeading
            index="02"
            title="Contract rules"
            id="validation-rules"
            aside={<Mono className="text-muted-foreground">{rules.length} active</Mono>}
          />
          {rules.length === 0 ? (
            <div className="pt-6">
              <EmptyNote title="No validation rules defined" />
            </div>
          ) : (
            <div className="overflow-x-auto pt-4">
              <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-rule-strong">
                    {["Rule", "Severity", "Scope", "Description", "Remediation"].map((heading) => (
                      <th
                        key={heading}
                        className="label-caps px-2 py-2 font-medium text-muted-foreground first:pl-0"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id} className="border-b align-top">
                      <td className="py-3 pr-3">
                        <Mono className="font-medium">{rule.id}</Mono>
                        <Mono className="block text-muted-foreground">{rule.revision}</Mono>
                      </td>
                      <td className="px-2 py-3">
                        <Label>{rule.severity}</Label>
                      </td>
                      <td className="px-2 py-3 text-muted-foreground">{rule.scope}</td>
                      <td className="px-2 py-3">{rule.description}</td>
                      <td className="px-2 py-3 text-muted-foreground">{rule.remediation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
