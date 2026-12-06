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
| DLE-03 | Colour means something | Cobalt confirms, vermilion contradicts, mustard is unresolved. Everything else is neutral. |
| DLE-04 | Shape before colour | Every status has a glyph shape and a word. Colour only reinforces it. |
| DLE-05 | Missing is shown as missing | A specimen, reference or evidence that does not exist is a hatched, outlined, labelled region. Nothing is substituted. |
| DLE-06 | Nothing is located without geometry | Annotations are drawn only from regions the validator reported. Other findings stay in the list. |
| DLE-07 | Unknown is not a pass | Unknown results are counted and shown on their own, in mustard, everywhere. |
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
| `--background` | `#F2F1EB` warm off-white | `#161614` | Page |
| `--paper` | `#FAFAF7` | `#1D1D1A` | Inputs, selected rows, raised panels |
| `--plate` | `#E8E7DF` | `#2A2A26` | Field behind an artifact or specimen |
| `--foreground` | `#202020` charcoal | `#ECEBE4` | Text, strong rules, primary buttons |
| `--muted-foreground` | `#5F5F5A` | `#A5A49C` | Labels, metadata (5.9:1 on the page) |
| `--border` | `#D8D7D0` | `#35352F` | Hairlines |
| `--rule-strong` | `#202020` | `#ECEBE4` | Rules that open a section |
| `--cobalt` | `#244BB5` | `#7F9CF0` | Passed, verified, accepted, approved, added; focus ring |
| `--vermilion` | `#D74936` | `#E9705B` | Failed, invalid, rejected; annotations |
| `--vermilion-ink` | `#B5321F` | `#EE8674` | Vermilion as text |
| `--mustard` | `#E4BA37` | `#E4BA37` | Unknown, stale, proposed, open |
| `--mustard-ink` | `#735900` | `#E4BA37` | Mustard as text |
| `--ink-panel` | `#202020` | `#0E0E0D` | Code, schemas and executable rules |

Rules:

- Neutral surfaces carry the interface. An accent colour never fills a container.
- Mustard and vermilion are glyph and line colours; text uses their `-ink` variants.
- Dark mode is its own palette: warm near-black page, lighter paper, brighter accents,
  a darker ink panel. Artifacts keep their own colours in both modes.
- No gradients, no translucency effects, no shadows.

## 4. Typography

| Role | Family | Style | Utility |
| --- | --- | --- | --- |
| Display | Space Grotesk 700 | −0.045em, line-height 0.92, fluid up to 100px | `display` |
| Heading | Space Grotesk 600 | −0.025em, line-height 1.1 | `heading` |
| Body | Inter 400–600 | 13–17px | default |
| Label | Inter 500 | 11px, uppercase, +0.12em | `label-caps` |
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
| Filled square | cobalt | passed, verified, accepted, approved, complete, connected |
| Filled square | ink | current, stable, implemented |
| Triangle | vermilion | failed, invalid, rejected, needs attention |
| Filled circle | mustard | unknown, proposed, open |
| Half square | mustard / ink / muted | stale, incomplete, superseded |
| Ring | ink / mustard | declared, experimental, not connected |
| Outlined square | ink / muted | missing, draft, not validated, planned |
| Dash | muted | not applicable, deprecated, not available |

## 7. Interaction

- Navigation is a numbered typographic index; the current section is charcoal with a 3px underline.
- Filters, sorting, view modes, the selected revision, finding and coverage cell live in the URL.
- Focus is a 2px cobalt outline.
- Motion is limited to colour transitions on hover. Nothing animates on its own.
- Every mutation goes through the service adapter and is confirmed with one toast.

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
