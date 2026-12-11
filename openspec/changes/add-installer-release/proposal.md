# Proposal

## Why

The installer from `add-npm-installer` and `add-installer-lint-option` is on `main`, but `@msiccdev/arc42-toolkit` is not on npm. `install.md`, `README.md` and `installer/README.md` point to `npx @msiccdev/arc42-toolkit@latest`, which does not work yet; the README says so in a note. This change publishes the package, the same way `@msiccdev/ai-context-kit` is published: through npm trusted publishing, with no npm token stored anywhere, and with staged releases that a maintainer approves with their second factor.

## What Changes

- New workflow `.github/workflows/release.yml`, adapted from ai-context-kit's:
  - **`verify`** runs on pull requests that touch the release files, on pushes to `main` that change `installer/package.json`, and by hand. It builds the package and dry-runs the staged publish, or packs it when the version is already on npm.
  - **`publish`** runs only on pushes to `main`, in the GitHub environment `npm`, and is the only job with `id-token: write`. When `installer/package.json`'s version is not on npm yet, it stages it with `npm stage publish`: a pre-release version (such as `1.3.0-beta.1`) goes to the `next` dist-tag, any other to `latest`. Provenance is added automatically.
- New `installer/RELEASING.md`: the one-time setup (GitHub environment, first publish by hand, locking the package to trusted publishing) and the steps for every release.
- `.github/scripts/validate-skills.py` also checks that `CHANGELOG.md` has a heading for the package version.
- The kit's version becomes **1.2.0** in every manifest (the three plugin manifests, `installer/package.json`, `installer/package-lock.json`), and `CHANGELOG.md`'s `[Unreleased]` becomes `[1.2.0]`. 1.2.0 is the first published version of the package.
- `README.md` drops the "isn't published on npm yet" note.
- `CONTRIBUTING.md` explains that a tooling-only change, like this one, may skip specs, and points to `installer/RELEASING.md`.
- Files the installer writes into user repositories: unchanged. Installer commands: unchanged. `skills/`, `scripts/`, `templates/` and `AGENTS.md`: unchanged.

## Capabilities

### New Capabilities

None. This change sets `skip_specs: true`: a release workflow is repository tooling, and OpenSpec's guidance is to skip specs for tooling changes (maintainer's decision, 2026-12-11). The release rules are pinned by drift tests instead (see design).

### Modified Capabilities

None.

## Impact

- **Maintainer, once:** create the GitHub environment `npm` (deployments from `main` only); publish 1.2.0 by hand from the release branch before it merges, because npm lets a trusted publisher be added only to a package that exists; add the trusted publisher on npmjs.com; then set "Require two-factor authentication and disallow tokens". `installer/RELEASING.md` lists the exact steps.
- **Order matters:** once `release.yml` is on `main`, a push to `main` that changes `installer/package.json` stages that version if it is not on npm. If the release pull request merges before the first manual publish, `publish` fails for lack of a trusted publisher; recovery is to publish by hand and re-run the job.
- Git flow, as in ai-context-kit (maintainer's decision during the implementation): work goes into `develop`; `release/<version>` and `hotfix/<version>` pull requests are the only way into `main`, each followed by a pull request from `main` into `develop`, which the workflows skip. `main` stays the default branch for the plugin marketplaces. No tags.
