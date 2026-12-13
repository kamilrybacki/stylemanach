---
name: design-element-complete
description: Complete one missing HTML element or input type in a Stylemanach project's design collection, one field at a time (look, tokens, states). Use when the user asks to fill in, unlock, sketch or "dokooptować" a design-system element or its missing states, or after list_design_gaps shows a locked or sketched slot.
---

# Complete one design element

One slot per pass. A slot is `html:<tag>` or `input:<type>`. It moves `locked` → `sketched` → `unlocked`; it unlocks when it has a look, at least one token and at least one state. Fields accumulate across calls, so a sketch can be finished later.

## Preconditions

- Tools come from the Splicedock `stylemanach__*` family. If they are missing, say so; do not fall back to editing files.
- A slot the interface already builds (`inUse`) is refused with "already built". Never try to force it.
- `get_style_guide(projectId)` returns the project's own tokens and states. A project without colour or font tokens falls back to the engine's vocabulary and the guide says so (`source`). Always pass `projectId`.
- `built` / `inUse` is still computed from Stylemanach's own interface, so for other projects it marks the slots Stylemanach renders, not slots the project built. Treat it as a known limit and say so once if it matters.

## Loop

1. `list_design_gaps(projectId, group?, limit?)`. `projectId` is required. Pick the slot the user named, otherwise the first of `next` (sketches come first, then visual before structural elements).
2. `get_style_guide(projectId)` once per session. Do not re-fetch per slot. Use its `colourTokens`, `fontTokens`, `states`, `cssProperties` and `flat`.
3. Draft the three fields for that slot only.
   - **look**: 1–400 characters, plain statements of fact, no exclamation marks, no marketing words. Describe default plus every state you list. When `flat` is true, flat and square. Name tokens, never values.
   - **tokens**: only names from the guide's `colourTokens` and `fontTokens`.
   - **states**: only the guide's `states` (`default hover focus active disabled selected invalid loading empty`). `default` is added for you.
   - **css** (optional, structured): `{state: {property: value}}`. Properties are the keys of the guide's `cssProperties`, each with its range or options. Colours and fonts are written `var(--token)` with the form given in `tokenVars`; never a colour value. Set `border-style` together with `border-width`. Sending a state replaces that state's map; `{}` clears it.
4. Check the draft locally before calling (see "What gets refused").
5. Call `define_design_element(projectId, slotId, …)`. Send what you are sure of. A sketch with only `look` is fine and counts as progress; do not pad tokens, states or css to reach unlocked. `css` does not count toward unlocking; it is design detail kept with the element.
6. Re-run `list_design_gaps` and report the slot's new status and what is still missing.

To see and tune the design before writing it, use `design-element-widget` first.

## DESIGN.md rules to apply

- Hairlines are 1px `border`; strong rules are 1px `foreground`. Focus is a 2px `cobalt` outline. Motion is a colour transition on hover only.
- Accents carry meaning, never fill a container. `mustard` and `vermilion` are glyph or line colours; text uses `mustard-ink` and `vermilion-ink`.
- Status is a glyph and a word, never colour alone.

## What gets refused (and how to reword)

| Refusal | Reword |
|---|---|
| (flat projects only) asks for round, radius, pill, shadow, gradient, blur, glow, opacity, translucent, transparent, frost, glass, elevated | Describe a hairline border, a flat fill or a rule instead. "No shadows or gradients" is allowed because it is negated. |
| a colour value (`#fff`, `rgb(`, `oklch(` …) | Use the token name. |
| look empty or over 400 characters | Cut. One sentence per state is enough. |
| unknown token or state | Pick from the guide's lists. |
| css: property outside `cssProperties`, value out of range, colour literal, `url(`, `; { } < > \ @`, or a state not in the guide | Use an allowed property and a `var(--token)` value from `tokenVars`. Radius, shadow, gradient and opacity have no property at all. |
| none of look / tokens / states given | Send at least one. |

On a refusal, reword and retry once. If it fails again, stop and report the message verbatim. Never loosen the wording until it slips through; the guard is a blunt regex and a slip hides a design the user did not approve.

## Out of scope

- Components (`propose_component`) and approved contracts go through the proposal and review flow. Never mutate an approved contract directly.
- Changing the style guide, the guard or the data model is a code change that needs the user's decision.

## Where this skill lives

Served by the Stylemanach MCP endpoint as `skill://design-element-complete/SKILL.md` (SEP-2640 Skills Extension) and kept in the repo under `.claude/skills/`.

## Report

Say in Polish, briefly: slot, status before and after, the three fields as sent, anything refused, and the collection percentage.
