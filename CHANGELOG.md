# Changelog

All notable changes to the arc42-toolkit skills are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/). Each skill uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html): `MAJOR.MINOR.PATCH`.

- **MAJOR** — breaking change to the skill interface or output structure
- **MINOR** — new capability added in a backwards-compatible way
- **PATCH** — bug fix or wording improvement that does not change behavior

---

## [Unreleased]

### Changed

| Artifact | Change |
|---|---|
| `README.md` | The installer is the default way to install: Quick Start leads with `init` (tool detection, `--tools`, `update`, `doctor`), and the plugins and copying by hand move into a collapsed "Other ways to install" section. "How to Use with AI Tools" and the linter's setup start from the installer. Adds an npm badge, a feature bullet, `/arc42-section-01` for GitHub Copilot as the installer sets it up, and 1.2 in Project Status and the roadmap |
| `AGENTS.md` | The invocation table names the installer and matches it: `/arc42-section-01` for GitHub Copilot, `$arc42-section-01` for Codex, `.agents/skills/` for Cursor and other agents. `.agents/skills/` is described as it is: a folder of symlinks to `skills/`, not a symlink itself (also in `README.md`) |

---

## [1.2.1] — 2026-12-11

The first npm release through the Release workflow and trusted publishing; 1.2.0 was published by hand. The package's content is the same as 1.2.0's.

### Changed

