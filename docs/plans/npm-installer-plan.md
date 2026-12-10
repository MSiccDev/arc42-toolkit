# Plan: npm installer for arc42-toolkit

- Status: Draft, for review
- Date: 2026-12-10
- Model: `@msiccdev/ai-context-kit` (`installer/` in MSiccDev/ai-context-kit, ADR-013, ADR-017, ADR-018, `installer/RELEASING.md`)

## Goal

Install the toolkit's skills into a repository with one command. It should serve several AI tools in one run, use copies rather than symlinks so it works on Windows, and never overwrite a user's edits:

```bash
npx @msiccdev/arc42-toolkit@latest init --tools claude,codex
```

The Claude Code, Codex and Copilot plugins stay as they are, for per-user installs. The npm installer adds a per-repository install.

## What carries over from ai-context-kit unchanged

| Part | In ai-context-kit | Here |
| --- | --- | --- |
| Code location | `installer/` in the kit's repository; skills bundled from `skills/` at build time | Same |
| Stack | TypeScript compiled to ESM, Node 22.12 or later, Vitest, no runtime dependencies | Same |
| Commands | `init`, `update`, `doctor`, `tools` | Same, without the OpenSpec parts |
| Tool registry | `claude` (`.claude/skills`, plus a `CLAUDE.md` that imports `@AGENTS.md`), `codex` and `agents` (`.agents/skills`), `github-copilot` (`.github/skills`) | Same four tools, same ids and folders |
| Manifest | `.ai-context-kit/manifest.json` records each written file with its SHA-256 hash | `.arc42-toolkit/manifest.json` |
| Update rule | Unedited files are refreshed. An edited file gets a `*.ai-context-kit-new` copy beside it. A file the user deleted stays deleted. `--force` overrides all of this | Same rule, with the suffix `.arc42-toolkit-new` |
| Marker blocks | `<!-- AI-CONTEXT-KIT:START/END -->` in `AGENTS.md` and `CLAUDE.md` | `<!-- ARC42-TOOLKIT:START -->` / `<!-- ARC42-TOOLKIT:END -->`. It sits next to the ai-context-kit block, so both kits can be installed in one repository |
| Safety | Path guard: no symlinks and no paths outside the repository; a manifest that fails validation stops the run | Same (port `paths.ts` and the security tests) |
| Provenance | `metadata.generatedBy: "ai-context-kit@x.y.z"` added to each installed `SKILL.md` | `metadata.generatedBy: "arc42-toolkit@x.y.z"` |
| Codex sidecar | `agents/openai.yaml` with `allow_implicit_invocation: false` for user-invoked skills | See decision 4 |
| License | `ai-context-kit-LICENSE` written into each skills folder | `arc42-toolkit-LICENSE` |
| Agent front door | `install.md`: an agent checks Node, confirms the folder and tools, runs `init`, then hands over | Same, without OpenSpec. It ends by telling the user how to start `arc42-section-01` |
| Release | `release.yml`: npm trusted publishing with no token, `npm stage publish` and approval with a second factor, GitHub environment `npm`, dist-tag `next` for pre-release versions | Same workflow and the same `RELEASING.md` steps |
| CI | `installer.yml` (Linux, Windows and macOS × Node 22.12 and 24), `installer-drift.yml`, `version-sync.yml` | Same set (see "CI") |

## What's different

1. **No OpenSpec.** `openspec.ts`, the telemetry prompt, the `openspec/config.yaml` block and the OpenSpec parts of `doctor` are all dropped. `init` becomes much simpler.
2. **Skill prefix `arc42-`.** The bundle step copies `skills/arc42-*` and drops nothing else. This repository has no `SKILL.validation.md` files.
3. **The `AGENTS.md` block carries the toolkit's conventions.** Without it, an installed skill knows nothing about this repository. The block holds:
   - a table of the installed tools, with how to start a skill in each (`/arc42-section-01`, `$arc42-section-01`);
   - where the arc42 docs live (`--docs`, default `docs`) and that diagrams go in `<docs>/diagrams/` as `.puml` files;
   - the five cross-section consistency rules and the Q42 tags, taken from this repository's `AGENTS.md`. The block has to stay short, so it links to the full `AGENTS.md` rather than copying it.
4. **Optional linter** (`--lint`). It installs `scripts/arc42-lint.py`, `scripts/languages/*.json` and `.github/workflows/arc42-lint.yml`, with the workflow's `paths` filter and `docs_path` default set from `--docs` and its `lang` default from `--lang`. All of these are recorded in the manifest and updated like the skills. `doctor` checks that `python3` is present when the linter is installed. This replaces the README's "copy the entire `scripts/` directory" step.
5. **No `THIRD_PARTY_NOTICES.md`.** The skills don't adapt third-party code. Before the first publish, check whether the arc42 references need an attribution line in the package README: the arc42 template is CC BY-SA 4.0, but the skills are original text that links to it.

## Package layout

```
installer/
  package.json          @msiccdev/arc42-toolkit, bin arc42-toolkit, engines node >=22.12.0
  src/cli.ts            parseArgs; init, update, doctor, tools
  src/registry.ts       the four tools
  src/bundle.ts         loads bundled skills, provenance stamp, Codex sidecar
  src/manifest.ts       .arc42-toolkit/manifest.json (schemaVersion 1)
  src/markers.ts        ARC42-TOOLKIT markers
  src/paths.ts          path guard
  src/sync.ts           plan + update rule; blocks for AGENTS.md and CLAUDE.md; linter files
  src/commands/*.ts
  scripts/bundle-skills.mjs   copies skills/arc42-*, scripts/arc42-lint.py, scripts/languages,
                              templates/arc42-lint.yml, LICENSE
  test/                 ported tests: init, update, doctor, manifest, security, tools, drift
  README.md, RELEASING.md
```

