/**
 * Drawing kit for the demonstration project "Halden Monitor".
 * These primitives draw the sample product's own design system as SVG so the archive
 * holds real, zoomable artifacts. They are fixtures: nothing here is part of the
 * Design Lifecycle Engine interface itself.
 */
import { createContext, useContext, type ReactNode } from "react";

export const HALDEN = {
  ink: "#17212B",
  sub: "#5B6875",
  faint: "#8794A1",
  line: "#DCE1E5",
  bg: "#F3F5F6",
  panel: "#FFFFFF",
  navy: "#17212B",
  navyLine: "#2B3947",
  onNavy: "#C9D2DA",
  accent: "#0E7A6C",
  accentDark: "#0A5F54",
  accentSoft: "#D7EEEA",
  crit: "#B3261E",
  critSoft: "#FBE4E1",
  warn: "#9A5B00",
  warnSoft: "#FBEFD5",
  ok: "#2E7D4F",
  okSoft: "#DDF1E4",
  info: "#2C5FA8",
  infoSoft: "#DEE9F7",
  white: "#FFFFFF",
  none: "none",
} as const;
export type Tone = keyof typeof HALDEN;

const WIRE: Record<Tone, string> = {
  ink: "#4A4A46",
  sub: "#8A8A84",
  faint: "#B4B4AE",
  line: "#C4C4BE",
  bg: "#F6F6F3",
  panel: "#FFFFFF",
  navy: "#DADAD4",
  navyLine: "#C4C4BE",
  onNavy: "#8A8A84",
  accent: "#8A8A84",
  accentDark: "#6E6E69",
  accentSoft: "#ECECE8",
  crit: "#6E6E69",
  critSoft: "#ECECE8",
  warn: "#8A8A84",
  warnSoft: "#ECECE8",
  ok: "#8A8A84",
  okSoft: "#ECECE8",
  info: "#8A8A84",
  infoSoft: "#ECECE8",
  white: "#FFFFFF",
  none: "none",
};

const KitContext = createContext({ wire: false });
export function Wire({ on = true, children }: { on?: boolean; children: ReactNode }) {
  return <KitContext.Provider value={{ wire: on }}>{children}</KitContext.Provider>;
}
const useWire = () => useContext(KitContext).wire;
export const usePalette = () => (useWire() ? WIRE : HALDEN);

const SANS = "Inter, ui-sans-serif, system-ui, sans-serif";
const MONO = "'IBM Plex Mono', ui-monospace, monospace";

interface TProps {
  x: number;
  y: number;
  children: string;
  size?: number;
  weight?: number;
  fill?: Tone;
  anchor?: "start" | "middle" | "end";
  mono?: boolean;
  /** Bar width in wireframe mode. */
  w?: number;
}
/** Text. In wireframe mode it becomes a neutral bar of the same footprint. */
export function T({
  x,
  y,
  children,
  size = 12,
  weight = 400,
  fill = "ink",
  anchor = "start",
  mono,
  w,
}: TProps) {
  const wire = useWire();
  const p = usePalette();
  if (wire) {
    const len = w ?? children.length * size * 0.5;
    const bx = anchor === "middle" ? x - len / 2 : anchor === "end" ? x - len : x;
    const color = fill === "white" ? "#FFFFFF" : weight >= 600 ? WIRE.ink : WIRE.sub;
    return (
      <rect
        x={bx}
        y={y - size * 0.74}
        width={len}
        height={size * 0.64}
        fill={color}
        opacity={weight >= 600 ? 0.8 : 0.5}
      />
    );
  }
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight}
      fill={p[fill]}
      textAnchor={anchor}
      fontFamily={mono ? MONO : SANS}
    >
      {children}
    </text>
  );
}

