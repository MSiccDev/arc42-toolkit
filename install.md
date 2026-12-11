# arc42-toolkit

> Agent instructions: install the arc42 Toolkit's skills into the user's repository with the `@msiccdev/arc42-toolkit` installer, then tell the user how to start documenting Section 1.

Follow the steps below in order, and stop where a step tells you to stop. Always write the package with its scope, `@msiccdev/arc42-toolkit`.

OBJECTIVE: Install the toolkit's skills into the user's repository for the tools they use.

DONE WHEN:
- `.arc42-toolkit/manifest.json` exists in the confirmed repository and `arc42-toolkit init` exited with code 0.
- The user has been told how to start `arc42-section-01` in each installed tool.

TODO:
- [ ] Check Node.js
- [ ] Confirm the repository folder, the tools and the documentation folder
- [ ] Run the installer and relay its output
- [ ] Tell the user how to start `arc42-section-01`

## Rules
- Run anything that installs software outside the project only after the user confirms it.
- Never switch Node.js versions or reconfigure a version manager for the user.
- Report what the commands printed, not what you expected them to print.

## 1. Node.js
Run `node --version`. The installer requires Node.js 22.12 or later. If Node.js is missing or older, say so, point the user to https://nodejs.org, and stop.

## 2. Folder, tools and documentation folder
- Propose the repository root (the folder that contains `.git`) as the target, and wait for the user to confirm or name another folder.
- Infer the tools from the tool you are running in and from the folders present, then confirm the list with the user:

| Tool | Id | Skills folder | Start a skill |
| --- | --- | --- | --- |
| Claude Code | `claude` | `.claude/skills/` | `/arc42-section-01` |
| Codex | `codex` | `.agents/skills/` | `$arc42-section-01` |
| GitHub Copilot | `github-copilot` | `.github/skills/` | `/arc42-section-01` |
| Any other tool (shared .agents/skills) | `agents` | `.agents/skills/` | `/arc42-section-01` |

- Ask where the arc42 documentation should live. The default is `docs`; diagrams then go in `docs/diagrams/`. If the repository already has arc42 documentation, propose its folder.
- Ask whether the user wants the consistency linter: it adds `scripts/arc42-lint.py`, its language files and a GitHub Actions workflow, `.github/workflows/arc42-lint.yml`, that checks the documentation on every change. It needs Python 3.8 or later to run locally. If they want it, ask for the documentation language. Languages for `--lang`: `de`, `en`, `es`, `fr`, `it`, `pt`. The documentation folder may then contain only letters, digits, `.`, `_`, `-` and `/`.
- If the user already uses the toolkit as a Claude Code, Codex or Copilot plugin for this tool, say that the skills would then exist twice, and recommend one channel per tool.

## 3. Run the installer
From the confirmed folder, run, with the confirmed ids separated by commas:
```bash
npx @msiccdev/arc42-toolkit@latest init --tools <ids> --docs <folder>
```
If the user wants the linter, add `--lint --lang <code>` to that command.
- Relay what it printed: the files it wrote or updated and any `.arc42-toolkit-new` conflict copies.
- If it exits with code 2, it printed a usage problem (for example an unknown tool id or language); fix the arguments with the user and run it again.
- If it exits with code 1, it refused to write somewhere (a symbolic link or an unsafe manifest); relay the reason and stop.

## 4. Hand over
Tell the user how to start `arc42-section-01` in each installed tool (see the table above), and that `arc42-review` reviews a section and `arc42-lint` checks consistency across sections. Mention `npx @msiccdev/arc42-toolkit@latest update` to refresh the skills later, and `npx @msiccdev/arc42-toolkit@latest doctor` to check the installation.