`files` in `package.json` lists `dist`, `skills`, `lint` and `LICENSE`. The bundled copies are git-ignored, as in ai-context-kit.

## Command surface

```
arc42-toolkit init [path] --tools <ids|all> [--docs <path>] [--lint] [--lang <en|de|fr|it|es|pt>] [--yes]
arc42-toolkit update [path] [--force]
arc42-toolkit doctor [path] [--json]
arc42-toolkit tools
```

`init` with no `--tools` detects tools from their folders, as ai-context-kit does. The manifest records `--docs`, `--lint` and `--lang`, so `update` repeats them without the flags being passed again.

## CI and version sync

- **`installer.yml`**: the same matrix as ai-context-kit (Linux on Node 22.12.0 and 24; Windows and macOS on Node 24), running `npm audit`, the type check, the build and the tests. It runs on changes to `installer/**`.
- **`installer-drift.yml`**: one Linux job on changes to `skills/**`, `scripts/**`, `templates/arc42-lint.yml`, `AGENTS.md`, `README.md`, `install.md` and `LICENSE`. Its drift tests check that:
  - the registry table in `install.md` and in the README matches `registry.ts`;
  - the minimum Node version in the README and `install.md` matches `MIN_NODE`;
  - the consistency rules in the `AGENTS.md` block match this repository's `AGENTS.md`;
  - every file in `scripts/languages/` is bundled, and each `--lang` value has a file;
  - every bundled skill passes the frontmatter rules of `validate-skills.py`.
- **Version sync**: extend `.github/scripts/validate-skills.py` (from 1.1.2) to also check `installer/package.json`, both version fields in `installer/package-lock.json`, and the newest released `CHANGELOG.md` heading, as `check-version-sync.sh` does in ai-context-kit. Keeping one Python script avoids adding a bash and `jq` script next to it.
- **`release.yml`**: copied as is, with the package name changed. Every push to `main` stages a new version if it isn't on npm yet.

## Steps

1. **Scaffold.** Copy `installer/` from ai-context-kit, remove the OpenSpec code, and rename the package, the manifest folder, the markers, the conflict suffix and the bin. Get the ported tests passing.
2. **arc42 content.** Bundle step for `arc42-*`, the `AGENTS.md` block with the conventions, `--docs`, provenance and Codex sidecars.
3. **Linter option.** `--lint` and `--lang`, rendering the workflow template, and the `python3` check in `doctor`. Tests for a non-default `--docs` path.
4. **Front door and docs.** `install.md`; a README section "Per-repository install (npm)" that keeps the plugin instructions; `installer/README.md`; a CHANGELOG entry.
5. **CI.** `installer.yml`, `installer-drift.yml`, the version-sync extension and `release.yml` (dry run only on pull requests).
6. **Release 1.2.0.** Set the same version everywhere: all skill-plugin manifests and the package, since this is a minor release that adds a capability.
   - **One-time setup:** create the `npm` GitHub environment, limited to `main`. Publish the first version by hand from `installer/`, because a trusted publisher can only be added to a package that already exists. Then add the trusted publisher (`MSiccDev` / `arc42-toolkit` / `release.yml` / `npm`, allowing `npm stage publish` only) and set publishing access to "Require two-factor authentication and disallow tokens".
   - **After that:** merging to `main` stages the version, and you approve it on npmjs.com.

Steps 1–5 can be one pull request or one per step. Step 6 needs you at npm.

## Decisions needed

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Package name | `@msiccdev/arc42-toolkit` (scoped, like ai-context-kit; the `@msiccdev` org exists). The unscoped `arc42-toolkit` is also free today |
| 2 | Share code with ai-context-kit, or copy it | Copy. Without OpenSpec it's roughly 1,000 lines. A shared core package means two release trains to coordinate; revisit if a third kit needs an installer |
| 3 | Where `--lint` puts the linter | `scripts/arc42-lint.py` and `scripts/languages/`, because the `arc42-lint` skill and the README already look there. Downside: `scripts/languages/` is a generic name; a user file at the same path gets a conflict copy, not an overwrite |
| 4 | Codex implicit invocation | Write the sidecar with `allow_implicit_invocation: false` for the 12 section skills, which are interactive interviews. Leave `arc42-review` and `arc42-lint` implicit, so Codex can use them when the user asks for a review or a check without naming them |
| 5 | Linter on by default? | Opt-in (`--lint`). It writes a CI workflow into the user's repository, which they should choose explicitly. `install.md` has the agent ask |
| 6 | Version | 1.2.0 for the kit and the package together, versioned in step like ai-context-kit |
| 7 | Branching | Keep `main` plus feature branches (this repository has no `development` branch). `release.yml` then needs no back-merge condition |
| 8 | Git tags and GitHub releases | Not required by this flow (npm is the release record, as in ai-context-kit). Optional: add a `v<version>` tag step to `release.yml` after approval |

## Out of scope for 1.2.0

- Tools beyond the four (Cursor, Gemini CLI, and so on), `remove` and `--dry-run`, the same as in ai-context-kit's 2.0.
- Generating arc42 documents. The installer installs skills and conventions; the skills write the documents.
