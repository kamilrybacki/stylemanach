import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed, serveMcp } from "@/server/mcp";
import { serverService } from "@/services/server-instance";

// Same MCP endpoint as /api/mcp, served at /mcp for MCP gateways and proxies that always
// append /mcp to a backend's host and port.
export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      POST: ({ request }) => serveMcp(request, serverService),
      GET: () => methodNotAllowed(),
      DELETE: () => methodNotAllowed(),
    },
  },
});
