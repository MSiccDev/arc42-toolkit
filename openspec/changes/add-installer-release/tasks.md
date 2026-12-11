# Tasks

## 1. Release workflow

- [x] 1.1 Add `.github/workflows/release.yml` with `verify` and `publish` as in the design, adapted from ai-context-kit's. Verify that it parses as YAML and that `npm pack --dry-run` in `installer/` lists only `dist/`, `skills/`, `lint/`, `README.md`, `LICENSE` and `package.json`
- [x] 1.2 Add drift tests for `release.yml` (Node and npm versions, `id-token: write` only in `publish` with `environment: npm` on `main`, the staged publish and its dry run in `installer/`, only `release.yml` on `push`). Verify by breaking each fact once and seeing the test fail
- [x] 1.3 Add `installer/RELEASING.md` with the one-time setup and the steps for every release, adapted from ai-context-kit's. Verify that every command and setting in it matches `release.yml` (environment, workflow file name, npm version, dist-tags)

## 2. Version check

- [x] 2.1 Extend `.github/scripts/validate-skills.py` to require a `CHANGELOG.md` heading for the package version. Verify that it fails without the heading and passes with it

## 3. Release 1.2.0

- [x] 3.1 Raise the version to 1.2.0 in `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `.codex-plugin/plugin.json`, and with `npm version 1.2.0 --no-git-tag-version` in `installer/`; turn `[Unreleased]` in `CHANGELOG.md` into `[1.2.0]` with the date. Verify that `validate-skills.py` and the installer tests pass
- [x] 3.2 Remove the "isn't published on npm yet" note from `README.md`

## 4. Documentation

- [x] 4.1 In `CONTRIBUTING.md`, point to `installer/RELEASING.md` and note that a tooling-only change may set `skip_specs: true`; add `RELEASING.md` and `release.yml` to the repository structure in `README.md` and `AGENTS.md`
- [x] 4.2 Add `release.yml`, `RELEASING.md` and the CHANGELOG check to the `[1.2.0]` entry in `CHANGELOG.md`

## 5. Branches

- [x] 5.1 Adopt ai-context-kit's git flow with `develop`: document it in `CONTRIBUTING.md` (Branches) and `AGENTS.md`, rewrite the release steps in `RELEASING.md` for `release/<version>` and `hotfix/<version>`, and skip this repository's pull requests from `main` into `develop` in every workflow. Add drift tests for both and verify by breaking each once
