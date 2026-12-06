import { Lock, LockOpen, PencilLine } from "lucide-react";
import type { Collection, CollectionSet, Slot, SlotStatus } from "@/design-system/collection";
import { Label, Mono } from "@/components/dle/primitives";
import { cn } from "@/lib/utils";

const STATUS_WORD: Record<SlotStatus, string> = {
  locked: "Locked",
  sketched: "Sketched",
  unlocked: "Unlocked",
};

/** Shape-coded glyph for a slot: a closed lock, a pencil, an open lock. Never colour alone. */
export function UnlockGlyph({ status, className }: { status: SlotStatus; className?: string }) {
  const Icon = status === "locked" ? Lock : status === "sketched" ? PencilLine : LockOpen;
  return (
    <Icon
      className={cn(
        "size-4 shrink-0",
        status === "locked" && "text-muted-foreground",
        status === "sketched" && "text-mustard-ink",
        status === "unlocked" && "text-cobalt",
        className,
      )}
      aria-hidden="true"
    />
  );
}

/** Overall progress of the design system: a flat bar, the percentage and the rank earned. */
export function CollectionMeter({ collection }: { collection: Collection }) {
  const { progress, rank } = collection;
  const share = (n: number) => `${(n / progress.total) * 100}%`;
  return (
    <section aria-label="Collection progress" className="border-b border-rule-strong py-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <div>
          <Label className="text-muted-foreground">Rank</Label>
          <p className="display text-4xl">{rank}</p>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[13px]">
          <span>
            <Mono className="text-foreground">{progress.percent}%</Mono> <Label>unlocked</Label>
          </span>
          <span>
            <Mono className="text-foreground">
              {progress.unlocked}/{progress.total}
            </Mono>{" "}
            <Label>elements</Label>
          </span>
          <span>
            <Mono className="text-foreground">{progress.sketched}</Mono> <Label>sketched</Label>
          </span>
          <span>
            <Mono className="text-foreground">{progress.locked}</Mono> <Label>locked</Label>
          </span>
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Unlocked share of the design system"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        className="mt-4 flex h-3 w-full border border-foreground"
      >
        <div className="h-full bg-cobalt" style={{ width: share(progress.unlocked) }} />
        <div className="h-full bg-mustard" style={{ width: share(progress.sketched) }} />
      </div>
    </section>
  );
}

/** One set of the collection: how many of its elements are unlocked. Selecting it filters the list. */
export function SetTile({
  set,
  selected,
  onSelect,
}: {
  set: CollectionSet;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer flex-col gap-2 border p-3 text-left -outline-offset-2 transition-colors",
        selected ? "border-foreground bg-foreground text-background" : "border-input bg-paper",
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-semibold">{set.label}</span>
        {set.complete ? (
          <span className="label-caps">Complete</span>
        ) : (
          <Mono>
            {set.unlocked}/{set.total}
          </Mono>
        )}
      </span>
      <span className="flex h-1.5 w-full border border-current">
        <span
          className="h-full bg-current"
          style={{ width: `${(set.unlocked / set.total) * 100}%` }}
        />
      </span>
    </button>
  );
}

const MISSING_WORD = { look: "look", tokens: "tokens", states: "states" } as const;

/** A collectible card for one element or input type. Locked ones are dashed and say what they need. */
export function SlotCard({ slot }: { slot: Slot }) {
  const locked = slot.status === "locked";
  return (
    <article
      className={cn(
        "flex min-h-36 flex-col gap-2 p-3",
        locked
          ? "border border-dashed border-muted-foreground bg-background"
          : slot.status === "sketched"
            ? "border border-foreground bg-paper"
            : "border border-rule-strong bg-paper",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <h2
          className={cn("font-mono text-[13px] font-semibold", locked && "text-muted-foreground")}
        >
          {slot.name}
        </h2>
        <span className="flex items-center gap-1.5">
          <UnlockGlyph status={slot.status} />
          <span className="label-caps text-muted-foreground">{STATUS_WORD[slot.status]}</span>
        </span>
      </header>
      <p className={cn("text-[13px] leading-snug", locked && "text-muted-foreground")}>
        {slot.purpose}
      </p>
      {slot.spec ? (
        <p className="text-[13px] leading-snug">
          <Label className="text-muted-foreground">Look</Label> {slot.spec.look || "Not described"}
        </p>
      ) : null}
      {slot.spec && slot.status === "sketched" ? (
        <p className="text-[13px] leading-snug">
          <Label className="text-muted-foreground">Has</Label>{" "}
          <Mono>
            {slot.spec.tokens.length} tokens · {slot.spec.states.length} states
          </Mono>
        </p>
      ) : null}
      <footer className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
        {slot.status === "unlocked" ? (
          <Label className="text-muted-foreground">
            {slot.basis === "built" ? "Built in this interface" : "Fully specified"}
          </Label>
        ) : (
          <>
            <Label className="text-muted-foreground">Needs</Label>
            {slot.missing.map((m) => (
              <Mono key={m} className="border border-input px-1 text-[11px]">
                {MISSING_WORD[m]}
              </Mono>
            ))}
          </>
        )}
      </footer>
    </article>
  );
}
