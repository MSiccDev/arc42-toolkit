import { mkdtempSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { MIN_NODE } from "../src/version.js";
import { run } from "../src/cli.js";

export const MANIFEST = ".arc42-toolkit/manifest.json";
export const NEW = ".arc42-toolkit-new";

export function tempRepo(): string {
  return mkdtempSync(join(tmpdir(), "arc42-installer-"));
}

export function touch(root: string, path: string, content = ""): void {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

export function read(root: string, path: string): string {
  return readFileSync(join(root, path), "utf8");
}

export function exists(root: string, path: string): boolean {
  return existsSync(join(root, path));
}

export function listFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(relative(root, full).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

/** Every file with its content, to compare a repository before and after a command. */
export function snapshot(root: string): [string, string][] {
  return listFiles(root).map((p) => [p, read(root, p)]);
}

export async function cli(cwd: string, ...argv: string[]) {
  return cliWith({ cwd }, ...argv);
}

export async function cliWith(opts: { cwd: string; nodeVersion?: string }, ...argv: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await run(argv, {
    cwd: opts.cwd,
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
    nodeVersion: opts.nodeVersion ?? `v${MIN_NODE}`,
  });
  return { code, stdout: out.join("\n"), stderr: err.join("\n") };
}
