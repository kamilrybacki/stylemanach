import { Link, createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EvidenceList } from "@/components/dle/evidence";
import { Plate, SpecimenPlate } from "@/components/dle/media";
import {
  CodeBlock,
  EmptyNote,
  Facts,
  Label,
  Mono,
  SectionHeading,
  fieldClass,
  formatDateTime,
  titleCase,
} from "@/components/dle/primitives";
import { useProjectContext } from "@/components/dle/project";
import { Status } from "@/components/dle/status";
import { Button } from "@/components/ui/button";
import type { DiffEntry, JsonValue } from "@/domain/types";
import { cn } from "@/lib/utils";
import { service } from "@/services";

export const Route = createFileRoute("/p/$projectId/proposals/$proposalId")({
  loader: async ({ params }) => {
    const inspection = await service.proposals.inspect(params.projectId, params.proposalId);
    if (!inspection) throw notFound();
    return inspection;
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.proposal.id} ${loaderData.proposal.title} — Proposals`
      : "Proposal — Proposals";
    const description = loaderData?.proposal.motivation ?? "Change proposal review.";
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
  component: ProposalReview,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="The proposal could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { projectId, proposalId } = Route.useParams();
  return (
    <div className="pt-10">
      <EmptyNote title="Proposal not found">
        No proposal with the identifier {proposalId} exists.{" "}
        <Link
          to="/p/$projectId/proposals"
          params={{ projectId }}
          className="underline underline-offset-4"
        >
          Back to proposals
        </Link>
      </EmptyNote>
    </div>
  );
}

const json = (value: JsonValue | undefined) =>
  value === undefined ? "" : typeof value === "string" ? value : JSON.stringify(value);
const OP: Record<DiffEntry["op"], { mark: string; label: string; className: string }> = {
  add: { mark: "+", label: "Added", className: "text-cobalt" },
  remove: { mark: "−", label: "Removed", className: "text-vermilion-ink" },
  change: { mark: "~", label: "Changed", className: "text-mustard-ink" },
};

function ProposalReview() {
  const { projectId } = Route.useParams();
  const { proposal, sourceArtifact, components, evidence } = Route.useLoaderData();
  const { session } = useProjectContext();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decide = async (decision: "approved" | "rejected") => {
    if (decision === "rejected" && !note.trim()) {
      setError("State the reason for rejecting. It is kept on record.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await service.proposals.review(projectId, proposal.id, { decision, note });
      await router.invalidate();
      toast(`${updated.id} ${decision}`, {
        description:
          decision === "approved"
            ? "The change is part of the next contract revision."
            : "The approved contract is unchanged.",
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The decision could not be recorded.");
    } finally {
      setBusy(false);
    }
  };

  const showSpecimens =
    proposal.existingSpecimen !== undefined || proposal.proposedSpecimen !== undefined;

  return (
    <div className="pt-8 md:pt-10">
      <header className="border-b border-rule-strong pb-6">
        <Link
          to="/p/$projectId/proposals"
          params={{ projectId }}
          className="label-caps flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Proposals
        </Link>
        <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Mono className="bg-foreground px-1.5 text-background">{proposal.id}</Mono>
          <Label>{titleCase(proposal.type)}</Label>
          <Status value={proposal.status} className="font-medium" />
        </p>
        <h1 className="display mt-3 max-w-5xl text-[clamp(2rem,5.5vw,4.5rem)] text-balance">
          {proposal.title}
        </h1>
      </header>

      <div className="grid grid-cols-12 gap-x-6 gap-y-10 pt-8">
        <div className="col-span-12 grid min-w-0 grid-cols-1 content-start gap-12 lg:col-span-8">
          <section>
            <Label>Motivation</Label>
            <p className="mt-2 max-w-[68ch] text-[17px] leading-relaxed">{proposal.motivation}</p>
          </section>

          {showSpecimens ? (
            <section aria-labelledby="specimens">
              <SectionHeading title="Visual comparison" id="specimens" />
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <figure>
                  <SpecimenPlate
                    media={proposal.existingSpecimen}
                    label="Existing specimen"
                    emptyLabel="Nothing exists yet"
                    className="aspect-9/5 w-full"
                  />
                  <figcaption className="mt-2">
                    <Label>Existing</Label>
                  </figcaption>
                </figure>
                <figure>
                  <SpecimenPlate
                    media={proposal.proposedSpecimen}
                    label="Proposed specimen"
                    emptyLabel="No proposed specimen"
                    className="aspect-9/5 w-full"
                  />
                  <figcaption className="mt-2">
                    <Label>Proposed</Label>
                  </figcaption>
                </figure>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="diff">
            <SectionHeading
              title="Structured diff"
              id="diff"
              aside={
                <Mono className="text-muted-foreground">
                  {proposal.diff.length} change{proposal.diff.length === 1 ? "" : "s"}
                </Mono>
              }
            />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-rule-strong">
                    {["", "Path", "Before", "After"].map((h, i) => (
                      <th
                        key={i}
                        scope="col"
                        className="label-caps py-2 pr-3 font-sans font-medium text-muted-foreground"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {proposal.diff.map((entry) => (
                    <tr key={`${entry.op}${entry.path}`} className="border-b align-baseline">
                      <td
                        className={cn(
                          "w-6 py-2 pr-2 text-sm font-semibold",
                          OP[entry.op].className,
                        )}
                      >
                        <span aria-hidden="true">{OP[entry.op].mark}</span>
                        <span className="sr-only">{OP[entry.op].label}</span>
                      </td>
                      <td className="py-2 pr-4">{entry.path}</td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {entry.before === undefined ? (
                          "—"
                        ) : (
                          <span className={entry.op === "remove" ? "line-through" : ""}>
                            {json(entry.before)}
                          </span>
                        )}
                      </td>
                      <td className="py-2">
                        {entry.after === undefined ? "—" : json(entry.after)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="contracts">
            <SectionHeading title="Contract" id="contracts" />
            <div className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-2">
              {proposal.existingContract === null ? (
                <div className="hatch flex min-h-32 items-end border border-dashed border-foreground/40 p-3">
                  <span className="label-caps bg-background px-1">No existing contract</span>
                </div>
              ) : (
                <CodeBlock
                  label="Existing contract · protected"
                  code={JSON.stringify(proposal.existingContract, null, 2)}
                  maxHeight="22rem"
                />
              )}
              <CodeBlock
                label={`Proposed · targets ${proposal.targetContractRevision}`}
                code={JSON.stringify(proposal.proposedContract, null, 2)}
                maxHeight="22rem"
              />
            </div>
          </section>

          <section aria-labelledby="compatibility">
            <SectionHeading
              title="Compatibility"
              id="compatibility"
              aside={
                <Label
                  className={
                    proposal.compatibility.level === "breaking" ? "text-vermilion-ink" : ""
                  }
                >
                  {titleCase(proposal.compatibility.level)}
                </Label>
              }
            />
            <ul className="mt-4 divide-y border-y text-[14px]">
              {proposal.compatibility.notes.map((item) => (
                <li key={item} className="py-2.5">
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="evidence">
            <SectionHeading
              title="Evidence"
              id="evidence"
              aside={<Mono className="text-muted-foreground">{evidence.length}</Mono>}
            />
            <div className="mt-4">
              <EvidenceList
                evidence={evidence}
                emptyText="No evidence is attached to this proposal."
              />
            </div>
          </section>
        </div>

        <aside
          aria-label="Review"
          className="col-span-12 grid min-w-0 grid-cols-1 content-start gap-8 lg:col-span-4"
        >
          <section className="border border-rule-strong bg-paper p-4">
            <Label>Review status</Label>
            <p className="mt-1">
              <Status value={proposal.status} className="text-lg font-semibold" />
            </p>
            {proposal.review ? (
              <div className="mt-3 border-t pt-3 text-[13px]">
                <p>{proposal.review.note || "No note."}</p>
                <Mono className="mt-2 block text-muted-foreground">
                  {proposal.review.reviewer} · {formatDateTime(proposal.review.decidedAt)}
                </Mono>
                <p className="mt-3 flex items-start gap-2 text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  This decision is on record and cannot be changed. A new proposal is needed to
                  revisit it.
                </p>
              </div>
            ) : session.canReview ? (
              <div className="mt-3 grid gap-3 border-t pt-3">
                <label className="block">
                  <span className="label-caps text-muted-foreground">Review note</span>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className={`${fieldClass} mt-1 h-24 py-2`}
                    placeholder="Required when rejecting"
                    maxLength={600}
                  />
                </label>
                {error ? (
                  <p role="alert" className="text-[13px] text-vermilion-ink">
                    {error}
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" disabled={busy} onClick={() => void decide("rejected")}>
                    Reject
                  </Button>
                  <Button disabled={busy} onClick={() => void decide("approved")}>
                    Approve
                  </Button>
                </div>
                <p className="flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Reviewing as {session.user.name}. Approval is the only way this change reaches the
                  protected contract.
                </p>
              </div>
            ) : (
              <p className="mt-3 border-t pt-3 text-[13px] text-muted-foreground">
                Awaiting a reviewer. You are not authorised to decide proposals.
              </p>
            )}
          </section>

          <Facts
            items={[
              ["Proposed by", `${proposal.author.name} (${proposal.author.kind})`],
              ["Opened", <Mono key="o">{formatDateTime(proposal.createdAt)}</Mono>],
              ["Targets contract", <Mono key="t">{proposal.targetContractRevision}</Mono>],
              [
                "Source finding",
                proposal.sourceFindingId ? <Mono key="f">{proposal.sourceFindingId}</Mono> : "—",
              ],
            ]}
          />

          <section>
            <Label>Source design artifact</Label>
            {sourceArtifact ? (
              <Link
                to="/p/$projectId/designs/$artifactId"
                params={{ projectId, artifactId: sourceArtifact.id }}
                search={
                  proposal.sourceFindingId
                    ? { tab: "validation", finding: proposal.sourceFindingId }
                    : {}
                }
                className="group mt-2 block"
              >
                <Plate
                  media={sourceArtifact.media}
                  label={sourceArtifact.name}
                  padding={10}
                  className="aspect-4/3 w-full group-hover:bg-border"
                />
                <span className="mt-1.5 block font-medium underline-offset-4 group-hover:underline">
                  {sourceArtifact.name}
                </span>
                <Mono className="text-muted-foreground">
                  {sourceArtifact.id} · r{sourceArtifact.revisionNumber}
                </Mono>
              </Link>
            ) : (
              <p className="mt-2 border-y py-2 text-[13px] text-muted-foreground">
                Not raised from an artifact.
              </p>
            )}
          </section>

          <section>
            <Label>Affected components</Label>
            <ul className="mt-2 divide-y border-y text-[13px]">
              {components.length === 0 ? (
                <li className="py-2 text-muted-foreground">No registered component is affected.</li>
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
          </section>
        </aside>
      </div>
    </div>
  );
}
