// Runs the installed linter with a real Python, to show that the installed files work
// together: the script finds its language files beside it and applies German patterns.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cli, tempRepo, touch } from "./helpers.js";

/** The first Python 3 on PATH: python3, python, or the Windows launcher. */
function findPython(): string[] | undefined {
  for (const cmd of [["python3"], ["python"], ["py", "-3"]]) {
    const r = spawnSync(cmd[0], [...cmd.slice(1), "--version"], { encoding: "utf8" });
    if (r.status === 0 && /Python 3\./.test(`${r.stdout}${r.stderr}`)) return cmd;
  }
  return undefined;
}

const python = findPython();
const inCi = Boolean(process.env.CI);

const SECTION_3 = "# 3. Kontextabgrenzung\n\n| ID | Partner |\n| --- | --- |\n| IF-01 | Zahlungsdienst |\n";
// "Baustein" is a German column name: only the German patterns find this table.
const section5 = (iface: string) => `# 5. Bausteinsicht\n\n| Baustein | Verantwortung | Schnittstellen |\n| --- | --- | --- |\n| Kern | Fachlogik | ${iface} |\n`;

function lint(repo: string, lang: string) {
  const [cmd, ...pre] = python!;
  const r = spawnSync(cmd, [...pre, join("scripts", "arc42-lint.py"), "docs", "--lang", lang, "--format", "text"], {
    cwd: repo,
    encoding: "utf8",
    env: { ...process.env, PYTHONIOENCODING: "utf-8" },
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe("installed linter (Python smoke test)", () => {
  it("has a Python 3 to run with in CI", () => {
    // Locally the test below is skipped without Python; in CI it must not pass by being skipped.
    if (inCi) expect(python, "no python3, python or py -3 on PATH").toBeDefined();
  });

  it.skipIf(!python)("runs from the installed files and applies the chosen language", async () => {
    const repo = tempRepo();
    expect((await cli(repo, "init", "--tools", "agents", "--lint", "--lang", "de")).code).toBe(0);
    touch(repo, "docs/03-kontext.md", SECTION_3);
    touch(repo, "docs/05-bausteine.md", section5("IF-02"));

    const german = lint(repo, "de");
    expect(german.out).toContain("[Deutsch]");
    expect(german.out).toContain("IF-01 defined in Section 3 but missing from Section 5");
    expect(german.code).toBe(1);

    // With English patterns the German table is not recognised, so the result differs:
    // the language file decides, and it was found beside the installed script.
    expect(lint(repo, "en").out).toContain("Section 5 not found");

    touch(repo, "docs/05-bausteine.md", section5("IF-01"));
    const fixed = lint(repo, "de");
    expect(fixed.out).not.toContain("[ERROR]");
    expect(fixed.code).toBe(0);
  });
});
