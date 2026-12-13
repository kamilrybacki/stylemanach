import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  CodeBlock,
  EmptyNote,
  Facts,
  Label,
  Mono,
  PageHeader,
  SectionHeading,
} from "@/components/dle/primitives";
import { CatalogPreview, StreamValidator } from "@/components/dle/a2ui-panels";
import { Status } from "@/components/dle/status";
import { Button } from "@/components/ui/button";
import type { TransferOperation } from "@/domain/types";
import { cn } from "@/lib/utils";
import { service } from "@/services";

export const Route = createFileRoute("/p/$projectId/integrations")({
  loader: async ({ params }) => {
    const [workspace, catalog, components] = await Promise.all([
      service.integrations.workspace(params.projectId),
      service.a2ui.exportCatalog(params.projectId),
      service.components.list(params.projectId),
    ]);
    return {
      ...workspace,
      catalog,
      componentNames: new Map(components.map((c) => [c.id, c.name] as const)),
    };
  },
  head: () => ({
    meta: [
      { title: "Integrations — Design Lifecycle Engine" },
      {
        name: "description",
        content:
          "API and MCP configuration, available tools with their schemas, import and export, and the status of every integration.",
      },
      { property: "og:title", content: "Integrations — Design Lifecycle Engine" },
      {
        property: "og:description",
        content:
          "API and MCP configuration, available tools with their schemas, import and export, and the status of every integration.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntegrationsPage,
  errorComponent: ({ error }) => (
    <div className="pt-10">
      <EmptyNote title="Integrations could not be loaded">
        {error instanceof Error ? error.message : "Unknown error"}
      </EmptyNote>
    </div>
  ),
  notFoundComponent: () => <EmptyNote title="Not found" />,
});

function IntegrationsPage() {
  const { projectId } = Route.useParams();
  const { api, mcp, agentConfig, integrations, operations, catalog, componentNames } =
    Route.useLoaderData();
  const provenance = api.connection === "connected" ? "production" : "demonstration";
  const [toolName, setToolName] = useState(mcp.tools[0]?.name ?? "");
  const tool = mcp.tools.find((t) => t.name === toolName);

  const runExport = async (operation: TransferOperation) => {
    try {
      const file = await service.integrations.export(projectId, operation.id);
      const url = URL.createObjectURL(new Blob([file.content], { type: file.mime }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast(`Exported ${file.filename}`);
    } catch (cause) {
      toast("Export failed", {
        description: cause instanceof Error ? cause.message : "Unknown error",
      });
    }
  };

  return (
    <>
      <PageHeader
        index="06"
        section="Integrations"
        title="Integrations"
        lede="The service is consumed through MCP and an HTTP API. This page documents both and shows which integrations exist today."
        meta={
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <Mono className="text-foreground">
                {integrations.filter((i) => i.status === "implemented").length}
              </Mono>{" "}
              <Label>implemented</Label>
            </span>
            <span>
              <Mono className="text-foreground">
                {integrations.filter((i) => i.status === "planned").length}
              </Mono>{" "}
              <Label>planned</Label>
            </span>
          </p>
        }
      />

      <div className="grid grid-cols-1 gap-14 pt-8">
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <section aria-labelledby="api" className="col-span-12 min-w-0 lg:col-span-6">
            <SectionHeading
              index="01"
              title="API endpoint"
              id="api"
              aside={<Status value={api.connection} />}
            />
            <Facts
              className="mt-4"
              items={[
                ["Base URL", <Mono key="u">{api.baseUrl}</Mono>],
                ["Version", <Mono key="v">{api.version}</Mono>],
                ["Authentication", api.auth],
                ["Project", <Mono key="p">{projectId}</Mono>],
              ]}
            />
            <CodeBlock
              className="mt-4"
              label="Request"
              code={`curl ${api.baseUrl}/projects/${projectId}/contract \\\n  -H "Authorization: Bearer $DLE_TOKEN"`}
            />
            {api.connection !== "connected" ? (
              <p className="mt-3 text-[13px] text-muted-foreground">
                This interface is running on the demonstration adapter and is not connected to a
                service.
              </p>
            ) : null}
          </section>
          <section aria-labelledby="mcp" className="col-span-12 min-w-0 lg:col-span-6">
            <SectionHeading
              index="02"
              title="MCP server"
              id="mcp"
              aside={<Status value={mcp.connection} />}
            />
            <Facts
              className="mt-4"
              items={[
                ["Endpoint", <Mono key="u">{mcp.endpoint}</Mono>],
                ["Transport", mcp.transport],
                ["Tools", <Mono key="t">{mcp.tools.length}</Mono>],
              ]}
            />
            <CodeBlock
              className="mt-4"
              label="Example agent configuration"
              code={JSON.stringify(agentConfig, null, 2)}
            />
          </section>
        </div>

        <section aria-labelledby="tools">
          <SectionHeading
            index="03"
            title="MCP tools"
            id="tools"
            aside={<Mono className="text-muted-foreground">{mcp.tools.length} available</Mono>}
          />
          <div className="mt-4 grid grid-cols-12 gap-x-6 gap-y-6">
            <ul className="col-span-12 divide-y border-y lg:col-span-4" aria-label="Tools">
              {mcp.tools.map((t) => (
                <li key={t.name}>
                  <button
                    type="button"
                    aria-pressed={t.name === toolName}
                    onClick={() => setToolName(t.name)}
                    className={cn(
                      "block w-full cursor-pointer px-2 py-2.5 text-left -outline-offset-2",
                      t.name === toolName ? "bg-accent text-accent-foreground" : "hover:bg-paper",
                    )}
                  >
                    <Mono className="font-medium">{t.name}</Mono>
                    <span
                      className={cn(
                        "mt-0.5 block text-xs",
                        t.name === toolName ? "opacity-80" : "text-muted-foreground",
                      )}
                    >
                      {t.description}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {tool ? (
              <div className="col-span-12 grid min-w-0 grid-cols-1 content-start gap-4 lg:col-span-8 xl:grid-cols-2">
                <CodeBlock
                  label={`${tool.name} · input schema`}
                  code={JSON.stringify(tool.inputSchema, null, 2)}
                  maxHeight="24rem"
                />
                <CodeBlock
                  label={`${tool.name} · output schema`}
                  code={JSON.stringify(tool.outputSchema, null, 2)}
                  maxHeight="24rem"
                />
              </div>
            ) : null}
          </div>
        </section>

        <section aria-labelledby="transfer">
          <SectionHeading index="04" title="Import and export" id="transfer" />
          <ul className="mt-4 divide-y border-y">
            {operations.map((operation) => (
              <li
                key={operation.id}
                className="grid grid-cols-12 items-center gap-x-6 gap-y-1 py-3 text-[13px]"
              >
                <span className="col-span-12 md:col-span-3">
                  <Label>{operation.direction}</Label>
                  <span className="block font-semibold">{operation.label}</span>
                </span>
                <Mono className="col-span-12 text-muted-foreground md:col-span-2">
                  {operation.format}
                </Mono>
                <span className="col-span-12 md:col-span-5">
                  {operation.description}
                  {operation.unavailableReason ? (
                    <span className="block text-muted-foreground">
                      {operation.unavailableReason}
                    </span>
                  ) : null}
                </span>
                <span className="col-span-12 md:col-span-2 md:justify-self-end">
                  {operation.available && operation.direction === "export" ? (
                    <Button size="sm" variant="outline" onClick={() => void runExport(operation)}>
                      <Download /> Export
                    </Button>
                  ) : (
                    <Status value="not-available" />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="capabilities">
          <SectionHeading index="05" title="Integration status" id="capabilities" />
          <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
            {integrations.map((integration) => (
              <li
                key={integration.id}
                className={cn(
                  "border-t pt-3",
                  integration.status === "implemented"
                    ? "border-rule-strong"
                    : "border-dashed border-foreground/40",
                )}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h3
                    className={cn(
                      "heading text-2xl",
                      integration.status === "planned" && "text-muted-foreground",
                    )}
                  >
                    {integration.name}
                  </h3>
                  <Status value={integration.status} />
                </div>
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  {integration.description}
                </p>
                <p className="mt-2">
                  <Status value={integration.connection} />
                </p>
                <ul className="mt-2 divide-y border-y text-xs">
                  {integration.capabilities.map((capability) => (
                    <li
                      key={capability.name}
                      className="flex items-baseline justify-between gap-3 py-1.5"
                    >
                      <span>{capability.name}</span>
                      <Status value={capability.status} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="a2ui-catalog">
          <SectionHeading
            index="06"
            title="A2UI catalog"
            id="a2ui-catalog"
            aside={<Mono className="text-muted-foreground">v1.0</Mono>}
          />
          <p className="mt-3 max-w-2xl text-[13px] text-muted-foreground">
            The project&apos;s approved components, exported as an A2UI v1.0 catalog an agent can
            render against.
          </p>
          <CatalogPreview projectId={projectId} initial={catalog} componentNames={componentNames} />
        </section>

        <section aria-labelledby="a2ui-validate">
          <SectionHeading index="07" title="Validate an A2UI stream" id="a2ui-validate" />
          <StreamValidator
            projectId={projectId}
            catalogId={catalog.catalog.catalogId ?? catalog.catalog.$id}
            componentNames={componentNames}
            provenance={provenance}
          />
        </section>
      </div>
    </>
  );
}
