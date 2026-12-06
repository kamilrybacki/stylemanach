import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed, serveMcp } from "@/server/mcp";
import { service } from "@/services";

// MCP endpoint (Streamable HTTP, stateless): lets an agent fetch the A2UI catalog and
// validate its own message streams.
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      POST: ({ request }) => serveMcp(request, service),
      GET: () => methodNotAllowed(),
      DELETE: () => methodNotAllowed(),
    },
  },
});
