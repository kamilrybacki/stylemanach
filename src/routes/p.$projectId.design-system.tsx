import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { CollectionMeter, SetTile, SlotCard } from "@/components/dle/collection";
import {
  EmptyNote,
  FilterSelect,
  Label,
  Mono,
  PageHeader,
  SearchField,
  Segmented,
} from "@/components/dle/primitives";
import { GROUP_LABELS, buildCollection, type SetGroup } from "@/design-system/collection";
import { service } from "@/services";

const GROUPS = Object.keys(GROUP_LABELS) as [SetGroup, ...SetGroup[]];
const groupSchema = z.enum(["all", ...GROUPS]);

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  status: z.enum(["all", "locked", "sketched", "unlocked"]).default("all").catch("all"),
  group: groupSchema.default("all").catch("all"),
});

const TITLE = "Design System Collection — Design Lifecycle Engine";
const DESCRIPTION =
  "Every HTML element and input type a design can use, shown as unlocked, sketched or locked, with the next designs to fill in.";

export const Route = createFileRoute("/p/$projectId/design-system")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: async ({ params }) => buildCollection(await service.designSystem.specs(params.projectId)),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DesignSystemCollection,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="The collection could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

function DesignSystemCollection() {
  const collection = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const q = search.q.trim().toLowerCase();
  const shown = collection.slots.filter((slot) => {
    if (search.status !== "all" && slot.status !== search.status) return false;
    if (search.group !== "all" && slot.group !== search.group) return false;
    if (q && !`${slot.name} ${slot.purpose}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const { progress } = collection;

  return (
    <>
      <PageHeader
        index="08"
        section="Design system"
        title="Collection"
        lede="Every element and input type a design can use. What the interface builds is unlocked; the rest unlocks once its look, tokens and states are defined."
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">{progress.locked + progress.sketched}</Mono>{" "}
              <Label>still to unlock</Label>
            </span>
          </p>
        }
      />
      <CollectionMeter collection={collection} />
      <section aria-label="Sets" className="border-b py-5">
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4">
          {collection.sets.map((s) => (
            <li key={s.group}>
              <SetTile
                set={s}
                selected={search.group === s.group}
                onSelect={() => set({ group: search.group === s.group ? "all" : s.group })}
              />
            </li>
          ))}
        </ul>
      </section>
      <p className="border-b py-3 text-[13px] text-muted-foreground">
        Fill in locked elements with the MCP tools <Mono>list_design_gaps</Mono>,{" "}
        <Mono>get_style_guide</Mono> and <Mono>define_design_element</Mono>.
      </p>
      <div className="flex flex-wrap items-center gap-2 border-b py-3">
        <SearchField
          label="Search elements"
          placeholder="Search element or purpose"
          value={search.q}
          onChange={(value) => set({ q: value })}
        />
        <FilterSelect
          label="Set"
          value={search.group}
          onChange={(group) => set({ group: groupSchema.catch("all").parse(group) })}
          options={[
            { value: "all", label: "All" },
            ...GROUPS.map((g) => ({ value: g, label: GROUP_LABELS[g] })),
          ]}
        />
        <Segmented
          label="Status"
          value={search.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            { value: "locked", label: "Locked" },
            { value: "sketched", label: "Sketched" },
            { value: "unlocked", label: "Unlocked" },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No elements match">
            Clear a filter to see the rest of the collection.
          </EmptyNote>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 pt-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((slot) => (
            <li key={slot.id}>
              <SlotCard slot={slot} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
