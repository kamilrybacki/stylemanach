/**
 * Inventory of the HTML elements a design can be made of.
 *
 * Every element of the HTML Living Standard is listed, so that nothing a design uses is missing from
 * the inventory. `relevance` says whether an element can be part of a design at all:
 * - visual: it draws something a reader sees or operates;
 * - structural: it has no look of its own but sets meaning, landmarks or grouping a design relies on;
 * - non-visual: it is never part of a design (document metadata, scripting).
 *
 * `HTML_ELEMENTS_IN_USE` records what this interface itself uses. A test reads the source and fails
 * when this set and the JSX disagree, which is how a new element gets registered before it is used.
 * Visual rules stay in DESIGN.md; reusable components stay in registry.ts.
 */
export type HtmlCategory =
  | "document"
  | "sections"
  | "grouping"
  | "text"
  | "edits"
  | "embedded"
  | "tabular"
  | "forms"
  | "interactive"
  | "scripting";

export type HtmlRelevance = "visual" | "structural" | "non-visual";

export interface HtmlElement {
  tag: string;
  category: HtmlCategory;
  relevance: HtmlRelevance;
  purpose: string;
  /** True when this interface renders the element in its own JSX. */
  inUse: boolean;
}

type Row = readonly [tag: string, relevance: HtmlRelevance, purpose: string];

const GROUPS: Record<HtmlCategory, readonly Row[]> = {
  document: [
    ["html", "structural", "Document root; carries the language and text direction."],
    ["head", "non-visual", "Container for document metadata."],
    ["title", "non-visual", "Document title shown by the browser, not by the page."],
    ["base", "non-visual", "Base URL for relative links."],
    ["link", "non-visual", "Relation to an external resource such as a stylesheet or icon."],
    ["meta", "non-visual", "Document metadata: charset, viewport, description."],
    ["style", "non-visual", "Embedded stylesheet."],
    ["body", "structural", "Document content; the surface every design sits on."],
  ],
  sections: [
    ["article", "structural", "Self-contained piece of content."],
    ["section", "structural", "Thematic group of content, normally headed."],
    ["nav", "structural", "Landmark for navigation links."],
    ["aside", "structural", "Content tangential to the surrounding content."],
    ["h1", "visual", "Heading level 1."],
    ["h2", "visual", "Heading level 2."],
    ["h3", "visual", "Heading level 3."],
    ["h4", "visual", "Heading level 4."],
    ["h5", "visual", "Heading level 5."],
    ["h6", "visual", "Heading level 6."],
    ["hgroup", "structural", "Heading with its subtitle or tagline."],
    ["header", "structural", "Introductory content of a page or section."],
    ["footer", "structural", "Closing content of a page or section."],
    ["address", "visual", "Contact information for its nearest article or page."],
    ["main", "structural", "Landmark for the dominant content of the page."],
    ["search", "structural", "Landmark for a search or filtering control."],
  ],
  grouping: [
    ["p", "visual", "Paragraph."],
    ["hr", "visual", "Thematic break; drawn as a rule."],
    ["pre", "visual", "Preformatted text that keeps its whitespace."],
    ["blockquote", "visual", "Block quotation."],
    ["ol", "visual", "Ordered list."],
    ["ul", "visual", "Unordered list."],
    ["menu", "visual", "List of commands; a semantic unordered list."],
    ["li", "visual", "List item."],
    ["dl", "visual", "Description list of names and values."],
    ["dt", "visual", "Name in a description list."],
    ["dd", "visual", "Value in a description list."],
    ["figure", "visual", "Self-contained media with an optional caption."],
    ["figcaption", "visual", "Caption of a figure."],
    ["div", "structural", "Generic block container with no meaning."],
  ],
  text: [
    ["a", "visual", "Hyperlink."],
    ["em", "visual", "Stress emphasis."],
    ["strong", "visual", "Strong importance."],
    ["small", "visual", "Side comments and fine print."],
    ["s", "visual", "Content that is no longer accurate; struck through."],
    ["cite", "visual", "Title of a creative work."],
    ["q", "visual", "Inline quotation."],
    ["dfn", "visual", "Term being defined."],
    ["abbr", "visual", "Abbreviation, optionally expanded by title."],
    ["ruby", "visual", "Ruby annotation container."],
    ["rt", "visual", "Ruby text."],
    ["rp", "structural", "Fallback parentheses for browsers without ruby support."],
    ["data", "structural", "Content with a machine-readable value."],
    ["time", "structural", "Date, time or duration with a machine-readable form."],
    ["code", "visual", "Fragment of code."],
    ["var", "visual", "Variable in a mathematical or programming context."],
    ["samp", "visual", "Sample output of a program."],
    ["kbd", "visual", "User input: keys, voice commands."],
    ["sub", "visual", "Subscript."],
    ["sup", "visual", "Superscript."],
    ["i", "visual", "Text in an alternate voice or mood; italic."],
    ["b", "visual", "Text drawn to attention without added importance; bold."],
    ["u", "visual", "Unarticulated annotation; underlined."],
    ["mark", "visual", "Text highlighted for reference."],
    ["bdi", "structural", "Isolates text whose direction is unknown."],
    ["bdo", "structural", "Overrides the text direction."],
    ["span", "structural", "Generic inline container with no meaning."],
    ["br", "structural", "Line break."],
    ["wbr", "structural", "Line break opportunity."],
  ],
  edits: [
    ["ins", "visual", "Inserted text; underlined."],
    ["del", "visual", "Deleted text; struck through."],
  ],
  embedded: [
    ["picture", "structural", "Chooses an image source by media condition."],
    ["source", "structural", "Alternative resource for picture, video or audio."],
    ["img", "visual", "Image."],
    ["iframe", "visual", "Nested browsing context."],
    ["embed", "visual", "Integration point for external content."],
    ["object", "visual", "External resource treated as image, document or plug-in."],
    ["video", "visual", "Video player."],
    ["audio", "visual", "Audio player."],
    ["track", "structural", "Timed text track for video or audio."],
    ["map", "structural", "Image map; names the clickable areas."],
    ["area", "structural", "Clickable region of an image map."],
    ["svg", "visual", "Inline vector graphics; its child shapes are part of this entry."],
    ["math", "visual", "Inline mathematical notation; its child elements are part of this entry."],
  ],
  tabular: [
    ["table", "visual", "Data arranged in rows and columns."],
    ["caption", "visual", "Title of a table."],
    ["colgroup", "structural", "Group of columns."],
    ["col", "structural", "Column of a column group; carries column-wide styles."],
    ["thead", "visual", "Header rows of a table."],
    ["tbody", "visual", "Body rows of a table."],
    ["tfoot", "visual", "Footer rows of a table."],
    ["tr", "visual", "Table row."],
    ["th", "visual", "Header cell."],
    ["td", "visual", "Data cell."],
  ],
  forms: [
    ["form", "structural", "Group of controls that are submitted together."],
    ["label", "visual", "Caption of a control."],
    ["input", "visual", "Control whose look and behaviour depend on its type."],
    ["button", "visual", "Button."],
    ["select", "visual", "Control to choose from a list of options."],
    ["datalist", "structural", "Suggested values for an input."],
    ["optgroup", "structural", "Group of options in a select."],
    ["option", "visual", "Option of a select or datalist."],
    ["selectedcontent", "visual", "Mirrors the chosen option inside a customizable select."],
    ["textarea", "visual", "Multi-line text control."],
    ["output", "visual", "Result of a calculation or user action."],
    ["progress", "visual", "Progress of a task."],
    ["meter", "visual", "Scalar value within a known range."],
    ["fieldset", "visual", "Group of controls, optionally framed."],
    ["legend", "visual", "Caption of a fieldset."],
  ],
  interactive: [
    ["details", "visual", "Disclosure widget that shows or hides content."],
    ["summary", "visual", "Always-visible label of a details element."],
    ["dialog", "visual", "Modal or non-modal dialog box."],
  ],
  scripting: [
    ["script", "non-visual", "Executable code or data block."],
    ["noscript", "non-visual", "Fallback for when scripting is unavailable."],
    ["template", "non-visual", "Inert markup that scripts clone into the page."],
    ["slot", "non-visual", "Placeholder inside a shadow tree."],
    ["canvas", "visual", "Bitmap surface drawn by script."],
  ],
};

