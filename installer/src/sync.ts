import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { codexSidecar, explicitOnly, loadSkills, packageVersion, stampProvenance, NOTICE_FILES, loadNotice } from "./bundle.js";
import { DEFAULT_DOCS, MANIFEST_PATH, readManifest, serializeManifest, sha256, type Manifest, type ManifestFile } from "./manifest.js";
import { readBlock, writeBlock } from "./markers.js";
import { findTool, type Tool } from "./registry.js";
import { guard, UnsafePathError } from "./paths.js";
import { lintFiles, LINT_SCRIPT, LINT_WORKFLOW, type LintSettings } from "./lint.js";

export const NEW_SUFFIX = ".arc42-toolkit-new";

export type Action =
  | "written"
  | "updated"
  | "unchanged"
  | "conflict"
  | "conflict-copy-kept"
  | "kept-deleted"
  | "removed"
  | "kept-edited"
  | "refused";

export interface Event {
  path: string;
  action: Action;
  reason?: string;
}

/** Everything the kit wants on disk for a set of tools. */
export interface Plan {
  files: Map<string, string>;
  blocks: Map<string, string>;
}

export function plan(tools: Tool[], version: string, docs: string, lint?: LintSettings): Plan {
  const files = new Map<string, string>();
  const skills = loadSkills();
  const dirs = new Map<string, Tool[]>();
  for (const t of tools) dirs.set(t.skillsDir, [...(dirs.get(t.skillsDir) ?? []), t]);
  for (const [dir, owners] of dirs) {
    const sidecars = owners.some((t) => t.codexSidecar);
    for (const skill of skills) {
      for (const [rel, text] of skill.files) {
        files.set(`${dir}/${skill.name}/${rel}`, rel === "SKILL.md" ? stampProvenance(text, version) : text);
      }
      if (sidecars && explicitOnly(skill.name)) {
        files.set(`${dir}/${skill.name}/agents/openai.yaml`, codexSidecar(skill));
      }
    }
    for (const [installed, bundled] of NOTICE_FILES) files.set(`${dir}/${installed}`, loadNotice(bundled));
  }
  if (lint) for (const [path, text] of lintFiles(docs, lint.lang)) files.set(path, text);
  const blocks = new Map<string, string>();
  blocks.set("AGENTS.md", agentsBlock(tools, docs, lint));
  if (tools.some((t) => t.claudeBridge)) blocks.set("CLAUDE.md", "@AGENTS.md");
  return { files, blocks };
}

/**
 * The cross-section consistency rules from the toolkit's AGENTS.md. The user's repository
 * does not contain that file, so the rules travel in the block (a drift test keeps them equal).
 */
export const CONSISTENCY_RULES: readonly string[] = [
  "Section 1.2 quality goals → drive Section 4 solution strategy, elaborated in Section 10",
  "Section 3 external interfaces → must match Section 5.1 Level-1 building blocks exactly",
  "Section 5 building blocks → used in Sections 6 (runtime) and 7 (deployment)",
  "Section 4 key decisions → each should have a detailed ADR in Section 9",
  "Section 9 ADRs → failed decisions become Section 11 risks",
];

/** The Q42 quality tags from the toolkit's AGENTS.md. */
export const Q42_TAGS = "`#reliable` `#flexible` `#efficient` `#usable` `#safe` `#secure` `#suitable` `#operable`";

export const README_URL = "https://github.com/MSiccDev/arc42-toolkit#readme";

export function agentsBlock(tools: Tool[], docs: string = DEFAULT_DOCS, lint?: LintSettings): string {
  const first = tools[0];
  const invoke = (skill: string) => (first ? first.invoke(skill) : `/${skill}`);
  const lines = [
    "## arc42 Toolkit",
    "Installed by `@msiccdev/arc42-toolkit`. Edit outside these markers; `arc42-toolkit update` rewrites the text between them.",
    "",
  ];
  if (tools.length === 0) {
    lines.push("No tool-specific skills are installed.");
  } else {
    lines.push("| Tool | Skills | Start a skill |", "| --- | --- | --- |");
    for (const t of tools) lines.push(`| ${t.name} | \`${t.skillsDir}/arc42-*\` | \`${t.invoke("arc42-section-01")}\` |`);
  }
  lines.push(
    "",
    `Start with \`${invoke("arc42-section-01")}\` (Introduction and Goals). \`${invoke("arc42-review")}\` reviews a section or the whole document; \`${invoke("arc42-lint")}\` checks cross-section consistency.`,
    "",
    "### Where the documentation lives",
    `- arc42 sections: \`${docs}/\``,
    `- Diagrams: \`${docs}/diagrams/\`, one \`.puml\` file per diagram (C4 PlantUML by default), referenced from the section files and never inlined`,
  );
  if (docs !== DEFAULT_DOCS) {
    lines.push(`- The skills' examples use \`docs/\`; in this repository, use \`${docs}/\` instead.`);
  }
  if (lint) {
    lines.push(
      "",
      "### Consistency linter",
      `- Run \`python ${LINT_SCRIPT} ${docs} --lang ${lint.lang}\` (Python 3.8 or later, standard library only); add \`--strict\` to treat warnings as errors. \`${invoke("arc42-lint")}\` runs it when it is present.`,
      `- \`${LINT_WORKFLOW}\` runs it on pushes and pull requests that change \`${docs}/\`.`,
    );
  }
  lines.push(
    "",
    "### Cross-section consistency",
    ...CONSISTENCY_RULES.map((r) => `- ${r}`),
    "",
    `Quality goals and requirements use the Q42 tags: ${Q42_TAGS}`,
    "",
    `Toolkit conventions in full: ${README_URL}`,
  );
  return lines.join("\n");
}

