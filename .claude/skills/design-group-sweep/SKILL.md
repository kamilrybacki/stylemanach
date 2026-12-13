---
name: design-group-sweep
description: Complete several missing elements of one Stylemanach design-collection group in a row (for example Edits, Tables, Interactive), keeping related elements consistent. Use when the user wants to "dokooptowywać" many elements or finish a whole set, not just one slot.
---

# Sweep a group

Wraps `design-element-complete` in a loop over one group. Read that skill first; every rule there applies per slot.

## Groups

`document`, `sections`, `grouping`, `text`, `edits`, `embedded`, `tabular`, `forms`, `interactive`, `scripting` (Canvas), `input-types`. `list_design_gaps(projectId)` returns `sets` with per-group counts, so pick the group with the highest `locked` that the user cares about, or the one nearest to `complete`.

## Procedure

1. `list_design_gaps(projectId, group, limit: 30)`. Write the slot list down. This is the work queue.
2. `get_style_guide(projectId)` once; keep it for every slot (tokens, states, `cssProperties`, `flat`).
3. Group the queue into **families** and design each family in one thought so members agree:
   - `del` / `ins` (struck vs underlined, same size, different line style)
   - `details` / `summary`, `dialog`, `menu`
   - `table` parts: `caption`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`
   - `input:*` types that share a field look, differing only in what the type needs
4. Run the single-slot loop for each slot in the queue, in the order `list_design_gaps` gave. One `define_design_element` call per slot, with the fields you are sure of. Reuse the same `css` values across a family (same size, same border, differing only in the line style, say) so members agree.
5. After every 3–5 slots, re-run `list_design_gaps(projectId, group)` and show the count. Stop early if two slots in a row are refused; report and ask.
6. At the end give the table: slot, status before → after, anything left `sketched` and why.

## Limits

- Only slots the queue lists. Never touch a built slot.
- Do not invent states an element cannot have (`loading` on `hr`). Fewer true states beat a full list.
- A sweep of more than about 8 slots at once is a lot of unreviewed design. Offer to show the first family in `design-element-widget` before continuing.
- Do not delegate slots to subagents: they would each re-fetch the style guide and drift apart.