interface RProps {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: Tone;
  stroke?: Tone;
  r?: number;
  sw?: number;
  dash?: string | undefined;
  opacity?: number;
}
export function R({
  x,
  y,
  w,
  h,
  fill = "panel",
  stroke = "none",
  r = 4,
  sw = 1,
  dash,
  opacity,
}: RProps) {
  const p = usePalette();
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      fill={p[fill]}
      stroke={p[stroke]}
      strokeWidth={sw}
      strokeDasharray={dash}
      opacity={opacity}
    />
  );
}

export function Panel({
  x,
  y,
  w,
  h,
  title,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <g>
      <R x={x} y={y} w={w} h={h} fill="panel" stroke="line" />
      {title ? (
        <T x={x + 16} y={y + 27} size={13} weight={600}>
          {title}
        </T>
      ) : null}
      {children}
    </g>
  );
}

export type BadgeTone = "ok" | "warn" | "crit" | "info" | "off";
const BADGE: Record<BadgeTone, { fg: Tone; bg: Tone }> = {
  ok: { fg: "ok", bg: "okSoft" },
  warn: { fg: "warn", bg: "warnSoft" },
  crit: { fg: "crit", bg: "critSoft" },
  info: { fg: "info", bg: "infoSoft" },
  off: { fg: "sub", bg: "bg" },
};
export const badgeWidth = (label: string) => Math.round(label.length * 6.3 + 28);
export function Badge({
  x,
  y,
  tone,
  label,
  live,
}: {
  x: number;
  y: number;
  tone: BadgeTone;
  label: string;
  live?: boolean;
}) {
  const p = usePalette();
  const c = BADGE[tone];
  const w = badgeWidth(label);
  return (
    <g>
      <R x={x} y={y} w={w} h={20} r={3} fill={c.bg} stroke={tone === "off" ? "line" : "none"} />
      {live ? (
        <circle
          cx={x + 10}
          cy={y + 10}
          r={6}
          fill="none"
          stroke={p[c.fg]}
          strokeWidth={1}
          opacity={0.5}
        />
      ) : null}
      {tone === "crit" ? (
        <path d={`M${x + 10} ${y + 6} l4 7 h-8 z`} fill={p[c.fg]} />
      ) : tone === "warn" ? (
        <rect
          x={x + 7}
          y={y + 7}
          width={6}
          height={6}
          fill={p[c.fg]}
          transform={`rotate(45 ${x + 10} ${y + 10})`}
        />
      ) : tone === "off" ? (
        <circle cx={x + 10} cy={y + 10} r={3} fill="none" stroke={p[c.fg]} strokeWidth={1.5} />
      ) : (
        <circle cx={x + 10} cy={y + 10} r={3.5} fill={p[c.fg]} />
      )}
      <T x={x + 20} y={y + 14} size={11} weight={600} fill={c.fg} w={w - 28}>
        {label}
      </T>
    </g>
  );
}

export type BtnKind = "primary" | "secondary" | "danger";
export type BtnState = "default" | "hover" | "focus" | "active" | "disabled" | "loading";
export function Btn({
  x,
  y,
  w,
  h = 32,
  label,
  kind = "primary",
  state = "default",
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  kind?: BtnKind;
  state?: BtnState;
}) {
  const p = usePalette();
  const solid: Tone = kind === "danger" ? "crit" : "accent";
  let fill: Tone = kind === "secondary" ? "panel" : solid;
  let stroke: Tone = kind === "secondary" ? "line" : "none";
  let fg: Tone = kind === "secondary" ? "ink" : "white";
  let opacity = 1;
  if (state === "hover") {
    if (kind === "secondary") fill = "bg";
    else if (kind === "primary") fill = "accentDark";
    if (kind === "secondary") stroke = "faint";
  }
  if (state === "active") {
    if (kind === "secondary") fill = "line";
    else if (kind === "primary") fill = "accentDark";
  }
  if (state === "disabled") {
    fill = "bg";
    stroke = "line";
    fg = "faint";
  }
  if (state === "loading") opacity = 0.75;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return (
    <g>
      {state === "focus" ? (
        <rect
          x={x - 3}
          y={y - 3}
          width={w + 6}
          height={h + 6}
          rx={6}
          fill="none"
          stroke={p.info}
          strokeWidth={2}
        />
      ) : null}
      <R x={x} y={y} w={w} h={h} fill={fill} stroke={stroke} opacity={opacity} />
      {state === "active" ? (
        <rect x={x} y={y} width={w} height={2} fill="#000" opacity={0.18} />
      ) : null}
      {state === "loading" ? (
        <g>
          <circle
            cx={cx - label.length * 3.1 - 10}
            cy={cy}
            r={5}
            fill="none"
            stroke={p[fg]}
            strokeWidth={1.5}
            strokeDasharray="20 12"
          />
          <T x={cx + 6} y={cy + 4} size={12} weight={600} fill={fg} anchor="middle">
            {label}
          </T>
        </g>
      ) : (
        <T x={cx} y={cy + 4} size={12} weight={600} fill={fg} anchor="middle">
          {label}
        </T>
      )}
    </g>
  );
}

