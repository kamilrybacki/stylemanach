<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Architecture

- **Service adapter is the only data seam.** Views import `service` from `src/services` and types from `src/domain`; never a fixture or `src/services/demo/*`. Why: the real API replaces the demo adapter by changing one line in `src/services/index.ts`.
- **Every mutation is a method on `DesignLifecycleService`** (`src/services/adapter.ts`), followed by `router.invalidate()`. Why: no view holds domain state the backend would not see.
- **Reads use route loaders with `Route.useLoaderData()`, not TanStack Query.** Why: the demo adapter is in memory; loaders re-run after `router.invalidate()` and need no cache layer.
- **No mandatory Lovable Cloud / Supabase dependency.** Why: the spec forbids coupling the prototype to a database; persistence belongs to the future API.
- **Contract changes are proposals.** Adding states or editing approved contracts goes through `components.proposeState` / `proposals.review`; never mutate a contract directly. Why: approved contracts are protected.
- **Status roll-ups live in `src/domain/rules.ts`** and are covered by `src/test/design-lifecycle.test.ts`. Why: "unknown is not a pass" and "no invented coverage" are product rules, not presentation.
- **Demo visuals live in `src/demo-visuals/`** and render only media of `kind: "fixture"`. Annotation coordinates in fixtures must match what the renderer draws. Why: findings may only be located from real geometry.
- **Routes are scoped by project: `/p/$projectId/...`**, flat dot file names. Why: project switching must survive reloads and deep links.
- **Search params are validated with a zod 4 schema passed directly to `validateSearch`** using `.default(x).catch(x)`, plus `stripSearchParams` for defaults. Do not use `@tanstack/zod-adapter`. Why: the adapter is typed for zod 3 and loses search types with the installed zod 4.
- **UI is composed from `src/design-system/registry.ts`**; visual rules are in `DESIGN.md`. Register a new pattern there before using it in a second place. Why: the spec forbids one-off UI patterns.
- **Colours come from tokens in `src/styles.css` only**; radius tokens are 0 and components carry no shadows. Why: flat, square, neutral surfaces are the identity.
