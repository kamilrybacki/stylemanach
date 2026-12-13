import {
  Check,
  ChevronDown,
  Copy,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const formatDate = (iso: string) => iso.slice(0, 10);
export const formatDateTime = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)}Z`;
export const titleCase = (value: string) =>
  value.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Small uppercase label for metadata and section identifiers. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("label-caps text-muted-foreground", className)}>{children}</span>;
}

/** Monospace run for identifiers, revisions, timestamps and technical values. */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("mono-meta", className)}>{children}</span>;
}

/** Marks demonstration results so they are never read as production verification. */
export function DemoMark({ className }: { className?: string }) {
  return (
    <span
      title="Demonstration fixture, not a production verification result"
      className={cn(
        "mono-meta border border-dashed border-foreground/50 px-1 text-[10px] uppercase leading-4 text-muted-foreground",
        className,
      )}
    >
      Demo
    </span>
  );
}

/** Page opening: section index, display title, and a meta column aligned to the grid. */
export function PageHeader({
  index,
  section,
  title,
  lede,
  meta,
  actions,
}: {
  index: string;
  section: string;
  title: string;
  lede?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-12 gap-x-6 gap-y-6 border-b border-rule-strong pb-6 pt-8 md:pt-12">
      <div className="col-span-12 min-w-0 lg:col-span-8">
        <p className="label-caps text-muted-foreground">
          <span className="font-mono">{index}</span> — {section}
        </p>
        <h1 className="display mt-3 text-[clamp(2.5rem,7.2vw,6.25rem)] text-balance">{title}</h1>
        {lede ? (
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground">{lede}</p>
        ) : null}
      </div>
      <div className="col-span-12 flex flex-col justify-end gap-4 lg:col-span-4">
        {meta}
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

/** Numbered section heading with a strong rule above. */
export function SectionHeading({
  index,
  title,
  id,
  aside,
}: {
  index?: string;
  title: string;
  id?: string;
  aside?: ReactNode;
}) {
  return (
    <div
      id={id}
      className="flex scroll-mt-28 flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-rule-strong pt-3"
    >
      <h2 className="heading text-2xl md:text-3xl">
        {index ? (
          <span className="mono-meta mr-3 align-middle text-muted-foreground">{index}</span>
        ) : null}
        {title}
      </h2>
      {aside ? <div className="flex flex-wrap items-center gap-3">{aside}</div> : null}
    </div>
  );
}

/** Term and value rows separated by hairlines. */
export function Facts({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("divide-y border-y", className)}>
      {items.map(([term, value]) => (
        <div
          key={term}
          className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3 py-2"
        >
          <dt className="label-caps text-muted-foreground">{term}</dt>
          <dd className="min-w-0 text-[13px] wrap-break-word">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="relative block min-w-0 grow sm:max-w-xs">
      <span className="sr-only">{label}</span>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-8 w-full border border-input bg-paper pl-8 pr-2 text-[13px] placeholder:text-muted-foreground focus-visible:border-ring"
      />
    </label>
  );
}

export interface Option {
  value: string;
  label: string;
}
/** Compact labelled select used for every filter and sort control. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex h-8 items-center border border-input bg-paper pl-2 text-[13px] focus-within:border-ring">
      <span className="label-caps text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-full max-w-40 cursor-pointer truncate bg-transparent pl-2 pr-1 font-medium focus-visible:outline-hidden"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Segmented text switch. Used for gallery/list and for every other two-to-four way view choice. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: "grid" | "list" }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-10 max-w-full overflow-x-auto border border-border"
    >
      {options.map((option) => (
        <Button
          variant="ghost"
          key={option.value}
          type="button"
          title={option.label}
          aria-label={option.label}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "flex h-full shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 text-xs font-medium -outline-offset-2 transition-colors",
            value === option.value
              ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              : "bg-paper text-muted-foreground hover:text-foreground",
          )}
        >
          {option.icon === "grid" ? <LayoutGrid className="size-3.5" aria-hidden="true" /> : null}
          {option.icon === "list" ? <List className="size-3.5" aria-hidden="true" /> : null}
          {option.icon ? <span className="sr-only">{option.label}</span> : option.label}
        </Button>
      ))}
    </div>
  );
}

/** Monospace block for JSON, configuration and validator output, with copy. */
export function CodeBlock({
  code,
  label,
  className,
  maxHeight = "28rem",
}: {
  code: string;
  label?: string;
  className?: string;
  maxHeight?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div
      className={cn(
        "min-w-0 border border-ink-panel-border bg-ink-panel text-ink-panel-foreground",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-ink-panel-border px-3 py-1.5">
        <span className="label-caps text-ink-panel-muted">{label ?? "Source"}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="label-caps flex cursor-pointer items-center gap-1 text-ink-panel-muted hover:text-ink-panel-foreground"
        >
          {copied ? (
            <Check className="size-3" aria-hidden="true" />
          ) : (
            <Copy className="size-3" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        className="overflow-auto p-3 font-mono text-xs leading-relaxed"
        style={{ maxHeight }}
        tabIndex={0}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** Quiet line shown where a list has nothing in it. States the fact; offers no decoration. */
export function EmptyNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-foreground/40 px-5 py-8">
      <p className="heading text-xl">{title}</p>
      {children ? (
        <p className="mt-2 max-w-lg text-[13px] text-muted-foreground">{children}</p>
      ) : null}
    </div>
  );
}

/** Labelled form field wrapper for dialogs. */
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="label-caps text-muted-foreground">{label}</span>
      <span className="mt-1 block">{children}</span>
      {hint ? <span className="mt-1 block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}
export const fieldClass =
  "h-9 w-full border border-input bg-paper px-2.5 text-[13px] placeholder:text-muted-foreground focus-visible:border-ring";

/** Text tabs with an underline for the selected one. Used inside inspection panels. */
export function TextTabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-x-4 overflow-x-auto border-b">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "label-caps -mb-px flex shrink-0 cursor-pointer items-baseline gap-1 border-b-2 pb-2 pt-3 -outline-offset-2 transition-colors",
            value === option.value
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
          {option.count !== undefined ? (
            <span className="font-mono tracking-normal">{option.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** Secondary controls remain available without competing with the visual catalogue. */
export function FilterPanel({
  children,
  activeCount = 0,
}: {
  children: ReactNode;
  activeCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="contents">
      <Button
        variant="outline"
        className="h-10 border-border"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={id}
      >
        <SlidersHorizontal /> Filters{activeCount ? ` (${activeCount})` : ""}
        <ChevronDown className={cn(open && "rotate-180")} />
      </Button>
      <div id={id} hidden={!open} className="order-last basis-full border-t pt-4">
        <div className="flex flex-wrap items-center gap-3">{children}</div>
      </div>
    </div>
  );
}
