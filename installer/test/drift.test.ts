// Drift tests: every fact the installer depends on has one home outside the code.
// Each test reads that home and fails when the installer's constant disagrees with it.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { explicitOnly, IMPLICIT_SKILLS, loadSkills, NOTICE_FILES, packageVersion, stampProvenance } from "../src/bundle.js";
import { lintLanguages, lintTemplate, renderWorkflow, workflowReplacements, LINT_SCRIPT, LINT_LANGUAGES } from "../src/lint.js";
import { MANIFEST_PATH } from "../src/manifest.js";
import { TOOLS } from "../src/registry.js";
import { CONSISTENCY_RULES, Q42_TAGS } from "../src/sync.js";
import { MIN_NODE } from "../src/version.js";

const REPO = join(__dirname, "..", "..");
const src = (path: string) => readFileSync(join(REPO, path), "utf8").replace(/\r\n/g, "\n");
const one = (text: string, re: RegExp, where: string) => {
  const m = re.exec(text);
  if (!m) throw new Error(`${where}: pattern ${re} not found; re-check this fact against the installer`);
  return m[1];
};
const section = (text: string, heading: string, where: string) =>
  one(text, new RegExp(`\\n## ${heading}\\n([\\s\\S]*?)(?=\\n## |$)`), `${where} section "${heading}"`);

describe("AGENTS.md conventions carried in the installed block", () => {
  const agents = src("AGENTS.md");

  it("has the same cross-section consistency rules, in order", () => {
    const rules = section(agents, "Cross-Section Consistency Rules", "AGENTS.md")
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => l.slice(2));
    expect(CONSISTENCY_RULES).toEqual(rules);
  });

  it("has the same Q42 tags", () => {
    const tags = section(agents, "Q42 Quality Properties", "AGENTS.md")
      .split("\n")
      .find((l) => l.startsWith("`#"));
    expect(Q42_TAGS).toBe(tags);
  });
});

