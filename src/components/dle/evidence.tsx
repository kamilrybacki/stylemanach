import { DemoMark, EmptyNote, Label, Mono, formatDate } from "@/components/dle/primitives";
import { Status } from "@/components/dle/status";
import type { ArtifactEvidence } from "@/domain/types";

/** Registered evidence records with their locator, status and the contract revision they were captured against. */
export function EvidenceList({
  evidence,
  emptyText = "No evidence has been registered.",
}: {
  evidence: ArtifactEvidence[];
  emptyText?: string;
}) {
  if (evidence.length === 0)
    return <p className="border-y py-3 text-[13px] text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="divide-y border-y">
      {evidence.map((record) => (
        <li key={record.id} className="grid gap-1 py-2.5 text-[13px]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{record.title}</span>
            <span className="flex items-center gap-2">
              <Status value={record.status} />
              {record.provenance === "demonstration" ? <DemoMark /> : null}
            </span>
          </div>
          <Mono className="break-all text-muted-foreground">{record.ref}</Mono>
          <p className="flex flex-wrap gap-x-3 text-muted-foreground">
            <Mono>{record.id}</Mono>
            <Label>{record.kind}</Label>
            <Mono>
              {formatDate(record.capturedAt)} · {record.contractRevision}
            </Mono>
          </p>
          {record.note ? <p className="text-muted-foreground">{record.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export { EmptyNote };
