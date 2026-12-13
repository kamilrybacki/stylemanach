import { cn } from "@/lib/utils";

type Glyph = "square" | "triangle" | "circle" | "outline" | "half" | "dash" | "ring";
type Tone = "cobalt" | "vermilion" | "mustard" | "ink" | "muted";

interface Meta {
  label: string;
  glyph: Glyph;
  tone: Tone;
}

/**
 * One vocabulary for every status in the interface. Shape carries the meaning,
 * colour reinforces it: emerald confirms, rose contradicts, amber is unresolved.
 * Legacy tone identifiers resolve to the semantic palette in styles.css.
 */
const META: Record<string, Meta> = {
  passed: { label: "Passed", glyph: "square", tone: "cobalt" },
  failed: { label: "Failed", glyph: "triangle", tone: "vermilion" },
  unknown: { label: "Unknown", glyph: "circle", tone: "mustard" },
  "not-applicable": { label: "Not applicable", glyph: "dash", tone: "muted" },
  "not-run": { label: "Not validated", glyph: "outline", tone: "muted" },
  verified: { label: "Verified", glyph: "square", tone: "cobalt" },
  declared: { label: "Declared", glyph: "ring", tone: "ink" },
  missing: { label: "Missing", glyph: "outline", tone: "ink" },
  invalid: { label: "Invalid", glyph: "triangle", tone: "vermilion" },
  stale: { label: "Stale", glyph: "half", tone: "mustard" },
  current: { label: "Current", glyph: "square", tone: "ink" },
  complete: { label: "Complete", glyph: "square", tone: "cobalt" },
  incomplete: { label: "Incomplete", glyph: "half", tone: "ink" },
  attention: { label: "Needs attention", glyph: "triangle", tone: "vermilion" },
  "no-states": { label: "No required states", glyph: "dash", tone: "muted" },
  proposed: { label: "Proposed", glyph: "circle", tone: "mustard" },
  accepted: { label: "Accepted", glyph: "square", tone: "cobalt" },
  rejected: { label: "Rejected", glyph: "triangle", tone: "vermilion" },
  superseded: { label: "Superseded", glyph: "half", tone: "muted" },
  deprecated: { label: "Deprecated", glyph: "dash", tone: "muted" },
  open: { label: "Open", glyph: "circle", tone: "mustard" },
  approved: { label: "Approved", glyph: "square", tone: "cobalt" },
  draft: { label: "Draft", glyph: "outline", tone: "ink" },
  experimental: { label: "Experimental", glyph: "ring", tone: "ink" },
  stable: { label: "Stable", glyph: "square", tone: "ink" },
  implemented: { label: "Implemented", glyph: "square", tone: "ink" },
  planned: { label: "Planned", glyph: "outline", tone: "muted" },
  connected: { label: "Connected", glyph: "square", tone: "cobalt" },
  "not-connected": { label: "Not connected", glyph: "ring", tone: "mustard" },
  "not-available": { label: "Not available", glyph: "dash", tone: "muted" },
};

const FILL: Record<Tone, string> = {
  cobalt: "var(--cobalt)",
  vermilion: "var(--vermilion)",
  mustard: "var(--mustard)",
  ink: "var(--foreground)",
  muted: "var(--muted-foreground)",
};

export const statusLabel = (value: string) => META[value]?.label ?? value;

export function StatusGlyph({
  value,
  size = 10,
  className,
}: {
  value: string;
  size?: number;
  className?: string;
}) {
  const meta = META[value] ?? { label: value, glyph: "dash" as const, tone: "muted" as const };
  const c = FILL[meta.tone];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 10 10"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {meta.glyph === "square" ? <rect width="10" height="10" fill={c} /> : null}
      {meta.glyph === "triangle" ? <path d="M5 0 L10 10 L0 10 Z" fill={c} /> : null}
      {meta.glyph === "circle" ? <circle cx="5" cy="5" r="5" fill={c} /> : null}
      {meta.glyph === "outline" ? (
        <rect x="0.75" y="0.75" width="8.5" height="8.5" fill="none" stroke={c} strokeWidth="1.5" />
      ) : null}
      {meta.glyph === "ring" ? (
        <circle cx="5" cy="5" r="4.25" fill="none" stroke={c} strokeWidth="1.5" />
      ) : null}
      {meta.glyph === "dash" ? <rect y="4" width="10" height="2" fill={c} /> : null}
      {meta.glyph === "half" ? (
        <g>
          <rect
            x="0.75"
            y="0.75"
            width="8.5"
            height="8.5"
            fill="none"
            stroke={c}
            strokeWidth="1.5"
          />
          <rect width="5" height="10" fill={c} />
        </g>
      ) : null}
    </svg>
  );
}

/** Status glyph with its word. The word is always present for assistive technology. */
export function Status({
  value,
  label,
  hideLabel,
  className,
}: {
  value: string;
  label?: string;
  hideLabel?: boolean;
  className?: string;
}) {
  const text = label ?? statusLabel(value);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs", className)}>
      <StatusGlyph value={value} />
      {hideLabel ? <span className="sr-only">{text}</span> : <span>{text}</span>}
    </span>
  );
}
