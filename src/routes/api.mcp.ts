import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed, serveMcp } from "@/server/mcp";
import { serverService } from "@/services/server-instance";

// MCP endpoint (Streamable HTTP, stateless): lets an agent fetch the A2UI catalog and
// validate its own message streams.
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      POST: ({ request }) => serveMcp(request, serverService),
      GET: () => methodNotAllowed(),
      DELETE: () => methodNotAllowed(),
    },
  },
});
