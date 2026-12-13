#!/usr/bin/env node
/**
 * Builds ONE self-contained HTML file: a live mini-widget for the element being designed.
 *
 *   node build-widget.mjs --project holm --slot html:dialog --guide guide.json \
 *     [--spec spec.json] [--gaps gaps.json] [--out widget.html]
 *
 * The only vocabulary source is --guide: the result of `get_style_guide(projectId)`. Colour and
 * font tokens, their values, the states, the allowed css properties and the look checks all come
 * from it, so the widget works for any project and needs no checkout of the Stylemanach repo.
 * Plain node (>= 18). No network, no remote fonts, no dependencies.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SLOT = /^(?:html:[a-z][a-z0-9-]*|input:[a-z]+)$/;
const CSS_VALUE_SAFE = /^[^;{}<>\\@]*$/;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key.startsWith("--") || argv[i + 1] === undefined) throw new Error(`bad argument: ${key}`);
    args[key.slice(2)] = argv[i + 1];
  }
  return args;
}

const json = (p) => JSON.parse(readFileSync(p, "utf8"));

function requireGuide(guide) {
  const need = ["colourTokens", "fontTokens", "tokenVars", "states", "cssProperties", "lookChecks"];
  const missing = need.filter((k) => guide?.[k] === undefined);
  if (missing.length) {
    throw new Error(
      `--guide is not a get_style_guide(projectId) result (missing ${missing.join(", ")}). ` +
        "Call get_style_guide with the project id and save the JSON it returns.",
    );
  }
  return guide;
}

/** `:root { --color-x: #hex; ... }` from the guide's token values; only values that are safe in a declaration. */
function tokenCss(guide) {
  const values = guide.tokenValues ?? {};
  const lines = [];
  for (const [name, varRef] of Object.entries(guide.tokenVars)) {
    const value = values[name];
    const prop = /^var\((--[a-z0-9-]+)\)$/.exec(varRef)?.[1];
    if (!prop || typeof value !== "string" || !CSS_VALUE_SAFE.test(value)) continue;
    lines.push(`  ${prop}: ${value};`);
  }
  return `:root {\n${lines.join("\n")}\n}`;
}

const args = parseArgs(process.argv.slice(2));
if (!args.slot || !SLOT.test(args.slot)) throw new Error("--slot must look like html:dialog or input:email");
if (!args.project) throw new Error("--project is required");
if (!args.guide) throw new Error("--guide is required (the get_style_guide(projectId) result as a file)");

const guide = requireGuide(json(args.guide));
const data = {
  projectId: args.project,
  slotId: args.slot,
  guide: {
    source: guide.source ?? "unknown",
    flat: guide.flat !== false,
    colours: guide.colourTokens,
    fonts: guide.fontTokens,
    tokenVars: guide.tokenVars,
    states: guide.states,
    cssProperties: guide.cssProperties,
    lookChecks: guide.lookChecks,
    hasValues: Object.keys(guide.tokenValues ?? {}).length > 0,
  },
  spec: args.spec ? json(args.spec) : null,
  gaps: args.gaps ? json(args.gaps) : null,
};

const safeJson = JSON.stringify(data).replace(/</g, "\\u003c");
let html = readFileSync(join(here, "widget.template.html"), "utf8");
const fill = (key, value) => {
  html = html.split(key).join(value);
};
fill("/*__TOKENS_CSS__*/", tokenCss(guide));
fill("__DATA__", safeJson);
fill("__SLOT__", args.slot.replace(/[^a-z0-9:-]/g, ""));

const out = resolve(args.out ?? join(process.cwd(), `widget-${args.slot.replace(":", "-")}.html`));
writeFileSync(out, html);
process.stdout.write(`${out}\n`);
