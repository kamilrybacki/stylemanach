/**
 * Demonstration artifacts of the sample project "Halden Monitor".
 * Each renderer draws one saved design at its native pixel size; `variant` selects the revision.
 * Coordinates referenced by demonstration validation findings are documented next to the element.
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
  Panel,
  R,
  SPARK_A,
  SPARK_B,
  SPARK_C,
  Shell,
  T,
  Table,
  Wire,
  badgeWidth,
  type BadgeTone,
  type Cell,
} from "./kit";

interface Fixture {
  width: number;
  height: number;
  render: (variant: string) => ReactNode;
}

const wrap = (variant: string, node: ReactNode) => <Wire on={variant === "wire"}>{node}</Wire>;

const ALARMS: { title: string; tag: string; tone: BadgeTone; label: string }[] = [
  { title: "Discharge pressure high", tag: "PT-204-A · 08:42", tone: "crit", label: "Critical" },
  { title: "Bearing temperature rising", tag: "TT-118-C · 08:31", tone: "warn", label: "Warning" },
  { title: "Coolant flow below setpoint", tag: "FT-090-B · 08:07", tone: "warn", label: "Warning" },
  { title: "Vibration sensor offline", tag: "VT-311-A · 07:55", tone: "off", label: "Offline" },
  { title: "Filter differential pressure", tag: "PD-027-A · 07:12", tone: "info", label: "Notice" },
];

const EQUIPMENT: Cell[][] = [
  [
    { strong: "Compressor C-204" },
    "Line 3",
    { badge: "crit", label: "Alarm" },
    { mono: "54.8 bar" },
    { mono: "08:42:10" },
  ],
  [
    { strong: "Pump P-118" },
    "Line 3",
    { badge: "warn", label: "Warning" },
    { mono: "71.2 °C" },
    { mono: "08:41:58" },
  ],
  [
    { strong: "Conveyor CV-07" },
    "Line 2",
    { badge: "ok", label: "Running" },
    { mono: "1.8 m/s" },
    { mono: "08:42:03" },
  ],
  [
    { strong: "Chiller CH-02" },
    "Utilities",
    { badge: "ok", label: "Running" },
    { mono: "6.4 °C" },
    { mono: "08:41:44" },
  ],
  [
    { strong: "Mixer M-031" },
    "Line 1",
    { badge: "off", label: "Offline" },
    { mono: "—" },
    { mono: "07:55:19" },
  ],
];

function Dashboard(variant: string) {
  const full = variant !== "r2";
  return (
    <Shell active="Overview" title="Plant overview">
      {full ? (
        <AlertBar
          x={256}
          y={76}
          w={1152}
          tone="crit"
          title="Compressor C-204"
          text="Discharge pressure above limit for 6 min"
          action="Acknowledge"
        />
      ) : null}
      <Metric
        x={256}
        y={136}
        w={276}
        label="Plant availability"
        value="97.4"
        unit="%"
        delta="+0.6 vs. last shift"
      />
      <Metric
        x={548}
        y={136}
        w={276}
        label="Active alarms"
        value="7"
        delta="2 critical · 3 warning"
      />
      <Metric
        x={840}
        y={136}
        w={276}
        label="Energy today"
        value="412"
        unit="MWh"
        delta="Within budget"
      />
      {/* Finding region (r3): 1132,136 276x104 — undeclared "breached" state */}
      <Metric
        x={1132}
        y={136}
        w={276}
        label="Line 3 discharge"
        value="54.8"
        unit="bar"
        delta="Limit 52.0 bar"
        state={full ? "breached" : "default"}
      />
      <Panel x={256} y={256} w={744} h={340} title="Discharge pressure — Line 3">
        <T x={984} y={283} size={11} fill="sub" anchor="end" mono>
          last 6 h · 1 min
        </T>
        <Chart x={280} y={312} w={696} h={252} data={PRESSURE} limit={52} />
      </Panel>
      <Panel x={1016} y={256} w={392} h={340} title="Open alarms">
        {ALARMS.map((alarm, i) => {
          const ry = 300 + i * 56;
          return (
            <g key={alarm.title}>
              <line x1={1016} x2={1408} y1={ry - 6} y2={ry - 6} stroke={HALDEN.line} />
              <T x={1032} y={ry + 16} size={12.5} weight={600}>
                {alarm.title}
              </T>
              <T x={1032} y={ry + 34} size={11} fill="sub" mono>
                {alarm.tag}
              </T>
              {/* Finding region (r3): row 1 badge at 1320,360 72x20 */}
              <Badge
                x={1392 - badgeWidth(alarm.label)}
                y={ry + 4}
                tone={alarm.tone}
                label={alarm.label}
              />
            </g>
          );
        })}
      </Panel>
      <Panel x={256} y={612} w={1152} h={256}>
        <Table
          x={257}
          y={613}
          w={1150}
          cols={[
            { label: "Equipment", w: 3 },
            { label: "Area", w: 2 },
            { label: "State", w: 2 },
            { label: "Reading", w: 2 },
            { label: "Updated", w: 1.5 },
          ]}
          rows={EQUIPMENT}
          rowH={43}
        />
      </Panel>
    </Shell>
  );
}

