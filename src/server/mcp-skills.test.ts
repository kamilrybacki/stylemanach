/* eslint-disable @typescript-eslint/no-explicit-any -- JSON-RPC replies are inspected loosely in tests */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { serveMcp } from "@/server/mcp";
import { loadSkills, parseFrontmatter } from "@/server/mcp-skills";
import { service } from "@/services";

const ROOT = path.resolve(__dirname, "../../.claude/skills");
const rpc = async (method: string, params?: unknown) => {
  const res = await serveMcp(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, ...(params ? { params } : {}) }),
    }),
    service,
  );
  return (await res.json()) as any;
};
const onDisk = (): string[] =>
  readdirSync(ROOT, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(ROOT, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
    .sort();

describe("parseFrontmatter", () => {
  it("reads plain key: value lines", () => {
    expect(parseFrontmatter("---\nname: a-b\ndescription: Does a thing.\n---\nbody")).toEqual({
      name: "a-b",
      description: "Does a thing.",
    });
  });
  it.each([
    ["no block", "name: a"],
    ["unclosed", "---\nname: a\ndescription: b"],
    ["nested", "---\nname: a\ndescription: b\nmeta:\n  x: 1\n---"],
    ["colon in value", "---\nname: a\ndescription: one: two\n---"],
    ["quoted value", '---\nname: a\ndescription: "b"\n---'],
    ["duplicate key", "---\nname: a\nname: b\ndescription: c\n---"],
    ["missing description", "---\nname: a\n---"],
  ])("refuses %s", (_label, source) => {
    expect(() => parseFrontmatter(source)).toThrow();
  });
});

describe("bundled skills", () => {
  it("bundles every file under .claude/skills, not only SKILL.md", async () => {
    const served = (await loadSkills()).flatMap((s) => s.resources.map((r) => r.uri));
    expect(served.sort()).toEqual(onDisk().map((f) => `skill://${f}`));
    expect(served).toContain("skill://design-element-widget/build-widget.mjs");
  });

  it("names every skill after its directory and matches digest and size to the file bytes", async () => {
    const skills = await loadSkills();
    expect(skills.length).toBeGreaterThanOrEqual(4);
    for (const skill of skills) {
      const dir = skill.uri.split("/")[2] as string;
      expect(skill.frontmatter["name"]).toBe(dir);
      for (const r of skill.resources) {
        const bytes = readFileSync(path.join(ROOT, r.uri.slice("skill://".length)));
        expect(r.digest).toBe(`sha256:${createHash("sha256").update(bytes).digest("hex")}`);
        expect(r.size).toBe(bytes.length);
      }
    }
  });

  it("refuses a skill whose name differs from its directory", async () => {
    await expect(
      loadSkills({ "/.claude/skills/one/SKILL.md": "---\nname: two\ndescription: x\n---\n" }),
    ).rejects.toThrow(/differs from directory/);
  });
});

describe("skills over /api/mcp", () => {
  it("advertises the extension and the skill URIs", async () => {
    const { result } = await rpc("initialize", { protocolVersion: "2025-06-18" });
    expect(result.capabilities.extensions["io.modelcontextprotocol/skills"]).toEqual({
      directoryRead: false,
    });
    expect(result.capabilities.resources).toEqual({});
    expect(result.instructions).toContain("skill://design-element-complete/SKILL.md");
  });

  it("skills/list returns complete listings whose frontmatter matches SKILL.md", async () => {
    const { result } = await rpc("skills/list");
    expect(result.resultType).toBe("complete");
    for (const skill of result.skills) {
      const read = await rpc("resources/read", { uri: skill.uri });
      const [content] = read.result.contents;
      expect(content.mimeType).toBe("text/markdown");
      expect(parseFrontmatter(content.text)).toEqual(skill.frontmatter);
      expect(skill.resources.map((r: { uri: string }) => r.uri)).toContain(skill.uri);
    }
  });

  it("serves the bytes the digest was computed over", async () => {
    const { result } = await rpc("skills/list");
    const widget = result.skills
      .find((s: any) => s.frontmatter.name === "design-element-widget")
      .resources.find((r: any) => r.uri.endsWith("widget.template.html"));
    const read = await rpc("resources/read", { uri: widget.uri });
    const [content] = read.result.contents;
    expect(content.mimeType).toBe("text/html");
    expect(`sha256:${createHash("sha256").update(content.text, "utf8").digest("hex")}`).toBe(
      widget.digest,
    );
    expect(Buffer.byteLength(content.text, "utf8")).toBe(widget.size);
  });

  it("skills/get returns one skill and refuses an unknown URI with -32602", async () => {
    const ok = await rpc("skills/get", { uri: "skill://design-group-sweep/SKILL.md" });
    expect(ok.result.skill.frontmatter.name).toBe("design-group-sweep");
    const bad = await rpc("skills/get", { uri: "skill://nope/SKILL.md" });
    expect(bad.error.code).toBe(-32602);
    expect((await rpc("skills/get", {})).error.code).toBe(-32602);
  });

  it("resources/list lists every skill file and resources/read refuses unknown URIs", async () => {
    const list = await rpc("resources/list");
    expect(list.result.resources.length).toBe(onDisk().length);
    const missing = await rpc("resources/read", { uri: "skill://design-group-sweep/../x" });
    expect(missing.error.code).toBe(-32002);
    expect((await rpc("resources/read", { uri: "file:///etc/passwd" })).error.code).toBe(-32002);
  });
});
