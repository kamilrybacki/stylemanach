import { EvidenceList } from "@/components/dle/evidence";
import { Label, Mono } from "@/components/dle/primitives";
import { Status, StatusGlyph, statusLabel } from "@/components/dle/status";
import type { CoverageSummary } from "@/domain/rules";
import {
  COVERAGE_DIMENSIONS,
  type ArtifactEvidence,
  type ComponentContract,
  type CoverageDimension,
  type CoverageStatus,
} from "@/domain/types";
import { cn } from "@/lib/utils";

const GAP_ORDER: CoverageStatus[] = ["invalid", "stale", "missing", "declared"];

/** Counts of cells that are not verified, straight from the recorded cells. */
export function coverageGapText(summary: CoverageSummary): string {
  const parts = GAP_ORDER.filter((status) => summary.counts[status] > 0).map(
    (status) => `${summary.counts[status]} ${statusLabel(status).toLowerCase()}`,
  );
  if (summary.verdict === "no-states") return "No required states declared";
  return parts.length
    ? parts.join(" · ")
    : `${summary.counts.verified} of ${summary.requiredCells} cells verified`;
}

export interface CellKey {
  stateId: string;
  dimension: CoverageDimension;
}

/** Engineering coverage matrix: one row per state, one inspectable cell per dimension. */
export function CoverageMatrix({
  component,
  selected,
  onSelect,
}: {
  component: ComponentContract;
  selected: CellKey | null;
  onSelect: (cell: CellKey) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-rule-strong">
            <th scope="col" className="label-caps py-2 pr-3 font-medium text-muted-foreground">
              State
            </th>
            {COVERAGE_DIMENSIONS.map((dimension) => (
              <th
                key={dimension}
                scope="col"
                className="label-caps border-l px-3 py-2 font-medium text-muted-foreground"
              >
                {dimension}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {component.states.map((state) => (
            <tr key={state.id} className="border-b">
              <th scope="row" className="py-0 pr-3 font-medium">
                {state.name}
                {state.required ? null : <Label className="ml-2">Optional</Label>}
              </th>
              {COVERAGE_DIMENSIONS.map((dimension) => {
                const cell = state.coverage[dimension];
                const active = selected?.stateId === state.id && selected.dimension === dimension;
                return (
                  <td key={dimension} className="border-l p-0">
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`${state.name}, ${dimension}: ${statusLabel(cell.status)}. Inspect.`}
                      onClick={() => onSelect({ stateId: state.id, dimension })}
                      className={cn(
                        "flex h-9 w-full cursor-pointer items-center gap-2 px-3 -outline-offset-2",
                        active ? "bg-accent text-accent-foreground" : "hover:bg-paper",
                        !active &&
                          (cell.status === "verified" || cell.status === "not-applicable") &&
                          "text-muted-foreground",
                      )}
                    >
                      <StatusGlyph value={cell.status} />
                      {statusLabel(cell.status)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What stands behind one coverage cell: its evidence, what is missing, or why it does not count. */
export function CoverageCellInspector({
  component,
  cellKey,
  evidence,
}: {
  component: ComponentContract;
  cellKey: CellKey | null;
  evidence: ArtifactEvidence[];
}) {
  const state = component.states.find((s) => s.id === cellKey?.stateId);
  if (!cellKey || !state) {
    return (
      <p className="border border-dashed border-foreground/40 p-4 text-[13px] text-muted-foreground">
        Select a cell to see the evidence behind it, what is missing, or why it was invalidated.
      </p>
    );
  }
  const cell = state.coverage[cellKey.dimension];
  const records = evidence.filter((e) => cell.evidenceIds.includes(e.id));
  return (
    <div className="border border-rule-strong bg-paper p-4">
      <Label>
        {state.name} · {cellKey.dimension}
      </Label>
      <p className="mt-1 flex items-center gap-2">
        <Status value={cell.status} className="text-base font-semibold" />
      </p>
      <Mono className="mt-1 block text-muted-foreground">{state.id}</Mono>
      {cell.reason ? (
        <div className="mt-4">
          <Label>Reason</Label>
          <p className="mt-1 text-[13px]">{cell.reason}</p>
        </div>
      ) : null}
      {cell.missing?.length ? (
        <div className="mt-4">
          <Label>Missing requirements</Label>
          <ul className="mt-1 text-[13px]">
            {cell.missing.map((item) => (
              <li key={item} className="flex gap-2.5 py-0.5">
                <span
                  className="mt-1.5 size-2 shrink-0 border border-foreground"
                  aria-hidden="true"
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-4">
        <Label>Evidence</Label>
        <div className="mt-1">
          <EvidenceList
            evidence={records}
            emptyText={
              cell.status === "not-applicable"
                ? "No evidence is expected for this cell."
                : "No evidence is registered for this cell."
            }
          />
        </div>
      </div>
    </div>
  );
}
