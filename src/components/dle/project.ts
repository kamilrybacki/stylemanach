import { getRouteApi } from "@tanstack/react-router";

const projectRoute = getRouteApi("/p/$projectId");

/** Current project, all projects and the session, loaded once by the project layout. */
export function useProjectContext() {
  return projectRoute.useLoaderData();
}

/** Actor recorded on mutations made from the interface. */
export function useActor() {
  const { session } = useProjectContext();
  return { name: session.user.name, kind: "human" as const };
}
