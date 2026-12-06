import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { ARTIFACT_TYPE_LABEL } from "@/components/dle/artifact-meta";
import { Plate, SpecimenPlate } from "@/components/dle/media";
import { EmptyNote, Label, Mono, formatDate } from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { service } from "@/services";

export const Route = createFileRoute("/p/$projectId/decisions/$decisionId")({
  loader: async ({ params }) => {
    const inspection = await service.decisions.inspect(params.projectId, params.decisionId);
    if (!inspection) throw notFound();
    return inspection;
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.decision.id} ${loaderData.decision.title} — Design Decisions`
      : "Decision — Design Decisions";
    const description = loaderData?.decision.decision ?? "Design Decision Record.";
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
  component: DecisionDocument,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="The decision could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { projectId, decisionId } = Route.useParams();
  return (
    <div className="pt-10">
      <EmptyNote title="Decision not found">
        No decision with the identifier {decisionId} exists.{" "}
        <Link
          to="/p/$projectId/decisions"
          params={{ projectId }}
          className="underline underline-offset-4"
        >
          Back to decisions
        </Link>
      </EmptyNote>
    </div>
  );
}

/** One part of the record: margin label on the left, text on the right. */
function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-6 gap-y-2 border-t py-6 md:grid-cols-[9rem_minmax(0,1fr)]">
      <h2 className="label-caps pt-1 text-muted-foreground">{label}</h2>
      <div className="max-w-[68ch] text-[16px] leading-[1.65]">{children}</div>
    </section>
  );
}

function DecisionDocument() {
  const { projectId } = Route.useParams();
  const { decision, components, artifacts, principles } = Route.useLoaderData();
  const link = (id: string) => (
    <Link
      to="/p/$projectId/decisions/$decisionId"
      params={{ projectId, decisionId: id }}
      className="underline underline-offset-4"
    >
      <Mono>{id}</Mono>
    </Link>
  );

  return (
    <article className="grid grid-cols-12 gap-x-6 pt-8 md:pt-10">
      <header className="col-span-12 border-b border-rule-strong pb-6">
        <Link
          to="/p/$projectId/decisions"
          params={{ projectId }}
          className="label-caps flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Design Decisions
        </Link>
        <div className="mt-5 grid grid-cols-12 gap-x-6 gap-y-4">
          <p className="display col-span-12 text-[clamp(3.25rem,7vw,5.75rem)] tabular-nums md:col-span-3 xl:col-span-2">
            {decision.id.replace("DDR-", "")}
          </p>
          <div className="col-span-12 md:col-span-9 xl:col-span-10">
            <Mono className="text-muted-foreground">Design Decision Record {decision.id}</Mono>
            <h1 className="heading mt-1 max-w-4xl text-[clamp(1.75rem,4vw,3.25rem)] text-balance">
              {decision.title}
            </h1>
            <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
              <Status value={decision.status} className="font-medium" />
              <Mono>{formatDate(decision.date)}</Mono>
              <span className="text-muted-foreground">{decision.authors.join(", ")}</span>
              {decision.supersedes ? <span>Supersedes {link(decision.supersedes)}</span> : null}
              {decision.supersededBy ? (
                <span>Superseded by {link(decision.supersededBy)}</span>
              ) : null}
            </p>
          </div>
        </div>
      </header>

      <div className="col-span-12 lg:col-span-8">
        <Part label="Context">
          <p>{decision.context}</p>
        </Part>
        <Part label="Decision">
          <p className="heading text-[1.375rem] leading-snug">{decision.decision}</p>
        </Part>
        <Part label="Rationale">
          <p>{decision.rationale}</p>
        </Part>
        <Part label="Alternatives">
          <ul className="grid gap-4">
            {decision.alternatives.map((alt) => (
              <li key={alt.title}>
                <p className="font-semibold">{alt.title}</p>
                <p className="text-[15px] text-muted-foreground">{alt.outcome}</p>
              </li>
            ))}
          </ul>
        </Part>
        <Part label="Consequences">
          <ul className="grid gap-2">
            {decision.consequences.map((item) => (
              <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                <span className="mt-[0.7em] h-px w-4 bg-foreground" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </Part>
        <Part label="Revision history">
          <ol className="divide-y border-y text-[13px] leading-normal">
            {decision.history.map((entry) => (
              <li
                key={entry.revision}
                className="grid grid-cols-[3rem_6.5rem_minmax(0,1fr)] items-baseline gap-x-3 py-2"
              >
                <Mono className="font-medium">rev {entry.revision}</Mono>
                <Mono className="text-muted-foreground">{formatDate(entry.date)}</Mono>
                <span>
                  {entry.note} <span className="text-muted-foreground">— {entry.author}</span>
                </span>
              </li>
            ))}
          </ol>
        </Part>
      </div>

      <aside
        aria-label="What this decision influences"
        className="col-span-12 border-t pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-6"
      >
        <Label>Influences</Label>
        <h2 className="heading mt-1 text-xl">Artifacts</h2>
        {artifacts.length === 0 ? (
          <p className="mt-2 text-[13px] text-muted-foreground">No artifact is associated.</p>
        ) : null}
        <ul className="mt-3 grid grid-cols-2 gap-4">
          {artifacts.map((a) => (
            <li key={a.id}>
              <Link
                to="/p/$projectId/designs/$artifactId"
                params={{ projectId, artifactId: a.id }}
                className="group block"
              >
                <Plate
                  media={a.media}
                  label={a.name}
                  padding={8}
                  className="aspect-4/3 w-full group-hover:bg-border"
                />
                <span className="mt-1.5 block text-[13px] font-medium underline-offset-4 group-hover:underline">
                  {a.name}
                </span>
                <Mono className="text-muted-foreground">
                  {a.id} · {ARTIFACT_TYPE_LABEL[a.type]}
                </Mono>
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="heading mt-8 text-xl">Components</h2>
        {components.length === 0 ? (
          <p className="mt-2 text-[13px] text-muted-foreground">No component is associated.</p>
        ) : null}
        <ul className="mt-3 grid grid-cols-2 gap-4">
          {components.map((c) => (
            <li key={c.id}>
              <Link
                to="/p/$projectId/components/$componentId"
                params={{ projectId, componentId: c.id }}
                className="group block"
              >
                <SpecimenPlate
                  media={c.specimen}
                  label={c.name}
                  padding={6}
                  className="aspect-9/5 w-full group-hover:bg-border"
                />
                <span className="mt-1.5 block text-[13px] font-medium underline-offset-4 group-hover:underline">
                  {c.name}
                </span>
                <Mono className="text-muted-foreground">{c.id}</Mono>
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="heading mt-8 text-xl">Principles</h2>
        <ul className="mt-2 divide-y border-y text-[13px]">
          {principles.length === 0 ? (
            <li className="py-2 text-muted-foreground">No principle is associated.</li>
          ) : null}
          {principles.map((p) => (
            <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-2">
              <Mono>{p.id}</Mono>
              <Link
                to="/p/$projectId/foundations"
                params={{ projectId }}
                hash="principles"
                className="underline-offset-4 hover:underline"
              >
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </article>
  );
}