function EquipmentDetail(variant: string) {
  const sparks = variant !== "r2";
  return (
    <Shell active="Equipment" title="Equipment">
      <T x={256} y={86} size={12} fill="sub">
        Equipment / Line 3 / Compressor C-204
      </T>
      <T x={256} y={124} size={26} weight={700}>
        Compressor C-204
      </T>
      <Badge x={500} y={106} tone="crit" label="Alarm" live />
      <Btn x={1168} y={100} w={116} label="Acknowledge" />
      <Btn x={1296} y={100} w={112} label="Export" kind="secondary" />
      {["Overview", "Sensors", "Maintenance", "History"].map((tab, i) => (
        <T
          key={tab}
          x={256 + i * 104}
          y={162}
          size={13}
          weight={i === 0 ? 600 : 400}
          fill={i === 0 ? "accent" : "sub"}
        >
          {tab}
        </T>
      ))}
      <line x1={256} x2={1408} y1={172} y2={172} stroke={HALDEN.line} />
      <rect x={256} y={170} width={62} height={2} fill={HALDEN.accent} />
      <Panel x={256} y={188} w={760} h={sparks ? 348 : 484} title="Discharge pressure">
        <Chart x={280} y={240} w={712} h={sparks ? 268 : 404} data={PRESSURE} limit={52} />
      </Panel>
      {sparks
        ? [
            { label: "Bearing temp.", value: "71.2 °C", data: SPARK_A, tone: "warn" as const },
            { label: "Motor current", value: "184 A", data: SPARK_B, tone: "accent" as const },
            { label: "Vibration", value: "4.5 mm/s", data: SPARK_C, tone: "accent" as const },
          ].map((s, i) => {
            const x = 256 + i * 258.5;
            return (
              <g key={s.label}>
                <Panel x={x} y={552} w={243} h={120} />
                <T x={x + 16} y={576} size={11} weight={600} fill="sub">
                  {s.label}
                </T>
                <T x={x + 16} y={602} size={18} weight={700}>
                  {s.value}
                </T>
                {/* Finding region (r3): first sparkline 272,616 211x40 — unregistered component */}
                <Chart x={x + 16} y={616} w={211} h={40} data={s.data} tone={s.tone} bare />
              </g>
            );
          })
        : null}
      <Panel x={1032} y={188} w={376} h={484} title="Properties">
        {[
          ["Asset tag", "C-204"],
          ["Type", "Screw compressor"],
          ["Manufacturer", "Nordtek AS"],
          ["Commissioned", "2021-03-14"],
          ["Operating hours", "38 412 h"],
          ["Next service", "2027-01-20"],
          ["Rated pressure", "52.0 bar"],
          ["Firmware", "4.8.1"],
        ].map(([k, v], i) => (
          <g key={k}>
            <line x1={1032} x2={1408} y1={232 + i * 52} y2={232 + i * 52} stroke={HALDEN.line} />
            <T x={1048} y={264 + i * 52} size={12} fill="sub">
              {k ?? ""}
            </T>
            <T x={1392} y={264 + i * 52} size={12.5} weight={600} anchor="end" mono>
              {v ?? ""}
            </T>
          </g>
        ))}
      </Panel>
      <Panel x={256} y={688} w={1152} h={180}>
        <Table
          x={257}
          y={689}
          w={1150}
          rowH={47}
          cols={[
            { label: "Time", w: 1.5 },
            { label: "Event", w: 4 },
            { label: "Severity", w: 2 },
            { label: "Operator", w: 2 },
          ]}
          rows={[
            [
              { mono: "08:42:10" },
              "Discharge pressure above limit",
              { badge: "crit", label: "Critical" },
              "—",
            ],
            [
              { mono: "08:31:02" },
              "Bearing temperature rising",
              { badge: "warn", label: "Warning" },
              "—",
            ],
            [
              { mono: "06:00:00" },
              "Shift handover recorded",
              { badge: "info", label: "Notice" },
              "I. Kvale",
            ],
          ]}
        />
      </Panel>
    </Shell>
  );
}

const INCIDENTS: { time: string; title: string; text: string; tone: BadgeTone; label: string }[] = [
  {
    time: "08:42",
    title: "Compressor C-204 over pressure",
    text: "Discharge pressure exceeded 52.0 bar. Awaiting acknowledgement.",
    tone: "crit",
    label: "Open",
  },
  {
    time: "07:55",
    title: "Vibration sensor VT-311-A offline",
    text: "No signal for 15 min. Maintenance ticket MT-2291 created.",
    tone: "off",
    label: "Tracked",
  },
  {
    time: "06:12",
    title: "Coolant leak at chiller CH-02",
    text: "Contained by operator. Root cause analysis scheduled.",
    tone: "warn",
    label: "Mitigated",
  },
  {
    time: "03:40",
    title: "Unplanned stop on conveyor CV-07",
    text: "Jam cleared after 11 min. Throughput restored.",
    tone: "ok",
    label: "Resolved",
  },
  {
    time: "Yesterday",
    title: "Power dip in utilities bus B",
    text: "UPS bridged 4 s. No equipment trip.",
    tone: "ok",
    label: "Resolved",
  },
  {
    time: "Yesterday",
    title: "Operator override on mixer M-031",
    text: "Manual mode used for batch 5521. Logged for review.",
    tone: "info",
    label: "Reviewed",
  },
];

