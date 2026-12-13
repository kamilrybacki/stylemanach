# Design Lifecycle Engine — DESIGN.md

The interface is a design archive with engineering capabilities built in.
Design first. Artifacts first. Typography first. Not another SaaS dashboard.

This document describes the application's own visual identity. Token values live in
`src/styles.css`; the reusable components and their states are registered in
`src/design-system/registry.ts`.

## 1. Principles

| ID | Principle | What it means in practice |
| --- | --- | --- |
| DLE-01 | The saved design is the content | Artifacts and specimens get the largest surfaces. Counts and statuses sit beside them as text, never as charts. |
| DLE-02 | Typography carries hierarchy | Scale, weight and case separate levels. Boxes, shadows and colour do not. |
| DLE-03 | Colour means something | Teal leads actions, emerald confirms, rose contradicts, amber is unresolved. Surfaces stay neutral. |
| DLE-04 | Shape before colour | Every status has a glyph shape and a word. Colour only reinforces it. |
| DLE-05 | Missing is shown as missing | A specimen, reference or evidence that does not exist is a hatched, outlined, labelled region. Nothing is substituted. |
| DLE-06 | Nothing is located without geometry | Annotations are drawn only from regions the validator reported. Other findings stay in the list. |
| DLE-07 | Unknown is not a pass | Unknown results are counted and shown on their own, in amber, everywhere. |
| DLE-08 | Contracts are protected | Changes to approved contracts are proposals. The interface says so wherever a change can start. |
| DLE-09 | Demonstration is labelled | Fixture records carry a dashed DEMO mark so they are never read as production verification. |
| DLE-10 | Reuse before inventing | A new view is composed from the registry. A new pattern is added to the registry first. |

## 2. Lineage

Bauhaus functionalism (primary colours as signals, geometric glyphs), Swiss International
Style (strict grid, asymmetric composition, neo-grotesque type), Microsoft Metro
(typography-led navigation, flat surfaces), editorial design and architectural catalogues
(numbered sections, plates, margins).

## 3. Colour

All values are defined in oklch in `src/styles.css`; hex is the reference.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--background` | `#F9FAFB` | `#0B0F17` | Page |
| `--paper` | `#FFFFFF` | `#111827` | Inputs and white content surfaces |
| `--plate` | `#F1F5F9` | `#1F2937` | Neutral field behind specimens |
| `--foreground` | `#111827` | `#F3F4F6` | Text |
| `--muted-foreground` | `#4B5563` | `#9CA3AF` | Secondary text and metadata |
| `--border` | `#E5E7EB` | `#374151` | Hairlines |
| `--rule-strong` | `#374151` | `#6B7280` | Section rules |
| `--primary` | `#0F766E` | `#10B981` | Primary actions, active navigation and focus |
| `--primary-foreground` | `#FFFFFF` | `#0B0F17` | Text on primary actions |
| `--accent` | `#E6F4F1` | `#123C36` | Quiet selected rows and hover surfaces |
| `--accent-foreground` | `#115E59` | `#5EEAD4` | Text on selected rows |
| `--cobalt` | `#047857` | `#34D399` | Emerald success: passed, verified, approved (legacy token name) |
| `--vermilion` | `#E11D48` | `#FB7185` | Rose errors and annotations (legacy token name) |
| `--vermilion-ink` | `#BE123C` | `#FDA4AF` | Error text |
| `--mustard` | `#D97706` | `#FBBF24` | Amber unknown, stale, proposed and open (legacy token name) |
| `--mustard-ink` | `#B45309` | `#FBBF24` | Amber text |
| `--ink-panel` | `#111827` | `#080C13` | Code, schemas and executable rules |

Rules:

- Mineral Emerald is the interface palette. Neutral surfaces keep specimens dominant.
- Solid teal is reserved for primary actions and compact selected switches; active text tabs and navigation use teal underlines. Selected data rows use pale mint (`--accent`).
- Rose and amber are glyph and line colours; text uses their `-ink` variants.
- Dark mode is its own palette: deep slate-black page, elevated paper, brighter emerald/rose/amber accents, and a darker ink panel.
- No gradients, no translucency effects, no shadows.

## 4. Typography

