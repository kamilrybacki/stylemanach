import { createFileRoute } from "@tanstack/react-router";
import { methodNotAllowed } from "@/server/mcp";
import { serveRpc } from "@/server/rpc";
import { serverService } from "@/services/server-instance";

// The browser's door to the server-owned service (see src/services/remote/client.ts).
export const Route = createFileRoute("/api/rpc")({
  server: {
    handlers: {
      POST: ({ request }) => serveRpc(request, serverService),
      GET: () => methodNotAllowed(),
      DELETE: () => methodNotAllowed(),
    },
  },
});
