/**
 * Skills over MCP (SEP-2640, "Skills Extension"). The skills live in `.claude/skills/` so that a
 * person can read them in the repo; this module serves the same files as `skill://` resources.
 * They are bundled at build time (the Worker has no filesystem at runtime).
 */

const RAW = import.meta.glob("/.claude/skills/**/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export const SKILLS_EXTENSION = "io.modelcontextprotocol/skills";
const PREFIX = "/.claude/skills/";
const MAX_RESOURCES = 512;
const MAX_BYTES = 16 * 1024 * 1024;

export interface SkillResource {
  readonly uri: string;
  readonly mimeType: string;
  readonly text: string;
  readonly size: number;
}
export interface SkillFile extends SkillResource {
  readonly digest: string;
}
export interface Skill {
  readonly uri: string;
  readonly frontmatter: Readonly<Record<string, string>>;
  readonly resources: readonly SkillFile[];
}

const MIME: Readonly<Record<string, string>> = {
  md: "text/markdown",
  mjs: "text/javascript",
  js: "text/javascript",
  html: "text/html",
  json: "application/json",
  css: "text/css",
  txt: "text/plain",
};
const mimeOf = (path: string): string =>
  MIME[path.slice(path.lastIndexOf(".") + 1).toLowerCase()] ?? "text/plain";

/**
 * Reads the `---` block of a SKILL.md. Only `key: value` lines with plain scalars are accepted,
 * which is a strict subset of YAML, so any YAML reader gives the same result.
 */
export function parseFrontmatter(source: string): Record<string, string> {
  const lines = source.split(/\r?\n/);
  if (lines[0] !== "---") throw new Error("SKILL.md must start with a --- frontmatter block.");
  const end = lines.indexOf("---", 1);
  if (end < 0) throw new Error("SKILL.md frontmatter is not closed.");
  const out: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const match = /^([a-z][a-z0-9-]*): (\S.*)$/.exec(line);
    if (!match) throw new Error(`Unsupported frontmatter line: ${line}`);
    const [, key, value] = match as unknown as [string, string, string];
    if (/: | #/.test(value) || /^[\s"'[{|>&*!%@`]/.test(value)) {
      throw new Error(`Frontmatter value of ${key} is not a plain YAML scalar.`);
    }
    if (key in out) throw new Error(`Duplicate frontmatter key: ${key}`);
    out[key] = value.trimEnd();
  }
  if (!out["name"] || !out["description"]) {
    throw new Error("SKILL.md frontmatter needs name and description.");
  }
  return out;
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return `sha256:${Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Groups the bundled files by skill directory and checks every rule the extension sets. */
export async function loadSkills(files: Readonly<Record<string, string>> = RAW): Promise<Skill[]> {
  const byDir = new Map<string, SkillResource[]>();
  for (const [path, text] of Object.entries(files)) {
    if (!path.startsWith(PREFIX)) continue;
    const rel = path.slice(PREFIX.length);
    const dir = rel.split("/")[0] as string;
    const list = byDir.get(dir) ?? [];
    list.push({
      uri: `skill://${rel}`,
      mimeType: mimeOf(rel),
      text,
      size: new TextEncoder().encode(text).length,
    });
    byDir.set(dir, list);
  }
  const skills: Skill[] = [];
  for (const [dir, resources] of [...byDir].sort(([a], [b]) => a.localeCompare(b))) {
    const main = resources.find((r) => r.uri === `skill://${dir}/SKILL.md`);
    if (!main) continue;
    const frontmatter = parseFrontmatter(main.text);
    if (frontmatter["name"] !== dir) {
      throw new Error(
        `Skill ${dir}: frontmatter name "${frontmatter["name"]}" differs from directory.`,
      );
    }
    const total = resources.reduce((n, r) => n + r.size, 0);
    if (resources.length > MAX_RESOURCES || total > MAX_BYTES) {
      throw new Error(`Skill ${dir} exceeds the extension's size limits.`);
    }
    const sorted = [...resources].sort((a, b) => a.uri.localeCompare(b.uri));
    const withDigest = await Promise.all(
      sorted.map(async (r) => ({ ...r, digest: await sha256(r.text) })),
    );
    skills.push({ uri: main.uri, frontmatter, resources: withDigest });
  }
  return skills;
}

let cache: Promise<Skill[]> | undefined;
export const bundledSkills = (): Promise<Skill[]> => (cache ??= loadSkills());

const descriptor = (skill: Skill) => ({
  uri: skill.uri,
  frontmatter: skill.frontmatter,
  resources: skill.resources.map(({ uri, digest, size }) => ({ uri, digest, size })),
});

/** The `skills/list` result. All skills fit one page, so there is no cursor. */
export async function skillsList() {
  return { resultType: "complete", skills: (await bundledSkills()).map(descriptor) };
}

/** The `skills/get` result, or null for an unknown skill URI. */
export async function skillsGet(uri: string) {
  const skill = (await bundledSkills()).find((s) => s.uri === uri);
  return skill ? { resultType: "complete", skill: descriptor(skill) } : null;
}

/** Every skill file as an MCP resource, for `resources/list`. */
export async function skillResources() {
  const files = (await bundledSkills()).flatMap((s) => s.resources);
  return files.map((r) => ({
    uri: r.uri,
    name: r.uri.slice("skill://".length),
    mimeType: r.mimeType,
    size: r.size,
  }));
}

/** The `resources/read` contents for a skill file, or null when there is no such file. */
export async function readSkillResource(uri: string) {
  const file = (await bundledSkills()).flatMap((s) => s.resources).find((r) => r.uri === uri);
  return file ? [{ uri: file.uri, mimeType: file.mimeType, text: file.text }] : null;
}

export async function skillUriHint(): Promise<string> {
  const uris = (await bundledSkills()).map((s) => s.uri);
  return uris.length === 0 ? "" : ` Skills for this work are served as ${uris.join(", ")}.`;
}
