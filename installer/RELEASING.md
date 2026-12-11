# Releasing @msiccdev/arc42-toolkit

The package is published by `.github/workflows/release.yml` with npm trusted publishing: no npm token is stored anywhere. A push to `main` that changes `installer/package.json` runs it, and it stages `installer/package.json`'s version with `npm stage publish` when that version is not on npm yet. A pre-release version (for example `1.3.0-beta.1`) goes to the `next` dist-tag, any other version to `latest`. Provenance is added automatically.

The package uses staged publishing: a release lands in npm's staging area, and a maintainer approves it with their second factor before it becomes public.

The kit has one version for the plugins and the package. `.github/scripts/validate-skills.py` fails until `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `.codex-plugin/plugin.json`, `installer/package.json`, `installer/package-lock.json` and a `CHANGELOG.md` heading all carry the same version.

Commands that need npm 11.15.0 or later (`npm trust`, `npm stage`) run with Node 22 through `npx -y npm@11 <command>`.

## One-time setup (for 1.2.0, the first release on npm)

Do these on the pull request that adds `release.yml` and raises the version to 1.2.0, **before merging it**. Once `release.yml` is on `main`, a push to `main` tries to stage any version that is not on npm, and fails while no trusted publisher exists.

1. **GitHub environment.** In the repository settings, under Environments, create `npm`. Under Deployment branches and tags, allow only `main`.
2. **First publish, by hand.** npm only lets you add a trusted publisher to a package that already exists. Check out the release pull request's branch and publish from your own machine with Node.js 22.12 or later, logged in as an owner of the `@msiccdev` organisation. From `installer/`:
   ```bash
   npm ci
   ```
   ```bash
   npm login
   ```
   ```bash
   npm publish --access public
   ```
   `prepack` builds the package first: it bundles the skills, the linter and the license, and compiles the CLI. With a passkey or security key, `npm login` and the publish confirm your second factor in the browser (npm prints an "Authenticate your account at" link). With an authenticator app, add `--otp <code>` if npm reports "OTP required".

   npm may stage the first version instead of publishing it: npmjs.com then shows only a placeholder, `0.0.0-stage`. Approve it as in [Approve a staged version](#approve-a-staged-version). The `0.0.0-stage` placeholder stays listed; `latest` points to the approved version.
3. **Trusted publisher**, as in step 2 of [Every release](#every-release).
4. **Lock it down.** In the package's Settings, under Publishing access, choose "Require two-factor authentication and disallow tokens".
5. **Merge the pull request.** The Release workflow finds 1.2.0 on npm and stages nothing.

## Every release

1. **Versions.** On the pull request that raises the version, set it in every manifest: `npm version <version> --no-git-tag-version` in `installer/` (it updates `package.json` and `package-lock.json`), the three plugin manifests, and turn `## [Unreleased]` in `CHANGELOG.md` into `## [<version>] — <date>`. The Validate skills workflow fails until they all agree. On the pull request, the Release workflow's `verify` job runs the dry run and shows the dist-tag it would use.
2. **Trusted publisher, within 2 days of the merge.** A new trusted-publisher entry must be used for a successful publish within 2 days, or it expires and has to be deleted and created again. So create it when the release is approved, not earlier. Check what exists:
   ```bash
   npx -y npm@11 trust list @msiccdev/arc42-toolkit
   ```
   Delete an expired or wrong entry on npmjs.com, or with `npx -y npm@11 trust revoke --id <id> @msiccdev/arc42-toolkit`. Then, on npmjs.com, open the package, Settings, Trusted publishing, and add GitHub Actions with these values (all case-sensitive; the owner is `MSiccDev`, not `msiccdev`):
   - Organization or user: `MSiccDev`
   - Repository: `arc42-toolkit`
   - Workflow filename: `release.yml`
   - Environment name: `npm`
   - Allowed actions: `npm stage publish` only. Leave "Allow npm publish" unchecked, as npm recommends.

   The entry shows "Pending validation" until the first publish through it succeeds. A validated entry stays valid; this step is then only a check.
3. **Merge into `main`.** The `publish` job stages the new version.
4. **Approve it**, as below. `npm view @msiccdev/arc42-toolkit version` then prints the new version, and the trusted-publisher entry shows as validated.

Approve a staged version before merging the next pull request that changes `installer/package.json`. Until it is approved, npm's public lookup does not see it, so a Release run in that window tries to stage the same version again and fails. Nothing is published or overwritten; re-run the job after approving and it stages nothing. Pushes that do not change `installer/package.json` do not run the Release workflow.

If the `publish` job fails because the entry expired or does not match, fix the entry (step 2) and re-run the failed job.

## Approve a staged version

On npmjs.com, open the package's **Staged Packages** tab, check the version and its tag, and choose **Approve**; npm asks for your second factor. From the CLI:
```bash
npx -y npm@11 stage list @msiccdev/arc42-toolkit
```
```bash
npx -y npm@11 stage approve <stage-id>
```
A staged version's tag cannot be changed. For a wrong tag, reject it with `npx -y npm@11 stage reject <stage-id>` and publish again.
