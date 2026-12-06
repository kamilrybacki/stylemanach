import type { CSSProperties } from "react";
import type { Media } from "@/domain/types";
import { FixtureMedia } from "@/demo-visuals/FixtureMedia";
import { cn } from "@/lib/utils";

/** Renders a visual reference at 100% of its box. The box must have the media's aspect ratio. */
export function MediaView({
  media,
  label,
  eager,
}: {
  media: Media;
  label: string;
  eager?: boolean;
}) {
  if (media.kind === "fixture") {
    return (
      <FixtureMedia
        fixtureKey={media.key}
        variant={media.variant}
        width={media.width}
        height={media.height}
        label={label}
      />
    );
  }
  return (
    <img
      src={media.url}
      alt={label}
      width={media.width}
      height={media.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className="block h-full w-full"
    />
  );
}

/** Size of the largest box with the media's aspect ratio that fits its size container, minus padding. */
export function containStyle(media: Media, padding = 0): CSSProperties {
  const ratio = media.width / media.height;
  return {
    aspectRatio: `${media.width} / ${media.height}`,
    width: `min(100cqw - ${padding * 2}px, (100cqh - ${padding * 2}px) * ${ratio.toFixed(5)})`,
    flex: "none",
  };
}

/**
 * Catalogue plate: a flat field that holds one visual reference, uncropped and centred.
 * The plate needs a definite size from its parent (aspect ratio, height or flex).
 */
export function Plate({
  media,
  label,
  padding = 20,
  className,
  eager,
}: {
  media: Media;
  label: string;
  padding?: number;
  className?: string;
  eager?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden bg-plate [container-type:size]",
        className,
      )}
    >
      <div style={containStyle(media, padding)} className="ring-1 ring-foreground/10">
        <MediaView media={media} label={label} {...(eager ? { eager } : {})} />
      </div>
    </div>
  );
}

/** Intentionally empty region for a specimen or reference that has not been registered. */
export function EmptyRegion({
  label,
  note,
  className,
}: {
  label: string;
  note?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "hatch flex flex-col items-start justify-end border border-dashed border-foreground/40 p-3",
        className,
      )}
    >
      <span className="label-caps bg-background px-1">{label}</span>
      {note ? (
        <span className="mono-meta mt-1 bg-background px-1 text-muted-foreground">{note}</span>
      ) : null}
    </div>
  );
}

/** Plate when media exists, labelled empty region when it does not. Never substitutes a stand-in image. */
export function SpecimenPlate({
  media,
  label,
  className,
  padding = 16,
  emptyLabel = "No specimen registered",
}: {
  media: Media | undefined;
  label: string;
  className?: string;
  padding?: number;
  emptyLabel?: string;
}) {
  if (!media)
    return <EmptyRegion label={emptyLabel} note={label} {...(className ? { className } : {})} />;
  return (
    <Plate media={media} label={label} padding={padding} {...(className ? { className } : {})} />
  );
}
