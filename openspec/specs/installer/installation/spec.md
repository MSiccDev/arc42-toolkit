# installer/installation Specification

## Purpose

Installs the arc42 toolkit's skills and conventions into a repository for one or more AI tools, and keeps them current without overwriting what the user changed.

## Requirements

### Requirement: Supported tools
The installer SHALL support exactly these tool ids:
- `claude`, with skills in `.claude/skills`;
- `codex`, with skills in `.agents/skills`;
- `github-copilot`, with skills in `.github/skills`;
- `agents`, with skills in `.agents/skills`.

The `tools` command SHALL list each id with its skills folder and how a user starts a skill in that tool.

#### Scenario: Listing tools
- **WHEN** the user runs `arc42-toolkit tools`
- **THEN** the output lists `claude`, `codex`, `github-copilot` and `agents`, each with its skills folder and an example such as `/arc42-section-01` or `$arc42-section-01`
- **AND** the command exits with code 0

### Requirement: Tool selection on init
`init` SHALL install for the tools named in `--tools`, or for all four when `--tools all` is given. Without `--tools`, it SHALL install for the tools it detects from their folders and files in the repository. It SHALL also keep every tool a previous run installed.

#### Scenario: Explicit tools
- **WHEN** the user runs `arc42-toolkit init --tools claude,codex` in a repository
- **THEN** the skills are written to `.claude/skills/` and `.agents/skills/`
- **AND** nothing is written to `.github/skills/`

#### Scenario: Unknown tool id
- **WHEN** the user runs `arc42-toolkit init --tools cursor`
- **THEN** the command writes nothing, names the unknown id and points to `arc42-toolkit tools`
- **AND** it exits with code 2

#### Scenario: Nothing detected
- **WHEN** the user runs `arc42-toolkit init` without `--tools` in a repository with no tool folders
- **THEN** the command writes nothing and asks for `--tools`
- **AND** it exits with code 2

#### Scenario: Adding a tool later
- **GIVEN** a repository where `init --tools claude` ran before
- **WHEN** the user runs `arc42-toolkit init --tools codex`
- **THEN** the installation covers both `claude` and `codex`

### Requirement: Installed skills
For each selected tool, the installer SHALL write every bundled `arc42-*` skill folder into that tool's skills folder. Tools that share a folder SHALL get it once. Each installed `SKILL.md` SHALL carry `metadata.generatedBy: "arc42-toolkit@<version>"` in its frontmatter and SHALL otherwise match the bundled file. Each skills folder SHALL also get `arc42-toolkit-LICENSE`.

#### Scenario: Skills and license written
- **WHEN** `init --tools claude` completes
- **THEN** `.claude/skills/` contains one folder for each of the 14 `arc42-*` skills, and `.claude/skills/arc42-toolkit-LICENSE`
- **AND** each `SKILL.md` frontmatter is valid YAML and has `generatedBy` set to the package version

#### Scenario: Shared skills folder
- **WHEN** `init --tools codex,agents` completes
- **THEN** each skill is written once, under `.agents/skills/`

#### Scenario: Other folders are left alone
- **GIVEN** `.claude/skills/my-skill/` and `.claude/skills/openspec-propose/` exist
- **WHEN** `init --tools claude` runs
- **THEN** those folders are unchanged

### Requirement: Codex invocation policy
For the `codex` tool, every `arc42-section-*` skill SHALL get an `agents/openai.yaml` that sets `allow_implicit_invocation: false`. `arc42-review` and `arc42-lint` SHALL get no such file, so Codex may use them without the user naming them.

#### Scenario: Section skills are explicit-only in Codex
- **WHEN** `init --tools codex` completes
- **THEN** `.agents/skills/arc42-section-01/agents/openai.yaml` sets `allow_implicit_invocation: false`
- **AND** `.agents/skills/arc42-review/agents/openai.yaml` does not exist

#### Scenario: No sidecars without Codex
- **WHEN** `init --tools agents` completes
- **THEN** no `agents/openai.yaml` file is written

### Requirement: Toolkit block in AGENTS.md
The installer SHALL write a block between `<!-- ARC42-TOOLKIT:START -->` and `<!-- ARC42-TOOLKIT:END -->` in `AGENTS.md`. The block SHALL contain:
- the installed tools, with how to start a skill in each;
- the arc42 documentation folder;
- the diagrams folder;
- the cross-section consistency rules;
- a link to the toolkit's documentation.

Text outside the markers SHALL stay byte for byte as it was, line endings included.

#### Scenario: New AGENTS.md
- **GIVEN** a repository without `AGENTS.md`
- **WHEN** `init --tools claude` runs
- **THEN** `AGENTS.md` contains only the toolkit block

#### Scenario: Existing AGENTS.md with CRLF line endings
- **GIVEN** an `AGENTS.md` with the user's text and CRLF line endings
- **WHEN** `init` runs
- **THEN** the user's text is unchanged byte for byte, and the block is appended using CRLF

#### Scenario: Coexisting with another kit's block
- **GIVEN** an `AGENTS.md` that contains an `<!-- AI-CONTEXT-KIT:START -->` block
- **WHEN** `init` runs
- **THEN** that block is unchanged and the toolkit block is added after it

