import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Bundled skill folders start with this prefix; other folders in a skills folder are never touched. */
export const SKILL_PREFIX = "arc42-";

export interface BundledSkill {
  name: string;
  /** Path inside the skill folder, with forward slashes, mapped to its text. */
  files: Map<string, string>;
  description: string;
}

export function packageVersion(): string {
  return JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")).version;
}

/** The frontmatter's description: plain, 'single-quoted' or "double-quoted". */
export function frontmatterDescription(skillMd: string): string {
  const raw = /^description:[ \t]*(.*?)[ \t]*$/m.exec(skillMd)?.[1] ?? "";
  if (raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1).replace(/''/g, "'");
  if (raw.startsWith('"') && raw.endsWith('"')) return JSON.parse(raw) as string;
  return raw;
}

export function loadSkills(): BundledSkill[] {
  const root = join(packageRoot, "skills");
  if (!existsSync(root)) {
    throw new Error(`Bundled skills not found at ${root}. Run "npm run bundle" first.`);
  }
  return readdirSync(root)
    .filter((n) => n.startsWith(SKILL_PREFIX))
    .sort()
    .map((name) => {
      const files = new Map<string, string>();
      const walk = (dir: string, rel: string) => {
        for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
          if (e.isDirectory()) walk(join(dir, e.name), `${rel}${e.name}/`);
          else files.set(`${rel}${e.name}`, readFileSync(join(dir, e.name), "utf8").replace(/\r\n/g, "\n"));
        }
      };
      walk(join(root, name), "");
      return { name, files, description: frontmatterDescription(files.get("SKILL.md") ?? "") };
    });
}

/**
 * License file installed once into each skills folder, next to the skills: installed
 * name mapped to the bundled file. Namespaced, because skills folders are shared.
 */
export const NOTICE_FILES: ReadonlyArray<readonly [installed: string, bundled: string]> = [["arc42-toolkit-LICENSE", "LICENSE"]];

/** A bundled license file, with LF line endings. */
export function loadNotice(bundled: string): string {
  const path = join(packageRoot, bundled);
  if (!existsSync(path)) throw new Error(`Bundled ${bundled} not found at ${path}. Run "npm run bundle" first.`);
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

/** Adds `generatedBy` to the frontmatter's metadata block. */
export function stampProvenance(skillMd: string, version: string): string {
  const line = `  generatedBy: "arc42-toolkit@${version}"\n`;
  if (/^metadata:\n/m.test(skillMd)) return skillMd.replace(/^metadata:\n/m, `metadata:\n${line}`);
  return skillMd.replace(/^---\n([\s\S]*?)\n---\n/, (_m, fm) => `---\n${fm}\nmetadata:\n${line}---\n`);
}

/**
 * Skills Codex may start without the user naming them. Every other skill must be an
 * arc42-section-* interview, which starts only on request (a drift test enforces this).
 */
export const IMPLICIT_SKILLS: readonly string[] = ["arc42-lint", "arc42-review"];

/** Whether a skill gets a Codex sidecar that blocks implicit invocation. */
export function explicitOnly(name: string): boolean {
  return /^arc42-section-\d+$/.test(name);
}

/** Codex sidecar: keeps a section interview out of implicit invocation. */
export function codexSidecar(skill: BundledSkill): string {
  const first = skill.description.split(/(?<=\.)\s/)[0] ?? skill.description;
  const short = first.length > 100 ? `${first.slice(0, 97)}...` : first;
  return [
    "interface:",
    `  display_name: ${JSON.stringify(skill.name)}`,
    `  short_description: ${JSON.stringify(short)}`,
    "policy:",
    "  allow_implicit_invocation: false",
    "",
  ].join("\n");
}
