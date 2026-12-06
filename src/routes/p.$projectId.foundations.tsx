import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { z } from "zod";
import { SpecimenPlate } from "@/components/dle/media";
import {
  CodeBlock,
  EmptyNote,
  Label,
  Mono,
  PageHeader,
  SectionHeading,
  Segmented,
} from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import { toDesignMd, toDtcg, tokenValueText } from "@/domain/token-formats";
import type {
  DesignPrinciple,
  DesignToken,
  TokenFamily,
  ValidationRule,
  VerificationType,
} from "@/domain/types";
import { cn } from "@/lib/utils";
import { service } from "@/services";

const searchSchema = z.object({
  view: z.string().default("visual").catch("visual"),
  rule: z.string().default("").catch(""),
});

export const Route = createFileRoute("/p/$projectId/foundations")({
  validateSearch: searchSchema,
  // Keeps URLs short: values equal to the defaults are not written to the address.
  search: { middlewares: [stripSearchParams(searchSchema.parse({}))] },
  loader: ({ params }) => service.foundations.get(params.projectId),
  head: () => ({
    meta: [
      { title: "Foundations — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "Brand identity, design tokens, principles and the executable rules that verify them.",
      },
      { property: "og:title", content: "Foundations — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "Brand identity, design tokens, principles and the executable rules that verify them.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FoundationsPage,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="Foundations could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

const SECTIONS = [
  ["brand", "Brand identity"],
  ["color", "Color palette"],
  ["typography", "Typography"],
  ["spacing", "Spacing"],
  ["geometry", "Geometry"],
  ["elevation", "Elevation"],
  ["iconography", "Iconography"],
  ["layout", "Layout conventions"],
  ["principles", "Design principles"],
  ["rules", "Executable rules"],
  ["document", "DESIGN.md"],
] as const;

const VERIFICATION: { type: VerificationType; title: string; note: string }[] = [
  {
    type: "deterministic",
    title: "Deterministically verifiable",
    note: "Checked by executable rules on every structured artifact.",
  },
  {
    type: "human-review",
    title: "Human-reviewed",
    note: "Judged by a reviewer. No rule can decide these.",
  },
  {
    type: "advisory",
    title: "Advisory guidance",
    note: "Direction for people and agents. Not verified.",
  },
];

type View = "visual" | "json" | "dtcg";

/** A token family: its visual presentation, or the same tokens as structured JSON or DTCG. */
function TokenFamilySection({
  index,
  id,
  title,
  tokens,
  view,
  children,
  intro,
}: {
  index: string;
  id: string;
  title: string;
  tokens: DesignToken[];
  view: View;
  children: ReactNode;
  intro?: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <SectionHeading
        index={index}
        title={title}
        id={id}
        aside={
          <Mono className="text-muted-foreground">
            {tokens.length} token{tokens.length === 1 ? "" : "s"}
          </Mono>
        }
      />
      {intro}
      <div className="mt-5">
        {tokens.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">No tokens are defined in this family.</p>
        ) : view === "visual" ? (
          children
        ) : (
          <CodeBlock
            label={view === "dtcg" ? "DTCG" : "Tokens · JSON"}
            code={JSON.stringify(
              view === "dtcg"
                ? toDtcg(tokens)
                : tokens.map(({ id: tokenId, family, value, description }) => ({
                    id: tokenId,
                    family,
                    value,
                    description,
                  })),
              null,
              2,
            )}
          />
        )}
      </div>
    </section>
  );
}

function TokenCaption({ token }: { token: DesignToken }) {
  return (
    <div className="mt-2">
      <Mono className="block font-medium">{token.id}</Mono>
      <Mono className="block text-muted-foreground">{tokenValueText(token)}</Mono>
      <p className="mt-1 text-xs text-muted-foreground">{token.description}</p>
    </div>
  );
}

function PrincipleEntry({
  principle,
  decisions,
  projectId,
  onRule,
}: {
  principle: DesignPrinciple;
  decisions: Map<string, string>;
  projectId: string;
  onRule: (id: string) => void;
}) {
  return (
    <li className="grid grid-cols-12 gap-x-6 gap-y-3 py-6">
      <div className="col-span-12 lg:col-span-5">
        <Mono className="text-muted-foreground">{principle.id}</Mono>
        <h4 className="heading mt-1 text-2xl md:text-[1.75rem]">{principle.title}</h4>
      </div>
      <div className="col-span-12 lg:col-span-7">
        <p className="text-[15px] leading-relaxed">{principle.description}</p>
        <dl className="mt-4 grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt>
              <Label>Rationale</Label>
            </dt>
            <dd className="mt-0.5 text-muted-foreground">{principle.rationale}</dd>
          </div>
          <div>
            <dt>
              <Label>Scope</Label>
            </dt>
            <dd className="mt-0.5">{principle.scope}</dd>
          </div>
          <div>
            <dt>
              <Label>Verification</Label>
            </dt>
            <dd className="mt-0.5">
              {VERIFICATION.find((v) => v.type === principle.verification)?.title}
            </dd>
          </div>
          <div>
            <dt>
              <Label>Associated rules</Label>
            </dt>
            <dd className="mt-0.5 grid justify-items-start gap-0.5">
              {principle.ruleIds.length === 0 ? (
                <span className="text-muted-foreground">None</span>
              ) : null}
              {principle.ruleIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onRule(id)}
                  className="mono-meta cursor-pointer underline underline-offset-4"
                >
                  {id}
                </button>
              ))}
            </dd>
          </div>
          <div>
            <dt>
              <Label>Related decisions</Label>
            </dt>
            <dd className="mt-0.5 grid gap-0.5">
              {principle.decisionIds.length === 0 ? (
                <span className="text-muted-foreground">None</span>
              ) : null}
              {principle.decisionIds.map((id) => (
                <Link
                  key={id}
                  to="/p/$projectId/decisions/$decisionId"
                  params={{ projectId, decisionId: id }}
                  className="underline-offset-4 hover:underline"
                >
                  <Mono>{id}</Mono> {decisions.get(id)}
                </Link>
              ))}
            </dd>
          </div>
        </dl>
      </div>
    </li>
  );
}

function RuleInspector({
  rules,
  selected,
  principles,
  onSelect,
}: {
  rules: ValidationRule[];
  selected: ValidationRule | undefined;
  principles: DesignPrinciple[];
  onSelect: (id: string) => void;
}) {
  const principle = principles.find((p) => p.id === selected?.principleId);
  const row = (term: string, value: ReactNode) => (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 border-b border-ink-panel-border py-2">
      <dt className="label-caps text-ink-panel-muted">{term}</dt>
      <dd className="min-w-0 wrap-break-word">{value}</dd>
    </div>
  );
  return (
    <div className="grid border border-ink-panel-border bg-ink-panel font-mono text-xs text-ink-panel-foreground lg:grid-cols-[20rem_minmax(0,1fr)]">
      <ul className="border-b border-ink-panel-border lg:border-b-0 lg:border-r" aria-label="Rules">
        {rules.map((rule) => (
          <li key={rule.id}>
            <button
              type="button"
              aria-pressed={rule.id === selected?.id}
              onClick={() => onSelect(rule.id)}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between gap-3 border-b border-ink-panel-border px-3 py-2 text-left -outline-offset-2",
                rule.id === selected?.id
                  ? "bg-ink-panel-foreground text-ink-panel"
                  : "hover:bg-ink-panel-border",
              )}
            >
              <span className="truncate">{rule.id}</span>
              <span className="uppercase opacity-70">{rule.severity}</span>
            </button>
          </li>
        ))}
      </ul>
      {selected ? (
        <dl className="px-4 pb-4 pt-2 leading-relaxed">
          {row("Rule", selected.id)}
          {row(
            "Description",
            <span className="font-sans text-[13px]">{selected.description}</span>,
          )}
          {row("Severity", selected.severity)}
          {row("Scope", <span className="font-sans text-[13px]">{selected.scope}</span>)}
          {row(
            "Parameters",
            <pre className="overflow-x-auto whitespace-pre">
              {JSON.stringify(selected.parameters, null, 2)}
            </pre>,
          )}
          {row("Requires input", selected.requiredCapabilities.join(", "))}
          {row("Principle", principle ? `${principle.id} ${principle.title}` : "—")}
          {row(
            "Remediation",
            <span className="font-sans text-[13px]">{selected.remediation}</span>,
          )}
          {row("Revision", selected.revision)}
        </dl>
      ) : (
        <p className="p-4 text-ink-panel-muted">Select a rule.</p>
      )}
    </div>
  );
}

