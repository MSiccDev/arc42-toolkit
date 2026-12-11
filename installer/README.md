# @msiccdev/arc42-toolkit

Per-repository installer for the [arc42 Toolkit](https://github.com/MSiccDev/arc42-toolkit), a set of AI skills for writing arc42 architecture documentation. It copies the toolkit's `arc42-*` skills into each tool's skills folder, adds a short toolkit section to `AGENTS.md` (and a `CLAUDE.md` that imports it for Claude Code), and records what it wrote so updates never overwrite your edits.

To have an agent run the installer for you, give it [`install.md`](https://github.com/MSiccDev/arc42-toolkit/blob/main/install.md).

## Commands

```bash
npx @msiccdev/arc42-toolkit@latest init --tools claude,codex
```

| Command | What it does |
| --- | --- |
| `init [path] [--tools <ids\|all>] [--docs <folder>] [--lint [--lang <code>]]` | Installs the skills for the given tools, or for the tools it detects. `--docs` names the arc42 documentation folder (default `docs`). `--lint` also installs the consistency linter and its GitHub Actions workflow; `--lang` sets the documentation language (default `en`). All are remembered for `update` |
| `update [path] [--force]` | Refreshes unedited files; writes `<file>.arc42-toolkit-new` beside files you edited. `--force` overwrites edits and restores deleted files |
| `doctor [path] [--json]` | Checks Node.js, missing and edited files, the toolkit blocks, and outdated skills. Never writes |
| `tools` | Lists tool ids, skills folders and how to start a skill |

Requires Node.js 22.12 or later.

| Tool | Id | Skills folder | Start a skill |
| --- | --- | --- | --- |
| Claude Code | `claude` | `.claude/skills/` | `/arc42-section-01` |
| Codex | `codex` | `.agents/skills/` | `$arc42-section-01` |
| GitHub Copilot | `github-copilot` | `.github/skills/` | `/arc42-section-01` |
| Any other tool (shared .agents/skills) | `agents` | `.agents/skills/` | `/arc42-section-01` |

In Codex, the twelve `arc42-section-*` interviews start only when you name them; `arc42-review` and `arc42-lint` can also be picked by Codex on its own.

### Consistency linter

`init --lint` installs `scripts/arc42-lint.py`, its language files in `scripts/languages/`, and `.github/workflows/arc42-lint.yml`, set up for your docs folder and language. The workflow runs the linter on pushes and pull requests that change the docs folder; locally, run `python scripts/arc42-lint.py <docs> --lang <code>` (Python 3.8 or later, standard library only). Languages for `--lang`: `de`, `en`, `es`, `fr`, `it`, `pt`.

With the linter, the docs folder may contain only letters, digits, `.`, `_`, `-` and `/`, so the workflow can use it as written. Once installed, the linter stays when you run `init` again; `init --lang <code>` changes its language.

## Files it owns

- `.arc42-toolkit/manifest.json`: every file the installer wrote, with its hash, plus the tools, the docs folder and the linter's language.
- `arc42-*` folders in each tool's skills folder. Other folders, such as another kit's skills, are never touched.
- `arc42-toolkit-LICENSE` in each tool's skills folder.
- With `--lint`: `scripts/arc42-lint.py`, `scripts/languages/*.json` and `.github/workflows/arc42-lint.yml`. Other files in `scripts/` and `.github/workflows/` are never touched; a file you copied there by hand is kept, and the installer's version is written beside it as `.arc42-toolkit-new` if they differ.
- The text between `<!-- ARC42-TOOLKIT:START -->` and `<!-- ARC42-TOOLKIT:END -->` in `AGENTS.md` and `CLAUDE.md`. Text outside the markers is never changed, so the block sits next to other kits' blocks, such as `@msiccdev/ai-context-kit`'s.

## License

MIT.