/** Elements this interface renders in its own JSX. Checked against the source by a test. */
export const HTML_ELEMENTS_IN_USE: ReadonlySet<string> = new Set([
  "a",
  "article",
  "aside",
  "body",
  "button",
  "code",
  "dd",
  "div",
  "dl",
  "dt",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "head",
  "header",
  "html",
  "img",
  "input",
  "label",
  "li",
  "main",
  "nav",
  "ol",
  "option",
  "p",
  "pre",
  "section",
  "select",
  "span",
  "svg",
  "table",
  "tbody",
  "td",
  "textarea",
  "th",
  "thead",
  "tr",
  "ul",
]);

export const HTML_ELEMENTS: readonly HtmlElement[] = (
  Object.entries(GROUPS) as [HtmlCategory, readonly Row[]][]
).flatMap(([category, rows]) =>
  rows.map(([tag, relevance, purpose]) => ({
    tag,
    category,
    relevance,
    purpose,
    inUse: HTML_ELEMENTS_IN_USE.has(tag),
  })),
);

/** Elements that can be part of a design: everything except document metadata and scripting. */
export const DESIGN_ELEMENTS: readonly HtmlElement[] = HTML_ELEMENTS.filter(
  (el) => el.relevance !== "non-visual",
);

export interface HtmlInputType {
  type: string;
  purpose: string;
  inUse: boolean;
}

/** `<input>` is one element with very different looks; each type is inventoried separately. */
const INPUT_ROWS: readonly (readonly [type: string, purpose: string])[] = [
  ["text", "Single-line text; the default type."],
  ["search", "Search text, usually with a clear control."],
  ["email", "Email address."],
  ["url", "Web address."],
  ["tel", "Telephone number."],
  ["password", "Text that is masked."],
  ["number", "Number, with a stepper."],
  ["range", "Number on a slider."],
  ["checkbox", "On or off, or a set of independent choices."],
  ["radio", "One choice from a group."],
  ["color", "Colour picker."],
  ["date", "Calendar date."],
  ["time", "Time of day."],
  ["datetime-local", "Date and time without a time zone."],
  ["month", "Month and year."],
  ["week", "Week and year."],
  ["file", "File chooser."],
  ["hidden", "Value that is submitted but never shown."],
  ["image", "Graphical submit button."],
  ["submit", "Button that submits the form."],
  ["reset", "Button that resets the form."],
  ["button", "Button with no default behaviour."],
];

export const HTML_INPUT_TYPES_IN_USE: ReadonlySet<string> = new Set([
  "checkbox",
  "file",
  "search",
  "text",
]);

export const HTML_INPUT_TYPES: readonly HtmlInputType[] = INPUT_ROWS.map(([type, purpose]) => ({
  type,
  purpose,
  inUse: HTML_INPUT_TYPES_IN_USE.has(type),
}));
