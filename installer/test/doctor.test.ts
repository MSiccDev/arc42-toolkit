import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run } from "../src/cli.js";
import { MIN_NODE } from "../src/version.js";
const [maj, min] = MIN_NODE.split(".").map(Number);
const BELOW_MIN = `v${maj}.${min - 1}.99`;
import { cli, read, snapshot, tempRepo, touch } from "./helpers.js";

async function installed(tools = "claude") {
  const repo = tempRepo();
  expect((await cli(repo, "init", "--tools", tools)).code).toBe(0);
  return repo;
}

async function doctorJson(repo: string, nodeVersion = `v${MIN_NODE}`) {
  const out: string[] = [];
  const code = await run(["doctor", "--json"], {
    cwd: repo,
    nodeVersion,
    stdout: (s) => out.push(s),
    stderr: () => {},
  });
  return { code, report: JSON.parse(out.join("\n")) };
}

describe("doctor", () => {
  it("passes on a fresh install", async () => {
    const { code, report } = await doctorJson(await installed());
    expect(code).toBe(0);
    expect(report.problems).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  it.each(["v20.19.0", BELOW_MIN])(`reports Node %s as older than ${MIN_NODE}`, async (v) => {
    const { code, report } = await doctorJson(await installed(), v);
    expect(code).toBe(1);
    expect(report.problems.map((p: { check: string }) => p.check)).toContain("node");
  });

  it.each([`v${MIN_NODE}`, "v24.1.0"])("accepts Node %s", async (v) => {
    const { code } = await doctorJson(await installed(), v);
    expect(code).toBe(0);
  });

  it("reports a missing managed file", async () => {
    const repo = await installed();
    rmSync(join(repo, ".claude/skills/arc42-section-01/SKILL.md"));
    const { code, report } = await doctorJson(repo);
    expect(code).toBe(1);
    expect(report.problems).toContainEqual(expect.objectContaining({ check: "missing", path: ".claude/skills/arc42-section-01/SKILL.md" }));
  });

  it("warns about a locally edited file without failing", async () => {
    const repo = await installed();
    const p = ".claude/skills/arc42-section-01/SKILL.md";
    writeFileSync(join(repo, p), read(repo, p) + "\nlocal\n");
    const { code, report } = await doctorJson(repo);
    expect(code).toBe(0);
    expect(report.warnings).toContainEqual(expect.objectContaining({ check: "edited", path: p }));
  });

  it("reports a missing marker block", async () => {
    const repo = await installed();
    writeFileSync(join(repo, "CLAUDE.md"), "No block here.\n");
    const { code, report } = await doctorJson(repo);
    expect(code).toBe(1);
    expect(report.problems).toContainEqual(expect.objectContaining({ check: "marker-block", path: "CLAUDE.md" }));
  });

  it("reports skills installed by an older toolkit version", async () => {
    const repo = await installed();
    const m = JSON.parse(read(repo, ".arc42-toolkit/manifest.json"));
    m.kitVersion = "1.0.0";
    writeFileSync(join(repo, ".arc42-toolkit/manifest.json"), JSON.stringify(m));
    const { code, report } = await doctorJson(repo);
    expect(code).toBe(1);
    expect(report.problems).toContainEqual(expect.objectContaining({ check: "stale" }));
  });

  it("reports a repository without a manifest", async () => {
    const { code, report } = await doctorJson(tempRepo());
    expect(code).toBe(1);
    expect(report.problems).toContainEqual(expect.objectContaining({ check: "manifest" }));
  });

  it("names the fix in each problem", async () => {
    const repo = await installed();
    rmSync(join(repo, "CLAUDE.md"));
    const m = JSON.parse(read(repo, ".arc42-toolkit/manifest.json"));
    m.kitVersion = "0.9.0";
    writeFileSync(join(repo, ".arc42-toolkit/manifest.json"), JSON.stringify(m));
    const { report } = await doctorJson(repo);
    const byCheck = (c: string) => report.problems.find((p: { check: string }) => p.check === c).message;
    expect(byCheck("stale")).toContain("arc42-toolkit update");
    expect(byCheck("marker-block")).toContain("arc42-toolkit update");
    expect((await doctorJson(tempRepo())).report.problems[0].message).toContain("arc42-toolkit init");
  });

  it("reports the package and Node versions in --json", async () => {
    const { report } = await doctorJson(await installed());
    expect(report.version).toBe(JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8")).version);
    expect(report.node).toBe(`v${MIN_NODE}`);
  });

  it("never writes, on a healthy, a broken or an empty repository", async () => {
    const healthy = await installed();
    const broken = await installed();
    rmSync(join(broken, ".claude/skills/arc42-section-01/SKILL.md"));
    writeFileSync(join(broken, "AGENTS.md"), "no block\n");
    const empty = tempRepo();
    touch(empty, "README.md", "x\n");
    for (const repo of [healthy, broken, empty]) {
      const before = snapshot(repo);
      await cli(repo, "doctor");
      await cli(repo, "doctor", "--json");
      expect(snapshot(repo)).toEqual(before);
    }
  });

  it("prints a readable report without --json", async () => {
    const repo = await installed();
    rmSync(join(repo, "CLAUDE.md"));
    const r = await cli(repo, "doctor");
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("CLAUDE.md");
  });
});
