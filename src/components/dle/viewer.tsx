import { Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { MediaView, containStyle } from "@/components/dle/media";
import { Mono } from "@/components/dle/primitives";
import type { Media, Region } from "@/domain/types";
import { cn } from "@/lib/utils";

export interface ViewTransform {
  scale: number;
  x: number;
  y: number;
}
export const FIT: ViewTransform = { scale: 1, x: 0, y: 0 };
const MIN = 0.5;
const MAX = 8;
const clamp = (scale: number) => Math.min(MAX, Math.max(MIN, scale));

export interface Annotation {
  id: string;
  label: string;
  region: Region;
}

/**
 * Pannable, zoomable stage for one visual reference.
 * Annotations are drawn only from regions passed in; the stage never invents a position.
 */
export function ViewerStage({
  media,
  label,
  view,
  onViewChange,
  annotations = [],
  activeAnnotation,
  onAnnotationSelect,
  caption,
}: {
  media: Media;
  label: string;
  view: ViewTransform;
  onViewChange: (view: ViewTransform) => void;
  annotations?: Annotation[];
  activeAnnotation?: string | undefined;
  onAnnotationSelect?: (id: string) => void;
  caption?: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const latest = useRef({ view, onViewChange });
  latest.current = { view, onViewChange };

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    // Wheel zooms towards the pointer. Registered natively because React's wheel listener is passive.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { view: v, onViewChange: change } = latest.current;
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const py = event.clientY - rect.top - rect.height / 2;
      const scale = clamp(v.scale * Math.exp(-event.deltaY * 0.0015));
      const k = scale / v.scale;
      change({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, ox: view.x, oy: view.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    onViewChange({
      scale: view.scale,
      x: d.ox + event.clientX - d.x,
      y: d.oy + event.clientY - d.y,
    });
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      ref={stage}
      role="application"
      aria-label={`${label}. Drag to pan, scroll or use the zoom buttons to zoom.`}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={(event) => {
        const step = 48;
        if (event.key === "+" || event.key === "=")
          onViewChange({ ...view, scale: clamp(view.scale * 1.25) });
        else if (event.key === "-") onViewChange({ ...view, scale: clamp(view.scale / 1.25) });
        else if (event.key === "0") onViewChange(FIT);
        else if (event.key === "ArrowLeft") onViewChange({ ...view, x: view.x + step });
        else if (event.key === "ArrowRight") onViewChange({ ...view, x: view.x - step });
        else if (event.key === "ArrowUp") onViewChange({ ...view, y: view.y + step });
        else if (event.key === "ArrowDown") onViewChange({ ...view, y: view.y - step });
        else return;
        event.preventDefault();
      }}
      className="relative min-h-0 min-w-0 grow cursor-grab touch-none select-none overflow-hidden bg-plate -outline-offset-2 [container-type:size] active:cursor-grabbing"
    >
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
      >
        <div className="relative ring-1 ring-foreground/15" style={containStyle(media, 24)}>
          <MediaView media={media} label={label} eager />
          {annotations.map((annotation, i) => {
            const active = annotation.id === activeAnnotation;
            const r = annotation.region;
            return (
              <button
                key={annotation.id}
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onAnnotationSelect?.(annotation.id)}
                aria-label={`Finding ${i + 1}: ${annotation.label}`}
                aria-pressed={active}
                className={cn(
                  "absolute cursor-pointer outline-2 outline-vermilion",
                  active
                    ? "bg-vermilion/25 outline-offset-2"
                    : "bg-vermilion/10 outline-offset-1 hover:bg-vermilion/25",
                )}
                style={{
                  left: `${(r.x / media.width) * 100}%`,
                  top: `${(r.y / media.height) * 100}%`,
                  width: `${(r.width / media.width) * 100}%`,
                  height: `${(r.height / media.height) * 100}%`,
                }}
              >
                <span
                  className="absolute -top-px left-0 bg-vermilion px-1 font-mono text-[10px] leading-4 text-background"
                  style={{
                    transform: `translateY(-100%) scale(${1 / view.scale})`,
                    transformOrigin: "bottom left",
                  }}
                >
                  {i + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {caption ? (
        <div className="pointer-events-none absolute left-0 top-0 bg-background/90 px-2 py-1">
          {caption}
        </div>
      ) : null}
    </div>
  );
}

/** Zoom and fullscreen controls for one or two synchronised stages. */
export function ViewerControls({
  view,
  onViewChange,
  fullscreen,
  onFullscreenChange,
}: {
  view: ViewTransform;
  onViewChange: (view: ViewTransform) => void;
  fullscreen: boolean;
  onFullscreenChange: (fullscreen: boolean) => void;
}) {
  const button =
    "flex size-8 cursor-pointer items-center justify-center -outline-offset-2 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex items-center border border-input bg-paper">
      <button
        type="button"
        className={button}
        aria-label="Zoom out"
        disabled={view.scale <= MIN}
        onClick={() => onViewChange({ ...view, scale: clamp(view.scale / 1.25) })}
      >
        <Minus className="size-3.5" />
      </button>
      <Mono className="w-12 border-x border-input text-center leading-8" aria-live="polite">
        {Math.round(view.scale * 100)}%
      </Mono>
      <button
        type="button"
        className={button}
        aria-label="Zoom in"
        disabled={view.scale >= MAX}
        onClick={() => onViewChange({ ...view, scale: clamp(view.scale * 1.25) })}
      >
        <Plus className="size-3.5" />
      </button>
      <button
        type="button"
        className={cn(button, "label-caps w-auto border-l border-input px-2.5")}
        onClick={() => onViewChange(FIT)}
      >
        Fit
      </button>
      <button
        type="button"
        className={cn(button, "border-l border-input")}
        aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        aria-pressed={fullscreen}
        onClick={() => onFullscreenChange(!fullscreen)}
      >
        {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
      </button>
    </div>
  );
}

/** Fullscreen state that closes on Escape and locks page scroll while open. */
export function useFullscreen() {
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);
  return [fullscreen, setFullscreen] as const;
}