function IncidentTimeline() {
  return (
    <Shell active="Incidents" title="Incidents">
      <Panel x={256} y={84} w={248} h={784} title="Filters">
        <Input x={272} y={128} w={216} label="Period" value="Last 24 hours" />
        <Input x={272} y={204} w={216} label="Area" value="All areas" />
        <T x={272} y={296} size={11} weight={600} fill="sub">
          Severity
        </T>
        {["Critical", "Warning", "Notice"].map((label, i) => (
          <g key={label}>
            <R
              x={272}
              y={310 + i * 30}
              w={16}
              h={16}
              r={3}
              fill={i < 2 ? "accent" : "panel"}
              stroke={i < 2 ? "accent" : "faint"}
            />
            <T x={298} y={323 + i * 30} size={12.5}>
              {label}
            </T>
          </g>
        ))}
        <Btn x={272} y={420} w={216} label="Clear filters" kind="secondary" />
      </Panel>
      <line x1={560} x2={560} y1={96} y2={856} stroke={HALDEN.line} strokeWidth={2} />
      {INCIDENTS.map((it, i) => {
        const y = 92 + i * 128;
        return (
          <g key={it.title}>
            <circle
              cx={560}
              cy={y + 28}
              r={6}
              fill={i === 0 ? HALDEN.crit : HALDEN.panel}
              stroke={i === 0 ? HALDEN.crit : HALDEN.faint}
              strokeWidth={2}
            />
            <Panel x={592} y={y} w={816} h={108} />
            <T x={612} y={y + 32} size={12} fill="sub" mono>
              {it.time}
            </T>
            <T x={708} y={y + 32} size={14} weight={600}>
              {it.title}
            </T>
            <T x={708} y={y + 58} size={12.5} fill="sub">
              {it.text}
            </T>
            <T x={708} y={y + 86} size={11} fill="faint" mono>{`INC-${4410 - i * 3}`}</T>
            <Badge x={1388 - badgeWidth(it.label)} y={y + 18} tone={it.tone} label={it.label} />
          </g>
        );
      })}
    </Shell>
  );
}

const ALARM_ROWS: Cell[][] = [
  ["Discharge pressure high", "PT-204-A", "Line 3", "Critical:crit", "Unacknowledged", "08:42:10"],
  [
    "Bearing temperature rising",
    "TT-118-C",
    "Line 3",
    "Warning:warn",
    "Unacknowledged",
    "08:31:02",
  ],
  [
    "Coolant flow below setpoint",
    "FT-090-B",
    "Utilities",
    "Warning:warn",
    "Acknowledged",
    "08:07:44",
  ],
  ["Vibration sensor offline", "VT-311-A", "Line 2", "Offline:off", "Shelved", "07:55:19"],
  ["Filter differential pressure", "PD-027-A", "Line 1", "Notice:info", "Acknowledged", "07:12:30"],
  ["Tank level low", "LT-044-A", "Utilities", "Warning:warn", "Acknowledged", "06:48:02"],
  ["Motor current imbalance", "IT-204-B", "Line 3", "Warning:warn", "Unacknowledged", "06:31:57"],
  ["Door interlock open", "ZS-012-A", "Line 1", "Notice:info", "Cleared", "06:02:11"],
  ["Lubrication pressure low", "PT-118-B", "Line 3", "Critical:crit", "Acknowledged", "05:44:40"],
  ["Ambient temperature high", "TT-900-A", "Control room", "Notice:info", "Cleared", "05:10:03"],
  ["Emergency stop circuit test", "ES-001", "Line 2", "Notice:info", "Cleared", "04:30:00"],
  ["Conveyor speed deviation", "ST-007-A", "Line 2", "Warning:warn", "Cleared", "03:40:26"],
  ["Compressed air pressure low", "PT-600-A", "Utilities", "Warning:warn", "Cleared", "02:18:09"],
  ["Battery voltage low", "ET-950-B", "Utilities", "Notice:info", "Cleared", "01:02:54"],
  ["Gateway heartbeat lost", "GW-03", "Line 1", "Offline:off", "Cleared", "00:14:31"],
].map((r): Cell[] => {
  const [label = "", tone = "info"] = (r[3] ?? "").split(":");
  return [
    { strong: r[0] ?? "" },
    { mono: r[1] ?? "" },
    r[2] ?? "",
    { badge: tone as BadgeTone, label },
    r[4] ?? "",
    { mono: r[5] ?? "" },
  ];
});
const ALARM_COLS = [
  { label: "Alarm", w: 4 },
  { label: "Tag", w: 1.6 },
  { label: "Area", w: 1.8 },
  { label: "Severity", w: 1.8 },
  { label: "State", w: 2 },
  { label: "Raised", w: 1.4 },
];

