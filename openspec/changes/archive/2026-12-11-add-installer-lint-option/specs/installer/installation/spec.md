## ADDED Requirements

### Requirement: Linter option
`init` SHALL accept `--lint`. With it, the installer SHALL write `scripts/arc42-lint.py`, one `scripts/languages/<code>.json` for every bundled language, and `.github/workflows/arc42-lint.yml`. Without it, and with no linter recorded in the manifest, the installer SHALL write none of these files. Once installed, the linter SHALL stay installed when `init` runs again without `--lint`.

#### Scenario: Linter installed
- **WHEN** the user runs `arc42-toolkit init --tools claude --lint`
- **THEN** `scripts/arc42-lint.py`, `scripts/languages/en.json` and the other bundled language files, and `.github/workflows/arc42-lint.yml` exist
- **AND** each matches the bundled file, apart from the workflow's docs folder and language

#### Scenario: Linter not requested
- **WHEN** the user runs `arc42-toolkit init --tools claude` in a repository without a manifest
- **THEN** no `scripts/` folder and no `.github/workflows/arc42-lint.yml` are written

#### Scenario: Linter kept on a later init
- **GIVEN** a repository where `init --tools claude --lint` ran before
- **WHEN** the user runs `arc42-toolkit init --tools codex`
- **THEN** the linter files are still installed and recorded in the manifest

#### Scenario: Linter copied by hand before
- **GIVEN** a repository with a hand-copied `scripts/arc42-lint.py` that differs from the bundled one
- **WHEN** the user runs `arc42-toolkit init --tools claude --lint`
- **THEN** the user's file is unchanged and `scripts/arc42-lint.py.arc42-toolkit-new` holds the bundled version
- **AND** the output names the conflict copy

### Requirement: Linter language
`init` SHALL accept `--lang <code>`, defaulting to `en`. The code SHALL name a bundled language file. `--lang` SHALL be accepted only together with `--lint`, or when the manifest records an installed linter; a later `--lang` SHALL replace the recorded language.

#### Scenario: German documentation
- **WHEN** the user runs `arc42-toolkit init --tools claude --lint --lang de`
- **THEN** the workflow's `lang` input defaults to `de`
- **AND** the manifest records `de`

#### Scenario: Unknown language
- **WHEN** the user runs `arc42-toolkit init --tools claude --lint --lang xx`
- **THEN** the command writes nothing, names the available languages and exits with code 2

#### Scenario: Language without the linter
- **WHEN** the user runs `arc42-toolkit init --tools claude --lang de` in a repository without an installed linter
- **THEN** the command writes nothing, says that `--lang` needs `--lint` and exits with code 2

### Requirement: Linter workflow
The installer SHALL make `.github/workflows/arc42-lint.yml` from the bundled `templates/arc42-lint.yml`. It SHALL set the `push` and `pull_request` path filters to `<docs>/**`, the `docs_path` default and fallback to the docs folder, and the `lang` default and fallback to the linter language. It SHALL replace the template's copy-by-hand instructions with a note that the installer wrote the file, and SHALL leave every other line unchanged.

#### Scenario: Custom docs folder
- **WHEN** the user runs `arc42-toolkit init --tools claude --docs docs/architecture --lint`
- **THEN** the workflow's path filters are `docs/architecture/**`
- **AND** its `docs_path` default and fallback are `docs/architecture`

#### Scenario: Values reach the linter unexpanded
- **WHEN** the installed workflow runs
- **THEN** its run step reads the docs folder, language and strict flag from environment variables, and the script contains no `${{ }}` expression

#### Scenario: Docs folder changed later
- **GIVEN** an unedited workflow installed with `--docs docs`
- **WHEN** the user runs `arc42-toolkit init --docs documentation`
- **THEN** the workflow is rewritten with `documentation`

### Requirement: Docs folder for the linter
When the linter is installed or requested, the docs folder SHALL contain only letters, digits, `.`, `_`, `-` and `/`, so it needs no escaping in the workflow and adds no glob characters to its path filters.

#### Scenario: Docs folder unsafe for the workflow
- **WHEN** the user runs `arc42-toolkit init --tools claude --docs 'docs/$guide' --lint`
- **THEN** the command writes nothing, names the allowed characters and exits with code 2

#### Scenario: Plain docs folder without the linter
- **WHEN** the user runs `arc42-toolkit init --tools claude --docs 'docs/my guide'`
- **THEN** the installation succeeds and the toolkit block names `docs/my guide`

### Requirement: Linter in the toolkit block
When the linter is installed, the toolkit block in `AGENTS.md` SHALL contain the command that runs it on the docs folder with the recorded language, and SHALL name its workflow. Without the linter, the block SHALL not mention it.

#### Scenario: Linter named in the block
- **WHEN** `init --tools claude --lint --lang de` runs
- **THEN** the block contains `python scripts/arc42-lint.py docs --lang de`
- **AND** names `.github/workflows/arc42-lint.yml`

#### Scenario: No linter in the block
- **WHEN** `init --tools claude` runs without `--lint`
- **THEN** the block does not mention `arc42-lint.py`

## MODIFIED Requirements

### Requirement: Manifest
The installer SHALL record what it wrote in `.arc42-toolkit/manifest.json`. The manifest SHALL contain:
- the schema version;
- the toolkit version;
- the installed tool ids;
- the docs folder;
- when the linter is installed, a `lint` entry with its language;
- each written file, with its SHA-256 hash;
- each toolkit block, with the SHA-256 hash of its body.
A manifest without a `lint` entry SHALL stay valid and SHALL mean that no linter is installed.

#### Scenario: Manifest after init
- **WHEN** `init --tools claude` completes
- **THEN** `.arc42-toolkit/manifest.json` lists every installed file with its hash, plus the blocks in `AGENTS.md` and `CLAUDE.md`
- **AND** it has no `lint` entry

#### Scenario: Manifest after init with the linter
- **WHEN** `init --tools claude --lint --lang fr` completes
- **THEN** the manifest has a `lint` entry with language `fr`, and lists `scripts/arc42-lint.py`, every language file and the workflow with their hashes

#### Scenario: Unknown recorded language
- **GIVEN** a manifest whose `lint` entry names a language that is not bundled
- **WHEN** `update` runs
- **THEN** the installer changes nothing and exits with code 1

### Requirement: Update reuses the recorded installation
`update` SHALL reinstall for the tools, docs folder and linter settings recorded in the manifest, using the running package's version.

#### Scenario: No manifest
- **WHEN** `update` runs in a repository without `.arc42-toolkit/manifest.json`
- **THEN** the command writes nothing, says to run `init` first and exits with code 2

#### Scenario: Linter refreshed on update
- **GIVEN** a repository where `init --tools claude --lint --lang de` ran with an older package
- **WHEN** `update` runs
- **THEN** the unedited linter files and workflow are refreshed, and the workflow's `lang` default is still `de`
