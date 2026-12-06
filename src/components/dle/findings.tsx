import type { ReactNode } from "react";
import { DemoMark, Label, Mono } from "@/components/dle/primitives";
import { Status, StatusGlyph } from "@/components/dle/status";
import { countFindings } from "@/domain/rules";
import type { FindingResult, Provenance, ValidationFinding, ValidationRule } from "@/domain/types";
import { cn } from "@/lib/utils";

export const RESULT_ORDER: FindingResult[] = ["failed", "unknown", "passed", "not-applicable"];

/** Four counts as plain numerals. Unknown is listed on its own and never folded into passed. */
export function FindingSummary({
  findings,
  provenance,
}: {
  findings: ValidationFinding[];
  provenance: Provenance;
}) {
  const counts = countFindings(findings);
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
      {RESULT_ORDER.map((result) => (
        <div key={result}>
          <p className="heading text-3xl tabular-nums">{counts[result]}</p>
          <Status value={result} />
        </div>
      ))}
      {provenance === "demonstration" ? <DemoMark className="mb-0.5" /> : null}
    </div>
  );
}

/**
 * Compact findings list. A finding is located on the artifact only when the validator
 * reported a region; otherwise the row says so and nothing is highlighted.
 */
export function FindingList({
  findings,
  rules,
  componentNames,
  activeId,
  onSelect,
  annotationNumbers,
  action,
}: {
  findings: ValidationFinding[];
  rules: ValidationRule[];
  componentNames: Map<string, string>;
  activeId?: string | undefined;
  onSelect: (id: string) => void;
  /** Number shown on the artifact for findings that have a region. */
  annotationNumbers: Map<string, number>;
  action?: (finding: ValidationFinding) => ReactNode;
}) {
  const ordered = [...findings].sort(
    (a, b) => RESULT_ORDER.indexOf(a.result) - RESULT_ORDER.indexOf(b.result),
  );
  return (
    <ul className="divide-y border-y">
      {ordered.map((finding) => {
        const open = finding.id === activeId;
        const rule = rules.find((r) => r.id === finding.ruleId);
        const number = annotationNumbers.get(finding.id);
        return (
          <li key={finding.id} className={cn(open && "bg-paper")}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onSelect(open ? "" : finding.id)}
              className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2.5 px-2 py-2 text-left -outline-offset-2 hover:bg-paper"
            >
              <StatusGlyph value={finding.result} className="translate-y-px" />
              <span className="min-w-0">
                <Mono className="block truncate">{finding.ruleId}</Mono>
                <span
                  className={cn(
                    "block text-[13px]",
                    finding.result === "passed" || finding.result === "not-applicable"
                      ? "text-muted-foreground"
                      : "",
                  )}
                >
                  {finding.message}
                </span>
              </span>
              <span className="flex items-center gap-2">
                {number !== undefined ? (
                  <span className="bg-vermilion px-1 font-mono text-[10px] leading-4 text-background">
                    {number}
                  </span>
                ) : null}
                <Label>{finding.result === "not-applicable" ? "N/A" : finding.result}</Label>
              </span>
            </button>
            {open ? (
              <div className="grid gap-3 px-2 pb-4 pl-[1.625rem] text-[13px]">
                {finding.expected || finding.actual ? (
                  <dl className="grid grid-cols-2 gap-x-4 border-y py-2">
                    <div>
                      <dt>
                        <Label>Expected</Label>
                      </dt>
                      <dd>
                        <Mono>{finding.expected ?? "—"}</Mono>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Label>Actual</Label>
                      </dt>
                      <dd>
                        <Mono className={finding.result === "failed" ? "text-vermilion-ink" : ""}>
                          {finding.actual ?? "—"}
                        </Mono>
                      </dd>
                    </div>
                  </dl>
                ) : null}
                {finding.target ? (
                  <p>
                    <Label>Target</Label> <Mono>{finding.target}</Mono>
                  </p>
                ) : null}
                <p>
                  <Label>Location</Label>{" "}
                  {finding.region ? (
                    <Mono>
                      x {finding.region.x} · y {finding.region.y} · {finding.region.width} ×{" "}
                      {finding.region.height}
                    </Mono>
                  ) : (
                    <span className="text-muted-foreground">
                      No geometry reported. Nothing is highlighted on the artifact.
                    </span>
                  )}
                </p>
                {finding.componentIds.length ? (
                  <p>
                    <Label>Affected components</Label>{" "}
                    {finding.componentIds.map((id) => componentNames.get(id) ?? id).join(", ")}
                  </p>
                ) : null}
                {finding.result === "failed" || finding.result === "unknown" ? (
                  <p>
                    <Label>Remediation</Label> {finding.remediation ?? rule?.remediation ?? "—"}
                  </p>
                ) : null}
                {rule ? (
                  <p className="text-muted-foreground">
                    <Label>Rule</Label> {rule.description}{" "}
                    <Mono>
                      rev {rule.revision} · {rule.severity}
                    </Mono>
                  </p>
                ) : null}
                {action?.(finding)}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
