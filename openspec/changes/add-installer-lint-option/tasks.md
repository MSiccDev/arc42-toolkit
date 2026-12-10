# Tasks

## 1. Bundle the linter

- [ ] 1.1 Extend `scripts/bundle-skills.mjs` to copy `scripts/arc42-lint.py`, `scripts/languages/*.json` and `templates/arc42-lint.yml` into `installer/lint/`, git-ignore `installer/lint/` and add it to `files` in `package.json`. Verify that `npm run bundle` reports the linter files and that the packaging test, updated for `lint/`, passes
- [ ] 1.2 Change `templates/arc42-lint.yml` to pass `docs_path`, `lang` and `strict` to the run step through `env:` and quote them as shell variables. Verify that the run script contains no `${{` and that the workflow still parses as YAML
- [ ] 1.3 Add `lint.ts`: load the bundled files, list the bundled language codes, and render the workflow by exact replacement with a count check (see design). Verify with unit tests for the replaced values, the untouched lines, a docs folder with characters outside `A-Z a-z 0-9 . _ - /` (such as `docs/$guide`), and a template whose counts are wrong

## 2. Install with `--lint`

- [ ] 2.1 Add the optional `lint: { lang }` field to the manifest, with validation against the bundled languages. Verify with the "Manifest" scenarios, including "Unknown recorded language", and that a manifest without `lint` stays valid
- [ ] 2.2 Add `--lint` to `cli.ts` and `init`, and the linter files to `plan()`; keep a recorded linter on a later `init`. Verify with the "Linter option" scenarios, including "Linter copied by hand before"
- [ ] 2.3 Add `--lang` with its usage errors, and record it. Verify with the "Linter language" scenarios
- [ ] 2.4 Write the installed workflow from the renderer with the docs folder and language, and reject an unsafe docs folder with `--lint`. Verify with the "Linter workflow" and "Docs folder for the linter" scenarios
- [ ] 2.5 Add "### Consistency linter" to the `AGENTS.md` block when the linter is installed. Verify with the "Linter in the toolkit block" scenarios
- [ ] 2.6 Reuse the recorded linter settings in `update`. Verify with the "Update reuses the recorded installation" scenarios, and that `update --force` restores a deleted `scripts/languages/de.json`

## 3. Drift and smoke tests

- [ ] 3.1 Add drift tests: the bundled linter files equal `scripts/` and `templates/`; every string the renderer replaces occurs the expected number of times in `templates/arc42-lint.yml`; the language codes listed in `install.md` and `installer/README.md` match `scripts/languages/`. Verify by breaking each one once and seeing the test fail
- [ ] 3.2 Add the Python smoke test from the design: install with `--lint --lang de`, add a small German docs folder, run the installed script, check the exit code. Skip locally without Python; fail in CI without Python. Verify that it passes locally and in the installer workflow on Linux, Windows and macOS
- [ ] 3.3 Add `scripts/**` and `templates/**` to the paths of `.github/workflows/installer-drift.yml` and `.github/workflows/installer.yml`. Verify that a pull request touching only `templates/arc42-lint.yml` runs both workflows

## 4. Documentation

- [ ] 4.1 Document `--lint` and `--lang` in `installer/README.md` and `install.md`, including the language codes and that Python 3.8+ is needed to run the linter locally. Verify that the drift tests pass
- [ ] 4.2 In `README.md`, mention `init --lint` in the linter section as the alternative to copying the files by hand
- [ ] 4.3 Add the change to `CHANGELOG.md` under `[Unreleased]`, and note in `CONTRIBUTING.md` that changes to `scripts/arc42-lint.py`, `scripts/languages/` or `templates/arc42-lint.yml` are shipped by the installer and checked by its drift tests