function AlarmManagement(variant: string) {
  return (
    <Shell active="Alarms" title="Alarm management">
      <Input x={256} y={76} w={300} placeholder="Filter by tag or text" />
      <Btn x={572} y={78} w={104} label="Severity ▾" kind="secondary" />
      <Btn x={688} y={78} w={84} label="Area ▾" kind="secondary" />
      <Btn x={784} y={78} w={88} label="State ▾" kind="secondary" />
      <T x={892} y={98} size={12} fill="sub">
        {variant === "r2" ? "15 alarms" : "2 selected · 15 alarms"}
      </T>
      <Btn x={1128} y={78} w={84} label="Shelve" kind="danger" />
      <Btn x={1224} y={78} w={184} label="Acknowledge selected" />
      <Panel x={256} y={128} w={1152} h={740}>
        <Table
          x={257}
          y={129}
          w={1150}
          rowH={46.8}
          cols={ALARM_COLS}
          rows={ALARM_ROWS}
          {...(variant === "r2" ? {} : { selected: 1 })}
        />
      </Panel>
    </Shell>
  );
}

function SensorConfiguration() {
  const rows: [string, string, string | undefined, string, string, string | undefined][] = [
    ["Tag", "PT-204-A", undefined, "Display name", "Discharge pressure", undefined],
    ["Low limit", "12.0", "bar", "High limit", "52.0", "bar"],
    ["Low-low limit", "8.0", "bar", "High-high limit", "56.0", "bar"],
    ["Deadband", "0.5", "bar", "Delay", "30", "s"],
    ["Sample interval", "1", "s", "Engineering unit", "bar", undefined],
  ];
  // Field rows sit on a 76 px pitch (52 block + 24 gap). Row 4 is drawn 2 px low:
  // finding region 280,344 320x26 — spacing off scale.
  const ys = [140, 216, 292, 370, 446];
  return (
    <Shell active="Sensors" title="Sensor configuration">
      <Panel x={256} y={84} w={720} h={784} title="PT-204-A · Discharge pressure transmitter">
        {rows.map((row, i) => {
          const y = ys[i] ?? 0;
          return (
            <g key={row[0]}>
              <Input
                x={280}
                y={y}
                w={320}
                label={row[0]}
                value={row[1]}
                state={i === 0 ? "read-only" : "filled"}
                {...(row[2] ? { unit: row[2] } : {})}
              />
              <Input
                x={632}
                y={y}
                w={320}
                label={row[3]}
                value={row[4]}
                state="filled"
                {...(row[5] ? { unit: row[5] } : {})}
              />
            </g>
          );
        })}
        <Input
          x={280}
          y={538}
          w={672}
          label="Alarm message"
          value="Discharge pressure {value} bar exceeds {limit"
          state="error"
          help="Unclosed placeholder: add “}” after limit."
        />
        <line x1={256} x2={976} y1={796} y2={796} stroke={HALDEN.line} />
        <Btn x={748} y={816} w={96} label="Cancel" kind="secondary" />
        <Btn x={856} y={816} w={96} label="Save" state="disabled" />
      </Panel>
      <Panel x={992} y={84} w={416} h={420} title="Live signal">
        <Chart x={1016} y={136} w={368} h={220} data={PRESSURE} limit={52} />
        <T x={1016} y={396} size={11} weight={600} fill="sub">
          Current value
        </T>
        <T x={1016} y={436} size={30} weight={700} fill="crit">
          54.8
        </T>
        <T x={1098} y={436} size={13} fill="sub">
          bar
        </T>
        <Badge x={1016} y={456} tone="crit" label="Above high limit" />
      </Panel>
      <AlertBar x={992} y={520} w={416} h={60} tone="info" title="Changes apply at next scan" />
    </Shell>
  );
}

function Authentication() {
  return (
    <g>
      <rect width={1440} height={900} fill={HALDEN.bg} />
      <rect width={600} height={900} fill={HALDEN.navy} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <line
          key={i}
          x1={0}
          x2={600}
          y1={540 + i * 52}
          y2={500 + i * 52}
          stroke={HALDEN.navyLine}
        />
      ))}
      <polyline
        points="0,720 90,690 180,700 270,640 360,655 450,590 540,600 600,560"
        fill="none"
        stroke={HALDEN.accent}
        strokeWidth={2.5}
      />
      <rect x={64} y={64} width={20} height={20} fill={HALDEN.accent} />
      <T x={96} y={81} size={18} weight={700} fill="white">
        HALDEN
      </T>
      <T x={64} y={300} size={44} weight={700} fill="white">
        Every line.
      </T>
      <T x={64} y={352} size={44} weight={700} fill="white">
        One picture.
      </T>
      <T x={64} y={400} size={15} fill="onNavy">
        Monitoring for plants that cannot stop.
      </T>
      <T x={760} y={300} size={28} weight={700}>
        Sign in
      </T>
      <T x={760} y={328} size={13} fill="sub">
        Use your plant account.
      </T>
      <Input
        x={760}
        y={360}
        w={360}
        label="Email"
        value="ingrid.kvale@halden.example"
        state="filled"
      />
      <Input x={760} y={436} w={360} label="Password" state="focus" />
      <Btn x={760} y={520} w={360} h={40} label="Sign in" />
      <T x={940} y={596} size={12.5} fill="accent" anchor="middle" weight={600}>
        Use single sign-on
      </T>
      <T x={760} y={840} size={11} fill="faint" mono>
        Halden Monitor 4.8 · Plant Nord
      </T>
    </g>
  );
}

