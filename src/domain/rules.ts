import {
  COVERAGE_DIMENSIONS,
  type ComponentContract,
  type CoverageStatus,
  type FindingResult,
  type ValidationFinding,
  type ValidationStatus,
} from "./types";

export type FindingCounts = Record<FindingResult, number>;

export function countFindings(findings: ValidationFinding[]): FindingCounts {
  const counts: FindingCounts = { passed: 0, failed: 0, unknown: 0, "not-applicable": 0 };
  for (const finding of findings) counts[finding.result] += 1;
  return counts;
}

/**
 * Roll-up of a validation run. A run passes only when at least one rule passed and
 * nothing failed or stayed unknown: an unknown result is never reported as success.
 */
export function summarizeFindings(findings: ValidationFinding[]): ValidationStatus {
  const counts = countFindings(findings);
  if (counts.failed > 0) return "failed";
  if (counts.unknown > 0) return "unknown";
  if (counts.passed > 0) return "passed";
  return "not-run";
}

export type CoverageCounts = Record<CoverageStatus, number>;
export type CoverageVerdict = "complete" | "incomplete" | "attention" | "no-states";

export interface CoverageSummary {
  verdict: CoverageVerdict;
  counts: CoverageCounts;
  /** Cells of required states, the denominator the verdict is based on. */
  requiredCells: number;
  requiredStates: number;
  statesWithoutSpecimen: number;
}

/**
 * Coverage derived from recorded cells only. No percentages are estimated:
 * a component is complete only when every cell of every required state is verified or not applicable.
 */
export function summarizeCoverage(component: ComponentContract): CoverageSummary {
  const counts: CoverageCounts = {
    missing: 0,
    declared: 0,
    verified: 0,
    invalid: 0,
    stale: 0,
    "not-applicable": 0,
  };
  const required = component.states.filter((state) => state.required);
  for (const state of required) {
    for (const dimension of COVERAGE_DIMENSIONS) counts[state.coverage[dimension].status] += 1;
  }
  let verdict: CoverageVerdict = "complete";
  if (required.length === 0) verdict = "no-states";
  else if (counts.invalid > 0 || counts.stale > 0) verdict = "attention";
  else if (counts.missing > 0 || counts.declared > 0) verdict = "incomplete";
  return {
    verdict,
    counts,
    requiredCells: required.length * COVERAGE_DIMENSIONS.length,
    requiredStates: required.length,
    statesWithoutSpecimen: component.states.filter((state) => !state.specimen).length,
  };
}