function FoundationsPage() {
  const { projectId } = Route.useParams();
  const { brand, tokens, principles, rules, decisions } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  const view: View = search.view === "json" || search.view === "dtcg" ? search.view : "visual";
  const family = (name: TokenFamily) => tokens.filter((t) => t.family === name);
  const selectedRule = rules.find((r) => r.id === search.rule) ?? rules[0];
  const decisionTitles = new Map(decisions.map((d) => [d.id, d.title]));
  const colorGroups = [...new Set(family("color").map((t) => t.id.split(".")[1] ?? "other"))];
  const showRule = (id: string) => {
    set({ rule: id });
    document.getElementById("rules")?.scrollIntoView();
  };

  return (
    <>
      <PageHeader
        index="03"
        section="Foundations"
        title={brand ? `${brand.name} foundations` : "Foundations"}
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">{tokens.length}</Mono> <Label>tokens</Label>
            </span>
            <span>
              <Mono className="text-foreground">{principles.length}</Mono> <Label>principles</Label>
            </span>
            <span>
              <Mono className="text-foreground">{rules.length}</Mono>{" "}
              <Label>executable rules</Label>
            </span>
          </p>
        }
        actions={
          <Segmented
            label="Token representation"
            value={view}
            onChange={(value) => set({ view: value })}
            options={[
              { value: "visual", label: "Visual" },
              { value: "json", label: "JSON" },
              { value: "dtcg", label: "DTCG" },
            ]}
          />
        }
      />

      <div className="grid grid-cols-12 gap-x-6 pt-8">
        <nav aria-label="Foundations sections" className="col-span-12 mb-8 lg:col-span-2 lg:mb-0">
          <ol className="flex flex-wrap gap-x-5 gap-y-1 lg:sticky lg:top-28 lg:block lg:space-y-1.5">
            {SECTIONS.map(([id, label], i) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="group flex items-baseline gap-2 text-[13px] text-muted-foreground hover:text-foreground"
                >
                  <span className="font-mono text-[10px]">{String(i + 1).padStart(2, "0")}</span>
                  <span className="underline-offset-4 group-hover:underline">{label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="col-span-12 grid min-w-0 grid-cols-1 gap-16 lg:col-span-10">
          <section aria-labelledby="brand">
            <SectionHeading index="01" title="Brand identity" id="brand" />
            {brand ? (
              <>
                <div className="mt-6 grid grid-cols-12 gap-x-6 gap-y-6">
                  <p className="display col-span-12 text-[clamp(2rem,5vw,4.25rem)] text-balance xl:col-span-8">
                    {brand.statement}
                  </p>
                  <div className="col-span-12 xl:col-span-4">
                    <Label>Visual direction</Label>
                    <p className="mt-1.5 text-[15px] leading-relaxed">{brand.direction}</p>
                    <Label className="mt-5 block">Tone</Label>
                    <ul className="mt-1.5 flex flex-wrap gap-x-4">
                      {brand.tone.map((word) => (
                        <li key={word} className="heading text-xl">
                          {word}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <h3 className="label-caps mt-10 text-muted-foreground">Logos</h3>
                {brand.logos.length === 0 ? (
                  <p className="mt-2 text-[13px] text-muted-foreground">
                    No logos have been registered.
                  </p>
                ) : (
                  <ul className="mt-2 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
                    {brand.logos.map((logo) => (
                      <li key={logo.id}>
                        <SpecimenPlate
                          media={logo.media}
                          label={logo.label}
                          padding={0}
                          emptyLabel="No file registered"
                          className="aspect-9/5 w-full"
                        />
                        <p className="mt-2 font-medium">{logo.label}</p>
                        <Mono className="block text-muted-foreground">{logo.id}</Mono>
                        <p className="mt-1 text-xs text-muted-foreground">{logo.usage}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <h3 className="label-caps mt-10 text-muted-foreground">Geometric motifs</h3>
                {brand.motifs.length === 0 ? (
                  <p className="mt-2 text-[13px] text-muted-foreground">
                    No motifs have been registered.
                  </p>
                ) : (
                  <ul className="mt-2 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    {brand.motifs.map((motif) => (
                      <li key={motif.id}>
                        <SpecimenPlate
                          media={motif.media}
                          label={motif.label}
                          padding={0}
                          className="aspect-9/5 w-full"
                        />
                        <p className="mt-2 font-medium">{motif.label}</p>
                        <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
                          {motif.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <div className="mt-5">
                <EmptyNote title="No brand identity recorded" />
              </div>
            )}
          </section>

          <TokenFamilySection
            index="02"
            id="color"
            title="Color palette"
            tokens={family("color")}
            view={view}
          >
            <div className="grid gap-8">
              {colorGroups.map((group) => (
                <div key={group} className="grid grid-cols-12 gap-x-6 gap-y-3">
                  <h3 className="label-caps col-span-12 text-muted-foreground md:col-span-2">
                    {group}
                  </h3>
                  <ul className="col-span-12 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 md:col-span-10 xl:grid-cols-5">
                    {family("color")
                      .filter((t) => t.id.split(".")[1] === group)
                      .map((token) => (
                        <li key={token.id}>
                          <div
                            className="aspect-4/3 border border-foreground/15"
                            style={{ backgroundColor: String(token.value) }}
                          />
                          <TokenCaption token={token} />
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </TokenFamilySection>

          <TokenFamilySection
            index="03"
            id="typography"
            title="Typography"
            tokens={family("typography")}
            view={view}
          >
            <ul className="divide-y border-y">
              {family("typography").map((token) => {
                const v = typeof token.value === "string" ? null : token.value;
                const style: CSSProperties = v
                  ? {
                      fontFamily: `"${v.fontFamily}", sans-serif`,
                      fontSize: v.fontSize,
                      fontWeight: v.fontWeight,
                      lineHeight: v.lineHeight,
                      letterSpacing: v.letterSpacing,
                    }
                  : {};
                return (
                  <li
                    key={token.id}
                    className="grid grid-cols-12 items-baseline gap-x-6 gap-y-2 py-4"
                  >
                    <div className="col-span-12 md:col-span-4">
                      <Mono className="block font-medium">{token.id}</Mono>
                      <Mono className="block text-muted-foreground">
                        {tokenValueText(token)}
                        {v && v.letterSpacing !== "0" ? ` · ${v.letterSpacing}` : ""}
                      </Mono>
                      <p className="mt-1 text-xs text-muted-foreground">{token.description}</p>
                    </div>
                    <p className="col-span-12 min-w-0 truncate md:col-span-8" style={style}>
                      Discharge pressure 54.8 bar
                    </p>
                  </li>
                );
              })}
            </ul>
          </TokenFamilySection>

          <TokenFamilySection
            index="04"
            id="spacing"
            title="Spacing"
            tokens={family("spacing")}
            view={view}
          >
            <ul className="divide-y border-y">
              {family("spacing").map((token) => (
                <li
                  key={token.id}
                  className="grid grid-cols-[9rem_4rem_minmax(0,1fr)] items-center gap-x-4 py-2.5 md:grid-cols-[12rem_5rem_minmax(0,1fr)_minmax(0,1fr)]"
                >
                  <Mono className="font-medium">{token.id}</Mono>
                  <Mono className="text-muted-foreground">{String(token.value)}</Mono>
                  <span className="flex min-w-0 items-center gap-3 overflow-hidden">
                    <span
                      className="h-4 shrink-0 bg-cobalt"
                      style={{ width: String(token.value) }}
                    />
                    <span
                      className="shrink-0 border border-foreground/40"
                      style={{ width: String(token.value), height: String(token.value) }}
                    />
                  </span>
                  <span className="col-span-3 text-xs text-muted-foreground md:col-span-1">
                    {token.description}
                  </span>
                </li>
              ))}
            </ul>
          </TokenFamilySection>

          <TokenFamilySection
            index="05"
            id="geometry"
            title="Geometry"
            tokens={[...family("radius"), ...family("border")]}
            view={view}
            intro={
              brand?.geometry.length ? (
                <ul className="mt-5 grid gap-x-6 gap-y-4 md:grid-cols-3">
                  {brand.geometry.map((item) => (
                    <li key={item.title} className="border-t pt-2">
                      <p className="heading text-lg">{item.title}</p>
                      <p className="mt-1 text-[13px] text-muted-foreground">{item.description}</p>
                    </li>
                  ))}
                </ul>
              ) : null
            }
          >
            <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-5">
              {family("radius").map((token) => (
                <li key={token.id}>
                  <div className="flex aspect-4/3 items-center justify-center bg-plate">
                    <span
                      className="size-16 border-2 border-foreground"
                      style={{ borderRadius: String(token.value) }}
                    />
                  </div>
                  <TokenCaption token={token} />
                </li>
              ))}
              {family("border").map((token) => (
                <li key={token.id}>
                  <div className="flex aspect-4/3 items-center justify-center bg-plate">
                    <span className="h-10 w-24 bg-paper" style={{ border: String(token.value) }} />
                  </div>
                  <TokenCaption token={token} />
                </li>
              ))}
            </ul>
          </TokenFamilySection>

          <TokenFamilySection
            index="06"
            id="elevation"
            title="Elevation"
            tokens={family("elevation")}
            view={view}
          >
            <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-5">
              {family("elevation").map((token) => (
                <li key={token.id}>
                  <div className="flex aspect-4/3 items-center justify-center bg-plate">
                    <span
                      className="h-12 w-24 bg-paper"
                      style={{ boxShadow: String(token.value) }}
                    />
                  </div>
                  <TokenCaption token={token} />
                </li>
              ))}
            </ul>
          </TokenFamilySection>

          <section aria-labelledby="iconography">
            <SectionHeading index="07" title="Iconography" id="iconography" />
            {brand && (brand.iconography.rules.length > 0 || brand.iconography.media) ? (
              <div className="mt-5 grid grid-cols-12 gap-x-6 gap-y-6">
                <div className="col-span-12 md:col-span-6">
                  <SpecimenPlate
                    media={brand.iconography.media}
                    label="Icon specimens"
                    padding={0}
                    className="aspect-9/5 w-full"
                  />
                </div>
                <div className="col-span-12 md:col-span-6">
                  <p className="text-[15px] leading-relaxed">{brand.iconography.summary}</p>
                  <ul className="mt-4 divide-y border-y text-[13px]">
                    {brand.iconography.rules.map((rule) => (
                      <li key={rule} className="py-2">
                        {rule}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-[13px] text-muted-foreground">
                {brand?.iconography.summary ?? "Not defined yet."}
              </p>
            )}
          </section>

          <section aria-labelledby="layout">
            <SectionHeading index="08" title="Layout conventions" id="layout" />
            {brand?.layout.length ? (
              <ol className="mt-5 grid gap-x-6 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
                {brand.layout.map((item, i) => (
                  <li key={item.title} className="border-t pt-2">
                    <Mono className="text-muted-foreground">{String(i + 1).padStart(2, "0")}</Mono>
                    <p className="heading mt-1 text-xl">{item.title}</p>
                    <p className="mt-1 text-[13px] text-muted-foreground">{item.description}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-[13px] text-muted-foreground">
                No layout conventions have been recorded.
              </p>
            )}
          </section>

          <section aria-labelledby="principles">
            <SectionHeading
              index="09"
              title="Design principles"
              id="principles"
              aside={<Label>Guidance for people</Label>}
            />
            {principles.length === 0 ? (
              <p className="mt-4 text-[13px] text-muted-foreground">
                No principles have been recorded.
              </p>
            ) : null}
            {VERIFICATION.map((group) => {
              const items = principles.filter((p) => p.verification === group.type);
              if (items.length === 0) return null;
              return (
                <div key={group.type} className="mt-8">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-b pb-2">
                    <h3 className="heading text-lg">{group.title}</h3>
                    <p className="text-[13px] text-muted-foreground">{group.note}</p>
                  </div>
                  <ul className="divide-y">
                    {items.map((p) => (
                      <PrincipleEntry
                        key={p.id}
                        principle={p}
                        decisions={decisionTitles}
                        projectId={projectId}
                        onRule={showRule}
                      />
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>

          <section aria-labelledby="rules">
            <SectionHeading
              index="10"
              title="Executable rules"
              id="rules"
              aside={<Label>Logic for the validator</Label>}
            />
            <p className="mt-4 max-w-2xl text-[13px] text-muted-foreground">
              Rules are deterministic checks run by the service. They verify principles; they do not
              replace them. A rule reports <Status value="unknown" className="align-baseline" />{" "}
              when its required input is absent.
            </p>
            <div className="mt-4">
              {rules.length === 0 ? (
                <EmptyNote title="No executable rules yet">
                  Principles in this project are verified by review only.
                </EmptyNote>
              ) : (
                <RuleInspector
                  rules={rules}
                  selected={selectedRule}
                  principles={principles}
                  onSelect={(id) => set({ rule: id })}
                />
              )}
            </div>
          </section>

          <section aria-labelledby="document">
            <SectionHeading
              index="11"
              title="DESIGN.md"
              id="document"
              aside={<Label>Generated from the records above</Label>}
            />
            <CodeBlock
              className="mt-5"
              label="DESIGN.md"
              code={toDesignMd(brand, tokens, principles)}
              maxHeight="24rem"
            />
          </section>
        </div>
      </div>
    </>
  );
}
