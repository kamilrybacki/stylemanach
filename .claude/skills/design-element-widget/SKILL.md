---
name: design-element-widget
description: Build an interactive single-file HTML mini-widget for the Stylemanach element currently being designed. It shows a live specimen per state, lets you edit style controls and raw CSS (WYSIWYG-style), shows locked/sketched/unlocked progress and produces the define_design_element payload. Use to demonstrate or tune one element before or while recording it.
---

# Element widget

A generated, self-contained HTML page (no server, no network, no remote fonts). Open it in a browser; edit; copy the payload; send it with `define_design_element`.

## Build

Save the project's style guide first: call `get_style_guide(projectId)` and write the JSON result to a file. The widget is built from that file alone, so it needs no repo checkout and works when this skill is served over MCP (`skill://design-element-widget/…`).

```
node build-widget.mjs \
  --project <projectId> --slot html:del --guide guide.json \
  [--spec spec.json] [--gaps gaps.json] [--out /abs/path/widget.html]
```

Plain node (>= 18). Fetch `build-widget.mjs` and `widget.template.html` next to each other (both are resources of this skill); the script reads the template from its own directory.

- `--guide` (required): the `get_style_guide(projectId)` result. It carries tokens, token values, states, the CSS property allowlist and the look-check regexes, so the widget applies the same rules as the server.
- `--spec`: JSON `{look?, tokens?, states?, css?}`, the element's current definition. Its look and css are loaded into the editor.
- `--gaps`: the saved `list_design_gaps` result. It fills the Collection panel. The panel also has a paste box, so the user can refresh progress later without rebuilding.
- Default output is `widget-<slot>.html` in the current directory. Use the session scratchpad for throwaway widgets. Write inside the repo only if the user asks.
- Tell the user the full path of the file. Do not reply with only its name.

## What the widget does

- **States:** tabs for the states in the guide. Each shows the specimen with the default style plus that state's overrides (forced state, no real pseudo-classes). The specimen is built with `createElement` from the slot id, so it is never real markup.
- **Controls:** one per CSS property the guide allows: background, text and border colour (tokens only), border width and style, font token, size, weight, tracking, case, decoration, padding. Ranges and options come from the guide, so a control for a property the server does not accept never appears. There is deliberately no radius, shadow, gradient or opacity control.
- **Raw CSS:** `property: value;` per state, kept in sync with the controls. Refused as you type: properties outside the allowlist, out-of-range values, colour values (write `var(--token)`), `url()`, `@`, braces, comments, and `var(--x)` for names outside the project's guide.
- **Look:** a text area checked live with the guide's `lookChecks`. "Derive from controls" writes a sentence from the css; edit it by hand afterwards. The count shows `n/400`. The forbidden-look check applies only when the guide says the project is flat (`flat: true`, as for the engine and for projects without their own tokens). A project with rounding or shadows in its foundations may use those words.
- **Progress:** glyph plus word, never colour alone: `▣ locked`, `✎ sketched`, `◇ unlocked`, with a checklist for look, tokens, states and css.
- **Payload:** `{projectId, slotId, look, tokens, states, css}`, the exact arguments for `define_design_element`. `css` holds only non-empty states; a state you emptied in the widget is sent as `{}`, which clears it on the server. Copy is disabled while the look is refused.
- Token colours come from the guide's `tokenValues`. The engine's own guide has none, so the specimen is unstyled and the widget says so.

## What is saved

`define_design_element` persists `look` (prose, 400 characters), `tokens`, `states` and `css`: per state, a map of allowed property to a validated value. Merge is per state: sending a state replaces that state's map, `{}` clears it, states you do not send stay as they are. Everything the widget lets you type is something the server accepts; if the server still refuses, report its message and do not loosen the value.

## Using it in the completion loop

1. `list_design_gaps(projectId)` → pick the slot; save the result as `gaps.json`. Save `get_style_guide(projectId)` as `guide.json`.
2. Build the widget with `--guide` and `--gaps`, give the user the path.
3. The user edits and pastes the payload back, or says "ok". Check it against `design-element-complete`'s refusal table and call `define_design_element`.
4. Re-run `list_design_gaps`; for a live view the user pastes the new result into the Collection box, or you rebuild the widget with `--spec` and the new `--gaps`.

## Maintenance

- Rules come from the guide, not from the repo. After changing the property allowlist (`src/design-system/element-css.ts`) or the look guard (`style-guide.ts`), the widget needs only a rebuild with a fresh guide. `build-widget.mjs` throws and names any field the guide lacks.
- After changing the template, re-check these cases with a built widget: `no shadows` allowed on a flat guide, `rounded` refused on a flat guide and allowed on a non-flat one, `#fff` refused, 401 characters refused, `border-radius: 4px` refused, `color: var(--nope)` refused, `padding-block: 200px` refused.
- Where this skill lives: the repo copy is `.claude/skills/design-element-widget/`; the MCP server (`/api/mcp`) serves the same files as `skill://design-element-widget/…` (SEP-2640), bundled at build time.
