import { existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { UsageError, type Io } from "../io.js";
import { ManifestError, readManifest } from "../manifest.js";
import { TOOLS, findTool, type Tool } from "../registry.js";
import { checkRelative, UnsafePathError } from "../paths.js";
import { sync, toolsFrom, type Event } from "../sync.js";

export function targetRoot(io: Io, positionals: string[]): string {
  const root = resolve(io.cwd, positionals[0] ?? ".");
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new UsageError(`Not a directory: ${root}`);
  return root;
}

function parseTools(spec: string): Tool[] {
  if (spec === "all") return [...TOOLS];
  const ids = spec.split(",").map((s) => s.trim()).filter(Boolean);
  if (ids.length === 0) throw new UsageError('--tools needs tool ids, for example "--tools claude,codex", or "all".');
  const unknown = ids.filter((id) => !findTool(id));
  if (unknown.length) throw new UsageError(`Unknown tool id: ${unknown.join(", ")}. Run "arc42-toolkit tools" for the list.`);
  return ids.map((id) => findTool(id)!);
}

/** The --docs value as a plain relative path: forward slashes, no trailing slash, inside the repository. */
export function parseDocs(value: string): string {
  const docs = value.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  try {
    checkRelative(docs);
  } catch (e) {
    if (e instanceof UnsafePathError) throw new UsageError(`--docs must be a folder inside the repository, such as "docs" or "docs/architecture"; got ${JSON.stringify(value)}.`);
    throw e;
  }
  return docs;
}

function detect(root: string): Tool[] {
  return TOOLS.filter((t) => t.detectionPaths.some((p) => existsSync(join(root, p))));
}

export function init(io: Io, positionals: string[], values: Record<string, unknown>): number {
  const root = targetRoot(io, positionals);
  const docs = typeof values.docs === "string" ? parseDocs(values.docs) : undefined;
  let requested: Tool[];
  if (typeof values.tools === "string") requested = parseTools(values.tools);
  else {
    requested = detect(root);
    if (requested.length === 0) {
      throw new UsageError('No supported tool detected. Pass --tools, for example "--tools claude,codex", or "--tools all".');
    }
  }
  const manifest = loadManifest(io, root);
  if (manifest === null) return 1;
  const previous = toolsFrom(manifest?.tools ?? []);
  const tools = TOOLS.filter((t) => previous.includes(t) || requested.includes(t));
  const events = sync({ root, tools, docs });
  report(io, events);
  if (events.some((e) => e.action === "refused")) return 1;
  io.stdout(`Installed for: ${tools.map((t) => t.id).join(", ")}. arc42 documentation folder: ${docs ?? manifest?.docs ?? "docs"}/`);
  io.stdout(`Next: start ${tools[0].invoke("arc42-section-01")} in ${tools[0].name} to document Section 1 (Introduction and Goals).`);
  return 0;
}

/** Reads the manifest, or reports an unsafe one and returns null. */
export function loadManifest(io: Io, root: string): ReturnType<typeof readManifest> | null {
  try {
    return readManifest(root);
  } catch (e) {
    if (e instanceof ManifestError) {
      io.stderr(`Refusing to run: ${e.message} Fix or remove the manifest; nothing was changed.`);
      return null;
    }
    if (!(e instanceof UnsafePathError)) throw e;
    io.stderr(`Refusing to run: the manifest is unsafe. ${e.message} Check .arc42-toolkit/manifest.json.`);
    return null;
  }
}

export function report(io: Io, events: Event[]): void {
  const counts = new Map<string, number>();
  for (const e of events) counts.set(e.action, (counts.get(e.action) ?? 0) + 1);
  io.stdout([...counts].map(([a, n]) => `${a}: ${n}`).join(", "));
  for (const e of events) {
    if (e.action === "conflict") io.stdout(`Edited locally, new version written beside it: ${e.path}.arc42-toolkit-new`);
    if (e.action === "conflict-copy-kept") {
      io.stdout(`Edited locally, and its conflict copy was edited too; both kept: ${e.path}.arc42-toolkit-new`);
    }
    if (e.action === "refused") io.stderr(`Refused: ${e.reason}`);
    if (e.action === "kept-deleted") io.stdout(`Deleted locally, left deleted: ${e.path}`);
    if (e.action === "kept-edited") io.stdout(`No longer part of the toolkit but edited locally, kept: ${e.path}`);
  }
}