const USERS: Cell[][] = [
  [
    { strong: "Ingrid Kvale" },
    "ingrid.kvale@halden.example",
    "Shift supervisor",
    { badge: "ok", label: "Active" },
    { mono: "08:40" },
  ],
  [
    { strong: "Mats Oddland" },
    "mats.oddland@halden.example",
    "Operator",
    { badge: "ok", label: "Active" },
    { mono: "08:12" },
  ],
  [
    { strong: "Sunniva Brekke" },
    "sunniva.brekke@halden.example",
    "Maintenance",
    { badge: "ok", label: "Active" },
    { mono: "Yesterday" },
  ],
  [
    { strong: "Tormod Lie" },
    "tormod.lie@halden.example",
    "Operator",
    { badge: "off", label: "Suspended" },
    { mono: "12 Nov" },
  ],
  [
    { strong: "Eline Aas" },
    "eline.aas@halden.example",
    "Administrator",
    { badge: "ok", label: "Active" },
    { mono: "08:01" },
  ],
  [
    { strong: "Jonas Rud" },
    "jonas.rud@halden.example",
    "Read only",
    { badge: "info", label: "Invited" },
    { mono: "—" },
  ],
  [
    { strong: "Kari Moen" },
    "kari.moen@halden.example",
    "Operator",
    { badge: "ok", label: "Active" },
    { mono: "07:30" },
  ],
  [
    { strong: "Aksel Dahl" },
    "aksel.dahl@halden.example",
    "Maintenance",
    { badge: "ok", label: "Active" },
    { mono: "Mon" },
  ],
];

function UserManagement(variant: string) {
  return (
    <Shell active="Users" title="User management">
      <Input x={256} y={76} w={300} placeholder="Search users" />
      <Btn x={1288} y={78} w={120} label="Invite user" />
      <Panel x={256} y={128} w={1152} h={740}>
        <Table
          x={257}
          y={129}
          w={1150}
          rowH={52}
          cols={[
            { label: "Name", w: 2.5 },
            { label: "Email", w: 3.5 },
            { label: "Role", w: 2 },
            { label: "Status", w: 1.6 },
            { label: "Last seen", w: 1.2 },
          ]}
          rows={USERS}
        />
      </Panel>
      {variant === "wire" ? null : (
        <g>
          <rect width={1440} height={900} fill="#0B1218" opacity={0.45} />
          <DialogBox x={470} y={236} w={500} h={404} title="Invite user">
            <Input
              x={494}
              y={316}
              w={452}
              label="Email"
              value="nora.vik@halden.example"
              state="filled"
            />
            <Input x={494} y={392} w={452} label="Role" value="Operator" state="filled" />
            <T x={494} y={488} size={12} fill="sub">
              The user receives a one-time link valid for 48 hours.
            </T>
            <line x1={470} x2={970} y1={580} y2={580} stroke={HALDEN.line} />
            <Btn x={742} y={594} w={96} label="Cancel" kind="secondary" />
            <Btn x={850} y={594} w={96} label="Send invite" />
          </DialogBox>
        </g>
      )}
    </Shell>
  );
}

function EmptyIncidents() {
  return (
    <Shell active="Incidents" title="Incidents">
      <Input x={256} y={76} w={300} value="Line 4" state="filled" />
      <Btn x={572} y={78} w={128} label="Last 24 hours ▾" kind="secondary" />
      <Btn x={712} y={78} w={104} label="Severity ▾" kind="secondary" />
      <Panel x={256} y={128} w={1152} h={740}>
        <Table
          x={257}
          y={129}
          w={1150}
          cols={[
            { label: "Incident", w: 4 },
            { label: "Area", w: 2 },
            { label: "Severity", w: 2 },
            { label: "State", w: 2 },
            { label: "Opened", w: 1.5 },
          ]}
          rows={[]}
        />
        <R x={808} y={392} w={48} h={48} r={4} fill="bg" stroke="line" />
        <line x1={820} x2={844} y1={416} y2={416} stroke={HALDEN.faint} strokeWidth={2} />
        <T x={832} y={480} size={16} weight={600} anchor="middle">
          No incidents in the selected period
        </T>
        <T x={832} y={506} size={13} fill="sub" anchor="middle">
          Adjust the time range or clear the filter “Line 4”.
        </T>
        <Btn x={772} y={530} w={120} label="Clear filters" kind="secondary" />
      </Panel>
    </Shell>
  );
}

