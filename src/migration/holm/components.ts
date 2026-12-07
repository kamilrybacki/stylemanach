import type { ProposeComponentInput } from "@/domain/foundation-input";
import { component, prop, state } from "../component-helpers";

/**
 * The ten component families of Holm's Komponenty.dc.html and the seven panel states of
 * PanelStany.dc.html, as proposals. Token ids refer to HOLM_TOKENS.
 */

const GLASS = [
  "color.surface.glass.light",
  "color.surface.glass.dark",
  "color.border.card-edge.light",
  "color.border.card-edge.dark",
  "radius.r2",
  "elevation.card.light",
  "elevation.card.dark",
  "spacing.card-pad",
];

const STATUS_PAIRS = [
  "color.status.success.text.light",
  "color.status.success.text.dark",
  "color.status.success.surface.light",
  "color.status.success.surface.dark",
  "color.status.warning.text.light",
  "color.status.warning.text.dark",
  "color.status.warning.surface.light",
  "color.status.warning.surface.dark",
  "color.status.danger.text.light",
  "color.status.danger.text.dark",
  "color.status.danger.surface.light",
  "color.status.danger.surface.dark",
];

export const HOLM_COMPONENTS: readonly ProposeComponentInput[] = [
  component({
    name: "Status tag",
    category: "Feedback",
    summary:
      "Small pill that names a state in words (hp-st). Colour never stands alone: a text label and an icon always go with it.",
    motivation:
      "Holm uses status colour for state only, never decoration. The tag is the single place where a state is named, so every state tag follows one rule: label, icon and colour together.",
    variants: [
      { name: "norm", description: "Transparent with a hairline border and muted text." },
      { name: "deviation", description: "Indigo warning colours." },
      { name: "needs a person", description: "Danger colours; the outcome 'Needs a person'." },
    ],
    states: [
      state("Default", "Label and icon visible.", true),
      state("Disabled", "Muted, not interactive."),
    ],
    props: [
      prop("label", "string", "Text label, sentence case.", true),
      prop(
        "tone",
        '"norm" | "deviation" | "danger" | "success" | "info"',
        "Which status pair to use.",
        true,
      ),
      prop("icon", "IconName", "Icon shown with the label.", true),
    ],
    tokenIds: [
      ...STATUS_PAIRS,
      "color.border.default.light",
      "color.border.default.dark",
      "radius.tag",
      "radius.pill",
      "typography.tag",
    ],
    behaviour: [
      "Never rendered without a text label and an icon.",
      "Warning is indigo, never yellow or gold.",
      "Uppercase only through CSS, never typed.",
    ],
  }),
  component({
    name: "List row",
    category: "Data display",
    summary:
      "A row with a leading label, a value and an optional status tag (hp-row), used in tables and lists of streams.",
    motivation:
      "Streams, events and sources are lists; one row anatomy keeps ids, dates and values aligned in Space Mono.",
    variants: [
      { name: "plain", description: "Label and value." },
      { name: "with status", description: "Adds a status tag at the end." },
    ],
    states: [
      state("Default", "Resting row.", true),
      state("Hover", "Hover background."),
      state("Selected", "Gold selection."),
      state("Focus", "Visible focus ring."),
    ],
    props: [
      prop("label", "string", "Row label.", true),
      prop("value", "string", "Value, set in Space Mono when it is an id, code or date.", true),
      prop("status", "StatusTag", "Optional state."),
    ],
    tokenIds: [
      "color.border.rule.light",
      "color.border.rule.dark",
      "color.accent.soft.light",
      "color.accent.soft.dark",
      "color.focus.ring.light",
      "color.focus.ring.dark",
      "spacing.s3",
      "typography.body",
      "typography.code",
    ],
    behaviour: [
      "Selection uses the gold soft fill with ink text.",
      "Ids, codes and dates use Space Mono.",
    ],
  }),
  component({
    name: "Chip",
    category: "Selection",
    summary: "Pill-shaped choice or filter (hp-ch). Selected chips are gold with ink text.",
    motivation: "Gold means 'chosen by you'. A selected chip is the main place the user sees it.",
    variants: [
      { name: "filter", description: "Toggles a filter." },
      { name: "choice", description: "One of a set." },
    ],
    states: [
      state("Default", "Neutral pill.", true),
      state("Selected", "Gold fill, ink text.", true),
      state("Hover", "Hover colours."),
      state("Focus", "Visible focus ring."),
      state("Disabled", "Muted."),
    ],
    props: [
      prop("label", "string", "Chip text.", true),
      prop("selected", "boolean", "Whether it is chosen.", false, "false"),
    ],
    tokenIds: [
      "color.accent.fill",
      "color.accent.ink",
      "color.accent.hover-bg.light",
      "color.accent.hover-bg.dark",
      "color.accent.hover-fg.light",
      "color.accent.hover-fg.dark",
      "color.focus.ring.light",
      "color.focus.ring.dark",
      "radius.pill",
      "typography.chip",
    ],
    behaviour: ["Text on gold is ink.", "Minimum control height is 44px."],
  }),
  component({
    name: "Answer block",
    category: "Content",
    summary:
      "Answer area made of a box, options and a thinking indicator (hp-box, hp-opts, hp-think).",
    motivation:
      "The model's answer, its choices and its 'thinking' state need one container with calm wording and the three outcome labels.",
    variants: [
      { name: "box", description: "Glass card holding the answer." },
      { name: "options", description: "Choices the user can pick." },
      { name: "thinking", description: "Shown while the model works." },
    ],
    states: [
      state("Answer ready", "The outcome label for a finished answer.", true),
      state("Needs a person", "The outcome label when a human must decide.", true),
      state("Can't answer this one", "The outcome label for an unanswerable question.", true),
      state("Thinking", "Model is working; text only, no sparkles.", true),
      state("Error", "The model failed; says so plainly."),
    ],
    props: [
      prop(
        "outcome",
        '"ready" | "needs-person" | "cannot-answer"',
        "Which outcome label to show.",
        true,
      ),
      prop("options", "string[]", "Options for the user to choose from."),
    ],
    tokenIds: [
      ...GLASS,
      "color.text.primary.light",
      "color.text.primary.dark",
      "typography.body",
      "typography.h3",
    ],
    behaviour: [
      "Holm never decides, judges or guarantees.",
      "No 'AI magic' wording, sparkles, brains or emoji.",
      "Outcome labels are exactly the three listed.",
    ],
  }),
  component({
    name: "Message",
    category: "Content",
    summary:
      "A chat message with an optional quote and provenance line (hp-msg, hp-quote, hp-prov).",
    motivation:
      "Every claim shows where it comes from; provenance is part of the message, not an afterthought.",
    variants: [
      { name: "user", description: "A message from a person." },
      { name: "holm", description: "A message from Holm." },
    ],
    states: [
      state("Default", "Rendered message.", true),
      state("Pending", "Being sent."),
      state("Failed", "Not delivered."),
    ],
    props: [
      prop("body", "string", "Message text.", true),
      prop("quote", "string", "Quoted source text."),
      prop("provenance", "string", "Where the content comes from, in Space Mono."),
    ],
    tokenIds: [
      ...GLASS,
      "color.text.muted.light",
      "color.text.muted.dark",
      "color.border.rule.light",
      "color.border.rule.dark",
      "typography.body",
      "typography.small",
      "typography.code",
    ],
    behaviour: [
      "Quotes keep the original wording.",
      "Provenance is shown with every sourced statement.",
    ],
  }),
  component({
    name: "Source row",
    category: "Data display",
    summary: "A row that lists one source the answer relied on (hp-src-row).",
    motivation:
      "Holm is offline and cites its sources; a source row keeps the citation list consistent.",
    variants: [{ name: "default", description: "Title, id and a status tag." }],
    states: [
      state("Default", "Source listed.", true),
      state("Unavailable", "Source cannot be opened."),
      state("Stale", "Source is out of date."),
    ],
    props: [
      prop("title", "string", "Source title.", true),
      prop("id", "string", "Source id, in Space Mono.", true),
    ],
    tokenIds: [
      "color.border.rule.light",
      "color.border.rule.dark",
      "spacing.s3",
      "typography.body",
      "typography.code",
    ],
    behaviour: ["Unavailable and stale sources are labelled, not hidden."],
  }),
  component({
    name: "Learning progress",
    category: "Feedback",
    summary:
      "Shows that Holm is learning a norm: streams covered, samples collected and a percentage (hp-learn).",
    motivation:
      "While the norm is unknown Holm cannot call anything normal. The component says so and states that safety limits already work.",
    variants: [{ name: "default", description: "Progress with counters." }],
    states: [
      state("In progress", "For example 4 of 6 streams, 2140 of 3000 samples, 71%.", true),
      state("Complete", "Norm is known."),
    ],
    props: [
      prop("streams", "number", "Streams learned so far.", true),
      prop("samples", "number", "Samples collected.", true),
      prop("percent", "number", "Overall progress, 0 to 100.", true),
    ],
    tokenIds: [
      "color.accent.fill",
      "color.border.default.light",
      "color.border.default.dark",
      "radius.pill",
      "typography.stepper",
      "typography.body",
    ],
    behaviour: [
      "While learning, the norm is not shown as known.",
      "Safety limits work from the start and the text says so.",
    ],
  }),
  component({
    name: "Dialog and drawer",
    category: "Overlay",
    summary: "Modal dialog and side drawer on glass (hp-dialog, hp-drawer).",
    motivation: "Overlays are glass with a bright rim; they fall back to opaque where blur is off.",
    variants: [
      { name: "dialog", description: "Centred modal." },
      { name: "drawer", description: "Side panel." },
    ],
    states: [
      state("Closed", "Not rendered.", true),
      state("Open", "Focus is trapped.", true),
      state("Busy", "Waiting for an action."),
    ],
    props: [
      prop("title", "string", "Heading.", true),
      prop("open", "boolean", "Whether it is shown.", true),
      prop("onClose", "() => void", "Called on dismiss.", true),
    ],
    tokenIds: [
      ...GLASS.filter((t) => t !== "radius.r2"),
      "radius.r3",
      "color.surface.scrim.light",
      "color.surface.scrim.dark",
      "elevation.pop.light",
      "elevation.pop.dark",
      "typography.h2",
    ],
    behaviour: [
      "Focus moves into the overlay and returns on close.",
      "Escape closes unless an action is in progress.",
      "Opaque surface under .no-blur.",
    ],
  }),
  component({
    name: "Form field",
    category: "Input",
    summary: "Label, input, hint and error message as one unit (field, input, err, hint).",
    motivation:
      "Validation errors are a required state of every field; one anatomy keeps wording and colour consistent.",
    variants: [
      { name: "text", description: "Single-line text." },
      { name: "code", description: "Id or code, in Space Mono." },
    ],
    states: [
      state("Default", "Empty or filled.", true),
      state("Focus", "Visible focus ring.", true),
      state("Error", "Danger colours with a message and an icon.", true),
      state("Disabled", "Muted."),
      state("Read only", "Shown but not editable."),
    ],
    props: [
      prop("label", "string", "Visible label.", true),
      prop("hint", "string", "Help text."),
      prop("error", "string", "Error message."),
      prop("value", "string", "Current value."),
    ],
    tokenIds: [
      "color.border.strong.light",
      "color.border.strong.dark",
      "color.focus.ring.light",
      "color.focus.ring.dark",
      "color.status.danger.text.light",
      "color.status.danger.text.dark",
      "radius.r1",
      "spacing.control-height",
      "typography.label",
      "typography.hint",
      "typography.code-entry",
    ],
    behaviour: [
      "An error always has text and an icon, never colour alone.",
      "Control height is at least 44px.",
    ],
  }),
  component({
    name: "Block",
    category: "Layout",
    summary: "Generic content block with a heading and body (hp-blk).",
    motivation: "A neutral container for panels where a glass card would be too heavy.",
    variants: [{ name: "default", description: "Heading and body." }],
    states: [state("Default", "Rendered block.", true)],
    props: [prop("heading", "string", "Block heading.", true)],
    tokenIds: [
      "color.surface.raised.light",
      "color.surface.raised.dark",
      "spacing.card-gap",
      "radius.r1",
      "typography.h3",
    ],
    behaviour: ["Spacing follows the card gap token."],
  }),
  component({
    name: "Panel state",
    category: "Feedback",
    summary:
      "How the panel shows what Holm knows about a stream. Seven required states from PanelStany: Learning, Link lost, Stale, Loading, Empty streams, Empty events and Read only.",
    motivation:
      "'No data' must never read as 'in norm'. Each unusual state has its own tag, wording and action, and a data-link problem is kept apart from a process problem.",
    variants: [{ name: "default", description: "One panel; the state decides what it shows." }],
    states: [
      state(
        "Learning",
        "'Holm uczy się normy': 4 of 6 streams, 2140 of 3000 samples, 71%, tag 'Uczy się'. The norm is not known yet; safety limits work from the start.",
        true,
      ),
      state(
        "Link lost",
        "A subsystem (for example Profibus DP) has lost its link. A data-link problem, not a process one. Tag 'Brak łącza'; 'bez danych' is not 'w normie'. Action 'Sprawdź łącze w Integracjach'.",
        true,
      ),
      state(
        "Stale",
        "Data is old. Tag 'Nieaktualne', value greyed, chart dot empty, age of the last read shown.",
        true,
      ),
      state("Loading", "'Wczytuję strumienie…' while data loads.", true),
      state(
        "Empty streams",
        "'Nie ma jeszcze żadnego strumienia' with the action 'Otwórz Integracje'.",
        true,
      ),
      state("Empty events", "'Dziś nie było zdarzeń'; the detector is running.", true),
      state(
        "Read only",
        "Banner 'Tryb tylko do odczytu.', label 'tylko odczyt', Save disabled, counter 100 / 500 characters.",
        true,
      ),
    ],
    props: [
      prop(
        "state",
        '"learning" | "link-lost" | "stale" | "loading" | "empty-streams" | "empty-events" | "read-only"',
        "Which state is shown.",
        true,
      ),
      prop("subsystem", "string", "Name of the subsystem when the link is lost."),
      prop("lastRead", "string", "Age of the last read when data is stale."),
    ],
    tokenIds: [
      ...STATUS_PAIRS,
      ...GLASS,
      "color.text.muted.light",
      "color.text.muted.dark",
      "color.accent.fill",
      "color.accent.ink",
      "border.status-outline",
      "typography.tag",
      "typography.body",
      "typography.h3",
    ],
    behaviour: [
      "'No data' is never shown as 'in norm'.",
      "Each state has its own tag, wording and a text label with an icon.",
      "Source texts are Polish; the English state names are the contract.",
      "Model thinking, model error, limit exceeded and validation errors live in other components.",
    ],
  }),
];
