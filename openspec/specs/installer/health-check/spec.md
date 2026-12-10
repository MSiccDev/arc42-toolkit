# installer/health-check Specification

## Purpose

Tells the user whether the arc42 toolkit installation in a repository is complete, current and unedited, and what to run to fix it.

## Requirements

### Requirement: Doctor problems
`doctor` SHALL report a problem, and exit with code 1, for each of these:
- a Node.js version below the minimum;
- a missing, unreadable or unsafe manifest;
- an installed file that is missing and not recorded as deleted;
- a toolkit block missing from `AGENTS.md` or `CLAUDE.md`;
- an installation made by an older toolkit version.

Each problem SHALL name the command that fixes it, when there is one.

#### Scenario: Healthy installation
- **GIVEN** a repository right after `init`
- **WHEN** the user runs `arc42-toolkit doctor`
- **THEN** it prints that all checks passed and exits with code 0

#### Scenario: Outdated installation
- **GIVEN** an installation made by an older package version
- **WHEN** a newer package runs `doctor`
- **THEN** it reports a problem that names `arc42-toolkit update` and exits with code 1

#### Scenario: Missing toolkit block
- **GIVEN** the user removed the toolkit block from `AGENTS.md`
- **WHEN** `doctor` runs
- **THEN** it reports a problem for `AGENTS.md` that names `arc42-toolkit update`

#### Scenario: No installation
- **WHEN** `doctor` runs in a repository without `.arc42-toolkit/manifest.json`
- **THEN** it reports a problem that names `arc42-toolkit init` and exits with code 1

### Requirement: Doctor warnings
`doctor` SHALL report a warning, not a problem, for each installed file the user edited.

#### Scenario: Edited file
- **GIVEN** an installed file the user edited and no problems
- **WHEN** `doctor` runs
- **THEN** it reports a warning for that file and exits with code 0

### Requirement: Machine-readable report
`doctor --json` SHALL print one JSON object with the package version, the Node.js version, and lists of problems and warnings. Each finding SHALL have a check id and a message, and SHALL have the path when one applies. The exit code SHALL be the same as without `--json`.

#### Scenario: JSON output
- **WHEN** the user runs `arc42-toolkit doctor --json` on an outdated installation
- **THEN** stdout is a single JSON object whose `problems` list contains a finding with check id `stale`
- **AND** the command exits with code 1

### Requirement: Doctor never writes
`doctor` SHALL NOT create, change or delete any file.

#### Scenario: Read-only
- **WHEN** `doctor` runs on any repository
- **THEN** every file in the repository is unchanged