function MobileMonitoring() {
  return (
    <g>
      <rect width={390} height={844} fill={HALDEN.bg} />
      <rect width={390} height={96} fill={HALDEN.navy} />
      <T x={16} y={30} size={12} weight={600} fill="white" mono>
        08:42
      </T>
      <rect x={16} y={56} width={14} height={14} fill={HALDEN.accent} />
      <T x={40} y={69} size={17} weight={700} fill="white">
        Line 3
      </T>
      <T x={374} y={69} size={12} fill="onNavy" anchor="end">
        Plant Nord ▾
      </T>
      <AlertBar x={16} y={112} w={358} h={48} tone="crit" title="C-204 over pressure" />
      <Metric x={16} y={176} w={171} h={96} label="Availability" value="97.4" unit="%" />
      <Metric x={203} y={176} w={171} h={96} label="Active alarms" value="7" />
      <Panel x={16} y={288} w={358} h={196} title="Discharge pressure">
        <Chart x={32} y={332} w={326} h={132} data={PRESSURE} limit={52} />
      </Panel>
      <Panel x={16} y={500} w={358} h={264} title="Open alarms">
        {ALARMS.slice(0, 3).map((alarm, i) => {
          const ry = 540 + i * 72;
          return (
            <g key={alarm.title}>
              <line x1={16} x2={374} y1={ry} y2={ry} stroke={HALDEN.line} />
              <T x={32} y={ry + 28} size={13} weight={600}>
                {alarm.title}
              </T>
              <T x={32} y={ry + 48} size={11} fill="sub" mono>
                {alarm.tag}
              </T>
              {/* Finding region: first button 302,558 56x28 — touch target below 44 px */}
              <Btn x={302} y={ry + 18} w={56} h={28} label="Ack" kind="secondary" />
            </g>
          );
        })}
      </Panel>
      <rect x={0} y={780} width={390} height={64} fill={HALDEN.panel} />
      <line x1={0} x2={390} y1={780} y2={780} stroke={HALDEN.line} />
      {["Overview", "Alarms", "Equipment", "More"].map((label, i) => (
        <g key={label}>
          <rect
            x={41 + i * 97.5}
            y={792}
            width={16}
            height={16}
            rx={2}
            fill={i === 0 ? HALDEN.accent : "none"}
            stroke={i === 0 ? HALDEN.accent : HALDEN.faint}
            strokeWidth={1.5}
          />
          <T
            x={49 + i * 97.5}
            y={828}
            size={11}
            weight={i === 0 ? 600 : 400}
            fill={i === 0 ? "accent" : "sub"}
            anchor="middle"
          >
            {label}
          </T>
        </g>
      ))}
    </g>
  );
}

function SheetSection({ y, index, title }: { y: number; index: string; title: string }) {
  return (
    <g>
      <line x1={64} x2={1136} y1={y} y2={y} stroke={HALDEN.ink} />
      <T x={64} y={y + 26} size={11} fill="sub" mono>
        {index}
      </T>
      <T x={112} y={y + 27} size={15} weight={700}>
        {title}
      </T>
    </g>
  );
}

