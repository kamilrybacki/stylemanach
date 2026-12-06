import { Link, Outlet, createFileRoute, notFound, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Moon, Settings, Sun } from "lucide-react";
import { useState } from "react";
import { CreateProjectDialog } from "@/components/dle/create-project-dialog";
import { Label, Mono } from "@/components/dle/primitives";
import { Facts } from "@/components/dle/primitives";
import { useTheme } from "@/components/dle/theme";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { service } from "@/services";

export const Route = createFileRoute("/p/$projectId")({
  loader: async ({ params }) => {
    const [projects, session] = await Promise.all([service.projects.list(), service.session()]);
    const project = projects.find((p) => p.id === params.projectId);
    if (!project) throw notFound();
    return { project, projects, session };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.project.name} — Design Lifecycle Engine`
          : "Design Lifecycle Engine",
      },
    ],
  }),
  component: ProjectLayout,
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-6 py-24">
      <p className="label-caps text-muted-foreground">Project</p>
      <h1 className="display mt-3 text-6xl">Not found</h1>
      <p className="mt-4 text-muted-foreground">
        No project with this identifier is available from the service.
      </p>
      <Link to="/" className="mt-6 inline-block underline underline-offset-4">
        Open the archive
      </Link>
    </div>
  ),
});

const SECTIONS = [
  { index: "01", label: "Designs", to: "/p/$projectId/designs" },
  { index: "02", label: "Components", to: "/p/$projectId/components" },
  { index: "03", label: "Foundations", to: "/p/$projectId/foundations" },
  { index: "04", label: "Decisions", to: "/p/$projectId/decisions" },
  { index: "05", label: "Validation", to: "/p/$projectId/validation" },
  { index: "06", label: "Proposals", to: "/p/$projectId/proposals" },
  { index: "07", label: "Integrations", to: "/p/$projectId/integrations" },
  { index: "08", label: "Design system", to: "/p/$projectId/design-system" },
] as const;

function Mark() {
  return (
    <svg width="18" height="18" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="13" height="13" fill="var(--cobalt)" />
      <circle cx="24" cy="7.5" r="6.5" fill="var(--vermilion)" />
      <path d="M1 31 L7.5 18 L14 31 Z" fill="var(--mustard)" />
      <rect
        x="19"
        y="19"
        width="11"
        height="11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

function ProjectLayout() {
  const { project, projects, session } = Route.useLoaderData();
  const { theme, setTheme } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const demo = session.adapter.provenance === "demonstration";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-rule-strong bg-background">
        <div className="mx-auto flex h-11 max-w-[1680px] items-center gap-3 px-4 md:px-8">
          <Link
            to="/p/$projectId/designs"
            params={{ projectId: project.id }}
            className="flex items-center gap-2"
            aria-label="Design Lifecycle Engine, open the archive"
          >
            <Mark />
            <span className="heading hidden text-[13px] uppercase tracking-[0.08em] xl:inline">
              Design Lifecycle Engine
            </span>
            <span className="heading text-[13px] uppercase tracking-[0.08em] xl:hidden">DLE</span>
          </Link>
          <span className="h-4 w-px bg-border" aria-hidden="true" />
          <DropdownMenu>
            <DropdownMenuTrigger className="flex min-w-0 cursor-pointer items-center gap-1 text-[13px] font-semibold">
              <span className="truncate">{project.name}</span>
              <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only">Switch project</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel className="label-caps text-muted-foreground">
                Projects
              </DropdownMenuLabel>
              {projects.map((p) => (
                <DropdownMenuItem key={p.id} asChild>
                  <Link
                    to="/p/$projectId/designs"
                    params={{ projectId: p.id }}
                    className="flex cursor-pointer flex-col items-start gap-0.5"
                  >
                    <span className="flex w-full items-center justify-between gap-2 font-semibold">
                      {p.name}
                      <Mono className="text-muted-foreground">{p.contractRevision}</Mono>
                    </span>
                    <span className="text-xs text-muted-foreground">{p.description}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem
                className="label-caps mt-1 border-t pt-2 text-muted-foreground"
                onSelect={() => setCreateOpen(true)}
              >
                New project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="hidden items-center gap-1.5 sm:flex" title="Current contract revision">
            <Label>Contract</Label>
            <Mono className="bg-foreground px-1 text-background">{project.contractRevision}</Mono>
          </span>
          <div className="ml-auto flex items-center gap-1">
            {demo ? (
              <span
                className="mono-meta mr-2 hidden border border-dashed border-foreground/50 px-1.5 text-[10px] uppercase md:inline"
                title={session.adapter.note}
              >
                Demonstration data
              </span>
            ) : null}
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
            >
              <Settings />
            </Button>
          </div>
        </div>
        <nav aria-label="Sections" className="border-t">
          <ul className="mx-auto flex max-w-[1680px] gap-x-6 overflow-x-auto px-4 md:gap-x-8 md:px-8">
            {SECTIONS.map((section) => {
              const base = section.to.replace("$projectId", project.id);
              const active = pathname === base || pathname.startsWith(`${base}/`);
              return (
                <li key={section.label} className="shrink-0">
                  <Link
                    to={section.to}
                    params={{ projectId: project.id }}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "heading flex items-baseline gap-1.5 border-b-[3px] pb-1.5 pt-2 text-[17px] -outline-offset-2 transition-colors",
                      active
                        ? "border-foreground text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="font-mono text-[10px] font-normal tracking-normal">
                      {section.index}
                    </span>
                    {section.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1680px] grow px-4 pb-24 md:px-8">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 md:px-8">
          <Mono className="text-muted-foreground">
            {project.id} · contract {project.contractRevision} · {session.adapter.name}
          </Mono>
          {demo ? (
            <Mono className="text-muted-foreground">
              All records and results shown are demonstration fixtures.
            </Mono>
          ) : null}
        </div>
      </footer>

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
            <DialogDescription>
              Workspace preferences and the data source behind this interface.
            </DialogDescription>
          </DialogHeader>
          <Facts
            items={[
              [
                "Theme",
                <span key="t" className="flex gap-2">
                  {(["light", "dark"] as const).map((option) => (
                    <Button
                      key={option}
                      size="sm"
                      variant={theme === option ? "default" : "outline"}
                      onClick={() => setTheme(option)}
                      aria-pressed={theme === option}
                    >
                      {option === "light" ? "Light" : "Dark"}
                    </Button>
                  ))}
                </span>,
              ],
              ["Signed in as", `${session.user.name}, ${session.user.role}`],
              ["Can review", session.canReview ? "Yes — may approve or reject proposals" : "No"],
              ["Data source", session.adapter.name],
              ["Note", session.adapter.note],
              ["Project", <Mono key="p">{project.id}</Mono>],
              ["Owner", project.owner],
            ]}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
