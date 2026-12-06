/** Where a project's A2UI catalog is served, relative to the site origin. */
export function catalogPath(projectId: string, includeExperimental = false): string {
  const base = `/api/p/${encodeURIComponent(projectId)}/a2ui/catalog.json`;
  return includeExperimental ? `${base}?experimental=1` : base;
}
