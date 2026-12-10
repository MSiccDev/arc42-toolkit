# Proposal

## Why

The toolkit ships a stdlib-only consistency linter (`scripts/arc42-lint.py`, with language files in `scripts/languages/`) and a GitHub Actions template (`templates/arc42-lint.yml`). Today a team gets them by copying the files by hand and then editing the workflow's docs path and language. The `arc42-lint` skill already looks for `scripts/arc42-lint.py` and runs it when it is there. The installer from `add-npm-installer` puts the skills into a repository but not the linter, so the skill falls back to checking the rules by reading. This change lets `init` install the linter and a workflow set up for the repository's docs folder and language, and keeps them current like the skills.

## What Changes

- New `init` options:
  - `--lint` installs the linter, its language files and the workflow. Without it, nothing lint-related is written.
  - With `--lint`, the docs folder may contain only letters, digits, `.`, `_`, `-` and `/`, so it can be written into the workflow safely.
  - `--lang <code>` sets the documentation language used by the workflow and named in the toolkit block. It defaults to `en`. It is accepted only with `--lint`, or when a previous run installed the linter. The code must match a bundled language file.
- `update` reinstalls the linter when the manifest records it, with the recorded language.
- `init` without `--lint` keeps a linter that a previous run installed, as it keeps tools.
- Files the installer writes into a user's repository when the linter is installed:
  - `scripts/arc42-lint.py`;
  - `scripts/languages/<code>.json` for every bundled language;
  - `.github/workflows/arc42-lint.yml`, made from `templates/arc42-lint.yml` with the docs folder in its path filter and `docs_path` default, and the language in its `lang` default;
  - a "Consistency linter" part in the `AGENTS.md` toolkit block with the command to run it;
  - a `lint` entry in `.arc42-toolkit/manifest.json`.
- These files follow the update rule that already applies to skills: unedited files are refreshed, edited files get a `.arc42-toolkit-new` copy, deleted files stay deleted, and `--force` restores them. A file that already exists from a manual copy is treated like an edited file unless it is identical.
- Repository files this change touches:
  - `installer/**` (bundling, `init`, `update`, the toolkit block, the manifest, tests);
  - `installer/README.md` and `install.md` (the new options);
  - `README.md` (the linter section mentions the installer);
  - `templates/arc42-lint.yml`: the run step reads `docs_path`, `lang` and `strict` from environment variables instead of having them pasted into the shell script, so no value is expanded by the shell. The workflow otherwise behaves as before;
  - `CHANGELOG.md`, `CONTRIBUTING.md`;
  - `.github/workflows/installer-drift.yml` (also runs when `scripts/**` or `templates/**` change).
  - `scripts/arc42-lint.py`, `scripts/languages/` and `skills/` are read at build time and not changed.
- Not in this change: a way to remove the linter, a separate language list per repository, running the linter from `doctor`, and publishing (`add-installer-release`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `installer/installation`: new requirements for the linter option, its language and its workflow; the manifest, the update rule's recorded settings and the toolkit block gain the linter.
