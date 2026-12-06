import { createFileRoute, redirect } from "@tanstack/react-router";
import { service } from "@/services";

// The archive of the first project is the landing page; there is no overview screen.
export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const projects = await service.projects.list();
    const first = projects[0];
    if (!first) throw new Error("No projects are available from the service.");
    throw redirect({ to: "/p/$projectId/designs", params: { projectId: first.id } });
  },
});
