# Design

## Context

`@msiccdev/ai-context-kit` already ships an installer that solves the same problem: `installer/` in MSiccDev/ai-context-kit, version 2.0.1, with ADR-013, ADR-017 and ADR-018. It is TypeScript compiled to ESM, runs on Node.js 22.12 or later, has no runtime dependencies, and is tested with Vitest on Linux, Windows and macOS. Its code is about 1,100 lines, of which roughly 200 are OpenSpec set-up that arc42-toolkit does not need.

This repository has no build tooling today. Its skills are plain markdown in `skills/`, and `.github/scripts/validate-skills.py` checks their frontmatter and the plugin manifest versions.

## Goals / Non-Goals

**Goals:**
- Reuse ai-context-kit's installer design and code, so both installers behave the same way for users who have both.
- Let the two kits coexist in one repository: separate markers, a separate manifest folder, a separate conflict suffix, and disjoint skill-name prefixes.
- Keep the installer's facts in step with the repository through drift tests rather than by hand.

**Non-Goals:**
- A code library shared with ai-context-kit (see Decisions).
- More tools than the four, a `remove` command, `--dry-run`.
- Installing the linter or publishing to npm. These are the follow-up changes `add-installer-lint-option` and `add-installer-release`.

## Decisions

### Copy and adapt ai-context-kit's installer, rather than share code

The code is copied into `installer/` here and then adapted. A shared core package would remove the duplication, but it would add a third package whose releases must be coordinated with both kits, for about 800 shared lines that change rarely. Fixes made in one installer are ported to the other by hand. Revisit this if a third kit needs an installer.

| ai-context-kit part | Here | Notes |
| --- | --- | --- |
| `cli.ts`, `io.ts` | Adapted | Bin `arc42-toolkit`. Options `--tools`, `--docs`, `--force`, `--json`. No `--openspec-telemetry`, and no `--yes`: without OpenSpec, `init` asks nothing |
| `registry.ts` | Copied | Same four tools, ids and folders. Detection paths unchanged |
| `paths.ts` | Copied | Path guard: no symlinks, no paths outside the repository |
| `markers.ts` | Adapted | `<!-- ARC42-TOOLKIT:START/END -->`. The YAML marker style is dropped |
| `manifest.ts` | Adapted | `.arc42-toolkit/manifest.json`. `openspec` field replaced by `docs` |
| `sync.ts` | Adapted | Update rule unchanged. Suffix `.arc42-toolkit-new`. The `openspec/config.yaml` block is dropped. The `AGENTS.md` block body is new (see below) |
| `bundle.ts` | Adapted | Loads `arc42-*`. Provenance `arc42-toolkit@<version>`. The sidecar rule is by name (see below). One notice file: `arc42-toolkit-LICENSE` |
| `version.ts` | Copied | `MIN_NODE` 22.12.0 |
| `openspec.ts` | Dropped | arc42-toolkit does not need OpenSpec in user repositories |
| `commands/init.ts` | Adapted | OpenSpec steps 1–6 removed. `--docs` added |
| `commands/update.ts`, `tools.ts` | Copied | Renamed strings |
| `commands/doctor.ts` | Adapted | OpenSpec checks removed |
| `scripts/bundle-skills.mjs` | Adapted | Copies `skills/arc42-*` and `LICENSE`. No templates, no `THIRD_PARTY_NOTICES.md` |
| Tests | Adapted | `init`, `update`, `doctor`, `manifest`, `security`, `tools` and `drift` ported. `openspec` and `e2e-openspec` dropped |

### Package name and version

The package is `@msiccdev/arc42-toolkit`, scoped under the existing `@msiccdev` npm organisation like `@msiccdev/ai-context-kit`; the bin is `arc42-toolkit`. Its version is the kit's version. `.github/scripts/validate-skills.py` is extended to check `installer/package.json` and both version fields in `installer/package-lock.json` alongside the three plugin manifests.

### Codex sidecars by skill name

ai-context-kit decides per skill from an `invocation` field in the frontmatter. arc42 skills have no such field. Rather than add one to 14 skills, the installer writes the sidecar for every `arc42-section-*` skill and for no other skill. The section skills are step-by-step interviews and should start only when the user asks. `arc42-review` and `arc42-lint` stay available to Codex without being named. A drift test fails if a new skill's name matches neither group, so a future skill forces a decision.

### AGENTS.md block content

An installed skill otherwise knows nothing about the repository, so the block carries the conventions the skills rely on:
- the tools table;
- the docs folder from `--docs` and `<docs>/diagrams`;
- the five cross-section consistency rules from this repository's `AGENTS.md`;
- a link to the toolkit's README.

The rules are copied as text, not linked, because the user's repository does not contain this repository's `AGENTS.md`. A drift test compares them with `AGENTS.md` here.

### Docs folder as a recorded option

`--docs` defaults to `docs`, matching the paths the skills use. It is validated with the same relative-path check as manifest paths. It is stored in the manifest, so `update` reproduces the block without flags. Changing it means running `init --docs <new>` again.

### Bundled, not fetched

As in ai-context-kit, `npm run build` copies the skills into the package, so an install never reaches GitHub and is reproducible for a given version. The bundled copies are git-ignored in `installer/`.

### Test seams

These are the same seams as ai-context-kit:
- **Command level:** `run(argv, io)` with an injected `Io` (stdout, stderr, cwd, interactive, Node version) against temporary directories. Every spec scenario is a test at this seam.
- **Unit level:** `markers.ts` (byte-for-byte preservation, CRLF), `manifest.ts` (validation) and `paths.ts` (unsafe paths, symlinks).
- **Drift tests:** they read this repository's `AGENTS.md`, `README.md`, `install.md` and `skills/` and fail when a constant in the installer disagrees.
- **Packaging:** a test packs the package with `npm pack --dry-run --json` and checks the file list.

## Risks / Trade-offs

- [Two copies of the installer drift apart] → Both are small and the behavior is pinned by the specs here. Port fixes deliberately, and name the source commit in the commit message.
- [The `agents` and `codex` ids share `.agents/skills`, which in this repository holds per-skill symbolic links] → Only user repositories are written to. Tests run in temporary directories, never in this repository.
- [Tool detection guesses wrong] → `init` prints the tools it chose, and `--tools` overrides detection.
- [The consistency rules in the block go stale] → The drift test fails CI when `AGENTS.md` changes without the block.

## Migration Plan

Nothing to migrate: this is a new channel. Users of the plugins keep their per-user installs. A repository can use both. Which copy a tool picks when the same skill exists per user and per project depends on the tool, so `install.md` recommends one channel per tool.

## Open Questions

None that change the specs or tasks. The linter option's install location and default, the release version (1.2.0), tags and branching are decided in the follow-up changes.