export type InputState = "default" | "focus" | "filled" | "error" | "disabled" | "read-only";
/** Field block: 16 label + 36 field + 12 help = 64 tall. */
export function Input({
  x,
  y,
  w,
  label,
  value,
  placeholder,
  state = "default",
  unit,
  help,
}: {
  x: number;
  y: number;
  w: number;
  label?: string;
  value?: string;
  placeholder?: string;
  state?: InputState;
  unit?: string;
  help?: string;
}) {
  const p = usePalette();
  const fy = label ? y + 16 : y;
  const stroke: Tone = state === "error" ? "crit" : state === "focus" ? "info" : "line";
  const fill: Tone = state === "disabled" || state === "read-only" ? "bg" : "panel";
  const shown = state === "default" || state === "focus" ? value : (value ?? "");
  return (
    <g>
      {label ? (
        <T x={x} y={y + 10} size={11} weight={600} fill="sub">
          {label}
        </T>
      ) : null}
      {state === "focus" ? (
        <rect
          x={x - 3}
          y={fy - 3}
          width={w + 6}
          height={42}
          rx={6}
          fill="none"
          stroke={p.infoSoft}
          strokeWidth={3}
        />
      ) : null}
      <R
        x={x}
        y={fy}
        w={w}
        h={36}
        fill={fill}
        stroke={stroke}
        sw={state === "error" || state === "focus" ? 1.5 : 1}
        dash={state === "read-only" ? "3 3" : undefined}
      />
      {shown ? (
        <T
          x={x + 12}
          y={fy + 23}
          size={13}
          fill={state === "disabled" ? "faint" : "ink"}
          mono={!!unit}
        >
          {shown}
        </T>
      ) : placeholder ? (
        <T x={x + 12} y={fy + 23} size={13} fill="faint">
          {placeholder}
        </T>
      ) : null}
      {state === "focus" && !shown ? (
        <rect x={x + 12} y={fy + 10} width={1.5} height={16} fill={p.ink} />
      ) : null}
      {unit ? (
        <g>
          <line x1={x + w - 44} y1={fy} x2={x + w - 44} y2={fy + 36} stroke={p.line} />
          <T x={x + w - 22} y={fy + 23} size={11} fill="sub" anchor="middle" mono>
            {unit}
          </T>
        </g>
      ) : null}
      {help ? (
        <T x={x} y={fy + 50} size={11} fill={state === "error" ? "crit" : "sub"}>
          {help}
        </T>
      ) : null}
    </g>
  );
}

