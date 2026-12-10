# Design

## Context

`add-npm-installer` added `@msiccdev/arc42-toolkit`, which installs the `arc42-*` skills, the toolkit block and a manifest. The linter lives outside `skills/`:
- `scripts/arc42-lint.py`: Python 3.8+, standard library only. It finds its language files in `languages/` beside itself.
- `scripts/languages/{en,de,fr,it,es,pt}.json`.
- `templates/arc42-lint.yml`: a workflow whose header asks the user to copy the scripts, then edit the path filter, the `docs_path` default and the `lang` default by hand.

The `arc42-lint` skill already checks for `scripts/arc42-lint.py` and runs `python scripts/arc42-lint.py <docs_path> --lang <lang>` when it is there.

ai-context-kit's installer has no equivalent option, so the parts below are new. They reuse its update rule, manifest and path guard unchanged.

## Goals / Non-Goals

**Goals:**
- One flag installs a working linter and workflow for the repository's docs folder and language.
- The linter files follow the same update rule as the skills: edits are never overwritten.
- The installed files stay equal to the repository's `scripts/` and `templates/` through drift tests.

**Non-Goals:**
- Removing the linter. There is no `remove` command for tools either.
- Installing only some language files.
- Running the linter from `doctor` or from `init`.
- Changing the linter or the template's behavior.

## Decisions

### Install locations: `scripts/` and `.github/workflows/`

The files go where this repository keeps them, because the `arc42-lint` skill and the template look for `scripts/arc42-lint.py`, and the script looks for `languages/` beside itself. A folder such as `.arc42-toolkit/lint/` would avoid a clash with a user's own `scripts/` folder, but every path in the skill and the template would then need a second form. The installer writes only these named files, so other files in `scripts/` are untouched, and an existing file at one of these paths is handled by the update rule (see below).

### Opt-in through `--lint`

The linter needs Python, adds a workflow that runs on every push to the docs folder, and writes outside the tool folders. A team may not want any of that, so it is installed only on request. Once recorded in the manifest it stays, as tools do, so `init --tools codex` later does not drop it.

### `--lang` needs the linter

`--lang` affects only the workflow and the toolkit block. Accepting it alone would record a language with no effect, so it is a usage error (exit code 2) unless `--lint` is given or the manifest records a linter. The value must name a bundled language file; the error lists the available codes. All six language files are installed whatever the language, so the workflow's manual run can use any of them.

### Rendering the workflow

The installer makes the workflow from the bundled template by replacing exact strings, each of which must occur the stated number of times:
- `- 'docs/**'` (twice, the path filters) becomes `- '<docs>/**'`;
- `default: 'docs'` (once) and `|| 'docs'` (once) take the docs folder;
- `default: 'en'` (once) and `|| 'en'` (once) take the language;
- the comment block from `# To use this in your own project:` to the line before `# No Python dependencies` becomes a note that the file was written by `arc42-toolkit` and that `init --docs` and `init --lang` change it.

If any count is wrong, the build fails rather than writing a half-edited workflow. A drift test checks the counts against `templates/arc42-lint.yml`, so a template change that breaks rendering fails CI in this repository first. Two measures keep the values from being misread, following a Codex review finding:
- **The template stops pasting expressions into the script.** Today the run step contains `DOCS_PATH="${{ github.event.inputs.docs_path || 'docs' }}"`. Actions substitutes the value into the shell source, so a `$`, backtick or `"` in it is interpreted by Bash. A docs folder `docs/$guide` would lint `docs/`, and a value typed into the manual-run form could run commands. The step will set `DOCS_PATH`, `DOC_LANG` and `STRICT` under `env:` and use `"$DOCS_PATH"`, `"$DOC_LANG"` and `"$STRICT"` in the script, as GitHub's security guidance for workflows recommends. This is a change to `templates/arc42-lint.yml` itself, so copies made by hand benefit too. The renderer's replacements move to the `env:` lines; the counts stay the same.
- **The docs folder must be plain.** With `--lint`, `init` accepts only docs folders made of `A-Z a-z 0-9 . _ - /`, on top of the existing relative-path check. The value then needs no escaping in YAML single quotes, and no glob characters (`* ? [ ] !`) get into the `paths` filter. Anything else is a usage error (exit code 2) that names the allowed characters. Without `--lint` the docs folder is only written into `AGENTS.md`, so the existing check stays enough there. A manifest whose recorded docs folder breaks this rule while a linter is recorded is rejected like any other invalid manifest.

