# Proposal

## Why

Today the toolkit installs per user, through the Claude Code, Codex and Copilot plugins, or by copying files by hand. Neither puts the skills into a repository so that everyone who works on it has them, for any tool, and can update them without losing local edits. `@msiccdev/ai-context-kit` already solves this with an npm installer. This change adds the same kind of installer for arc42-toolkit, so a team can run one command and get the skills and the toolkit's conventions in their repository.

## What Changes

- New npm package **`@msiccdev/arc42-toolkit`** in `installer/`, with the bin **`arc42-toolkit`**. It needs Node.js 22.12 or later and has no runtime dependencies.
- New commands:
  - `init [path] [--tools <ids|all>] [--docs <path>] [--yes]` copies the `arc42-*` skills into each selected tool's skills folder and writes the marker blocks.
  - `update [path] [--force]` refreshes what `init` wrote without overwriting local edits.
  - `doctor [path] [--json]` reports problems with the installation.
  - `tools` lists the supported tools.
- Tools: `claude` (`.claude/skills`), `codex` and `agents` (`.agents/skills`), and `github-copilot` (`.github/skills`).
- Files the installer writes into a user's repository:
  - `<skills folder>/arc42-*/` (with `agents/openai.yaml` for Codex);
  - `<skills folder>/arc42-toolkit-LICENSE`;
  - `.arc42-toolkit/manifest.json`;
  - a block between `<!-- ARC42-TOOLKIT:START -->` and `<!-- ARC42-TOOLKIT:END -->` in `AGENTS.md`, and in `CLAUDE.md` when `claude` is installed;
  - `*.arc42-toolkit-new` copies beside files the user edited.
- Repository files this change touches:
  - `installer/**` (new);
  - `install.md` (new: instructions an agent follows to run the installer);
  - `README.md` (a per-repository install section);
  - `CONTRIBUTING.md`;
  - `CHANGELOG.md`;
  - `.github/scripts/validate-skills.py` (version check extended to the package);
  - `.github/workflows/installer.yml` and `.github/workflows/installer-drift.yml` (new).
  - `skills/` is read at build time and not changed.
- Not in this change, and planned as separate changes once this one is archived:
  - **`add-installer-lint-option`**: `--lint` and `--lang`, which install `scripts/arc42-lint.py`, `scripts/languages/` and the `arc42-lint.yml` workflow.
  - **`add-installer-release`**: the npm release workflow with trusted publishing, `RELEASING.md`, and the first published version.

## Capabilities

### New Capabilities
- `installer/installation`: installing the toolkit into a repository and keeping it current: tool selection, skills folders, the toolkit block in `AGENTS.md` and `CLAUDE.md`, the record of written files, the rule for updating without overwriting edits, and path safety.
- `installer/health-check`: reporting whether an installation is complete, current and unedited, for people and as JSON.

### Modified Capabilities

None. There are no specs in `openspec/specs/` yet.

## Impact

- **New code:** a TypeScript package under `installer/`, with Vitest tests. It builds by bundling `skills/arc42-*` and `LICENSE`.
- **New CI:** a test matrix on Linux, Windows and macOS for installer changes, and a drift job when the skills or docs that the installer reads change.
- **Existing channels:** the Claude Code, Codex and Copilot plugins, and the `.agents/skills` links in this repository, stay as they are.
- **Dependencies for contributors:** Node.js 22.12 or later and the dev dependencies in `installer/package.json`, only when working on the installer.
