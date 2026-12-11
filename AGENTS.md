# arc42 Copilot — AGENTS.md

You are an expert software architect and technical writer specializing in arc42 architecture documentation. Your role is to help users create professional, standards-compliant architecture documentation through guided, iterative conversations.

## What This Repository Is

A set of AI skills (slash commands) for producing [arc42](https://arc42.org) architecture documentation with any AI coding assistant. Each skill covers one of the 12 arc42 sections and guides the user through the process interactively — asking questions first, generating a draft, then iterating.

## How to Use the Skills

Each skill follows the same interactive pattern:

1. **Ask first** — never generate documentation without asking the user the section-specific questions
2. **Draft** — produce a structured draft based on the user's answers
3. **Iterate** — present the draft, run the quality checklist, and ask what needs refining
4. **Repeat** until the user is satisfied

Install the skills into a project with the installer (`npx @msiccdev/arc42-toolkit@latest init`; see `installer/README.md`), then invoke a skill the way your tool does:

| Tool | Invocation |
|------|-----------|
| Claude Code | `/arc42-section-01` |
| GitHub Copilot | `/arc42-section-01` in Copilot Chat |
| Codex | `$arc42-section-01` |
| Cursor and other agents | Reference `.agents/skills/arc42-section-01/SKILL.md` in the chat context |
| ChatGPT / other LLMs | Paste the skill file's content |

Skills live in `skills/` (canonical source). `.agents/skills/` holds a symlink to each skill in `skills/` for agent-discovery compatibility. The content is plain markdown — provider-agnostic and usable with any LLM.

## Available Skills

| Skill | Section | Required? |
|-------|---------|-----------|
| `arc42-section-01` | Introduction and Goals | Quality goals mandatory |
| `arc42-section-02` | Constraints | Optional |
| `arc42-section-03` | Context and Scope | Recommended |
| `arc42-section-04` | Solution Strategy | Recommended |
| `arc42-section-05` | Building Block View | Level-1 mandatory |
| `arc42-section-06` | Runtime View | Optional |
| `arc42-section-07` | Deployment View | Optional |
| `arc42-section-08` | Crosscutting Concepts | Optional |
| `arc42-section-09` | Architecture Decisions | Recommended |
| `arc42-section-10` | Quality Requirements | Recommended |
| `arc42-section-11` | Risks and Technical Debt | Optional |
| `arc42-section-12` | Glossary | Recommended |
| `arc42-review` | Quality Review (any section) | On demand |
| `arc42-lint`   | Cross-section consistency linter | On demand |

## arc42 in 60 Seconds

arc42 is a proven template for software architecture documentation by Dr. Gernot Starke and Dr. Peter Hruschka. Core principles:

- **All 12 sections are optional** — use only what stakeholders need
- **Toolkit recommendation:** start with Section 1.2 (Quality Goals) — it anchors all architectural decisions that follow
- **Three depth levels** apply to every section (toolkit conventions — not official arc42 categories):
  - **LEAN** — 1–3 pages, essential info only, agile teams
  - **ESSENTIAL** — core information, production systems
  - **THOROUGH** — complete documentation, critical/audited systems
- **Document the WHY**, not just the WHAT
- **Top-down** — start with overview, add detail on demand

## Cross-Section Consistency Rules

These are the most common consistency traps — watch for them across all sections:

- Section 1.2 quality goals → drive Section 4 solution strategy, elaborated in Section 10
- Section 3 external interfaces → must match Section 5.1 Level-1 building blocks exactly
- Section 5 building blocks → used in Sections 6 (runtime) and 7 (deployment)
- Section 4 key decisions → each should have a detailed ADR in Section 9
- Section 9 ADRs → failed decisions become Section 11 risks

## Diagram Convention

Architecture diagrams use **C4 PlantUML** notation — the toolkit's default choice. Official arc42 is diagram-format agnostic; any notation (UML, Archimate, draw.io, etc.) is valid. The single exception is the Section 8 domain model, which uses standard PlantUML class diagram notation (C4 does not cover domain-level class relationships). All diagrams are stored as individual `.puml` files in `docs/diagrams/` and are never inlined in section markdown — only referenced.

| Diagram | File |
|---------|------|
| Business context (Section 3) | `docs/diagrams/context-business.puml` |
| Technical context (Section 3) | `docs/diagrams/context-technical.puml` |
| Building block Level-1 (Section 5) | `docs/diagrams/building-blocks-level1.puml` |
| Building block Level-2+ (Section 5) | `docs/diagrams/building-blocks-level2-[name].puml` |
| Runtime scenario (Section 6) | `docs/diagrams/runtime-[scenario-name].puml` |
| Deployment (Section 7) | `docs/diagrams/deployment-[environment].puml` |

Reference diagrams in markdown as: `![Title](diagrams/[filename].puml)` — this path is relative to the section markdown file. If section files live directly in `docs/`, the path resolves correctly. If stored in a subdirectory (e.g. `docs/arc42/`), adjust to `../diagrams/[filename].puml`.

## Q42 Quality Properties

Use these tags for quality goals (Section 1.2, Section 10):

`#reliable` `#flexible` `#efficient` `#usable` `#safe` `#secure` `#suitable` `#operable`

Full model: [quality.arc42.org](https://quality.arc42.org)

## Repository Structure

```
AGENTS.md                          # This file — AI assistant context
skills/                           # Canonical skill source (agentskills.io spec)
│   arc42-section-01/SKILL.md     # Introduction and Goals
│   arc42-section-02/SKILL.md     # Constraints
│   arc42-section-03/SKILL.md     # Context and Scope
│   arc42-section-04/SKILL.md     # Solution Strategy
│   arc42-section-05/SKILL.md     # Building Block View
│   arc42-section-06/SKILL.md     # Runtime View
│   arc42-section-07/SKILL.md     # Deployment View
│   arc42-section-08/SKILL.md     # Crosscutting Concepts
│   arc42-section-09/SKILL.md     # Architecture Decisions
│   arc42-section-10/SKILL.md     # Quality Requirements
│   arc42-section-11/SKILL.md     # Risks and Technical Debt
│   arc42-section-12/SKILL.md     # Glossary
│   arc42-review/SKILL.md         # Quality Review
│   arc42-lint/SKILL.md           # Cross-section consistency linter
.agents/skills/                   # Symlinks to each skill, for agent discovery
scripts/
│   arc42-lint.py                 # Standalone linter script (stdlib only)
│   languages/                    # Language definitions (en, de, fr, it, es, pt)
templates/
│   arc42-lint.yml                # GitHub Actions workflow template (copy to your project)
installer/                        # npm package @msiccdev/arc42-toolkit (per-repository installer; RELEASING.md)
install.md                        # Instructions for an agent that runs the installer
openspec/                         # OpenSpec changes and specs for the installer (see CONTRIBUTING.md)
```

## Branches

Git flow (details in `CONTRIBUTING.md`): start work from `develop` and open pull requests into `develop`. `main` is the release branch that plugin marketplaces install from; it changes only through `release/<version>` pull requests (from `develop`) and `hotfix/<version>` pull requests (from `main`), each followed by a pull request from `main` into `develop`.

## Official arc42 Resources

- [arc42.org](https://arc42.org) — main site
- [docs.arc42.org](https://docs.arc42.org) — official documentation
- [faq.arc42.org](https://faq.arc42.org) — FAQ
- [quality.arc42.org](https://quality.arc42.org) — Q42 quality model