export type MetricState = "default" | "loading" | "stale" | "breached";
export function Metric({
  x,
  y,
  w,
  h = 104,
  label,
  value,
  unit,
  delta,
  state = "default",
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  value: string;
  unit?: string;
  delta?: string;
  state?: MetricState;
}) {
  const p = usePalette();
  const breached = state === "breached";
  return (
    <g>
      <R
        x={x}
        y={y}
        w={w}
        h={h}
        fill={breached ? "critSoft" : "panel"}
        stroke={breached ? "crit" : "line"}
        sw={breached ? 1.5 : 1}
      />
      {breached ? <rect x={x} y={y} width={4} height={h} fill={p.crit} /> : null}
      <T x={x + 16} y={y + 26} size={11} weight={600} fill="sub">
        {label}
      </T>
      {state === "loading" ? (
        <g>
          <R x={x + 16} y={y + 44} w={w * 0.5} h={24} r={2} fill="bg" />
          <R x={x + 16} y={y + 78} w={w * 0.3} h={10} r={2} fill="bg" />
        </g>
      ) : (
        <g>
          <T
            x={x + 16}
            y={y + 66}
            size={30}
            weight={700}
            fill={breached ? "crit" : state === "stale" ? "faint" : "ink"}
            w={value.length * 17}
          >
            {value}
          </T>
          {unit ? (
            <T x={x + 22 + value.length * 17} y={y + 66} size={13} fill="sub">
              {unit}
            </T>
          ) : null}
          {state === "stale" ? (
            <T x={x + 16} y={y + 88} size={11} fill="warn">
              Last update 14 min ago
            </T>
          ) : delta ? (
            <T x={x + 16} y={y + 88} size={11} fill={breached ? "crit" : "sub"}>
              {delta}
            </T>
          ) : null}
        </g>
      )}
    </g>
  );
}

export type Cell =
  string | { badge: BadgeTone; label: string } | { mono: string } | { strong: string };