Because the docs folder and the language are part of the rendered content, changing either rewrites the workflow on the next `init`. That goes through the update rule like any other change, so an edited workflow gets a `.arc42-toolkit-new` copy.

### Existing files from a manual copy

The README tells people to copy the scripts by hand, so some repositories already have them. The update rule already covers a file that exists but is not in the manifest: identical content is adopted, different content is kept and the bundled version is written beside it as `.arc42-toolkit-new`. No new rule is needed.

### Manifest

The manifest gains an optional `lint: { lang: string }`. `schemaVersion` stays 1, because a manifest without `lint` keeps its meaning. Validation rejects a `lint` entry whose `lang` is not a bundled language, with exit code 1 like other invalid manifests.

### Bundling

`npm run bundle` also copies `scripts/arc42-lint.py`, `scripts/languages/*.json` and `templates/arc42-lint.yml` into `installer/lint/`, which is git-ignored and listed in the package's `files`. Files are copied byte for byte. The installer writes them with the line endings they have in the bundle, as it does for skills.

### Parts and their origin

| Part | Origin | Notes |
| --- | --- | --- |
| `--lint`, `--lang` in `cli.ts` and `commands/init.ts` | New | Parsing and usage errors in the style of `--tools` and `--docs` |
| `lint.ts` (load bundled files, render workflow, list languages) | New | |
| `sync.ts` `plan()` | Adapted | Adds the linter files when the settings say so |
| `sync.ts` `agentsBlock()` | Adapted | Adds "### Consistency linter" |
| `manifest.ts` | Adapted | Optional `lint` field |
| `scripts/bundle-skills.mjs` | Adapted | Copies the linter files |
| `templates/arc42-lint.yml` | Changed in this repository | Values passed through `env:` (see Rendering the workflow) |
| Update rule, path guard, `doctor` | Unchanged | `doctor` already reports missing and edited manifest files, linter files included |

### Test seams

Confirmed with the user:
- **Command level:** the seams already used by `add-npm-installer`, `cli` and `cliWith` against temporary repositories. Every spec scenario is a test here.
- **Unit level:** the workflow renderer, against the bundled template: replaced values, untouched lines, the count check, a rejected docs folder such as `docs/$guide`, and no `${{` inside the run script.
- **Drift tests:** the bundled linter files equal `scripts/` and `templates/`; every string the renderer replaces occurs the expected number of times in `templates/arc42-lint.yml`; the language list in `install.md` and `installer/README.md` matches `scripts/languages/`.
- **Packaging:** the `npm pack --dry-run` file list includes `lint/`.
- **Python smoke test:** one test installs with `--lint` into a temporary repository, adds a small docs folder and runs the installed `scripts/arc42-lint.py` with Python (`python3`, `python` or `py -3`, whichever is found). It checks the exit code and that the `languages/` lookup works for a non-English language. It runs on Linux, Windows and macOS in the installer workflow. Locally it is skipped when no Python is found; in CI (`CI` set) a missing Python fails it, so it cannot pass by being skipped.

## Risks / Trade-offs

- [A user's `scripts/arc42-lint.py` is their own, unrelated file] → It is never overwritten; the bundled version goes beside it, and the output names it.
- [The template changes and the renderer no longer matches] → The count check fails the build, and the drift test fails CI in this repository first.
- [The workflow template uses `actions/checkout@v4`] → Out of scope here. Updating the template is a plain repository change, and an unedited installed workflow picks it up on `update`.
- [Python missing on a developer machine] → The workflow runs on GitHub's runners, which have Python. Locally, the `arc42-lint` skill falls back to checking the rules by reading.

## Migration Plan

Repositories installed with the earlier package have no `lint` entry and are unchanged by `update`. Running `init --lint` adds the linter. Hand-copied linter files are handled as described above.

## Open Questions

None.
