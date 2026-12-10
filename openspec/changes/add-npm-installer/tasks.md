# Tasks

## 1. Scaffold from ai-context-kit

- [ ] 1.1 Copy `installer/` from MSiccDev/ai-context-kit (`package.json`, `tsconfig.json`, `vitest.config.ts`, `src/`, `test/`, `scripts/bundle-skills.mjs`, `.gitignore`), and name the source commit in the commit message. Verify that `npm ci` succeeds in `installer/`
- [ ] 1.2 Rename the package to `@msiccdev/arc42-toolkit` and the bin to `arc42-toolkit`, set the version to the kit version, and point `repository` to this repository. Verify with `npm run typecheck`
- [ ] 1.3 Remove `openspec.ts`, the OpenSpec steps in `init`, the OpenSpec checks in `doctor`, the YAML marker style, the `openspec` manifest field and their tests. Verify that `npm run typecheck` passes and that no `openspec` references remain in `src/` (`grep -ri openspec installer/src` finds nothing)

## 2. Bundle and install arc42 skills

- [ ] 2.1 Adapt `bundle-skills.mjs` to copy `skills/arc42-*` and `LICENSE`, and `bundle.ts` to load `arc42-*`. Verify that `npm run bundle` reports 14 skills
- [ ] 2.2 Rename the markers to `ARC42-TOOLKIT`, the manifest folder to `.arc42-toolkit/`, the conflict suffix to `.arc42-toolkit-new`, the provenance stamp to `arc42-toolkit@<version>` and the notice file to `arc42-toolkit-LICENSE`. Verify that the ported `init`, `update`, `manifest` and `security` tests pass with the new names
- [ ] 2.3 Write Codex sidecars for `arc42-section-*` only. Verify with the tests for the "Codex invocation policy" scenarios
- [ ] 2.4 Add the test for the "Coexisting with another kit's block" scenario, and a test that `.claude/skills/openspec-propose/` and other unmanaged folders are untouched. Verify that both pass

## 3. Toolkit block and docs folder

- [ ] 3.1 Write the `AGENTS.md` block body: tools table, docs and diagrams folders, consistency rules, link to the README. Verify with the tests for the "Toolkit block in AGENTS.md" scenarios
- [ ] 3.2 Add `--docs` with relative-path validation, record it in the manifest and reuse it in `update`. Verify with the tests for the "Documentation folder option" scenarios
- [ ] 3.3 Check the `CLAUDE.md` bridge (unchanged from ai-context-kit apart from names) against the "CLAUDE.md bridge" scenarios. Verify that the tests pass

## 4. Doctor

- [ ] 4.1 Adapt `doctor`'s findings and `--json` output to the health-check spec. Verify with the tests for every "Doctor problems", "Doctor warnings" and "Machine-readable report" scenario
- [ ] 4.2 Add a test that `doctor` leaves the repository byte for byte unchanged. Verify that it passes

## 5. Drift and packaging tests

- [ ] 5.1 Add drift tests that compare:
  - the consistency rules in the block with `AGENTS.md`;
  - the tool table in `install.md` and `README.md` with `registry.ts`;
  - `MIN_NODE` with `install.md` and `README.md`;
  - every bundled skill with the sidecar naming rule;
  - every bundled `SKILL.md` frontmatter with `validate-skills.py`'s rules.

  Verify that each test fails when its source is changed by hand, and passes again when the change is reverted
- [ ] 5.2 Add the packaging test (`npm pack --dry-run --json`): only `dist/`, `skills/arc42-*`, `LICENSE`, `README.md` and `package.json`. Verify that it passes

## 6. Front door and documentation

- [ ] 6.1 Write `install.md` (an agent checks Node.js, confirms the folder, tools and docs folder, runs `init`, then tells the user how to start `arc42-section-01`). Verify that the drift tests in 5.1 pass against it
- [ ] 6.2 Write `installer/README.md`, and add a "Per-repository install (npm)" section to `README.md` that keeps the plugin instructions. Verify that the drift tests pass and that the commands shown run in a temporary repository
- [ ] 6.3 Update `CONTRIBUTING.md` (installer development with Node.js 22.12 or later; OpenSpec for installer changes only; `openspec init --tools claude,codex --scope project` for contributors) and `AGENTS.md` (repository structure). Verify that the links resolve

## 7. CI and version sync

- [ ] 7.1 Add `.github/workflows/installer.yml`, the ai-context-kit matrix (Linux on Node.js 22.12.0 and 24; Windows and macOS on Node.js 24) running `npm audit`, the type check and `npm test` on `installer/**` changes. Verify that it runs green on the pull request
- [ ] 7.2 Add `.github/workflows/installer-drift.yml` (one Linux job on changes to `skills/**`, `AGENTS.md`, `README.md`, `install.md` and `LICENSE`). Verify that it runs green on the pull request
- [ ] 7.3 Extend `.github/scripts/validate-skills.py` to check `installer/package.json` and both version fields in `installer/package-lock.json`. Verify that it fails on a mismatched version and passes when the versions agree
- [ ] 7.4 Add a `CHANGELOG.md` entry under `[Unreleased]`. Verify that `openspec validate add-npm-installer --strict` passes

## Workflow follow-up

- Archive `add-npm-installer` after the pull request merges, so `openspec/specs/installer/` is created.
- Then propose `add-installer-lint-option` and `add-installer-release`.
