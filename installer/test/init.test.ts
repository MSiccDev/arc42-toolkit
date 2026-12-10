import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { explicitOnly } from "../src/bundle.js";
import { END, START } from "../src/markers.js";
import { findTool } from "../src/registry.js";
import { cli, exists, listFiles, MANIFEST, read, snapshot, tempRepo, touch } from "./helpers.js";

const dirOf = (id: string) => findTool(id)!.skillsDir;
const KIT_SKILLS = join(__dirname, "..", "..", "skills");
const skillNames = readdirSync(KIT_SKILLS).filter((n) => n.startsWith("arc42-")).sort();
const SECTIONS = skillNames.filter(explicitOnly);
const VERSION = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8")).version;

function skillFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of skillNames) {
    const walk = (d: string, rel: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) walk(join(d, e.name), `${rel}${e.name}/`);
        else out.push(`${dir}/${name}/${rel}${e.name}`);
      }
    };
    walk(join(KIT_SKILLS, name), "");
  }
  return out;
}

const sidecars = (dir: string) => SECTIONS.map((n) => `${dir}/${n}/agents/openai.yaml`);
const license = (dir: string) => [`${dir}/arc42-toolkit-LICENSE`];
const BASE = [MANIFEST, "AGENTS.md"];

describe("init", () => {
  it("bundles the 14 toolkit skills: 12 sections, review and lint", () => {
    expect(skillNames).toHaveLength(14);
    expect(SECTIONS).toHaveLength(12);
  });

  it.each([
    ["claude", [...BASE, "CLAUDE.md", ...skillFiles(dirOf("claude")), ...license(dirOf("claude"))]],
    ["codex", [...BASE, ...skillFiles(dirOf("codex")), ...sidecars(dirOf("codex")), ...license(dirOf("codex"))]],
    ["github-copilot", [...BASE, ...skillFiles(dirOf("github-copilot")), ...license(dirOf("github-copilot"))]],
    ["agents", [...BASE, ...skillFiles(dirOf("agents")), ...license(dirOf("agents"))]],
    ["codex,agents", [...BASE, ...skillFiles(dirOf("codex")), ...sidecars(dirOf("codex")), ...license(dirOf("codex"))]],
    [
      "all",
      [
        ...BASE,
        "CLAUDE.md",
        ...skillFiles(dirOf("claude")),
        ...skillFiles(dirOf("codex")),
        ...sidecars(dirOf("codex")),
        ...skillFiles(dirOf("github-copilot")),
        ...license(dirOf("claude")),
        ...license(dirOf("codex")),
        ...license(dirOf("github-copilot")),
      ],
    ],
  ])("writes exactly the expected files for --tools %s", async (tools, expected) => {
    const repo = tempRepo();
    const r = await cli(repo, "init", "--tools", tools);
    expect(r.code).toBe(0);
    expect(listFiles(repo)).toEqual([...new Set(expected)].sort());
  });

  it("copies the toolkit's LICENSE into each skills folder", async () => {
    const repo = tempRepo();
    expect((await cli(repo, "init", "--tools", "all")).code).toBe(0);
    const license = readFileSync(join(__dirname, "..", "..", "LICENSE"), "utf8").replace(/\r\n/g, "\n");
    for (const dir of new Set(["claude", "codex", "github-copilot"].map(dirOf))) {
      expect(read(repo, `${dir}/arc42-toolkit-LICENSE`)).toBe(license);
    }
  });

  it("copies each SKILL.md unchanged except for the generatedBy line, and keeps valid frontmatter", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "claude");
    for (const name of skillNames) {
      const source = readFileSync(join(KIT_SKILLS, name, "SKILL.md"), "utf8").replace(/\r\n/g, "\n");
      const installed = read(repo, `${dirOf("claude")}/${name}/SKILL.md`);
      const fm = parse(/^---\n([\s\S]*?)\n---\n/.exec(installed)![1]);
      expect(fm.name).toBe(name);
      expect(fm.metadata.generatedBy).toBe(`arc42-toolkit@${VERSION}`);
      expect(installed.replace(`metadata:\n  generatedBy: "arc42-toolkit@${VERSION}"\n`, "")).toBe(source);
    }
  });

  it("writes Codex sidecars for the section interviews only", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "codex");
    const yaml = read(repo, ".agents/skills/arc42-section-01/agents/openai.yaml");
    expect(parse(yaml)).toEqual({
      interface: {
        display_name: "arc42-section-01",
        short_description: "Interactively guides the documentation of arc42 Section 1 (Introduction and Goals).",
      },
      policy: { allow_implicit_invocation: false },
    });
    expect(exists(repo, ".agents/skills/arc42-review/agents/openai.yaml")).toBe(false);
    expect(exists(repo, ".agents/skills/arc42-lint/agents/openai.yaml")).toBe(false);
  });

  it("reads a quoted description for the sidecar", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "codex");
    const yaml = parse(read(repo, ".agents/skills/arc42-section-05/agents/openai.yaml"));
    expect(yaml.interface.short_description).toBe("Interactively guides the documentation of arc42 Section 5 (Building Block View).");
  });

  it("writes no sidecars without Codex", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "agents");
    expect(listFiles(repo).filter((p) => p.endsWith("agents/openai.yaml"))).toEqual([]);
  });

  it("creates AGENTS.md with only the toolkit block", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "claude");
    const agents = read(repo, "AGENTS.md");
    expect(agents.startsWith(`${START}\n## arc42 Toolkit\n`)).toBe(true);
    expect(agents.endsWith(`${END}\n`)).toBe(true);
    expect(agents).toContain("`/arc42-section-01`");
    expect(agents).toContain("`docs/diagrams/`");
  });

  it("adds marker blocks without touching existing text", async () => {
    const repo = tempRepo();
    touch(repo, "AGENTS.md", "# My project\n\nKeep this.\n");
    touch(repo, "CLAUDE.md", "Claude notes.\n");
    await cli(repo, "init", "--tools", "claude");
    const agents = read(repo, "AGENTS.md");
    expect(agents.startsWith("# My project\n\nKeep this.\n")).toBe(true);
    expect(agents).toContain(START);
    const claude = read(repo, "CLAUDE.md");
    expect(claude.startsWith("Claude notes.\n")).toBe(true);
    expect(claude).toContain(`${START}\n@AGENTS.md\n${END}`);
  });

  it("adds its block after another kit's block and leaves that block alone", async () => {
    const repo = tempRepo();
    const other = "# Project\n\n<!-- AI-CONTEXT-KIT:START -->\n## AI Context Kit\nOther kit.\n<!-- AI-CONTEXT-KIT:END -->\n";
    touch(repo, "AGENTS.md", other);
    await cli(repo, "init", "--tools", "claude");
    const agents = read(repo, "AGENTS.md");
    expect(agents.startsWith(other)).toBe(true);
    expect(agents.indexOf(START)).toBeGreaterThan(agents.indexOf("<!-- AI-CONTEXT-KIT:END -->"));
    await cli(repo, "update");
    expect(read(repo, "AGENTS.md").startsWith(other)).toBe(true);
  });

  it("does not create CLAUDE.md without the claude tool", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "codex");
    expect(exists(repo, "CLAUDE.md")).toBe(false);
  });

  it("leaves other folders in a skills folder alone", async () => {
    const repo = tempRepo();
    touch(repo, ".claude/skills/my-skill/SKILL.md", "mine\n");
    touch(repo, ".claude/skills/openspec-propose/SKILL.md", "openspec\n");
    await cli(repo, "init", "--tools", "claude");
    await cli(repo, "update", "--force");
    expect(read(repo, ".claude/skills/my-skill/SKILL.md")).toBe("mine\n");
    expect(read(repo, ".claude/skills/openspec-propose/SKILL.md")).toBe("openspec\n");
  });

  it("records every written file and block, and the docs folder, in the manifest", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "codex");
    const m = JSON.parse(read(repo, MANIFEST));
    expect(m.schemaVersion).toBe(1);
    expect(m.kitVersion).toBe(VERSION);
    expect(m.tools).toEqual(["codex"]);
    expect(m.docs).toBe("docs");
    const paths = m.files.map((f: { path: string }) => f.path);
    expect(paths).toContain(".agents/skills/arc42-section-01/SKILL.md");
    expect(m.files.every((f: { sha256: string }) => /^[0-9a-f]{64}$/.test(f.sha256))).toBe(true);
    expect(m.blocks.map((b: { path: string }) => b.path)).toEqual(["AGENTS.md"]);
  });

  it("changes nothing on a second run", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "all");
    const before = snapshot(repo);
    const r = await cli(repo, "init", "--tools", "all");
    expect(r.code).toBe(0);
    expect(snapshot(repo)).toEqual(before);
  });

  it("keeps the tools of earlier runs when a tool is added", async () => {
    const repo = tempRepo();
    await cli(repo, "init", "--tools", "claude");
    await cli(repo, "init", "--tools", "codex");
    expect(JSON.parse(read(repo, MANIFEST)).tools).toEqual(["claude", "codex"]);
    expect(exists(repo, ".claude/skills/arc42-section-01/SKILL.md")).toBe(true);
    expect(exists(repo, ".agents/skills/arc42-section-01/SKILL.md")).toBe(true);
  });

  it("detects tools from the repository when --tools is omitted", async () => {
    const repo = tempRepo();
    touch(repo, ".github/copilot-instructions.md", "x");
    const r = await cli(repo, "init");
    expect(r.code).toBe(0);
    expect(exists(repo, ".github/skills/arc42-section-01/SKILL.md")).toBe(true);
    expect(exists(repo, ".claude/skills")).toBe(false);
  });

  it("stops when no tool is detected and none is given", async () => {
    const repo = tempRepo();
    const r = await cli(repo, "init");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("--tools");
    expect(listFiles(repo)).toEqual([]);
  });

  it("rejects an unknown tool id and writes nothing", async () => {
    const repo = tempRepo();
    const r = await cli(repo, "init", "--tools", "claude,cursor");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("cursor");
    expect(r.stderr).toContain("arc42-toolkit tools");
    expect(listFiles(repo)).toEqual([]);
  });

  it("installs into a path argument", async () => {
    const repo = tempRepo();
    touch(repo, "sub/.keep");
    await cli(repo, "init", "sub", "--tools", "agents");
    expect(exists(repo, "sub/.agents/skills/arc42-section-01/SKILL.md")).toBe(true);
  });

  it("tells the user how to start Section 1", async () => {
    const r = await cli(tempRepo(), "init", "--tools", "codex");
    expect(r.stdout).toContain("$arc42-section-01");
  });
});

