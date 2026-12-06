import type { ArtifactRevision, ArtifactType, DesignArtifact } from "@/domain/types";

export const ARTIFACT_TYPE_LABEL: Record<ArtifactType, string> = {
  wireframe: "Wireframe",
  mockup: "Mockup",
  screenshot: "Screenshot",
  concept: "Concept",
  flow: "Flow diagram",
  "component-specimen": "Component specimen",
  "state-design": "State design",
  responsive: "Responsive layout",
};

export function currentRevision(artifact: DesignArtifact): ArtifactRevision {
  const revision =
    artifact.revisions.find((r) => r.id === artifact.currentRevisionId) ??
    artifact.revisions[artifact.revisions.length - 1];
  if (!revision) throw new Error(`Artifact ${artifact.id} has no revisions.`);
  return revision;
}

export type TileSize = "lead" | "wide" | "tall" | "standard";

/** Tile proportion follows the artifact: its aspect ratio first, its importance second. */
export function tileSize(artifact: DesignArtifact): TileSize {
  const { media } = currentRevision(artifact);
  const ratio = media.width / media.height;
  if (ratio < 0.9) return "tall";
  if (ratio > 1.9) return "wide";
  if (artifact.importance === "primary") return "lead";
  return "standard";
}