describe("bundled skills", () => {
  const skills = loadSkills();
  const repoSkills = readdirSync(join(REPO, "skills")).filter((n) => n.startsWith("arc42-")).sort();

  it("are exactly the repository's arc42-* skills", () => {
    expect(skills.map((s) => s.name)).toEqual(repoSkills);
  });

  it("each fall under the Codex rule: a section interview or a named implicit skill", () => {
    for (const s of skills) expect(explicitOnly(s.name) !== IMPLICIT_SKILLS.includes(s.name)).toBe(true);
    for (const name of IMPLICIT_SKILLS) expect(repoSkills).toContain(name);
  });

  it.each(skills.map((s) => [s.name, s] as const))("%s keeps valid frontmatter after stamping (validate-skills.py rules)", (name, skill) => {
    const stamped = stampProvenance(skill.files.get("SKILL.md")!, packageVersion());
    const fm = parse(one(stamped, /^---\n([\s\S]*?)\n---\n/, name));
    expect(fm.name).toBe(name);
    expect(typeof fm.description).toBe("string");
    expect(fm.description.trim()).not.toBe("");
    expect(fm.description).toBe(skill.description);
    expect(fm.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("ship the repository's LICENSE", () => {
    expect(NOTICE_FILES.map(([, bundled]) => bundled)).toEqual(["LICENSE"]);
    expect(src("installer/LICENSE")).toBe(src("LICENSE"));
  });
});

describe("bundled consistency linter", () => {
  const repoLanguages = readdirSync(join(REPO, "scripts", "languages"))
    .filter((n) => n.endsWith(".json"))
    .map((n) => n.slice(0, -5))
    .sort();

  it("ships the repository's language files, and no others", () => {
    expect(lintLanguages()).toEqual(repoLanguages);
  });

  it.each([LINT_SCRIPT, ...repoLanguages.map((c) => `${LINT_LANGUAGES}/${c}.json`), "templates/arc42-lint.yml"])("ships %s unchanged", (path) => {
    expect(src(`installer/lint/${path}`)).toBe(src(path));
  });

  it("can render templates/arc42-lint.yml: every replaced string occurs as often as expected", () => {
    const template = src("templates/arc42-lint.yml");
    for (const [from, , count] of workflowReplacements("docs", "en")) {
      expect(template.split(from).length - 1, from).toBe(count);
    }
    expect(() => renderWorkflow(template, "docs", "en")).not.toThrow();
    expect(lintTemplate()).toBe(template);
  });

  it.each(["install.md", "installer/README.md"])("%s lists the bundled languages for --lang", (path) => {
    const list = one(src(path), /Languages for `--lang`: ((?:`[a-z-]+`(?:, )?)+)\./, path);
    expect(list.split(", ").map((c) => c.replace(/`/g, "")).sort()).toEqual(repoLanguages);
  });
});

describe("npm publishing (add-installer-release)", () => {
  const pkg = JSON.parse(src("installer/package.json"));
  const workflow = src(".github/workflows/release.yml");
  const job = (name: string) => one(workflow, new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z]+:\\n|$)`), `release.yml job ${name}`);
  const atLeast = (v: string, min: string) => {
    const [a, b] = [v, min].map((x) => x.split(".").map(Number));
    for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
    return true;
  };
  const workflows = readdirSync(join(REPO, ".github", "workflows")).filter((n) => n.endsWith(".yml"));

  it("runs Node and npm versions that trusted publishing and npm stage support", () => {
    const nodes = [...workflow.matchAll(/node-version: "([\d.]+)"/g)].map((m) => m[1]);
    expect(nodes.length).toBeGreaterThan(0);
    for (const v of nodes) expect(atLeast(v, "22.14")).toBe(true);
    expect(atLeast(one(workflow, /NPM_VERSION: "([\d.]+)"/, "release.yml"), "11.15.0")).toBe(true);
  });

  it("grants id-token: write only to the publish job, in environment npm, on main", () => {
    const publish = job("publish");
    expect(workflow.split("id-token: write").length - 1).toBe(1);
    expect(publish).toContain("id-token: write");
    expect(publish).toContain("environment: npm");
    expect(publish).toContain("github.ref == 'refs/heads/main'");
    expect(publish).toContain("github.event_name != 'pull_request'");
    expect(publish).toContain("needs.verify.outputs.published == 'false'");
    expect(job("verify")).not.toContain("id-token");
    for (const name of workflows.filter((n) => n !== "release.yml")) {
      expect(src(`.github/workflows/${name}`), name).not.toContain("id-token");
    }
  });

  it("stages from installer/, dry-runs on pull requests, and builds before packing", () => {
    for (const name of ["verify", "publish"]) expect(job(name)).toContain("working-directory: installer");
    expect(job("publish")).toMatch(/npm stage publish --access public --tag/);
    expect(job("verify")).toMatch(/npm stage publish --dry-run/);
    // The trusted publisher allows staging only; a plain publish would be refused.
    expect(workflow).not.toMatch(/run: npm publish/);
    expect(pkg.scripts.prepack).toBe("npm run build");
  });

  it("puts pre-release versions on the next dist-tag", () => {
    expect(job("verify")).toContain("case \"$version\" in *-*) tag=next ;; *) tag=latest ;; esac");
  });

  it("runs on push only for main, and only when the version file changes", () => {
    // A staged version is invisible to npm view until approved; other pushes must not try to stage it again.
    expect(workflow).toMatch(/^  push:\n    branches: \[main\]\n    paths:\n      - "installer\/package\.json"\n(?!      - )/m);
  });

  it("skips draft pull requests in every workflow, and runs when one is marked ready", () => {
    for (const name of workflows) {
      const text = src(`.github/workflows/${name}`);
      expect(text, name).toContain("types: [opened, synchronize, reopened, ready_for_review]");
      expect(text, name).toContain("!github.event.pull_request.draft");
    }
  });

  it("runs only release.yml on push", () => {
    for (const name of workflows.filter((n) => n !== "release.yml")) {
      expect(src(`.github/workflows/${name}`), name).not.toMatch(/^  push:/m);
    }
  });

  it("skips this repository's back-merges from main into develop in every workflow", () => {
    // Git flow (CONTRIBUTING.md, Branches): main was tested before it merged.
    const backMerge = "!(github.event.pull_request.head.repo.full_name == github.repository && github.head_ref == 'main' && github.base_ref == 'develop')";
    expect(workflows.length).toBeGreaterThan(0);
    for (const name of workflows) expect(src(`.github/workflows/${name}`), name).toContain(backMerge);
  });

  it("is described by installer/RELEASING.md with the same names and versions", () => {
    const releasing = src("installer/RELEASING.md");
    for (const fact of ["release.yml", "Environment name: `npm`", "Repository: `arc42-toolkit`", "Organization or user: `MSiccDev`", pkg.name]) {
      expect(releasing).toContain(fact);
    }
    expect(releasing).toContain("`next` dist-tag");
    for (const branch of ["`release/<version>` from `develop`", "`hotfix/<version>` from `main`", "from `main` into `develop`"]) {
      expect(releasing).toContain(branch);
    }
  });
});

describe("Node minimum", () => {
  const major = (v: string) => v.split(".").slice(0, 2).join(".");
  it("matches package.json engines", () => {
    expect(JSON.parse(src("installer/package.json")).engines.node).toBe(`>=${MIN_NODE}`);
  });
  it.each(["installer/README.md", "install.md", "README.md"])("matches %s", (path) => {
    expect(major(MIN_NODE)).toBe(one(src(path), /requires Node\.js ([\d.]+) or later/i, path));
  });
});

describe("tool tables in the docs", () => {
  const rows = (path: string) =>
    src(path)
      .split("\n")
      .filter((l) => /^\| [^|-].*\| `\.[a-z]+\/skills\/` \|/.test(l))
      .map((l) => l.split("|").map((c) => c.trim().replace(/^`|`$/g, "")));

  it.each(["install.md", "README.md", "installer/README.md"])("%s lists every tool with its id, folder and how it starts a skill", (path) => {
    // Columns: "", Tool, id, Skills folder, Start a skill, ""
    expect(rows(path).map((r) => [r[1], r[2], r[3], r[4]])).toEqual(
      TOOLS.map((t) => [t.name, t.id, `${t.skillsDir}/`, t.invoke("arc42-section-01")]),
    );
  });
});

describe("install.md, the agent front door", () => {
  const md = src("install.md");
  const pkg = JSON.parse(src("installer/package.json"));

  it("runs the package's init with the CLI's flags", () => {
    const cli = readFileSync(join(__dirname, "..", "src", "cli.ts"), "utf8");
    const command = one(md, /```bash\n(npx [^\n]+)\n```/, "install.md");
    expect(command).toBe(`npx ${pkg.name}@latest init --tools <ids> --docs <folder>`);
    for (const flag of ["tools", "docs"]) expect(cli).toContain(`${flag}: { type: "string" }`);
    expect(Object.keys(pkg.bin)).toEqual(["arc42-toolkit"]);
    expect(md).toContain(MANIFEST_PATH);
  });
});

describe("package metadata", () => {
  const pkg = JSON.parse(src("installer/package.json"));

  it("repository.url matches the plugin manifests' repository", () => {
    const repo = JSON.parse(src(".claude-plugin/plugin.json")).repository as string;
    expect(pkg.repository.url).toBe(`git+${repo}.git`);
    expect(pkg.repository.directory).toBe("installer");
  });

  it("carries the kit version", () => {
    expect(pkg.version).toBe(JSON.parse(src(".claude-plugin/plugin.json")).version);
  });

  it("packs only the built CLI, the bundled skills and linter, the license and the README", () => {
    const out = execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
      cwd: join(REPO, "installer"),
      encoding: "utf8",
      shell: process.platform === "win32",
    });
    const files: string[] = JSON.parse(out)[0].files.map((f: { path: string }) => f.path);
    for (const f of files) {
      expect(f === "package.json" || f === "README.md" || f === "LICENSE" || f.startsWith("dist/") || /^skills\/arc42-[^/]+\//.test(f) || /^lint\/(scripts|templates)\//.test(f)).toBe(true);
    }
    expect(files).toContain("dist/cli.js");
    expect(files).toContain("skills/arc42-section-01/SKILL.md");
    expect(files).toContain("README.md");
    expect(files).toContain("lint/scripts/arc42-lint.py");
    expect(files).toContain("lint/scripts/languages/en.json");
    expect(files).toContain("lint/templates/arc42-lint.yml");
    expect(files.filter((f) => f.startsWith("dist/") && f.endsWith(".test.js"))).toEqual([]);
  });
});
