import { ARTIFACT_FIXTURES } from "./artifacts";
import { renderSpecimen } from "./specimens";

/** Draws a demonstration fixture. Returns null when the key is unknown so callers can show a placeholder. */
export function FixtureMedia({
  fixtureKey,
  variant,
  width,
  height,
  label,
}: {
  fixtureKey: string;
  variant: string;
  width: number;
  height: number;
  label: string;
}) {
  const node =
    fixtureKey === "specimen"
      ? renderSpecimen(variant)
      : ARTIFACT_FIXTURES[fixtureKey]?.render(variant);
  if (!node) return null;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height="100%"
      role="img"
      aria-label={label}
      style={{ display: "block" }}
    >
      {node}
    </svg>
  );
}
