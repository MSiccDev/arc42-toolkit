# Design

## Context

`@msiccdev/ai-context-kit` is released by `.github/workflows/release.yml` and `installer/RELEASING.md` (MSiccDev/ai-context-kit at `66f5f8e`, archived change `2026-11-21-installer-release`). Its current workflow uses npm's staged publishing: the workflow runs `npm stage publish`, and a maintainer approves the staged version on npmjs.com with their second factor. Trusted publishing needs Node 22.14 or later, `id-token: write` and a GitHub-hosted runner; `npm stage` needs npm 11.15.0 or later. A trusted publisher can be added only to a package that already exists, and a new entry expires if it is not used within 2 days.

Until this change, this repository released from `main` only, with no release branches and no tags. This change adopts ai-context-kit's git flow (maintainer's decision during the implementation, 2026-12-11; the `develop` branch already existed): work goes into `develop`, and `main` changes only through `release/<version>` and `hotfix/<version>` pull requests, each brought back into `develop` afterwards. `main` stays the default branch, because the Claude and Codex plugin marketplaces install from it. Releases are not tagged. `.github/scripts/validate-skills.py` already checks that the plugin manifests and the installer's `package.json` and lockfile carry the same version. `installer/package.json` already has `prepack` (bundle and compile), and `repository.url` already matches the repository, which provenance needs.

## Goals / Non-Goals

**Goals:**
- Merging a release or hotfix that raises the version into `main` stages that version on npm, with no token stored anywhere.
- A pull request can neither publish nor obtain an OIDC token.
- A version only becomes public after a maintainer approves it with their second factor.

**Non-Goals:**
- Automating the first publish (maintainer's decision: by hand).
- GitHub releases, release notes or tags. `CHANGELOG.md` stays the record.

## Decisions

### Parts taken from ai-context-kit

| ai-context-kit part | Here | Notes |
| --- | --- | --- |
| `release.yml` `verify` job | Adapted | The condition that skips back-merges from `main` names `develop` instead of `development`, and is added to the other workflows too. Pull-request paths name this repository's release files |
| `release.yml` `publish` job | Copied | `environment: npm`, `id-token: write`, `npm stage publish --access public --tag <tag>`, only on `main` and only for a version not on npm |
| `NPM_VERSION` pin `11.21.3`, Node 24 in the jobs | Copied | Satisfies trusted publishing and `npm stage` |
| `installer/RELEASING.md` | Adapted | Package and repository names; the branch steps name `develop`; the versions are checked by `validate-skills.py` instead of `scripts/check-version-sync.sh` |
| `scripts/check-version-sync.sh` and `version-sync.yml` | Dropped | `validate-skills.py` and `validate-skills.yml` already check the manifest versions; the CHANGELOG heading check is added there |
| Release drift tests in `installer/test/drift.test.ts` | Adapted | Same checks on `release.yml`, read with the existing helpers |

### Two jobs, one with an OIDC token

`verify` has `contents: read` only and runs everywhere, pull requests included. `publish` needs `verify`, runs only for pushes to `main`, and is the only job with `id-token: write`. In GitHub, the `npm` environment allows deployments from `main` only, and the trusted publisher on npmjs.com names the same environment, so even a workflow edited on a branch cannot publish.

### Stage only new versions

`npm view <name>@<version>` decides. A push to `main` that does not raise the version stages nothing. The `push` trigger is limited to changes of `installer/package.json`: a staged version is invisible to `npm view` until it is approved, so any other push during the approval window would try to stage it again and fail. The workflow cannot ask npm for staged versions instead, because `npm stage list` needs an npm login and only `npm publish` and `npm dist-tag` exchange the GitHub OIDC token (npm 11.21.3). Found in Codex's review of the implementation. A version with a `-` (pre-release) goes to the `next` dist-tag, any other to `latest`. `verify` dry-runs `npm stage publish` for a new version; for a version already on npm, where npm refuses even a dry run, it runs `npm pack --dry-run`.

### The release pull request is the first publish

Once `release.yml` is on `main`, a push to `main` that changes `installer/package.json` stages that version if it is not on npm. So the change that adds `release.yml` also raises every manifest to 1.2.0 and turns `[Unreleased]` into `[1.2.0]`; it merges into `develop`, and `release/1.2.0` brings it into `main`. The maintainer publishes 1.2.0 by hand from `release/1.2.0` before merging it, sets up the trusted publisher, and then merges; `publish` then finds 1.2.0 on npm and stages nothing. Merging any later release or hotfix that raises the version releases it. Without the manual publish first, `publish` fails for lack of a trusted publisher; recovery is to publish by hand and re-run the failed job.

### Why 1.2.0

1.1.2 is the version on `main` and in the plugin manifests. The installer and the template change are new, backwards-compatible capabilities of the kit, so the next version is a minor one. One version covers the plugins and the package, as `validate-skills.py` requires.

### CHANGELOG heading check

`validate-skills.py` gains one check: `CHANGELOG.md` has a `## [<version>]` heading for the package version. A release pull request that raises the version without renaming `[Unreleased]` then fails the existing `validate-skills` workflow. `[Unreleased]` may stay above it.

## Test seams

Confirmed with the maintainer on 2026-12-11:
- **Drift tests** in `installer/test/drift.test.ts` read `.github/workflows/release.yml` and check that:
  - the jobs use Node 22.14 or later and pin npm 11.15.0 or later;
  - `id-token: write` appears once, in the `publish` job, which declares `environment: npm` and runs only for pushes to `main`;
  - `publish` runs `npm stage publish --access public --tag`, `verify` dry-runs it, and both run in `installer/`;
  - `release.yml` runs on `push` only for `main`, and only when `installer/package.json` changes;
  - every workflow skips this repository's pull requests from `main` into `develop`, and `RELEASING.md` names the release and hotfix branches.
- **`validate-skills.py`:** the CHANGELOG heading check, shown failing once with a missing heading.
- **`release.yml` `verify`** runs on the pull request and dry-runs the staged publish of 1.2.0.
- **`npm pack --dry-run`** locally: the file list holds `dist/`, `skills/`, `lint/`, `README.md`, `LICENSE` and `package.json` only. Recorded in the pull request.

## Risks / Trade-offs

- [The release pull request merges before the manual publish] → `publish` fails; nothing is published. `RELEASING.md` orders the steps; recovery is to publish by hand and re-run the job.
- [The trusted-publisher entry expires after 2 days unused] → `RELEASING.md` says to create it right before merging, and how to replace an expired one.
- [npm changes `npm stage`] → The npm version is pinned; the drift test names the minimum.
- [A staged version has the wrong dist-tag] → It cannot be changed; reject it and stage again (`RELEASING.md`).

## Migration Plan

Nothing to migrate for users. The plugin channels keep working; after 1.2.0 is on npm, the `npx` commands in `install.md` and the READMEs work as written.

## Open Questions

None.