### Requirement: CLAUDE.md bridge
When `claude` is installed, the installer SHALL write a toolkit block containing `@AGENTS.md` into `CLAUDE.md`, creating the file if it is missing. Text outside the block SHALL stay as it was.

#### Scenario: Claude installed
- **WHEN** `init --tools claude` runs in a repository without `CLAUDE.md`
- **THEN** `CLAUDE.md` contains a toolkit block whose body is `@AGENTS.md`

#### Scenario: Claude not installed
- **WHEN** `init --tools codex` runs in a repository without `CLAUDE.md`
- **THEN** no `CLAUDE.md` is created

### Requirement: Documentation folder option
`init` SHALL accept `--docs <path>`, a relative path inside the repository, defaulting to `docs`. The toolkit block SHALL name it as the arc42 documentation folder and `<path>/diagrams` as the diagrams folder. The manifest SHALL record the value, and `update` SHALL reuse it.

#### Scenario: Custom docs folder
- **WHEN** the user runs `arc42-toolkit init --tools claude --docs docs/architecture`
- **THEN** the toolkit block names `docs/architecture` and `docs/architecture/diagrams`
- **AND** a later `arc42-toolkit update` keeps those folders

#### Scenario: Docs path outside the repository
- **WHEN** the user passes `--docs ../elsewhere`
- **THEN** the command writes nothing and exits with code 2

### Requirement: Manifest
The installer SHALL record what it wrote in `.arc42-toolkit/manifest.json`. The manifest SHALL contain:
- the schema version;
- the toolkit version;
- the installed tool ids;
- the docs folder;
- each written file, with its SHA-256 hash;
- each toolkit block, with the SHA-256 hash of its body.

#### Scenario: Manifest after init
- **WHEN** `init --tools claude` completes
- **THEN** `.arc42-toolkit/manifest.json` lists every installed file with its hash, plus the blocks in `AGENTS.md` and `CLAUDE.md`

### Requirement: Update reuses the recorded installation
`update` SHALL reinstall for the tools and docs folder recorded in the manifest, using the running package's version.

#### Scenario: No manifest
- **WHEN** `update` runs in a repository without `.arc42-toolkit/manifest.json`
- **THEN** the command writes nothing, says to run `init` first and exits with code 2

### Requirement: Unedited files are refreshed
`init` and `update` SHALL replace an installed file whose content still matches its hash in the manifest.

#### Scenario: Unedited file refreshed
- **GIVEN** an installed `SKILL.md` the user has not edited
- **WHEN** a newer package runs `update`
- **THEN** the file is replaced with the new version

### Requirement: Edited files are never overwritten
`init` and `update` SHALL leave an installed file the user edited, and SHALL write the new version beside it as `<file>.arc42-toolkit-new`. If that copy exists and the user edited it too, both SHALL be kept.

#### Scenario: Edited file kept
- **GIVEN** an installed `SKILL.md` the user edited
- **WHEN** a newer package runs `update`
- **THEN** the user's file is unchanged and `SKILL.md.arc42-toolkit-new` holds the new version
- **AND** the output names the conflict copy

#### Scenario: Edited conflict copy kept
- **GIVEN** an edited `SKILL.md` and an edited `SKILL.md.arc42-toolkit-new`
- **WHEN** `update` runs
- **THEN** both files are unchanged and the output says both were kept

### Requirement: Deleted files stay deleted
`init` and `update` SHALL NOT recreate an installed file the user deleted, and SHALL mark it as deleted in the manifest.

#### Scenario: Deleted file stays deleted
- **GIVEN** an installed skill folder the user deleted
- **WHEN** `update` runs
- **THEN** the folder is not recreated and the manifest marks its files as deleted

### Requirement: Files dropped from the toolkit
When an installed file is no longer part of the toolkit, `update` SHALL remove it if it is unedited and SHALL keep it if it was edited.

#### Scenario: Skill removed from the toolkit
- **GIVEN** an unedited installed skill that the new package no longer contains
- **WHEN** `update` runs
- **THEN** its files are removed

#### Scenario: Edited file dropped from the toolkit
- **GIVEN** an edited installed file that the new package no longer contains
- **WHEN** `update` runs
- **THEN** the file is kept and the output names it

### Requirement: Forced update
`update --force` SHALL replace edited files with the toolkit's version and SHALL restore deleted ones.

#### Scenario: Force restores and overwrites
- **GIVEN** one edited and one deleted installed file
- **WHEN** `update --force` runs
- **THEN** both files hold the toolkit's version

### Requirement: Path safety
The installer SHALL write only to relative paths inside the target repository. It SHALL refuse any path that goes through a symbolic link or junction, and SHALL report each refused path. If the manifest is not valid JSON, has the wrong shape, or names an unsafe path, the installer SHALL change nothing and exit with code 1.

#### Scenario: Symlinked skills folder
- **GIVEN** `.claude/skills` is a symbolic link
- **WHEN** `init --tools claude` runs
- **THEN** nothing is written through the link, each affected path is reported as refused, and the command exits with code 1

#### Scenario: Manifest naming a path outside the repository
- **GIVEN** a manifest that lists `../outside.md`
- **WHEN** `update` runs
- **THEN** the command changes nothing and exits with code 1
