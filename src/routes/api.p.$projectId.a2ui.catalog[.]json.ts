import { createFileRoute } from "@tanstack/react-router";
import { serveCatalog } from "@/server/a2ui-catalog-http";
import { serverService } from "@/services/server-instance";

// Machine-readable endpoint, not a page: an agent fetches the A2UI catalog from here.
export const Route = createFileRoute("/api/p/$projectId/a2ui/catalog.json")({
  server: {
    handlers: {
      GET: ({ request, params }) => serveCatalog(request, params.projectId, serverService),
    },
  },
});