| Role | Family | Style | Utility |
| --- | --- | --- | --- |
| Display | Space Grotesk 700 | normal tracking, line-height 1.08, 36–60px | `display` |
| Heading | Space Grotesk 600 | normal tracking, line-height 1.2 | `heading` |
| Body | Inter 400–600 | 13–17px | default |
| Label | Inter 500 | 11px, uppercase, normal tracking | `label-caps` |
| Technical | IBM Plex Mono 400–500 | 12px, tabular numerals | `mono-meta` |

- One display title per page. Section headings are numbered (`01`, `02`).
- Identifiers, versions, revisions, timestamps, token values and validator output are monospace.
- Metadata labels are small uppercase; their values are sentence case.

## 5. Geometry and layout

- 12-column grid, 24px gutters, 32px page margin, maximum width 1680px.
- Compositions are asymmetric: 8 + 4, 7 + 5, 2 + 10.
- Corners are square. Radius tokens are all 0.
- Hairlines (`1px --border`) separate rows; a strong rule (`1px --foreground`) opens a section or closes a header.
- Content is laid out as lists, tables and plates. Cards with outlines on all sides are reserved for
  inspectors (coverage cell, review panel).
- Artifacts keep their aspect ratio: a plate letterboxes, it never crops.
- Gallery tile proportions follow the artifact: `lead` 8×2, `wide` 8×1, `tall` 4×2, `standard` 4×1.

## 6. Status vocabulary

| Glyph | Colour | Meanings |
| --- | --- | --- |
| Filled square | emerald | passed, verified, accepted, approved, complete, connected |
| Filled square | ink | current, stable, implemented |
| Triangle | rose | failed, invalid, rejected, needs attention |
| Filled circle | amber | unknown, proposed, open |
| Half square | amber / ink / muted | stale, incomplete, superseded |
| Ring | ink / amber | declared, experimental, not connected |
| Outlined square | ink / muted | missing, draft, not validated, planned |
| Dash | muted | not applicable, deprecated, not available |

## 7. Interaction

- Navigation is a numbered typographic index; the current section is teal with a 3px underline.
- Filters, sorting, view modes, the selected revision, finding and coverage cell live in the URL.
- Focus is a 2px teal/emerald outline.
- Motion is limited to colour transitions on hover. Nothing animates on its own.
- Every mutation goes through the service adapter and is confirmed with one toast.
- Catalogue search and view selection stay visible. Secondary filters are disclosed through FilterPanel with an active count.

## 8. Voice

Plain statements of fact. No marketing copy, no exclamation marks, no encouragement.
Empty states say what is absent and how it gets there.

## 9. Inventory

Two inventories exist. Neither is a second place to define looks; both only record what exists.

- `src/design-system/registry.ts` lists the interface's own components. Register a pattern there before using it in a second place.
- `src/design-system/html-elements.ts` lists every HTML element (115, checked against the `html-tags` package) and every `<input type>`. Each element carries a category, a relevance (`visual`, `structural` or `non-visual`) and whether this interface renders it. `svg` and `math` stand for their child elements.

An element is `inUse` only if it appears in the JSX of `src/`. A test scans the source and fails when the two disagree, so a new element is added to the inventory in the same change that first renders it.

## 10. Collection

The design system page (`/p/$projectId/design-system`) shows every element and input type as a collectible slot. It records progress; it does not define looks, and it uses no new colours.

| Status | Glyph | Meaning |
| --- | --- | --- |
| Unlocked | open lock, cobalt | built in this interface, or specified with a look, at least one token and at least one state |
| Sketched | pencil, mustard | a design exists but is missing a look, tokens or states |
| Locked | closed lock, muted, dashed border | no design yet |

- Slots belong to sets (the inventory categories plus input types). A set is complete when every slot in it is unlocked.
- Progress is the unlocked share of all slots. Ranks at 0, 25, 50, 75 and 100 percent: Blank page, Sketchbook, Working set, Pattern library, Complete specimen.
- Locked slots are filled in through MCP: `list_design_gaps` names what to do next, `get_style_guide` gives the allowed tokens and states, `define_design_element` records a design. Partial definitions accumulate across calls. Definitions that name colour values, shadows, rounding, gradients or translucency are refused, so every filled-in design stays inside this style.
- Status is shown by glyph and word, never by colour alone.
