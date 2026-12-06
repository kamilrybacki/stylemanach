import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CatalogPreview, StreamValidator } from "@/components/dle/a2ui-panels";
import { service } from "@/services";

const PROJECT = "halden-monitor";

afterEach(cleanup);

describe("StreamValidator", () => {
  const renderValidator = (catalogId: string | undefined = "https://example.test/catalog.json") =>
    render(
      <StreamValidator
        projectId={PROJECT}
        catalogId={catalogId}
        componentNames={new Map()}
        provenance="demonstration"
      />,
    );

  it("asks for input before anything is validated", () => {
    renderValidator();
    expect(screen.getByText("No result yet")).toBeInTheDocument();
  });

  it("validates the inserted sample as an unfinished stream", async () => {
    const { catalog } = await service.a2ui.exportCatalog(PROJECT);
    renderValidator(catalog.catalogId ?? catalog.$id);
    fireEvent.click(screen.getByRole("button", { name: "Insert sample" }));
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toContain(
      '"version": "1.0"',
    );
    expect(screen.getByRole("checkbox", { name: /unfinished/i })).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Validate" }));

    expect(await screen.findByText("Valid")).toBeInTheDocument();
    expect(screen.getByText(/1 message checked, stream unfinished/)).toBeInTheDocument();
  });

  it("reports the failing line for malformed input", async () => {
    renderValidator();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: '{"a":1}\n{oops' } });
    fireEvent.click(screen.getByRole("button", { name: "Validate" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Line 2 is not valid JSON.");
  });

  it("marks a stream that does not match the schema as not valid", async () => {
    renderValidator();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: '[{"version":"v1.0","createSurface":{"surfaceId":"s1","catalogId":"x"}}]' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Validate" }));
    expect(await screen.findByText("Not valid")).toBeInTheDocument();
  });
});

const exportedCount = () =>
  Number(screen.getByText("exported").parentElement?.firstElementChild?.textContent);

describe("CatalogPreview", () => {
  it("lists exported components and refetches with experimental ones included", async () => {
    const initial = await service.a2ui.exportCatalog(PROJECT);
    const withExperimental = await service.a2ui.exportCatalog(PROJECT, {
      includeExperimental: true,
    });
    render(<CatalogPreview projectId={PROJECT} initial={initial} componentNames={new Map()} />);
    expect(exportedCount()).toBe(initial.exported.length);

    fireEvent.click(screen.getByRole("checkbox", { name: /include experimental/i }));

    await waitFor(() => expect(exportedCount()).toBe(withExperimental.exported.length));
  });
  it("links to the endpoint an agent can fetch, following the experimental toggle", async () => {
    const initial = await service.a2ui.exportCatalog(PROJECT);
    render(<CatalogPreview projectId={PROJECT} initial={initial} componentNames={new Map()} />);
    const link = () => screen.getByRole("link", { name: /\/api\/p\// });
    expect(link()).toHaveAttribute("href", `/api/p/${PROJECT}/a2ui/catalog.json`);

    fireEvent.click(screen.getByRole("checkbox", { name: /include experimental/i }));

    await waitFor(() =>
      expect(link()).toHaveAttribute("href", `/api/p/${PROJECT}/a2ui/catalog.json?experimental=1`),
    );
  });
});
