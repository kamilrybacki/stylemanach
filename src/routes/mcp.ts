import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed, serveMcp } from "@/server/mcp";
import { serverService } from "@/services/server-instance";

// Same MCP endpoint as /api/mcp, served at the path Splicedock's mcp_proxy driver calls
// (it always appends /mcp to the backend's host and port).
export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      POST: ({ request }) => serveMcp(request, serverService),
      GET: () => methodNotAllowed(),
      DELETE: () => methodNotAllowed(),
    },
  },
});
