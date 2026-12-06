/**
 * Component and brand specimens of the demonstration project, 360 x 200 each.
 * Only specimens that the fixtures reference exist here: a state without registered
 * design evidence has no renderer and shows as an empty region in the interface.
 */
import type { ReactNode } from "react";
import {
  AlertBar,
  Badge,
  Btn,
  Chart,
  DialogBox,
  HALDEN,
  Input,
  Metric,
  NavItem,
  PRESSURE,
  R,
  SPARK_A,
  T,
  Table,
  type BtnState,
  type Cell,
  type InputState,
  type NavState,
} from "./kit";

export const SPECIMEN_SIZE = { width: 360, height: 200 } as const;

const ROWS: Cell[][] = [
  [{ strong: "Compressor C-204" }, { badge: "crit", label: "Alarm" }, { mono: "54.8 bar" }],
  [{ strong: "Pump P-118" }, { badge: "warn", label: "Warning" }, { mono: "71.2 °C" }],
  [{ strong: "Conveyor CV-07" }, { badge: "ok", label: "Running" }, { mono: "1.8 m/s" }],
  [{ strong: "Chiller CH-02" }, { badge: "ok", label: "Running" }, { mono: "6.4 °C" }],
];
const COLS = [
  { label: "Equipment", w: 3 },
  { label: "State", w: 2 },
  { label: "Reading", w: 1.6 },
];

const bg = (tone: "bg" | "navy" | "panel" = "bg") => (
  <rect width={360} height={200} fill={HALDEN[tone]} />
);
const button = (state: BtnState) => (
  <g>
    {bg()}
    <Btn x={104} y={84} w={152} label="Acknowledge" state={state} />
  </g>
);
const input = (state: InputState, value?: string, help?: string) => (
  <g>
    {bg()}
    <Input
      x={60}
      y={64}
      w={240}
      label="High limit"
      state={state}
      {...(value ? { value } : { placeholder: "Enter value" })}
      {...(help ? { help } : {})}
    />
  </g>
);
const nav = (state: NavState) => (
  <g>
    {bg("navy")}
    <NavItem x={80} y={82} w={200} label="Equipment" state={state} />
  </g>
);
const table = (body: ReactNode) => (
  <g>
    {bg()}
    <g transform="translate(18 14) scale(0.72)">
      <R x={0} y={0} w={450} h={238} fill="panel" stroke="line" />
      {body}
    </g>
  </g>
);
const tableHead = <Table x={1} y={1} w={448} cols={COLS} rows={[]} />;

