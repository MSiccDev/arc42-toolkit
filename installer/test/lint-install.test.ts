import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { lintLanguages } from "../src/lint.js";
import { sha256 } from "../src/manifest.js";
import { END, START } from "../src/markers.js";
import { cli, exists, listFiles, MANIFEST, NEW, read, snapshot, tempRepo, touch } from "./helpers.js";

const REPO = join(__dirname, "..", "..");
const kit = (path: string) => readFileSync(join(REPO, path), "utf8").replace(/\r\n/g, "\n");
const SCRIPT = "scripts/arc42-lint.py";
const WORKFLOW = ".github/workflows/arc42-lint.yml";
const LANGUAGES = lintLanguages().map((c) => `scripts/languages/${c}.json`);
const LINT_FILES = [SCRIPT, ...LANGUAGES, WORKFLOW];

const manifest = (repo: string) => JSON.parse(read(repo, MANIFEST));
const workflow = (repo: string) => parse(read(repo, WORKFLOW));
const block = (repo: string) => {
  const text = read(repo, "AGENTS.md");
  return text.slice(text.indexOf(START), text.indexOf(END));
};

async function installed(...args: string[]) {
  const repo = tempRepo();
  const r = await cli(repo, "init", "--tools", "claude", ...args);
  expect(r.code, r.stderr).toBe(0);
  return repo;
}

describe("Linter option", () => {
  it("installs the script, every bundled language and the workflow with --lint", async () => {
    const repo = await installed("--lint");
    for (const f of LINT_FILES) expect(exists(repo, f), f).toBe(true);
    expect(LANGUAGES).toEqual(expect.arrayContaining(["scripts/languages/en.json", "scripts/languages/de.json"]));
    expect(read(repo, SCRIPT)).toBe(kit("scripts/arc42-lint.py"));
    for (const f of LANGUAGES) expect(read(repo, f)).toBe(kit(f));
  });

  it("writes nothing lint-related without --lint", async () => {
    const repo = await installed();
    expect(listFiles(repo).filter((f) => f.startsWith("scripts/") || f.startsWith(".github/"))).toEqual([]);
    expect(manifest(repo).lint).toBeUndefined();
  });

  it("keeps the linter when init runs again without --lint", async () => {
    const repo = await installed("--lint", "--lang", "de");
    const r = await cli(repo, "init", "--tools", "codex");
    expect(r.code).toBe(0);
    for (const f of LINT_FILES) expect(exists(repo, f), f).toBe(true);
    expect(manifest(repo).lint).toEqual({ lang: "de" });
    expect(manifest(repo).tools).toEqual(["claude", "codex"]);
  });

  it("keeps a hand-copied script that differs and writes the bundled one beside it", async () => {
    const repo = tempRepo();
    touch(repo, SCRIPT, "# my own copy\n");
    const r = await cli(repo, "init", "--tools", "claude", "--lint");
    expect(r.code).toBe(0);
    expect(read(repo, SCRIPT)).toBe("# my own copy\n");
    expect(read(repo, SCRIPT + NEW)).toBe(kit("scripts/arc42-lint.py"));
    expect(r.stdout).toContain(`${SCRIPT}${NEW}`);
  });

  it("adopts a hand-copied script that is identical", async () => {
    const repo = tempRepo();
    touch(repo, SCRIPT, kit("scripts/arc42-lint.py"));
    await cli(repo, "init", "--tools", "claude", "--lint");
    expect(exists(repo, SCRIPT + NEW)).toBe(false);
    expect(manifest(repo).files).toContainEqual({ path: SCRIPT, sha256: sha256(kit("scripts/arc42-lint.py")) });
  });
});

describe("Linter language", () => {
  it("sets the workflow's language and records it", async () => {
    const repo = await installed("--lint", "--lang", "de");
    expect(workflow(repo).on.workflow_dispatch.inputs.lang.default).toBe("de");
    expect(manifest(repo).lint).toEqual({ lang: "de" });
  });

  it("defaults to en", async () => {
    const repo = await installed("--lint");
    expect(manifest(repo).lint).toEqual({ lang: "en" });
  });

  it("refuses an unknown language, names the available ones and writes nothing", async () => {
    const repo = tempRepo();
    const r = await cli(repo, "init", "--tools", "claude", "--lint", "--lang", "xx");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain(lintLanguages().join(", "));
    expect(listFiles(repo)).toEqual([]);
  });

  it("refuses --lang without the linter and writes nothing", async () => {
    const repo = tempRepo();
    const r = await cli(repo, "init", "--tools", "claude", "--lang", "de");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("--lang needs --lint");
    expect(listFiles(repo)).toEqual([]);
  });

  it("accepts --lang alone once the linter is installed, and replaces the language", async () => {
    const repo = await installed("--lint", "--lang", "de");
    const r = await cli(repo, "init", "--lang", "fr");
    expect(r.code).toBe(0);
    expect(manifest(repo).lint).toEqual({ lang: "fr" });
    expect(workflow(repo).on.workflow_dispatch.inputs.lang.default).toBe("fr");
  });
});

