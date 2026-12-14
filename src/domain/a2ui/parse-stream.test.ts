import { describe, expect, it } from "vitest";
import { MAX_STREAM_CHARS, parseMessageStream } from "./parse-stream";

describe("parseMessageStream", () => {
  it("reads a JSON array", () => {
    expect(parseMessageStream('[{"a":1},{"b":2}]')).toEqual({
      ok: true,
      messages: [{ a: 1 }, { b: 2 }],
    });
  });

  it("wraps a single object", () => {
    expect(parseMessageStream('{"a":1}')).toEqual({ ok: true, messages: [{ a: 1 }] });
  });

  it("reads one object per line and skips blank lines", () => {
    expect(parseMessageStream('{"a":1}\n\n{"b":2}\r\n')).toEqual({
      ok: true,
      messages: [{ a: 1 }, { b: 2 }],
    });
  });

  it("names the failing line of a line-delimited stream", () => {
    expect(parseMessageStream('{"a":1}\n{oops}')).toEqual({
      ok: false,
      error: "Line 2 is not valid JSON.",
    });
  });

  it("counts leading blank LF lines in the failing line number", () => {
    expect(parseMessageStream('\n\n{"a":1}\n{oops}')).toEqual({
      ok: false,
      error: "Line 4 is not valid JSON.",
    });
  });

  it("counts leading whitespace-only lines in the failing line number", () => {
    expect(parseMessageStream("   \n{oops}")).toEqual({
      ok: false,
      error: "Line 2 is not valid JSON.",
    });
  });

  it("counts CRLF lines with a leading blank line", () => {
    expect(parseMessageStream('\r\n\r\n{"a":1}\r\n{oops}')).toEqual({
      ok: false,
      error: "Line 4 is not valid JSON.",
    });
  });

  it("names the first nonempty CRLF line when it is invalid", () => {
    expect(parseMessageStream("\r\n{oops}")).toEqual({
      ok: false,
      error: "Line 2 is not valid JSON.",
    });
  });

  it("reads values separated by standalone CR", () => {
    expect(parseMessageStream('{"a":1}\r{"b":2}')).toEqual({
      ok: true,
      messages: [{ a: 1 }, { b: 2 }],
    });
  });

  it("reads values separated by mixed line endings", () => {
    expect(parseMessageStream('{"a":1}\r\n{"b":2}\r{"c":3}\n{"d":4}')).toEqual({
      ok: true,
      messages: [{ a: 1 }, { b: 2 }, { c: 3 }, { d: 4 }],
    });
  });

  it("reports the physical line across standalone CR blanks", () => {
    expect(parseMessageStream('{"a":1}\r\r{oops}')).toEqual({
      ok: false,
      error: "Line 3 is not valid JSON.",
    });
  });

  it("reports the physical line across a CRLF blank line", () => {
    expect(parseMessageStream('{"a":1}\r\n\r\n{oops}')).toEqual({
      ok: false,
      error: "Line 3 is not valid JSON.",
    });
  });

  it("keeps non-object entries for the validator to reject", () => {
    expect(parseMessageStream("[1, null]")).toEqual({ ok: true, messages: [1, null] });
  });

  it("refuses empty input and empty arrays", () => {
    expect(parseMessageStream("   ").ok).toBe(false);
    expect(parseMessageStream("[]").ok).toBe(false);
  });

  it("refuses oversized input without parsing it", () => {
    const result = parseMessageStream("x".repeat(MAX_STREAM_CHARS + 1));
    expect(result.ok).toBe(false);
  });
});