function SpecimenSheet() {
  const states = ["default", "hover", "focus", "active", "disabled", "loading"] as const;
  return (
    <g>
      <rect width={1200} height={1500} fill={HALDEN.panel} />
      <rect x={64} y={56} width={18} height={18} fill={HALDEN.accent} />
      <T x={94} y={71} size={15} weight={700}>
        HALDEN UI
      </T>
      <T x={1136} y={71} size={11} fill="sub" anchor="end" mono>
        Component specimens · contract r14
      </T>
      <T x={64} y={150} size={44} weight={700}>
        Component specimens
      </T>
      <SheetSection y={196} index="01" title="Button" />
      {states.map((s, i) => (
        <g key={s}>
          <Btn x={112 + i * 172} y={250} w={132} label="Acknowledge" state={s} />
          <Btn x={112 + i * 172} y={298} w={132} label="Export" kind="secondary" state={s} />
          <T x={112 + i * 172} y={356} size={11} fill="sub" mono>
            {s}
          </T>
        </g>
      ))}
      <SheetSection y={392} index="02" title="TextInput" />
      <Input x={112} y={444} w={230} label="Default" placeholder="Enter value" />
      <Input x={368} y={444} w={230} label="Focus" state="focus" />
      <Input x={624} y={444} w={230} label="Filled" value="52.0" unit="bar" state="filled" />
      <Input
        x={880}
        y={444}
        w={230}
        label="Error"
        value="abc"
        state="error"
        help="Enter a number."
      />
      <Input x={112} y={528} w={230} label="Disabled" value="Locked by shift" state="disabled" />
      <SheetSection y={620} index="03" title="StatusBadge" />
      <Badge x={112} y={672} tone="ok" label="Running" />
      <Badge x={232} y={672} tone="warn" label="Warning" />
      <Badge x={352} y={672} tone="crit" label="Critical" />
      <Badge x={472} y={672} tone="off" label="Offline" />
      <Badge x={592} y={672} tone="info" label="Notice" />
      <Badge x={712} y={672} tone="crit" label="Alarm" live />
      <SheetSection y={728} index="04" title="Alert" />
      <AlertBar
        x={112}
        y={780}
        w={1024}
        tone="info"
        title="Maintenance window"
        text="Line 2 is in planned maintenance until 14:00."
        dismiss
      />
      <AlertBar
        x={112}
        y={836}
        w={1024}
        tone="warn"
        title="Sensor drift suspected"
        text="TT-118-C deviates from its redundant pair."
        action="Review"
      />
      <AlertBar
        x={112}
        y={892}
        w={1024}
        tone="crit"
        title="Compressor C-204"
        text="Discharge pressure above limit for 6 min"
        action="Acknowledge"
      />
      <SheetSection y={972} index="05" title="MetricCard" />
      <Metric
        x={112}
        y={1024}
        w={244}
        label="Plant availability"
        value="97.4"
        unit="%"
        delta="+0.6 vs. last shift"
      />
      <Metric
        x={372}
        y={1024}
        w={244}
        label="Energy today"
        value="412"
        unit="MWh"
        state="loading"
      />
      <Metric x={632} y={1024} w={244} label="Throughput" value="1284" unit="u/h" state="stale" />
      <SheetSection y={1164} index="06" title="NavigationItem" />
      <rect x={112} y={1212} width={1024} height={76} fill={HALDEN.navy} />
      <NavItem x={132} y={1232} w={170} label="Overview" />
      <NavItem x={322} y={1232} w={170} label="Equipment" state="hover" />
      <NavItem x={512} y={1232} w={170} label="Alarms" state="active" />
      <NavItem x={702} y={1232} w={170} label="Incidents" state="focus" />
      <NavItem x={892} y={1232} w={170} label="Sensors" state="disabled" />
      <SheetSection y={1324} index="07" title="DataTable" />
      <R x={112} y={1372} w={1024} h={84} fill="panel" stroke="line" />
      <Table
        x={113}
        y={1373}
        w={1022}
        rowH={46}
        cols={[
          { label: "Equipment", w: 3 },
          { label: "Area", w: 2 },
          { label: "State", w: 2 },
          { label: "Reading", w: 2 },
        ]}
        rows={[EQUIPMENT[0]?.slice(0, 4) ?? []]}
      />
    </g>
  );
}

function NavigationConcepts() {
  const frame = (x: number, label: string, note: string, body: ReactNode) => (
    <g key={label}>
      <T x={x} y={150} size={20} weight={700}>
        {label}
      </T>
      <T x={x} y={176} size={13} fill="sub">
        {note}
      </T>
      <rect
        x={x}
        y={200}
        width={464}
        height={600}
        fill="#FFFFFF"
        stroke="#4A4A46"
        strokeWidth={1.5}
      />
      <Wire>{body}</Wire>
    </g>
  );
  const content = (x: number, y: number, w: number) => (
    <g>
      <R x={x} y={y} w={w} h={64} r={0} fill="bg" stroke="line" />
      <R x={x} y={y + 80} w={w * 0.6 - 8} h={200} r={0} fill="bg" stroke="line" />
      <R x={x + w * 0.6 + 8} y={y + 80} w={w * 0.4 - 8} h={200} r={0} fill="bg" stroke="line" />
      <R x={x} y={y + 296} w={w} h={150} r={0} fill="bg" stroke="line" />
    </g>
  );
  return (
    <g>
      <rect width={1600} height={900} fill="#F6F6F3" />
      <T x={64} y={84} size={30} weight={700}>
        Navigation concepts
      </T>
      <T x={1536} y={84} size={12} fill="sub" anchor="end" mono>
        Halden Monitor · exploration · not for implementation
      </T>
      {frame(
        64,
        "A — Persistent sidebar",
        "Six destinations always visible. Chosen in DDR-007.",
        <g>
          <R x={64} y={200} w={120} h={600} r={0} fill="navy" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <T key={i} x={84} y={266 + i * 36} size={12} weight={i === 2 ? 700 : 400} w={72}>
              Navigation
            </T>
          ))}
          <R x={184} y={200} w={344} h={40} r={0} fill="panel" stroke="line" />
          {content(204, 260, 304)}
        </g>,
      )}
      {frame(
        568,
        "B — Top tabs",
        "More width for tables; destinations overflow at six.",
        <g>
          <R x={568} y={200} w={464} h={44} r={0} fill="navy" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <T key={i} x={588 + i * 74} y={228} size={12} weight={i === 2 ? 700 : 400} w={52}>
              Tab item
            </T>
          ))}
          <R x={736} y={240} w={52} h={4} r={0} fill="ink" />
          {content(588, 264, 424)}
        </g>,
      )}
      {frame(
        1072,
        "C — Icon rail with drawer",
        "Compact; labels hidden until the rail is opened.",
        <g>
          <R x={1072} y={200} w={48} h={600} r={0} fill="navy" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <R
              key={i}
              x={1087}
              y={256 + i * 40}
              w={18}
              h={18}
              r={0}
              fill={i === 2 ? "ink" : "none"}
              stroke="ink"
            />
          ))}
          <R x={1120} y={200} w={150} h={600} r={0} fill="panel" stroke="line" dash="5 4" />
          {[0, 1, 2, 3].map((i) => (
            <T key={i} x={1138} y={268 + i * 36} size={12} w={84}>
              Drawer item
            </T>
          ))}
          {content(1290, 260, 226)}
        </g>,
      )}
      <T x={64} y={846} size={12} fill="sub">
        Wireframe fidelity. Greys are placeholders, not tokens.
      </T>
    </g>
  );
}