describe("--docs", () => {
  it("names the folder and its diagrams folder in the block, and keeps them on update", async () => {
    const repo = tempRepo();
    expect((await cli(repo, "init", "--tools", "claude", "--docs", "docs/architecture/")).code).toBe(0);
    const check = () => {
      const agents = read(repo, "AGENTS.md");
      expect(agents).toContain("`docs/architecture/`");
      expect(agents).toContain("`docs/architecture/diagrams/`");
      expect(agents).toContain("The skills' examples use `docs/`");
    };
    check();
    expect(JSON.parse(read(repo, MANIFEST)).docs).toBe("docs/architecture");
    await cli(repo, "update");
    check();
    await cli(repo, "init", "--tools", "codex");
    check();
  });

  it("accepts Windows separators", async () => {
    const repo = tempRepo();
    expect((await cli(repo, "init", "--tools", "claude", "--docs", "docs\\arc42")).code).toBe(0);
    expect(JSON.parse(read(repo, MANIFEST)).docs).toBe("docs/arc42");
  });

  it.each(["../elsewhere", "/abs", "C:/x", "docs/../..", ""])("rejects %j and writes nothing", async (bad) => {
    const repo = tempRepo();
    const r = await cli(repo, "init", "--tools", "claude", "--docs", bad);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("--docs");
    expect(listFiles(repo)).toEqual([]);
  });
});
