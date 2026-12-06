import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { z } from "zod";
import {
  EmptyNote,
  FilterSelect,
  Label,
  Mono,
  PageHeader,
  Segmented,
  formatDate,
  titleCase,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { PROPOSAL_TYPES } from "@/domain/types";
import { service } from "@/services";

const searchSchema = z.object({
  status: z.string().default("all").catch("all"),
  type: z.string().default("all").catch("all"),
});

export const Route = createFileRoute("/p/$projectId/proposals/")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: ({ params }) => service.proposals.list(params.projectId),
  head: () => ({
    meta: [
      { title: "Proposals — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "Change proposals to the design contract: new components, states, variants, tokens, rules and decisions, awaiting review.",
      },
      { property: "og:title", content: "Proposals — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "Change proposals to the design contract: new components, states, variants, tokens, rules and decisions, awaiting review.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProposalIndex,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="Proposals could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

/** States the protection rule wherever contracts can be changed. */
function ProtectionNotice() {
  return (
    <p className="flex items-start gap-2.5 border border-foreground/40 px-3 py-2.5 text-[13px]">
      <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="font-semibold">Approved contracts are protected.</span> People and
        implementation agents cannot overwrite them. A contract changes only when a reviewer
        approves a proposal; every decision is kept on record.
      </span>
    </p>
  );
}

function ProposalIndex() {
  const { projectId } = Route.useParams();
  const proposals = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });
  const shown = proposals
    .filter(
      (p) =>
        (search.status === "all" || p.status === search.status) &&
        (search.type === "all" || p.type === search.type),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const count = (status: string) => proposals.filter((p) => p.status === status).length;

  return (
    <>
      <PageHeader
        index="06"
        section="Proposals"
        title="Proposals"
        lede="How the design system changes. Each proposal carries its motivation, a structured diff and the evidence behind it."
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            {(["open", "approved", "rejected"] as const).map((s) => (
              <span key={s}>
                <Mono className="text-foreground">{count(s)}</Mono> <Label>{s}</Label>
              </span>
            ))}
          </p>
        }
      />
      <div className="pt-4">
        <ProtectionNotice />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b py-3">
        <Segmented
          label="Status"
          value={search.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            { value: "open", label: "Open" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
        <FilterSelect
          label="Type"
          value={search.type}
          onChange={(type) => set({ type })}
          options={[
            { value: "all", label: "All" },
            ...PROPOSAL_TYPES.map((t) => ({ value: t as string, label: titleCase(t) })),
          ]}
        />
      </div>
      {proposals.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No proposals yet">
            Proposals are opened by people from this interface and by agents through the MCP tool
            create_change_proposal.
          </EmptyNote>
        </div>
      ) : shown.length === 0 ? (
        <div className="pt-8">
          <EmptyNote title="No proposal matches these filters" />
        </div>
      ) : (
        <ol className="divide-y border-b">
          {shown.map((p) => (
            <li key={p.id}>
              <Link
                to="/p/$projectId/proposals/$proposalId"
                params={{ projectId, proposalId: p.id }}
                className="group grid grid-cols-12 items-baseline gap-x-6 gap-y-1 py-4 -outline-offset-2 hover:bg-paper"
              >
                <span className="col-span-4 md:col-span-2">
                  <Mono className="font-medium">{p.id}</Mono>
                  <Label className="block">{titleCase(p.type)}</Label>
                </span>
                <span className="col-span-12 row-start-2 md:col-span-6 md:row-start-auto">
                  <span
                    className={`heading block text-xl underline-offset-4 group-hover:underline md:text-2xl ${p.status === "open" ? "" : "text-muted-foreground"}`}
                  >
                    {p.title}
                  </span>
                  <span className="mt-1 line-clamp-2 block max-w-2xl text-[13px] text-muted-foreground">
                    {p.motivation}
                  </span>
                </span>
                <span className="col-span-4 md:col-span-2">
                  <Status value={p.status} />
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {titleCase(p.compatibility.level)}
                  </span>
                </span>
                <span className="col-span-4 text-right md:col-span-2">
                  <Mono>{formatDate(p.createdAt)}</Mono>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.author.name} ({p.author.kind})
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
