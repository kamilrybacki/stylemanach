import { ServiceError } from "@/services/adapter";
import type { DesignLifecycleService } from "@/services/adapter";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" } as const;

function jsonError(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: JSON_HEADERS,
  });
}

function wantsExperimental(url: URL): boolean {
  const value = url.searchParams.get("experimental");
  return value === "1" || value === "true";
}

/** True when an If-None-Match header lists the entity tag (or is a wildcard). */
function matchesEtag(header: string | null, etag: string): boolean {
  if (!header) return false;
  if (header.trim() === "*") return true;
  return header.split(",").some((candidate) => candidate.trim().replace(/^W\//, "") === etag);
}

/**
 * Serves the project's A2UI v1.0 catalog so an agent can fetch it without a human.
 * The catalog id is derived from the content, so it doubles as the entity tag.
 */
export async function serveCatalog(
  request: Request,
  projectId: string,
  service: Pick<DesignLifecycleService, "a2ui">,
): Promise<Response> {
  const includeExperimental = wantsExperimental(new URL(request.url));
  try {
    const { catalog } = await service.a2ui.exportCatalog(projectId, { includeExperimental });
    const id = catalog.catalogId ?? catalog.$id;
    // `no-cache` means: always revalidate; the tag keeps that cheap.
    const headers: Record<string, string> = { ...JSON_HEADERS, "cache-control": "no-cache" };
    if (id) {
      const etag = `"${id}"`;
      headers["etag"] = etag;
      if (matchesEtag(request.headers.get("if-none-match"), etag)) {
        return new Response(null, { status: 304, headers });
      }
    }
    return new Response(JSON.stringify(catalog, null, 2), { status: 200, headers });
  } catch (cause) {
    if (cause instanceof ServiceError && cause.code === "not-found") {
      return jsonError(404, "not-found", cause.message);
    }
    console.error("A2UI catalog export failed", cause);
    return jsonError(500, "internal", "The catalog could not be exported.");
  }
}
