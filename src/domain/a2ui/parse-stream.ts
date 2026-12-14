/**
 * Turns pasted text into the list of A2UI messages the validator takes.
 * Accepts a JSON array, a single JSON object, or one JSON object per line.
 * Nothing here judges the messages; that is the validator's job.
 */

/** Pasted input above this size is refused rather than parsed. */
export const MAX_STREAM_CHARS = 1_000_000;

export type ParsedStream =
  | { readonly ok: true; readonly messages: readonly unknown[] }
  | { readonly ok: false; readonly error: string };

const fail = (error: string): ParsedStream => ({ ok: false, error });

function parseLines(text: string): ParsedStream {
  const messages: unknown[] = [];
  const lines = text.split(/\r\n|\r|\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? "").trim();
    if (line === "") continue;
    try {
      messages.push(JSON.parse(line));
    } catch {
      return fail(`Line ${i + 1} is not valid JSON.`);
    }
  }
  return messages.length === 0 ? fail("No messages found.") : { ok: true, messages };
}

export function parseMessageStream(text: string): ParsedStream {
  if (text.length > MAX_STREAM_CHARS) {
    return fail(`Input is larger than ${MAX_STREAM_CHARS.toLocaleString("en-US")} characters.`);
  }
  const trimmed = text.trim();
  if (trimmed === "") return fail("Paste an A2UI message stream to validate.");

  let whole: unknown;
  try {
    whole = JSON.parse(trimmed);
  } catch {
    return parseLines(text);
  }
  if (Array.isArray(whole)) {
    return whole.length === 0
      ? fail("The array contains no messages.")
      : { ok: true, messages: whole };
  }
  return { ok: true, messages: [whole] };
}