export interface SyncOptions {
  root: string;
  tools: Tool[];
  force?: boolean;
  /** arc42 documentation folder; kept from the previous manifest, else docs. */
  docs?: string;
  /** Consistency linter settings; absent means no linter. init and update decide, from flags and the manifest. */
  lint?: LintSettings;
}

/** Applies the plan with the update rule and writes the manifest. */
export function sync({ root, tools, force = false, docs, lint }: SyncOptions): Event[] {
  const version = packageVersion();
  const previous = readManifest(root);
  const known = new Map<string, ManifestFile>((previous?.files ?? []).map((f) => [f.path, f]));
  const knownBlocks = new Map<string, ManifestFile>((previous?.blocks ?? []).map((f) => [f.path, f]));
  const docsFolder = docs ?? previous?.docs ?? DEFAULT_DOCS;
  const desired = plan(tools, version, docsFolder, lint);
  const events: Event[] = [];
  const files: ManifestFile[] = [];
  const blocks: ManifestFile[] = [];

  const refuse = (e: unknown, path: string, record?: ManifestFile) => {
    if (!(e instanceof UnsafePathError)) throw e;
    events.push({ path, action: "refused", reason: e.message });
    return record;
  };

  for (const [path, content] of desired.files) {
    const hash = sha256(content);
    const record = known.get(path);
    let full: string;
    try {
      full = guard(root, path);
      guard(root, path + NEW_SUFFIX);
    } catch (e) {
      const r = refuse(e, path, record);
      if (r) files.push(r);
      continue;
    }
    if (!existsSync(full)) {
      if (record && !force) {
        events.push({ path, action: "kept-deleted" });
        files.push({ ...record, deleted: true });
      } else {
        write(full, content);
        events.push({ path, action: "written" });
        files.push({ path, sha256: hash });
      }
      continue;
    }
    const current = read(full);
    const currentHash = sha256(current);
    if (currentHash === hash) {
      events.push({ path, action: "unchanged" });
      files.push({ path, sha256: hash });
    } else if (force || (record && !record.deleted && record.sha256 === currentHash)) {
      write(full, content);
      events.push({ path, action: "updated" });
      files.push({ path, sha256: hash });
    } else {
      // The conflict copy is where the user merges; never overwrite an edited one.
      const copy = full + NEW_SUFFIX;
      if (existsSync(copy) && read(copy) !== content) {
        events.push({ path, action: "conflict-copy-kept" });
      } else {
        if (!existsSync(copy)) write(copy, content);
        events.push({ path, action: "conflict" });
      }
      files.push({ path, sha256: record?.sha256 ?? hash });
    }
  }

  for (const [path, record] of known) {
    if (desired.files.has(path)) continue;
    let full: string;
    try {
      full = guard(root, path);
    } catch (e) {
      refuse(e, path);
      continue;
    }
    if (!existsSync(full)) continue;
    if (sha256(read(full)) === record.sha256) {
      rmSync(full);
      events.push({ path, action: "removed" });
    } else {
      events.push({ path, action: "kept-edited" });
    }
  }

  for (const [path, body] of desired.blocks) {
    let full: string;
    try {
      full = guard(root, path);
    } catch (e) {
      const r = refuse(e, path, knownBlocks.get(path));
      if (r) blocks.push(r);
      continue;
    }
    const record = knownBlocks.get(path);
    const exists = existsSync(full);
    if (!exists && record && !force) {
      events.push({ path, action: "kept-deleted" });
      blocks.push({ ...record, deleted: true });
      continue;
    }
    // Read raw: text outside the markers keeps its bytes, including CRLF.
    const before = exists ? readFileSync(full, "utf8") : undefined;
    const after = writeBlock(before, body);
    if (before === after) {
      events.push({ path, action: "unchanged" });
    } else {
      write(full, after);
      events.push({ path, action: before === undefined ? "written" : "updated" });
    }
    blocks.push({ path, sha256: sha256(readBlock(after) ?? "") });
  }

  const manifest: Manifest = {
    schemaVersion: 1,
    kitVersion: version,
    tools: tools.map((t) => t.id),
    files,
    blocks,
    docs: docsFolder,
    ...(lint ? { lint: { lang: lint.lang } } : {}),
  };
  const manifestText = serializeManifest(manifest);
  try {
    const manifestPath = guard(root, MANIFEST_PATH);
    if (!existsSync(manifestPath) || read(manifestPath) !== manifestText) write(manifestPath, manifestText);
  } catch (e) {
    refuse(e, MANIFEST_PATH);
  }
  return events;
}

export function toolsFrom(ids: string[]): Tool[] {
  return ids.map((id) => findTool(id)).filter((t): t is Tool => t !== undefined);
}

function read(path: string): string {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, "utf8");
}
