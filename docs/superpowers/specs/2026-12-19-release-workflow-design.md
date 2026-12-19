# Development branch + semantic-release workflow

## Intent
Keep `main` as the release branch only. Normal work lands on `development`,
is tested there, and is promoted through a manual PR `development` → `main`.
Merging that PR cuts the release (version, tag, changelog, npm publish).

## Approaches considered
1. **semantic-release on `main` (chosen)** — merge PR triggers one release run.
2. Keep release-please — still requires a second release PR merge.
3. Manual `workflow_dispatch` release — no bot commits, but manual version/changelog.

## Design
- **Branches:** create `development` from current `main`. Future work pushes
  to `development`. `main` only receives PR merges from `development`.
- **CI (`.github/workflows/ci.yml`):** `push` triggers on `development`;
  `pull_request` stays as-is so PRs to `main` are checked. Existing commits
  job logic unchanged.
- **Release (`.github/workflows/publish.yml`):** replace release-please with
  semantic-release on `push` to `main`.
  - Checkout full history, Bun 1.5.0, Node 24, `bun install --frozen-lockfile`.
  - Run lint, typecheck, tests, build.
  - `bunx semantic-release` with commit-analyzer, release-notes-generator,
    changelog, npm, github plugins.
  - Preserve existing npm trusted publishing (`id-token: write`, no token
    secret): use `@semantic-release/npm` with `npmPublish: false` and publish
    via `@semantic-release/exec` running the current
    `npm publish --provenance --access public`.
  - Add `@semantic-release/git` to commit `package.json` + `CHANGELOG.md`
    and tag the release on `main`.
- **Cleanup:** remove `release-please-config.json` and
  `.release-please-manifest.json`; close release-please PR #4 and delete its
  branch; delete stale `dependabot/npm_and_yarn/npm_and_yarn-46852eeeec`.
- **Dependabot:** target `development` (`target-branch: development`).
  PR #5 (typescript 7) will need retargeting/closing.
- **Dependencies:** add `semantic-release` and needed plugins as
  devDependencies (Bun lockfile updated).

## Non-goals / risks
- No branch-protection ruleset changes (your call; note @semantic-release/git
  push may need bypass if protection is added later).
- First run treats `v1.1.0` as the last release; commits since then
  (`feat`, `fix`, `docs`, `ci`) determine the next version (expected 1.2.0).
