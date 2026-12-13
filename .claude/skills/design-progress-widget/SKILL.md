---
name: design-progress-widget
description: Show live progress of a Stylemanach design collection while elements are being completed (meter, per-group counts, what is next). Use when the user wants to see how the work is going, or during a design-group-sweep, without reading raw JSON.
---

# Progress view

The Collection panel of `design-element-widget` is the progress view. It reads a `list_design_gaps` result: `progress` (total, unlocked, sketched, locked, percent), `rank`, `sets` (one row per group) and `next`.

## Use

1. Call `list_design_gaps(projectId)` and save the result to a file in the scratchpad.
2. Save `get_style_guide(projectId)` too, then build the widget for the slot being worked on, or for the next slot, with `--guide <file> --gaps <file>`. See `design-element-widget`.
3. After each `define_design_element` call, re-run `list_design_gaps`. Either rebuild the widget with the new file, or tell the user to paste the new JSON into the Collection box. The panel updates without a reload.

For a text-only summary in the reply, use this form and do not build anything:

```
holm · Sketchbook · 47/127 (37%)
✓ Document 2/2   ○ Edits 1/2 (+1 sketched)   ○ Tables 6/10 …
Next: html:ins, html:blockquote
```

## Honest limits

- This is a snapshot, not a stream. Agent writes land on the server; nothing pushes them to an open page.
- A truly live view needs an in-app route that polls or listens and calls `router.invalidate()`, or a page polling `POST /api/rpc` with `{"method":"designSystem.specs","args":[projectId]}`. `/api/rpc` and `/api/mcp` have no auth yet (beads task-k7v), so do not point a page at them from outside a trusted network, and do not guess the base URL.
- Both projects currently report the same numbers because the 46 "unlocked" slots are elements the Stylemanach interface itself renders, and neither project has element specs of its own. A rising count means specs were added, not that a project changed.