| Artifact | Change |
|---|---|
| `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `.codex-plugin/plugin.json`, `installer/package.json` | Version `1.2.1` |
| `.github/workflows/validate-skills.yml` | Aligned with the other workflows and with `@msiccdev/ai-context-kit`: draft pull requests run nothing, marking a pull request ready starts it, a newer push cancels the older run, and it no longer runs on pushes to `main`. Only the release workflow runs on push. A drift test pins both rules for every workflow |

---

## [1.2.0] — 2026-12-11

First release of the npm package `@msiccdev/arc42-toolkit`.

### Added

| Artifact | Description |
|---|---|
| `installer/` | npm package `@msiccdev/arc42-toolkit`: `init`, `update`, `doctor` and `tools` install the `arc42-*` skills per repository for Claude Code, Codex, GitHub Copilot and other agents, add a toolkit block to `AGENTS.md` (and `CLAUDE.md`), and never overwrite local edits. Adapted from the `@msiccdev/ai-context-kit` installer (OpenSpec change `add-npm-installer`) |
| `installer/` `init --lint [--lang <code>]` | Installs `scripts/arc42-lint.py`, its language files and `.github/workflows/arc42-lint.yml`, set up for the repository's docs folder and language, and keeps them current like the skills. The `AGENTS.md` block shows the lint command. Includes a Python smoke test of the installed linter on Linux, Windows and macOS (OpenSpec change `add-installer-lint-option`) |
| `install.md` | Instructions an agent follows to run the installer |
| `.github/workflows/installer.yml`, `installer-drift.yml` | Installer tests on Linux, Windows and macOS; drift tests when skills or docs change |
| `.github/workflows/release.yml`, `installer/RELEASING.md` | Publishes the package with npm trusted publishing (no token) and staged releases that a maintainer approves with their second factor; a release or hotfix that raises the version in `main` stages it (OpenSpec change `add-installer-release`) |
| Branches (`CONTRIBUTING.md`) | Git flow, as in `@msiccdev/ai-context-kit`: work goes into `develop`; `release/<version>` (from `develop`) and `hotfix/<version>` (from `main`) are the only pull requests into `main`, and each merge is brought back into `develop`. `main` stays the branch that plugin marketplaces install from. The workflows skip this repository's pull requests from `main` into `develop` |

### Changed

| Artifact | Change |
|---|---|
| `.github/scripts/validate-skills.py` | Also checks that `installer/package.json` and `installer/package-lock.json` carry the plugin version, and that `CHANGELOG.md` has a heading for that version |
| `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `.codex-plugin/plugin.json`, `installer/package.json` | Version `1.2.0` |
| `templates/arc42-lint.yml` | The run step reads `docs_path`, `lang` and `strict` from environment variables instead of having them pasted into the shell script, so characters such as `$` or `` ` `` in a value are not interpreted by the shell |
| `.github/workflows/installer.yml`, `installer-drift.yml` | Also run when `scripts/**` or `templates/**` change |

---

## [1.1.2] — 2026-12-10

### Fixed

| Artifact | Change |
|---|---|
| `arc42-section-05` → `1.0.2` | Frontmatter `description` is now quoted. The unquoted `: ` made the frontmatter invalid YAML, so installers that parse it skipped the skill ([#16](https://github.com/MSiccDev/arc42-toolkit/issues/16), [#19](https://github.com/MSiccDev/arc42-toolkit/issues/19), fixed in [#18](https://github.com/MSiccDev/arc42-toolkit/pull/18)) |
| `.codex-plugin/plugin.json`, `.claude-plugin/marketplace.json` | Plugin version aligned with `.claude-plugin/plugin.json` (were `1.1.0` and `1.0.0`) |

### Added

| Artifact | Description |
|---|---|
| `.github/workflows/validate-skills.yml` | CI check on changes to `skills/` or the plugin manifests |
| `.github/scripts/validate-skills.py` | Checks that every `SKILL.md` frontmatter is valid YAML with `name` (matching its directory), `description` and a semver `version`, and that all three plugin manifests carry the same version |

---

## [1.1.1] — 2026-07-07

### Fixed

Clarified the boundary between official arc42 guidance and toolkit conventions throughout all skills and documentation. No changes to executable code or scripts. Skill prompt wording changes may affect generated output structure (e.g., Section 10 overview format is now flexible rather than a forced quality tree; Section 9 alternatives table is now conditional on real alternatives existing).

| Artifact | Change |
|---|---|
| `README.md` | Badge changed from `arc42-compliant` to `arc42-based`; Section 1.2 reframed as toolkit recommendation; depth levels labelled as toolkit conventions; C4 PlantUML noted as toolkit default |
| `AGENTS.md` | Aligned with README framing: depth levels, C4 PlantUML, and Section 1.2 recommendation all labelled as toolkit conventions |
| `arc42-lint` → `1.0.1` | Renamed to "arc42 Toolkit Convention Linter"; all five rules reworded from "must" to "should/toolkit convention"; findings say "toolkit convention deviation" not "error" |
| `arc42-review` → `1.0.1` | Legend added to section-specific checks; all toolkit-specific items tagged `(toolkit)`; Nygard base fields now complete (Title, Context, Decision, Status, Consequences); quality overview source corrected to `docs.arc42.org/section-10` |
| `arc42-section-01` → `1.0.1` | Section `1.3` heading corrected to singular "Stakeholder" per official arc42 template |
| `arc42-section-05` → `1.0.1` | Section `5.1` heading changed to "Whitebox Overall System" per official arc42 template name |
| `arc42-section-09` → `1.0.1` | ADR format credited to Nygard; alternatives table and implications block labelled as toolkit additions; alternatives table now conditional on real alternatives existing; Date field labelled as toolkit addition |
| `arc42-section-10` → `1.0.1` | Quality Requirements Overview replaces forced quality tree; Q42 coaching references `quality.arc42.org`; QS-xx IDs and Section 10.3 labelled as toolkit conventions |
| `arc42-section-11` → `1.0.1` | RISK-xx and DEBT-xx ID conventions labelled at the top of the skill |

---

## [1.1.0] — 2026-05-16

### Added

| Artifact | Description |
|---|---|
| `scripts/arc42-lint.py` | Standalone Python linter (stdlib only) — validates cross-section ID consistency across 5 rules: IF-xx Section 3↔Section 5, building block names Section 5↔Section 7, Q42 tags Section 1↔Section 10, RISK-xx references Section 9↔Section 11, aspirational scenarios Section 10↔Section 11 |
| `scripts/languages/` | Language definition files (en, de, fr, it, es, pt) — section keywords and content patterns per language; contributors can add new files |
| `templates/arc42-lint.yml` | GitHub Actions workflow template — copy to `.github/workflows/` in your project to run the linter automatically on `docs/**` changes |
| `skills/arc42-lint/` | New skill — AI-assisted consistency linting via `/arc42-lint`; runs the script when available, applies rules manually when not, and offers to fix any issues found |

---

## [1.0.0] — 2026-05-16

Initial versioned release. All skills ship at `1.0.0`, aligned with the `arc42-toolkit` plugin version in `.claude-plugin/plugin.json`.

### Added

| Skill | Description |
|---|---|
| `arc42-section-01` | Interactive guide for Section 1 — Introduction and Goals |
| `arc42-section-02` | Interactive guide for Section 2 — Constraints |
| `arc42-section-03` | Interactive guide for Section 3 — Context and Scope |
| `arc42-section-04` | Interactive guide for Section 4 — Solution Strategy |
| `arc42-section-05` | Interactive guide for Section 5 — Building Block View |
| `arc42-section-06` | Interactive guide for Section 6 — Runtime View |
| `arc42-section-07` | Interactive guide for Section 7 — Deployment View |
| `arc42-section-08` | Interactive guide for Section 8 — Crosscutting Concepts |
| `arc42-section-09` | Interactive guide for Section 9 — Architecture Decisions (ADR) |
| `arc42-section-10` | Interactive guide for Section 10 — Quality Requirements |
| `arc42-section-11` | Interactive guide for Section 11 — Risks and Technical Debt |
| `arc42-section-12` | Interactive guide for Section 12 — Glossary |
| `arc42-review`     | Cross-section quality review with severity-linked fixes |
