import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { lintFiles, lintLanguages, lintSafeDocs, lintTemplate, renderWorkflow, TemplateError, LINT_WORKFLOW } from "../src/lint.js";

const template = lintTemplate();
const runScript = (workflow: string) => parse(workflow).jobs["arc42-lint"].steps.find((s: { run?: string }) => s.run).run as string;

describe("renderWorkflow", () => {
  it("sets the path filters, docs_path and lang to the given values", () => {
    const wf = parse(renderWorkflow(template, "docs/architecture", "de"));
    expect(wf.on.push.paths).toEqual(["docs/architecture/**"]);
    expect(wf.on.pull_request.paths).toEqual(["docs/architecture/**"]);
    expect(wf.on.workflow_dispatch.inputs.docs_path.default).toBe("docs/architecture");
    expect(wf.on.workflow_dispatch.inputs.lang.default).toBe("de");
    const env = wf.jobs["arc42-lint"].steps.find((s: { env?: unknown }) => s.env).env;
    expect(env.DOCS_PATH).toBe("${{ github.event.inputs.docs_path || 'docs/architecture' }}");
    expect(env.DOC_LANG).toBe("${{ github.event.inputs.lang || 'de' }}");
  });

  it("changes nothing else, apart from the note that replaces the copy-by-hand instructions", () => {
    const out = renderWorkflow(template, "docs", "en");
    expect(out).not.toContain("To use this in your own project");
    expect(out).toContain("# Written by arc42-toolkit");
    const strip = (t: string) => t.split("\n").filter((l) => !l.startsWith("#"));
    expect(strip(out)).toEqual(strip(template));
  });

  it("replaces each value once, even when a value looks like another placeholder", () => {
    const wf = parse(renderWorkflow(template, "en", "pt"));
    expect(wf.on.push.paths).toEqual(["en/**"]);
    expect(wf.on.workflow_dispatch.inputs.docs_path.default).toBe("en");
    expect(wf.on.workflow_dispatch.inputs.lang.default).toBe("pt");
  });

  it("keeps every value out of the run script", () => {
    const script = runScript(renderWorkflow(template, "docs/architecture", "fr"));
    expect(script).not.toContain("${{");
    expect(script).toContain('"$DOCS_PATH"');
    expect(script).toContain('"$DOC_LANG"');
  });

  it.each(["docs/$guide", "docs/`x`", "docs/my guide", "docs/'q'", 'docs/"q"', "docs/*", "docs/[a]", "docs/!x", "docs/a?b"])(
    "refuses the docs folder %s",
    (docs) => {
      expect(lintSafeDocs(docs)).toBe(false);
      expect(() => renderWorkflow(template, docs, "en")).toThrow(TemplateError);
    },
  );

  it.each(["docs", "docs/architecture", "doc-s/arc_42/v1.0"])("accepts the docs folder %s", (docs) => {
    expect(lintSafeDocs(docs)).toBe(true);
  });

  it.each([
    ["a missing path filter", (t: string) => t.replace("- 'docs/**'", "- 'documentation/**'")],
    ["an extra lang default", (t: string) => t + "\n# default: 'en'\n"],
    ["a missing docs fallback", (t: string) => t.replace("|| 'docs' }}", "}}")],
    ["missing copy-by-hand instructions", (t: string) => t.replace("# To use this in your own project:", "# Usage:")],
  ])("fails on a template with %s instead of writing a half-edited workflow", (_name, change) => {
    expect(() => renderWorkflow(change(template), "docs", "en")).toThrow(TemplateError);
  });
});

describe("lintFiles", () => {
  it("installs the script, every bundled language and the workflow", () => {
    const files = lintFiles("docs", "en");
    expect([...files.keys()].sort()).toEqual(
      ["scripts/arc42-lint.py", ...lintLanguages().map((c) => `scripts/languages/${c}.json`), LINT_WORKFLOW].sort(),
    );
    expect(lintLanguages()).toContain("en");
  });
});