describe("Linter workflow", () => {
  it("uses a custom docs folder in the path filters and the docs_path default", async () => {
    const repo = await installed("--docs", "docs/architecture", "--lint");
    const wf = workflow(repo);
    expect(wf.on.push.paths).toEqual(["docs/architecture/**"]);
    expect(wf.on.pull_request.paths).toEqual(["docs/architecture/**"]);
    expect(wf.on.workflow_dispatch.inputs.docs_path.default).toBe("docs/architecture");
    expect(read(repo, WORKFLOW)).toContain("|| 'docs/architecture' }}");
  });

  it("is rewritten when the docs folder changes later", async () => {
    const repo = await installed("--lint");
    const r = await cli(repo, "init", "--docs", "documentation");
    expect(r.code).toBe(0);
    expect(workflow(repo).on.push.paths).toEqual(["documentation/**"]);
    expect(exists(repo, WORKFLOW + NEW)).toBe(false);
  });

  it("gets a conflict copy instead when the user edited it", async () => {
    const repo = await installed("--lint");
    writeFileSync(join(repo, WORKFLOW), read(repo, WORKFLOW) + "# mine\n");
    await cli(repo, "init", "--docs", "documentation");
    expect(read(repo, WORKFLOW)).toContain("# mine");
    expect(parse(read(repo, WORKFLOW + NEW)).on.push.paths).toEqual(["documentation/**"]);
  });

  it("passes the values to the run step as environment variables", async () => {
    const repo = await installed("--lint", "--lang", "it");
    const steps = workflow(repo).jobs["arc42-lint"].steps as { run?: string; env?: Record<string, string> }[];
    const step = steps.find((s) => s.run)!;
    expect(step.run).not.toContain("${{");
    expect(Object.keys(step.env!)).toEqual(["DOCS_PATH", "DOC_LANG", "STRICT"]);
  });
});

describe("Docs folder for the linter", () => {
  it("refuses a docs folder the workflow cannot use as written, and writes nothing", async () => {
    const repo = tempRepo();
    const r = await cli(repo, "init", "--tools", "claude", "--docs", "docs/$guide", "--lint");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("letters, digits");
    expect(listFiles(repo)).toEqual([]);
  });

  it("refuses to move an installed linter to such a folder", async () => {
    const repo = await installed("--lint");
    const before = snapshot(repo);
    const r = await cli(repo, "init", "--docs", "docs/my guide");
    expect(r.code).toBe(2);
    expect(snapshot(repo)).toEqual(before);
  });

  it("still accepts such a folder without the linter", async () => {
    const repo = await installed("--docs", "docs/my guide");
    expect(block(repo)).toContain("`docs/my guide/`");
  });
});

describe("Linter in the toolkit block", () => {
  it("names the command and the workflow", async () => {
    const repo = await installed("--lint", "--lang", "de");
    expect(block(repo)).toContain("`python scripts/arc42-lint.py docs --lang de`");
    expect(block(repo)).toContain(WORKFLOW);
  });

  it("uses the docs folder in the command", async () => {
    const repo = await installed("--docs", "docs/architecture", "--lint");
    expect(block(repo)).toContain("`python scripts/arc42-lint.py docs/architecture --lang en`");
  });

  it("does not mention the linter without it", async () => {
    const repo = await installed();
    expect(block(repo)).not.toContain("arc42-lint.py");
  });
});

describe("Manifest", () => {
  it("records the language and every linter file with its hash", async () => {
    const repo = await installed("--lint", "--lang", "fr");
    const m = manifest(repo);
    expect(m.lint).toEqual({ lang: "fr" });
    for (const f of LINT_FILES) expect(m.files).toContainEqual({ path: f, sha256: sha256(read(repo, f)) });
  });

  it.each([
    ["an unknown language", { lang: "xx" }, "docs"],
    ["a lint entry that is not an object", "de", "docs"],
    ["an unsafe docs folder", { lang: "en" }, "docs/$x"],
  ])("makes update refuse %s and change nothing", async (_name, lint, docs) => {
    const repo = await installed("--lint");
    writeFileSync(join(repo, MANIFEST), JSON.stringify({ ...manifest(repo), lint, docs }));
    const before = snapshot(repo);
    const r = await cli(repo, "update");
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("manifest");
    expect(snapshot(repo)).toEqual(before);
  });
});

describe("Update reuses the recorded linter", () => {
  it("refreshes unedited linter files and keeps the language", async () => {
    const repo = await installed("--lint", "--lang", "de");
    // Pretend an older package wrote these: the files match the hashes the manifest records.
    const m = manifest(repo);
    for (const path of [SCRIPT, WORKFLOW]) {
      const old = read(repo, path) + "# older version\n";
      writeFileSync(join(repo, path), old);
      m.files.find((f: { path: string }) => f.path === path).sha256 = sha256(old);
    }
    writeFileSync(join(repo, MANIFEST), JSON.stringify(m));
    const r = await cli(repo, "update");
    expect(r.code).toBe(0);
    expect(read(repo, SCRIPT)).toBe(kit("scripts/arc42-lint.py"));
    expect(read(repo, WORKFLOW)).not.toContain("# older version");
    expect(workflow(repo).on.workflow_dispatch.inputs.lang.default).toBe("de");
  });

  it("leaves a deleted language file deleted, and --force restores it", async () => {
    const repo = await installed("--lint");
    rmSync(join(repo, "scripts/languages/de.json"));
    await cli(repo, "update");
    expect(exists(repo, "scripts/languages/de.json")).toBe(false);
    expect(manifest(repo).files).toContainEqual(expect.objectContaining({ path: "scripts/languages/de.json", deleted: true }));
    await cli(repo, "update", "--force");
    expect(read(repo, "scripts/languages/de.json")).toBe(kit("scripts/languages/de.json"));
  });

  it("leaves a repository installed without the linter without it", async () => {
    const repo = await installed();
    await cli(repo, "update");
    expect(exists(repo, SCRIPT)).toBe(false);
    expect(manifest(repo).lint).toBeUndefined();
  });

  it("lets doctor report a missing linter file", async () => {
    const repo = await installed("--lint");
    rmSync(join(repo, SCRIPT));
    const r = await cli(repo, "doctor", "--json");
    expect(r.code).toBe(1);
    expect(JSON.parse(r.stdout).problems).toContainEqual(expect.objectContaining({ check: "missing", path: SCRIPT }));
  });
});
