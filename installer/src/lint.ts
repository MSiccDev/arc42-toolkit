import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const lintRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "lint");

/** Where the linter lands in a user's repository; the arc42-lint skill looks for this path. */
export const LINT_SCRIPT = "scripts/arc42-lint.py";
export const LINT_LANGUAGES = "scripts/languages";
export const LINT_WORKFLOW = ".github/workflows/arc42-lint.yml";
const TEMPLATE = "templates/arc42-lint.yml";

/** The linter's default documentation language, as in scripts/arc42-lint.py. */
export const DEFAULT_LANG = "en";

/** What the manifest records about an installed linter. */
export interface LintSettings {
  lang: string;
}

/**
 * Characters a docs folder may use when the linter is installed. The folder is written
 * into the workflow inside YAML single quotes and into its `paths` filter, where these
 * characters need no escaping and none of them is a glob character.
 */
export const LINT_DOCS_PATTERN = /^[A-Za-z0-9._\/-]+$/;
export const LINT_DOCS_CHARACTERS = "letters, digits, '.', '_', '-' and '/'";

export function lintSafeDocs(docs: string): boolean {
  return LINT_DOCS_PATTERN.test(docs);
}

/** The template could not be rendered: one of the strings to replace is missing or repeated. */
export class TemplateError extends Error {}

function bundled(rel: string): string {
  const path = join(lintRoot, rel);
  if (!existsSync(path)) throw new Error(`Bundled ${rel} not found at ${path}. Run "npm run bundle" first.`);
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

/** The bundled language codes, sorted. */
export function lintLanguages(): string[] {
  const dir = join(lintRoot, LINT_LANGUAGES);
  if (!existsSync(dir)) throw new Error(`Bundled ${LINT_LANGUAGES} not found at ${dir}. Run "npm run bundle" first.`);
  return readdirSync(dir)
    .filter((n) => n.endsWith(".json"))
    .map((n) => n.slice(0, -".json".length))
    .sort();
}

/** The bundled workflow template, before rendering. */
export function lintTemplate(): string {
  return bundled(TEMPLATE);
}

/** The template's copy-by-hand instructions, which the installed workflow does not need. */
const HAND_COPY = /^# To use this in your own project:\n(?:#.*\n)*?#\n(?=# No Python dependencies)/m;

const NOTE = [
  "# Written by arc42-toolkit (npm package @msiccdev/arc42-toolkit) for this",
  "# repository's docs folder and language. \"arc42-toolkit init --docs <folder>\"",
  "# or \"--lang <code>\" changes them; \"arc42-toolkit update\" refreshes this file",
  "# unless you edited it, and then writes the new version beside it.",
  "#",
  "",
].join("\n");

/**
 * The strings the installed workflow changes, with how often each must occur in the
 * template. A drift test checks the counts against templates/arc42-lint.yml.
 */
export function workflowReplacements(docs: string, lang: string): [from: string, to: string, count: number][] {
  return [
    ["- 'docs/**'", `- '${docs}/**'`, 2],
    ["default: 'docs'", `default: '${docs}'`, 1],
    ["|| 'docs' }}", `|| '${docs}' }}`, 1],
    ["default: 'en'", `default: '${lang}'`, 1],
    ["|| 'en' }}", `|| '${lang}' }}`, 1],
  ];
}

const occurrences = (text: string, part: string) => text.split(part).length - 1;

/** The installed workflow: the template with the docs folder, the language and a note. */
export function renderWorkflow(template: string, docs: string, lang: string): string {
  if (!lintSafeDocs(docs)) throw new TemplateError(`The docs folder ${JSON.stringify(docs)} may contain only ${LINT_DOCS_CHARACTERS}.`);
  if (!/^[A-Za-z0-9_-]+$/.test(lang)) throw new TemplateError(`Not a language code: ${JSON.stringify(lang)}.`);
  const matches = template.match(new RegExp(HAND_COPY.source, "gm")) ?? [];
  if (matches.length !== 1) {
    throw new TemplateError(`${TEMPLATE}: expected the copy-by-hand instructions once, found them ${matches.length} times.`);
  }
  let out = template.replace(HAND_COPY, NOTE);
  // Count every string first, so the result never mixes replaced and unreplaced values.
  const replacements = workflowReplacements(docs, lang);
  for (const [from, , count] of replacements) {
    const found = occurrences(out, from);
    if (found !== count) throw new TemplateError(`${TEMPLATE}: expected ${JSON.stringify(from)} ${count} times, found it ${found} times.`);
  }
  // One pass, so a value that looks like another placeholder (docs folder "en") is not replaced again.
  const to = new Map(replacements.map(([from, value]) => [from, value]));
  const pattern = new RegExp(replacements.map(([from]) => from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  return out.replace(pattern, (m) => to.get(m)!);
}

/** Every file the linter installs, by repository path. */
export function lintFiles(docs: string, lang: string): Map<string, string> {
  const files = new Map<string, string>();
  files.set(LINT_SCRIPT, bundled(LINT_SCRIPT));
  for (const code of lintLanguages()) files.set(`${LINT_LANGUAGES}/${code}.json`, bundled(`${LINT_LANGUAGES}/${code}.json`));
  files.set(LINT_WORKFLOW, renderWorkflow(lintTemplate(), docs, lang));
  return files;
}