const SPECIMENS: Record<string, () => ReactNode> = {
  "button/main": () => (
    <g>
      {bg()}
      <Btn x={36} y={84} w={120} label="Acknowledge" />
      <Btn x={168} y={84} w={84} label="Export" kind="secondary" />
      <Btn x={264} y={84} w={64} label="Shelve" kind="danger" />
    </g>
  ),
  "button/default": () => button("default"),
  "button/hover": () => button("hover"),
  "button/focus": () => button("focus"),
  "button/active": () => button("active"),
  "button/disabled": () => button("disabled"),
  "button/loading": () => button("loading"),
  "button/v-primary": () => button("default"),
  "button/v-secondary": () => (
    <g>
      {bg()}
      <Btn x={104} y={84} w={152} label="Export" kind="secondary" />
    </g>
  ),
  "button/v-danger": () => (
    <g>
      {bg()}
      <Btn x={104} y={84} w={152} label="Shelve alarm" kind="danger" />
    </g>
  ),

  "text-input/main": () => input("filled", "52.0"),
  "text-input/default": () => input("default"),
  "text-input/focus": () => input("focus"),
  "text-input/filled": () => input("filled", "52.0"),
  "text-input/error": () => input("error", "abc", "Enter a number."),
  "text-input/disabled": () => input("disabled", "Locked by shift"),
  "text-input/v-default": () => input("filled", "Discharge pressure"),
  "text-input/v-unit": () => (
    <g>
      {bg()}
      <Input x={60} y={64} w={240} label="High limit" value="52.0" unit="bar" state="filled" />
    </g>
  ),

  "data-table/main": () => table(<Table x={1} y={1} w={448} cols={COLS} rows={ROWS} rowH={50} />),
  "data-table/default": () =>
    table(<Table x={1} y={1} w={448} cols={COLS} rows={ROWS} rowH={50} />),
  "data-table/loading": () =>
    table(
      <g>
        {tableHead}
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <R x={17} y={58 + i * 50} w={170 - i * 18} h={12} r={2} fill="bg" />
            <R x={222} y={58 + i * 50} w={70} h={12} r={2} fill="bg" />
            <R x={350} y={58 + i * 50} w={60} h={12} r={2} fill="bg" />
            <line x1={0} x2={450} y1={87 + i * 50} y2={87 + i * 50} stroke={HALDEN.line} />
          </g>
        ))}
      </g>,
    ),
  "data-table/empty": () =>
    table(
      <g>
        {tableHead}
        <R x={207} y={84} w={36} h={36} fill="bg" stroke="line" />
        <line x1={216} x2={234} y1={102} y2={102} stroke={HALDEN.faint} strokeWidth={2} />
        <T x={225} y={150} size={14} weight={600} anchor="middle">
          No incidents in the selected period
        </T>
        <T x={225} y={172} size={12} fill="sub" anchor="middle">
          Adjust the time range or clear filters.
        </T>
      </g>,
    ),
  "data-table/error": () =>
    table(
      <g>
        {tableHead}
        <AlertBar x={24} y={84} w={402} h={52} tone="crit" title="Data unavailable" />
        <Btn x={177} y={156} w={96} label="Retry" kind="secondary" />
      </g>,
    ),
  "data-table/filtered": () =>
    table(
      <g>
        <Table x={1} y={37} w={448} cols={COLS} rows={ROWS.slice(0, 2)} rowH={50} />
        <rect x={1} y={1} width={448} height={36} fill={HALDEN.accentSoft} />
        <T x={17} y={24} size={12} weight={600} fill="accent">
          Area: Line 3 ×
        </T>
        <T x={432} y={24} size={11} fill="sub" anchor="end" mono>
          2 of 15
        </T>
      </g>,
    ),

  "status-badge/main": () => (
    <g>
      {bg()}
      <Badge x={48} y={68} tone="ok" label="Running" />
      <Badge x={148} y={68} tone="warn" label="Warning" />
      <Badge x={248} y={68} tone="crit" label="Critical" />
      <Badge x={98} y={112} tone="off" label="Offline" />
      <Badge x={198} y={112} tone="info" label="Notice" />
    </g>
  ),
  "status-badge/default": () => (
    <g>
      {bg()}
      <Badge x={143} y={90} tone="warn" label="Warning" />
    </g>
  ),
  "status-badge/live": () => (
    <g>
      {bg()}
      <Badge x={149} y={90} tone="crit" label="Alarm" live />
    </g>
  ),
  "status-badge/v-ok": () => (
    <g>
      {bg()}
      <Badge x={143} y={90} tone="ok" label="Running" />
    </g>
  ),
  "status-badge/v-warning": () => (
    <g>
      {bg()}
      <Badge x={143} y={90} tone="warn" label="Warning" />
    </g>
  ),
  "status-badge/v-critical": () => (
    <g>
      {bg()}
      <Badge x={142} y={90} tone="crit" label="Critical" />
    </g>
  ),
  "status-badge/v-offline": () => (
    <g>
      {bg()}
      <Badge x={145} y={90} tone="off" label="Offline" />
    </g>
  ),

  "alert/main": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="crit" title="Compressor C-204 over pressure" />
    </g>
  ),
  "alert/default": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="warn" title="Sensor drift suspected" />
    </g>
  ),
  "alert/dismissible": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="info" title="Maintenance window" dismiss />
    </g>
  ),
  "alert/with-action": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="crit" title="C-204" action="Acknowledge" />
    </g>
  ),
  "alert/v-info": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="info" title="Changes apply at next scan" />
    </g>
  ),
  "alert/v-warning": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="warn" title="Sensor drift suspected" />
    </g>
  ),
  "alert/v-critical": () => (
    <g>
      {bg()}
      <AlertBar x={24} y={78} w={312} tone="crit" title="Compressor C-204 over pressure" />
    </g>
  ),

  "metric-card/main": () => (
    <g>
      {bg()}
      <Metric
        x={60}
        y={48}
        w={240}
        label="Plant availability"
        value="97.4"
        unit="%"
        delta="+0.6 vs. last shift"
      />
    </g>
  ),
  "metric-card/default": () => (
    <g>
      {bg()}
      <Metric
        x={60}
        y={48}
        w={240}
        label="Plant availability"
        value="97.4"
        unit="%"
        delta="+0.6 vs. last shift"
      />
    </g>
  ),
  "metric-card/loading": () => (
    <g>
      {bg()}
      <Metric x={60} y={48} w={240} label="Energy today" value="412" state="loading" />
    </g>
  ),
  "metric-card/stale": () => (
    <g>
      {bg()}
      <Metric x={60} y={48} w={240} label="Throughput" value="1284" unit="u/h" state="stale" />
    </g>
  ),
  "metric-card/breached": () => (
    <g>
      {bg()}
      <Metric
        x={60}
        y={48}
        w={240}
        label="Line 3 discharge"
        value="54.8"
        unit="bar"
        delta="Limit 52.0 bar"
        state="breached"
      />
    </g>
  ),

  "dialog/main": () => (
    <g>
      <rect width={360} height={200} fill="#5F6871" />
      <g transform="translate(40 22) scale(0.56)">
        <DialogBox x={0} y={0} w={500} h={270} title="Invite user">
          <Input
            x={24}
            y={80}
            w={452}
            label="Email"
            value="nora.vik@halden.example"
            state="filled"
          />
          <line x1={0} x2={500} y1={206} y2={206} stroke={HALDEN.line} />
          <Btn x={272} y={222} w={96} label="Cancel" kind="secondary" />
          <Btn x={380} y={222} w={96} label="Send invite" />
        </DialogBox>
      </g>
    </g>
  ),
  "dialog/open": () => SPECIMENS["dialog/main"]?.(),
  "dialog/confirm": () => (
    <g>
      <rect width={360} height={200} fill="#5F6871" />
      <g transform="translate(40 30) scale(0.56)">
        <DialogBox x={0} y={0} w={500} h={240} title="Shelve alarm PT-204-A?">
          <T x={24} y={100} size={14} fill="sub">
            The alarm stays hidden for 8 hours.
          </T>
          <T x={24} y={124} size={14} fill="sub">
            This is recorded with your name.
          </T>
          <line x1={0} x2={500} y1={176} y2={176} stroke={HALDEN.line} />
          <Btn x={260} y={192} w={96} label="Cancel" kind="secondary" />
          <Btn x={368} y={192} w={108} label="Shelve alarm" kind="danger" />
        </DialogBox>
      </g>
    </g>
  ),

  "navigation-item/main": () => (
    <g>
      {bg("navy")}
      <NavItem x={80} y={42} w={200} label="Overview" />
      <NavItem x={80} y={82} w={200} label="Equipment" state="active" />
      <NavItem x={80} y={122} w={200} label="Alarms" />
    </g>
  ),
  "navigation-item/default": () => nav("default"),
  "navigation-item/hover": () => nav("hover"),
  "navigation-item/active": () => nav("active"),
  "navigation-item/focus": () => nav("focus"),
  "navigation-item/disabled": () => nav("disabled"),
  "navigation-item/collapsed": () => (
    <g>
      {bg("navy")}
      <NavItem x={162} y={82} w={200} label="Equipment" state="collapsed" />
    </g>
  ),

  "sparkline/proposed": () => (
    <g>
      {bg()}
      <R x={60} y={50} w={240} h={100} fill="panel" stroke="line" />
      <T x={76} y={74} size={11} weight={600} fill="sub">
        Bearing temp.
      </T>
      <Chart x={76} y={92} w={208} h={40} data={SPARK_A} tone="warn" bare />
    </g>
  ),

  "brand/logo-primary": () => (
    <g>
      <rect width={360} height={200} fill="#FFFFFF" />
      <rect x={96} y={82} width={36} height={36} fill={HALDEN.accent} />
      <T x={146} y={113} size={38} weight={700}>
        HALDEN
      </T>
    </g>
  ),
  "brand/logo-inverse": () => (
    <g>
      {bg("navy")}
      <rect x={96} y={82} width={36} height={36} fill={HALDEN.accent} />
      <T x={146} y={113} size={38} weight={700} fill="white">
        HALDEN
      </T>
    </g>
  ),
  "brand/logo-mark": () => (
    <g>
      {bg()}
      <rect x={148} y={68} width={64} height={64} fill={HALDEN.accent} />
    </g>
  ),
  "brand/motif-signal": () => (
    <g>
      {bg("navy")}
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={0} x2={360} y1={40 + i * 32} y2={40 + i * 32} stroke={HALDEN.navyLine} />
      ))}
      <Chart x={0} y={50} w={360} h={110} data={PRESSURE} bare />
    </g>
  ),
  "brand/motif-square": () => (
    <g>
      <rect width={360} height={200} fill="#FFFFFF" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect
          key={i}
          x={48 + i * 46}
          y={84}
          width={32}
          height={32}
          fill={i === 3 ? HALDEN.accent : "none"}
          stroke={i === 3 ? HALDEN.accent : HALDEN.line}
          strokeWidth={1.5}
        />
      ))}
    </g>
  ),
  "brand/icons": () => (
    <g>
      <rect width={360} height={200} fill="#FFFFFF" />
      {[0, 1, 2, 3, 4].map((i) => {
        const x = 54 + i * 56;
        return (
          <g key={i} stroke={HALDEN.ink} strokeWidth={1.5} fill="none">
            <rect x={x} y={84} width={32} height={32} stroke={HALDEN.line} strokeDasharray="2 3" />
            {i === 0 ? <path d={`M${x + 6} ${x * 0 + 108} l6 -10 l5 6 l9 -14`} /> : null}
            {i === 1 ? <path d={`M${x + 16} 90 l10 18 h-20 z`} /> : null}
            {i === 2 ? <circle cx={x + 16} cy={100} r={9} /> : null}
            {i === 3 ? <path d={`M${x + 7} 93 h18 M${x + 7} 100 h18 M${x + 7} 107 h18`} /> : null}
            {i === 4 ? <path d={`M${x + 8} 92 h16 v16 h-16 z M${x + 12} 100 h8`} /> : null}
          </g>
        );
      })}
    </g>
  ),
};

export function renderSpecimen(variant: string): ReactNode {
  return SPECIMENS[variant]?.() ?? null;
}
export const hasSpecimen = (variant: string) => variant in SPECIMENS;
