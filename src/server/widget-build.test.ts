import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serveMcp } from "@/server/mcp";
import { service } from "@/services";

const SCRIPT = ".claude/skills/design-element-widget/build-widget.mjs";

const guideText = async (args: unknown): Promise<string> => {
  const res = await serveMcp(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "get_style_guide", arguments: args },
      }),
    }),
    service,
  );
  const body = (await res.json()) as { result: { content: { text: string }[] } };
  return body.result.content[0]?.text ?? "";
};

const build = (guide: string, extra: string[] = []): string => {
  const dir = mkdtempSync(join(tmpdir(), "widget-"));
  const guidePath = join(dir, "guide.json");
  const out = join(dir, "w.html");
  writeFileSync(guidePath, guide);
  execFileSync("node", [
    SCRIPT,
    "--project",
    "p",
    "--slot",
    "html:del",
    "--guide",
    guidePath,
    "--out",
    out,
    ...extra,
  ]);
  return readFileSync(out, "utf8");
};

describe("element widget build", () => {
  it("fills every placeholder from a project guide and carries its token values", async () => {
    const html = build(await guideText({ projectId: "halden-monitor" }));
    expect(html).not.toMatch(/__DATA__|__TOKENS_CSS__|__SLOT__|__GUARD__/);
    expect(html).toContain("--color-surface-panel:");
    expect(html).toContain('"flat":false');
  });

  it("builds from the engine guide, which has no token values", async () => {
    const html = build(await guideText({}));
    expect(html).toContain('"hasValues":false');
    expect(html).toContain('"flat":true');
  });

  it("refuses a guide that lacks the fields it needs", () => {
    expect(() => build("{}")).toThrow();
  });
});
