import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { CreateProjectDialog } from "@/components/dle/create-project-dialog";
import { EmptyNote } from "@/components/dle/primitives";
import { Button } from "@/components/ui/button";
import { service } from "@/services";

// The archive of the first project is the landing page; there is no overview screen.
// With no projects at all, the page offers to create the first one.
export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const first = (await service.projects.list())[0];
    if (first) throw redirect({ to: "/p/$projectId/components", params: { projectId: first.id } });
  },
  component: NoProjects,
});

function NoProjects() {
  const [open, setOpen] = useState(false);
  return (
    <main className="mx-auto max-w-xl px-6 pt-16">
      <EmptyNote title="No projects yet">
        Create the first project to start entering a design system.
      </EmptyNote>
      <Button className="mt-4" onClick={() => setOpen(true)}>
        New project
      </Button>
      <CreateProjectDialog open={open} onOpenChange={setOpen} />
    </main>
  );
}
