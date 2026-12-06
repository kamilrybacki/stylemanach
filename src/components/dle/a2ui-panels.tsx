import { useMemo, useState } from "react";
import { CodeBlock, EmptyNote, Label, Mono, fieldClass } from "@/components/dle/primitives";
import { FindingList, FindingSummary } from "@/components/dle/findings";
import { Button } from "@/components/ui/button";
import { catalogPath } from "@/domain/a2ui/endpoint";
import { parseMessageStream } from "@/domain/a2ui/parse-stream";
import { A2UI_VERSION } from "@/domain/a2ui/schemas";
import type { CatalogResult } from "@/domain/a2ui/catalog";
import type { ValidationReport } from "@/domain/a2ui/validate";
import type { Id, Provenance } from "@/domain/types";
import { service } from "@/services";

const NO_RULES: never[] = [];
const NO_NUMBERS = new Map<string, number>();

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : "Unknown error";
}

/** Shows the A2UI catalog built from the project's approved components, and what was left out. */
export function CatalogPreview({
  projectId,
  initial,
  componentNames,
}: {
  projectId: Id;
  initial: CatalogResult;
  componentNames: Map<string, string>;
}) {
  const [includeExperimental, setIncludeExperimental] = useState(false);
  const [result, setResult] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState("");

  const toggle = async (next: boolean) => {
    setIncludeExperimental(next);
    try {
      setResult(await service.a2ui.exportCatalog(projectId, { includeExperimental: next }));
      setError(null);
      setActiveId("");
    } catch (cause) {
      setIncludeExperimental(!next);
      setError(errorMessage(cause));
    }
  };

  const json = useMemo(() => JSON.stringify(result.catalog, null, 2), [result]);
  const catalogId = result.catalog.catalogId ?? result.catalog.$id;

  return (
    <div className="mt-4 grid grid-cols-12 gap-x-6 gap-y-6">
      <div className="col-span-12 min-w-0 lg:col-span-5">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <p>
            <Mono className="text-foreground">{result.exported.length}</Mono>{" "}
            <Label>exported</Label>
          </p>
          <p>
            <Mono className="text-foreground">{result.findings.length}</Mono>{" "}
            <Label>findings</Label>
          </p>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={includeExperimental}
              onChange={(e) => void toggle(e.target.checked)}
            />
            Include experimental
          </label>
        </div>
        {catalogId ? (
          <p className="mt-2 break-all text-xs text-muted-foreground">
            <Label>Catalog id</Label> <Mono>{catalogId}</Mono>
          </p>
        ) : null}
        <p className="mt-2 break-all text-xs text-muted-foreground">
          <Label>Endpoint</Label>{" "}
          <a
            className="underline underline-offset-2"
            href={catalogPath(projectId, includeExperimental)}
          >
            <Mono>{catalogPath(projectId, includeExperimental)}</Mono>
          </a>
        </p>
        {error ? (
          <p role="alert" className="mt-2 text-[13px] text-vermilion-ink">
            Export failed: {error}
          </p>
        ) : null}
        <p className="mt-4 text-[13px] text-muted-foreground">
          Only approved components are exported. Everything left out is listed below with the
          reason.
        </p>
        <div className="mt-2">
          {result.findings.length === 0 ? (
            <EmptyNote title="Nothing was left out" />
          ) : (
            <FindingList
              findings={[...result.findings]}
              rules={NO_RULES}
              componentNames={componentNames}
              activeId={activeId}
              onSelect={setActiveId}
              annotationNumbers={NO_NUMBERS}
            />
          )}
        </div>
      </div>
      <div className="col-span-12 min-w-0 lg:col-span-7">
        <CodeBlock label="A2UI v1.0 catalog" code={json} maxHeight="36rem" />
      </div>
    </div>
  );
}

/** A stream prefix: a surface was created but its components have not arrived yet. */
const SAMPLE = `[
  { "version": "${A2UI_VERSION}", "createSurface": { "surfaceId": "s1", "catalogId": "CATALOG_ID" } }
]`;

/** Validates a pasted A2UI message stream against the project's exported catalog. */
export function StreamValidator({
  projectId,
  catalogId,
  componentNames,
  provenance,
}: {
  projectId: Id;
  catalogId: string | undefined;
  componentNames: Map<string, string>;
  provenance: Provenance;
}) {
  const [text, setText] = useState("");
  const [complete, setComplete] = useState(true);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [checked, setChecked] = useState({ count: 0, complete: true });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState("");

  const run = async () => {
    const parsed = parseMessageStream(text);
    setActiveId("");
    if (!parsed.ok) {
      setReport(null);
      setError(parsed.error);
      return;
    }
    setBusy(true);
    try {
      const next = await service.a2ui.validateMessages(projectId, parsed.messages, { complete });
      setChecked({ count: parsed.messages.length, complete });
      setReport(next);
      setError(null);
    } catch (cause) {
      setReport(null);
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const fillSample = () => {
    setText(SAMPLE.replace("CATALOG_ID", catalogId ?? "<catalog id>"));
    setComplete(false);
    setReport(null);
    setError(null);
  };

  return (
    <div className="mt-4 grid grid-cols-12 gap-x-6 gap-y-6">
      <div className="col-span-12 min-w-0 lg:col-span-6">
        <label className="block">
          <span className="label-caps text-muted-foreground">A2UI message stream</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className={`${fieldClass} mt-1 h-72 py-2 font-mono text-xs`}
            placeholder="A JSON array of messages, one message, or one message per line"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button size="sm" disabled={busy} onClick={() => void run()}>
            Validate
          </Button>
          <Button size="sm" variant="outline" onClick={fillSample}>
            Insert sample
          </Button>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={!complete}
              onChange={(e) => setComplete(!e.target.checked)}
            />
            Stream is unfinished
          </label>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          An unfinished stream may still have dangling references and no root yet; those are not
          reported as failures.
        </p>
      </div>
      <div className="col-span-12 min-w-0 lg:col-span-6" aria-live="polite">
        {error ? (
          <p role="alert" className="text-[13px] text-vermilion-ink">
            {error}
          </p>
        ) : report ? (
          <>
            <p className="mb-3 text-[13px]">
              <Label>Verdict</Label>{" "}
              <span className="font-semibold">{report.valid ? "Valid" : "Not valid"}</span>
              <span className="text-muted-foreground">
                {" "}
                · {checked.count} {checked.count === 1 ? "message" : "messages"} checked
                {checked.complete ? "" : ", stream unfinished"}
              </span>
              {!report.valid ? (
                <span className="text-muted-foreground">
                  {" "}
                  · a stream is valid only when nothing failed and nothing is unknown
                </span>
              ) : null}
            </p>
            <FindingSummary findings={[...report.findings]} provenance={provenance} />
            <div className="mt-4">
              <FindingList
                findings={[...report.findings]}
                rules={NO_RULES}
                componentNames={componentNames}
                activeId={activeId}
                onSelect={setActiveId}
                annotationNumbers={NO_NUMBERS}
              />
            </div>
          </>
        ) : (
          <EmptyNote title="No result yet">
            Paste a stream and validate it. The result is checked against the catalog above.
          </EmptyNote>
        )}
      </div>
    </div>
  );
}
