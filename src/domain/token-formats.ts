import type { BrandIdentity, DesignPrinciple, DesignToken, JsonValue } from "./types";

const DTCG_TYPE: Record<DesignToken["family"], string> = {
  color: "color",
  typography: "typography",
  spacing: "dimension",
  radius: "dimension",
  elevation: "shadow",
  border: "border",
};

/** Design Tokens Community Group representation: nested groups, `$type` and `$value` leaves. */
export function toDtcg(tokens: DesignToken[]): JsonValue {
  const root: { [key: string]: JsonValue } = {};
  for (const token of tokens) {
    const path = token.id.split(".");
    let node = root;
    path.forEach((segment, i) => {
      if (i === path.length - 1) {
        node[segment] = {
          $type: DTCG_TYPE[token.family],
          $value: typeof token.value === "string" ? token.value : { ...token.value },
          $description: token.description,
        };
        return;
      }
      const next = node[segment];
      if (next && typeof next === "object" && !Array.isArray(next)) node = next;
      else {
        const created: { [key: string]: JsonValue } = {};
        node[segment] = created;
        node = created;
      }
    });
  }
  return root;
}

export function tokenValueText(token: DesignToken): string {
  if (typeof token.value === "string") return token.value;
  const v = token.value;
  return `${v.fontWeight} ${v.fontSize}/${v.lineHeight} ${v.fontFamily}`;
}

/** DESIGN.md representation: a document people and agents can read from a repository. */
export function toDesignMd(
  brand: BrandIdentity | null,
  tokens: DesignToken[],
  principles: DesignPrinciple[],
): string {
  const lines: string[] = [`# ${brand?.name ?? "Project"} — DESIGN.md`, ""];
  if (brand)
    lines.push(
      `> ${brand.statement}`,
      "",
      brand.direction,
      "",
      `Tone: ${brand.tone.join(", ")}.`,
      "",
    );
  const families = [...new Set(tokens.map((t) => t.family))];
  lines.push("## Tokens", "");
  for (const family of families) {
    lines.push(`### ${family}`, "", "| Token | Value | Use |", "| --- | --- | --- |");
    for (const token of tokens.filter((t) => t.family === family)) {
      lines.push(`| \`${token.id}\` | \`${tokenValueText(token)}\` | ${token.description} |`);
    }
    lines.push("");
  }
  lines.push("## Principles", "");
  for (const p of principles) {
    lines.push(
      `### ${p.id} ${p.title}`,
      "",
      p.description,
      "",
      `- Verification: ${p.verification}`,
      `- Scope: ${p.scope}`,
    );
    if (p.ruleIds.length) lines.push(`- Rules: ${p.ruleIds.map((r) => `\`${r}\``).join(", ")}`);
    lines.push("");
  }
  return lines.join("\n");
}