export interface Col {
  label: string;
  w: number;
}
export function Table({
  x,
  y,
  w,
  cols,
  rows,
  rowH = 40,
  selected,
}: {
  x: number;
  y: number;
  w: number;
  cols: Col[];
  rows: Cell[][];
  rowH?: number;
  selected?: number;
}) {
  const p = usePalette();
  const total = cols.reduce((sum, col) => sum + col.w, 0);
  const xs: number[] = [];
  let acc = x + 16;
  for (const col of cols) {
    xs.push(acc);
    acc += (col.w / total) * (w - 32);
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={36} fill={p.bg} />
      <line x1={x} y1={y + 36} x2={x + w} y2={y + 36} stroke={p.line} />
      {cols.map((col, i) => (
        <T key={col.label} x={xs[i] ?? x} y={y + 22} size={11} weight={600} fill="sub">
          {col.label}
        </T>
      ))}
      {rows.map((row, r) => {
        const ry = y + 36 + r * rowH;
        return (
          <g key={r}>
            {selected === r ? (
              <rect x={x} y={ry} width={w} height={rowH} fill={p.accentSoft} opacity={0.6} />
            ) : null}
            <line x1={x} y1={ry + rowH} x2={x + w} y2={ry + rowH} stroke={p.line} />
            {row.map((cell, c) => {
              const cx = xs[c] ?? x;
              const ty = ry + rowH / 2 + 4;
              if (typeof cell === "string")
                return (
                  <T key={c} x={cx} y={ty} size={12} fill="ink">
                    {cell}
                  </T>
                );
              if ("badge" in cell)
                return (
                  <Badge
                    key={c}
                    x={cx}
                    y={ry + rowH / 2 - 10}
                    tone={cell.badge}
                    label={cell.label}
                  />
                );
              if ("mono" in cell)
                return (
                  <T key={c} x={cx} y={ty} size={11.5} fill="sub" mono>
                    {cell.mono}
                  </T>
                );
              return (
                <T key={c} x={cx} y={ty} size={12} weight={600}>
                  {cell.strong}
                </T>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

export type AlertTone = "info" | "warn" | "crit";
export function AlertBar({
  x,
  y,
  w,
  h = 44,
  tone,
  title,
  text,
  action,
  dismiss,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  tone: AlertTone;
  title: string;
  text?: string;
  action?: string;
  dismiss?: boolean;
}) {
  const p = usePalette();
  const soft: Tone = tone === "crit" ? "critSoft" : tone === "warn" ? "warnSoft" : "infoSoft";
  const titleW = title.length * 6.9;
  return (
    <g>
      <R x={x} y={y} w={w} h={h} fill={soft} stroke={tone} />
      <rect x={x} y={y} width={4} height={h} fill={p[tone]} />
      {tone === "info" ? (
        <circle cx={x + 24} cy={y + h / 2} r={5} fill={p[tone]} />
      ) : (
        <path d={`M${x + 24} ${y + h / 2 - 6} l7 12 h-14 z`} fill={p[tone]} />
      )}
      <T x={x + 42} y={y + h / 2 + 4} size={12.5} weight={600} fill={tone}>
        {title}
      </T>
      {text ? (
        <T x={x + 52 + titleW} y={y + h / 2 + 4} size={12} fill="ink">
          {text}
        </T>
      ) : null}
      {action ? (
        <Btn
          x={x + w - 120 - (dismiss ? 32 : 0)}
          y={y + (h - 28) / 2}
          w={108}
          h={28}
          label={action}
          kind="secondary"
        />
      ) : null}
      {dismiss ? (
        <path
          d={`M${x + w - 26} ${y + h / 2 - 5} l10 10 M${x + w - 16} ${y + h / 2 - 5} l-10 10`}
          stroke={p.sub}
          strokeWidth={1.5}
        />
      ) : null}
    </g>
  );
}

export type NavState = "default" | "hover" | "active" | "focus" | "disabled" | "collapsed";
export function NavItem({
  x,
  y,
  w,
  label,
  state = "default",
}: {
  x: number;
  y: number;
  w: number;
  label: string;
  state?: NavState;
}) {
  const p = usePalette();
  const active = state === "active";
  const collapsed = state === "collapsed";
  const width = collapsed ? 36 : w;
  return (
    <g>
      {state === "focus" ? (
        <rect
          x={x - 2}
          y={y - 2}
          width={width + 4}
          height={40}
          rx={5}
          fill="none"
          stroke="#7FB0F2"
          strokeWidth={2}
        />
      ) : null}
      {active || state === "hover" ? (
        <rect x={x} y={y} width={width} height={36} rx={4} fill={active ? p.accent : p.navyLine} />
      ) : null}
      <rect
        x={x + 11}
        y={y + 11}
        width={14}
        height={14}
        rx={2}
        fill="none"
        stroke={active ? p.white : p.onNavy}
        strokeWidth={1.5}
        opacity={state === "disabled" ? 0.35 : 1}
      />
      {collapsed ? null : (
        <g opacity={state === "disabled" ? 0.35 : 1}>
          <T
            x={x + 36}
            y={y + 22.5}
            size={13}
            weight={active ? 600 : 400}
            fill={active ? "white" : "onNavy"}
          >
            {label}
          </T>
        </g>
      )}
    </g>
  );
}

export function Chart({
  x,
  y,
  w,
  h,
  data,
  limit,
  tone = "accent",
  bare,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  data: number[];
  limit?: number;
  tone?: Tone;
  bare?: boolean;
}) {
  const p = usePalette();
  const max = Math.max(...data, limit ?? 0) * 1.08;
  const min = Math.min(...data) * 0.92;
  const py = (v: number) => y + h - ((v - min) / (max - min)) * h;
  const pts = data
    .map((d, i) => `${(x + (i / (data.length - 1)) * w).toFixed(1)},${py(d).toFixed(1)}`)
    .join(" ");
  return (
    <g>
      {bare
        ? null
        : [0, 1, 2, 3].map((i) => (
            <line
              key={i}
              x1={x}
              x2={x + w}
              y1={y + (h / 3) * i}
              y2={y + (h / 3) * i}
              stroke={p.line}
              strokeDasharray={i === 3 ? undefined : "2 4"}
            />
          ))}
      {limit !== undefined ? (
        <line
          x1={x}
          x2={x + w}
          y1={py(limit)}
          y2={py(limit)}
          stroke={p.crit}
          strokeDasharray="6 4"
          strokeWidth={1.25}
        />
      ) : null}
      <polyline
        points={pts}
        fill="none"
        stroke={p[tone]}
        strokeWidth={bare ? 1.5 : 2}
        strokeLinejoin="round"
      />
    </g>
  );
}

export function DialogBox({
  x,
  y,
  w,
  h,
  title,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  children?: ReactNode;
}) {
  const p = usePalette();
  return (
    <g>
      <rect x={x + 2} y={y + 6} width={w} height={h} rx={6} fill="#0B1218" opacity={0.18} />
      <R x={x} y={y} w={w} h={h} r={6} fill="panel" stroke="line" />
      <T x={x + 24} y={y + 36} size={16} weight={600}>
        {title}
      </T>
      <path
        d={`M${x + w - 34} ${y + 25} l10 10 M${x + w - 24} ${y + 25} l-10 10`}
        stroke={p.sub}
        strokeWidth={1.5}
      />
      <line x1={x} x2={x + w} y1={y + 56} y2={y + 56} stroke={p.line} />
      {children}
    </g>
  );
}

const NAV = ["Overview", "Equipment", "Alarms", "Incidents", "Sensors", "Users"];
/** Application shell of Halden Monitor: 224 sidebar, 56 top bar, 1440 x 900. */
export function Shell({
  active,
  title,
  children,
}: {
  active: string;
  title: string;
  children: ReactNode;
}) {
  const p = usePalette();
  return (
    <g>
      <rect x={0} y={0} width={1440} height={900} fill={p.bg} />
      <rect x={0} y={0} width={224} height={900} fill={p.navy} />
      <rect x={24} y={22} width={16} height={16} fill={p.accent} />
      <T x={50} y={36} size={15} weight={700} fill="white">
        HALDEN
      </T>
      <line x1={0} x2={224} y1={60} y2={60} stroke={p.navyLine} />
      {NAV.map((label, i) => (
        <NavItem
          key={label}
          x={12}
          y={76 + i * 40}
          w={200}
          label={label}
          state={label === active ? "active" : "default"}
        />
      ))}
      <T x={24} y={872} size={11} fill="onNavy">
        Plant Nord · Line 3
      </T>
      <rect x={224} y={0} width={1216} height={56} fill={p.panel} />
      <line x1={224} x2={1440} y1={56} y2={56} stroke={p.line} />
      <T x={256} y={34} size={16} weight={600}>
        {title}
      </T>
      <R x={1100} y={12} w={240} h={32} fill="bg" stroke="line" />
      <T x={1114} y={33} size={12} fill="faint">
        Search equipment, tags…
      </T>
      <circle cx={1392} cy={28} r={14} fill={p.accentSoft} />
      <T x={1392} y={32} size={11} weight={600} fill="accent" anchor="middle">
        IK
      </T>
      {children}
    </g>
  );
}

export const PRESSURE = [
  41, 42, 41.5, 43, 42.2, 44, 43.1, 45.5, 44.8, 46, 47.2, 46.1, 48.5, 49, 48.2, 50.4, 51.8, 51,
  52.6, 53.9, 53.1, 54.8,
];
export const SPARK_A = [3, 4, 3.5, 5, 4.2, 4.8, 6, 5.4, 6.2, 7];
export const SPARK_B = [8, 7.5, 7.8, 7, 6.4, 6.9, 6, 5.5, 5.8, 5];
export const SPARK_C = [4, 4.2, 4.1, 4.4, 4.3, 4.2, 4.5, 4.4, 4.6, 4.5];