function AlertFlow() {
  const ink = HALDEN.ink;
  const node = (
    x: number,
    y: number,
    w: number,
    title: string,
    sub: string,
    tone: "panel" | "critSoft" | "okSoft" | "warnSoft" = "panel",
  ) => (
    <g>
      <rect x={x} y={y} width={w} height={84} fill={HALDEN[tone]} stroke={ink} strokeWidth={1.5} />
      <T x={x + 16} y={y + 34} size={14} weight={700}>
        {title}
      </T>
      <T x={x + 16} y={y + 58} size={12} fill="sub">
        {sub}
      </T>
    </g>
  );
  const arrow = (d: string) => (
    <path d={d} fill="none" stroke={ink} strokeWidth={1.5} markerEnd="url(#flow-arrow)" />
  );
  return (
    <g>
      <defs>
        <marker
          id="flow-arrow"
          viewBox="0 0 10 10"
          refX={9}
          refY={5}
          markerWidth={8}
          markerHeight={8}
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill={ink} />
        </marker>
      </defs>
      <rect width={1600} height={800} fill={HALDEN.panel} />
      <T x={64} y={84} size={30} weight={700}>
        Alert interaction flow
      </T>
      <T x={1536} y={84} size={12} fill="sub" anchor="end" mono>
        Halden Monitor · critical alarm · operator path
      </T>
      {node(64, 300, 220, "Alarm raised", "Limit exceeded for 30 s", "critSoft")}
      {arrow("M284 342 H340")}
      {node(344, 300, 240, "Banner shown", "Alert · critical · with action")}
      {arrow("M584 342 H652")}
      <path
        d="M760 250 L864 342 L760 434 L656 342 z"
        fill={HALDEN.warnSoft}
        stroke={ink}
        strokeWidth={1.5}
      />
      <T x={760} y={338} size={13} weight={700} anchor="middle">
        Acknowledged
      </T>
      <T x={760} y={356} size={13} weight={700} anchor="middle">
        within 5 min?
      </T>
      {arrow("M864 342 H936")}
      <T x={900} y={330} size={12} fill="sub" anchor="middle" mono>
        yes
      </T>
      {node(940, 300, 250, "Confirm dialog", "Dialog · destructive confirm")}
      {arrow("M1190 342 H1256")}
      {node(1260, 300, 276, "Acknowledgement recorded", "User, time and comment stored", "okSoft")}
      {arrow("M760 434 V536")}
      <T x={780} y={490} size={12} fill="sub" mono>
        no
      </T>
      {node(640, 540, 240, "Escalate", "Banner persists · badge pulses", "critSoft")}
      {arrow("M880 582 H936")}
      {node(940, 540, 250, "Notify supervisor", "Push and SMS to on-call")}
      {arrow("M1190 582 H1398 V388")}
      <T x={64} y={724} size={12} fill="sub">
        Rectangles are system states, the diamond is an operator decision. Component names refer to
        registered contracts.
      </T>
    </g>
  );
}

export const ARTIFACT_FIXTURES: Record<string, Fixture> = {
  "monitoring-dashboard": { width: 1440, height: 900, render: (v) => wrap(v, Dashboard(v)) },
  "equipment-detail": { width: 1440, height: 900, render: (v) => wrap(v, EquipmentDetail(v)) },
  "incident-timeline": { width: 1440, height: 900, render: (v) => wrap(v, <IncidentTimeline />) },
  "alarm-management": { width: 1440, height: 900, render: (v) => wrap(v, AlarmManagement(v)) },
  "sensor-configuration": {
    width: 1440,
    height: 900,
    render: (v) => wrap(v, <SensorConfiguration />),
  },
  authentication: { width: 1440, height: 900, render: (v) => wrap(v, <Authentication />) },
  "user-management": { width: 1440, height: 900, render: (v) => wrap(v, UserManagement(v)) },
  "empty-incident-list": { width: 1440, height: 900, render: (v) => wrap(v, <EmptyIncidents />) },
  "mobile-monitoring": { width: 390, height: 844, render: (v) => wrap(v, <MobileMonitoring />) },
  "specimen-sheet": { width: 1200, height: 1500, render: (v) => wrap(v, <SpecimenSheet />) },
  "navigation-concepts": { width: 1600, height: 900, render: () => <NavigationConcepts /> },
  "alert-flow": { width: 1600, height: 800, render: () => <AlertFlow /> },
};
