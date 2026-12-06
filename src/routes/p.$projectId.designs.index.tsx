import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import {
  ARTIFACT_TYPE_LABEL,
  currentRevision,
  tileSize,
  type TileSize,
} from "@/components/dle/artifact-meta";
import { Plate } from "@/components/dle/media";
import {
  EmptyNote,
  FilterSelect,
  Label,
  Mono,
  PageHeader,
  SearchField,
  Segmented,
  formatDate,
} from "@/components/dle/primitives";
import { RegisterArtifactDialog } from "@/components/dle/register-artifact-dialog";
import { Status } from "@/components/dle/status";
import { Button } from "@/components/ui/button";
import type { DesignArtifact } from "@/domain/types";
import { cn } from "@/lib/utils";
import { service } from "@/services";

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  type: z.string().default("all").catch("all"),
  status: z.string().default("all").catch("all"),
  component: z.string().default("all").catch("all"),
  tag: z.string().default("all").catch("all"),
  contract: z.string().default("all").catch("all"),
  since: z.string().default("all").catch("all"),
  sort: z.string().default("updated").catch("updated"),
  group: z.string().default("none").catch("none"),
  view: z.string().default("gallery").catch("gallery"),
});

export const Route = createFileRoute("/p/$projectId/designs/")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: ({ params }) => service.artifacts.list(params.projectId),
  head: () => ({
    meta: [
      { title: "Design Archive — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "The project's saved wireframes, mockups, flows and specimens with their revisions and validation status.",
      },
      { property: "og:title", content: "Design Archive — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "The project's saved wireframes, mockups, flows and specimens with their revisions and validation status.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DesignArchive,
  errorComponent: ({ error }) => (
    <EmptyNote title="The archive could not be loaded">
      {error instanceof Error ? error.message : "Unknown error"}
    </EmptyNote>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

const SINCE_DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };
const STATUS_ORDER = ["failed", "unknown", "not-run", "passed"];

const TILE: Record<TileSize, string> = {
  lead: "sm:col-span-2 lg:col-span-8 lg:row-span-2",
  wide: "sm:col-span-2 lg:col-span-8",
  tall: "lg:col-span-4 lg:row-span-2",
  standard: "lg:col-span-4",
};

function ArtifactTile({
  artifact,
  names,
  projectId,
  eager,
}: {
  artifact: DesignArtifact;
  names: Map<string, string>;
  projectId: string;
  eager: boolean;
}) {
  const rev = currentRevision(artifact);
  const size = tileSize(artifact);
  const components = artifact.componentIds.map((id) => names.get(id) ?? id);
  return (
    <li className={cn("flex min-w-0 flex-col", TILE[size])}>
      <Link
        to="/p/$projectId/designs/$artifactId"
        params={{ projectId, artifactId: artifact.id }}
        className="group flex min-h-0 grow flex-col -outline-offset-2"
      >
        <Plate
          media={rev.media}
          label={`${artifact.name}, revision r${rev.number}`}
          eager={eager}
          padding={size === "lead" ? 28 : 18}
          className="aspect-4/3 w-full transition-[background-color] group-hover:bg-border lg:aspect-auto lg:min-h-0 lg:grow"
        />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-rule-strong pb-3 pt-2.5">
          <h3
            className={cn(
              "heading truncate underline-offset-4 group-hover:underline",
              size === "lead" ? "text-2xl md:text-3xl" : "text-lg",
            )}
          >
            {artifact.name}
          </h3>
          <Status value={rev.validationStatus} className="justify-self-end pt-1" />
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 text-muted-foreground">
            <Mono className="text-foreground">{artifact.id}</Mono>
            <Label>{ARTIFACT_TYPE_LABEL[artifact.type]}</Label>
            <Mono>r{rev.number}</Mono>
          </p>
          <Mono className="justify-self-end text-muted-foreground">
            {formatDate(artifact.updatedAt)} · {rev.contractRevision}
          </Mono>
          <p className="col-span-2 truncate text-xs text-muted-foreground">
            {components.length ? components.join(" · ") : "No associated components"}
          </p>
        </div>
      </Link>
    </li>
  );
}

function ArtifactTable({
  artifacts,
  names,
  projectId,
}: {
  artifacts: DesignArtifact[];
  names: Map<string, string>;
  projectId: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[920px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-rule-strong">
            {[
              "",
              "Artifact",
              "Identifier",
              "Type",
              "Rev.",
              "Validation",
              "Modified",
              "Contract",
              "Components",
            ].map((h, i) => (
              <th
                key={i}
                scope="col"
                className="label-caps px-2 py-2 font-medium text-muted-foreground first:pl-0"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {artifacts.map((artifact) => {
            const rev = currentRevision(artifact);
            return (
              <tr key={artifact.id} className="border-b align-middle hover:bg-paper">
                <td className="py-1.5 pr-2">
                  <Plate media={rev.media} label="" padding={3} className="h-10 w-16" />
                </td>
                <td className="px-2 font-semibold">
                  <Link
                    to="/p/$projectId/designs/$artifactId"
                    params={{ projectId, artifactId: artifact.id }}
                    className="underline-offset-4 hover:underline"
                  >
                    {artifact.name}
                  </Link>
                </td>
                <td className="px-2">
                  <Mono>{artifact.id}</Mono>
                </td>
                <td className="px-2">{ARTIFACT_TYPE_LABEL[artifact.type]}</td>
                <td className="px-2">
                  <Mono>r{rev.number}</Mono>
                </td>
                <td className="px-2">
                  <Status value={rev.validationStatus} />
                </td>
                <td className="px-2">
                  <Mono>{formatDate(artifact.updatedAt)}</Mono>
                </td>
                <td className="px-2">
                  <Mono>{rev.contractRevision}</Mono>
                </td>
                <td className="max-w-64 truncate px-2 text-muted-foreground">
                  {artifact.componentIds.map((id) => names.get(id) ?? id).join(", ") || "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DesignArchive() {
  const { projectId } = Route.useParams();
  const { artifacts, components } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [registerOpen, setRegisterOpen] = useState(false);
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const names = new Map(components.map((c) => [c.id, c.name]));
  const tags = [...new Set(artifacts.flatMap((a) => a.tags))].sort();
  const types = [...new Set(artifacts.map((a) => a.type))];
  const contracts = [...new Set(artifacts.map((a) => currentRevision(a).contractRevision))].sort(
    (a, b) => Number(b.slice(1)) - Number(a.slice(1)),
  );
  const usedComponents = components.filter((c) =>
    artifacts.some((a) => a.componentIds.includes(c.id)),
  );

  const q = search.q.trim().toLowerCase();
  const sinceDays = SINCE_DAYS[search.since];
  const cutoff = sinceDays ? Date.now() - sinceDays * 86_400_000 : 0;
  const filtered = artifacts.filter((a) => {
    const rev = currentRevision(a);
    if (q && !`${a.name} ${a.id} ${a.description} ${a.tags.join(" ")}`.toLowerCase().includes(q))
      return false;
    if (search.type !== "all" && a.type !== search.type) return false;
    if (search.status !== "all" && rev.validationStatus !== search.status) return false;
    if (search.component !== "all" && !a.componentIds.includes(search.component)) return false;
    if (search.tag !== "all" && !a.tags.includes(search.tag)) return false;
    if (search.contract !== "all" && rev.contractRevision !== search.contract) return false;
    if (cutoff && Date.parse(a.updatedAt) < cutoff) return false;
    return true;
  });
  const sorted = [...filtered].sort((a, b) => {
    if (search.sort === "name") return a.name.localeCompare(b.name);
    if (search.sort === "type") return a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
    if (search.sort === "status")
      return (
        STATUS_ORDER.indexOf(currentRevision(a).validationStatus) -
        STATUS_ORDER.indexOf(currentRevision(b).validationStatus)
      );
    if (search.sort === "id") return a.id.localeCompare(b.id);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  const groups: [string, DesignArtifact[]][] =
    search.group === "none"
      ? [["", sorted]]
      : [
          ...new Set(
            sorted.map((a) => (search.group === "type" ? ARTIFACT_TYPE_LABEL[a.type] : a.group)),
          ),
        ].map((key) => [
          key,
          sorted.filter(
            (a) => (search.group === "type" ? ARTIFACT_TYPE_LABEL[a.type] : a.group) === key,
          ),
        ]);

  const revisionCount = artifacts.reduce((n, a) => n + a.revisions.length, 0);
  const filtersActive =
    q !== "" ||
    [search.type, search.status, search.component, search.tag, search.contract, search.since].some(
      (v) => v !== "all",
    );
  const all = (label: string) => ({ value: "all", label });

  return (
    <>
      <PageHeader
        index="01"
        section="Designs"
        title="Design Archive"
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">{artifacts.length}</Mono> <Label>artifacts</Label>
            </span>
            <span>
              <Mono className="text-foreground">{revisionCount}</Mono> <Label>revisions</Label>
            </span>
            <span>
              <Mono className="text-foreground">
                {artifacts.filter((a) => currentRevision(a).validationStatus === "failed").length}
              </Mono>{" "}
              <Label>failing validation</Label>
            </span>
          </p>
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => setRegisterOpen(true)}>
            <Plus /> Register artifact
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b py-3">
        <SearchField
          label="Search artifacts"
          placeholder="Search name, identifier or tag"
          value={search.q}
          onChange={(value) => set({ q: value })}
        />
        <FilterSelect
          label="Type"
          value={search.type}
          onChange={(type) => set({ type })}
          options={[all("All"), ...types.map((t) => ({ value: t, label: ARTIFACT_TYPE_LABEL[t] }))]}
        />
        <FilterSelect
          label="Validation"
          value={search.status}
          onChange={(status) => set({ status })}
          options={[
            all("All"),
            { value: "passed", label: "Passed" },
            { value: "failed", label: "Failed" },
            { value: "unknown", label: "Unknown" },
            { value: "not-run", label: "Not validated" },
          ]}
        />
        <FilterSelect
          label="Component"
          value={search.component}
          onChange={(component) => set({ component })}
          options={[all("All"), ...usedComponents.map((c) => ({ value: c.id, label: c.name }))]}
        />
        <FilterSelect
          label="Tag"
          value={search.tag}
          onChange={(tag) => set({ tag })}
          options={[all("All"), ...tags.map((t) => ({ value: t, label: t }))]}
        />
        <FilterSelect
          label="Contract"
          value={search.contract}
          onChange={(contract) => set({ contract })}
          options={[all("All"), ...contracts.map((c) => ({ value: c, label: c }))]}
        />
        <FilterSelect
          label="Modified"
          value={search.since}
          onChange={(since) => set({ since })}
          options={[
            all("Any time"),
            { value: "7d", label: "Last 7 days" },
            { value: "30d", label: "Last 30 days" },
            { value: "90d", label: "Last 90 days" },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <FilterSelect
            label="Sort"
            value={search.sort}
            onChange={(sort) => set({ sort })}
            options={[
              { value: "updated", label: "Last modified" },
              { value: "name", label: "Name" },
              { value: "id", label: "Identifier" },
              { value: "type", label: "Type" },
              { value: "status", label: "Validation" },
            ]}
          />
          <FilterSelect
            label="Group"
            value={search.group}
            onChange={(group) => set({ group })}
            options={[
              { value: "none", label: "None" },
              { value: "area", label: "Product area" },
              { value: "type", label: "Type" },
            ]}
          />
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

      {filtersActive ? (
        <p className="flex items-center gap-3 pt-3 text-[13px] text-muted-foreground">
          <span>
            <Mono className="text-foreground">{sorted.length}</Mono> of {artifacts.length} artifacts
          </span>
          <button
            type="button"
            className="cursor-pointer underline underline-offset-4 hover:text-foreground"
            onClick={() =>
              set({
                q: "",
                type: "all",
                status: "all",
                component: "all",
                tag: "all",
                contract: "all",
                since: "all",
              })
            }
          >
            Clear filters
          </button>
        </p>
      ) : null}

      {artifacts.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No designs have been registered yet">
            The archive fills as people and agents register wireframes, mockups and specimens.
            Register the first one from here, or through the MCP tool register_artifact.
          </EmptyNote>
        </div>
      ) : sorted.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No artifact matches these filters" />
        </div>
      ) : (
        groups.map(([key, items], g) => (
          <section key={key || "all"} className="pt-6" aria-label={key || "Artifacts"}>
            {key ? (
              <div className="mb-4 flex items-baseline justify-between border-t border-rule-strong pt-2">
                <h2 className="heading text-2xl">{key}</h2>
                <Mono className="text-muted-foreground">{items.length}</Mono>
              </div>
            ) : null}
            {search.view === "list" ? (
              <ArtifactTable artifacts={items} names={names} projectId={projectId} />
            ) : (
              <ul className="grid grid-flow-dense grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:auto-rows-[23rem] lg:grid-cols-12">
                {items.map((artifact, i) => (
                  <ArtifactTile
                    key={artifact.id}
                    artifact={artifact}
                    names={names}
                    projectId={projectId}
                    eager={g === 0 && i < 3}
                  />
                ))}
              </ul>
            )}
          </section>
        ))
      )}

      <RegisterArtifactDialog
        projectId={projectId}
        open={registerOpen}
        onOpenChange={setRegisterOpen}
      />
    </>
  );
}
