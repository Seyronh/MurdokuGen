# Development branch + semantic-release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `main` release-only: work is pushed to `development`, tested, promoted via manual PR, and merging to `main` cuts a semantic-release release.

**Architecture:** CI runs on `development` pushes and PRs. A release workflow on `main` pushes runs checks, version/changelog/tag via semantic-release, and npm publish with trusted publishing.

**Tech Stack:** GitHub Actions, Bun 1.5.0, Node 24, semantic-release.

**Spec:** `docs/superpowers/specs/2026-12-19-release-workflow-design.md`

## Global Constraints
- Bun 1.5.0, Node 24, existing `engines.node >=22`.
- No npm token secret; preserve `id-token: write` trusted publishing.
- Do not change branch protection.

## Review Focus
- semantic-release must not need a second release PR and must tag/push version commit to `main`.
- npm publish must still use `--provenance --access public`.
- Existing tags (`v1.1.0`) must be available to semantic-release (`fetch-depth: 0`).
- Dependabot PRs must target `development`.
- Release must not run on `development` pushes.

---

### Task 1: Branch + dependency setup
**Files:** `package.json`, `bun.lock`, `.releaserc.json`
- [ ] Create `development` from `main`.
- [ ] Add semantic-release + plugins as devDependencies and configure `.releaserc.json`.
- [ ] Verify `bun install --frozen-lockfile` works.

### Task 2: Workflows, config, cleanup
**Files:** `.github/workflows/ci.yml`, `.github/workflows/publish.yml`, `.github/dependabot.yml`, remove release-please files
- [ ] CI push trigger -> `development`; PR trigger unchanged.
- [ ] Replace release-please workflow with semantic-release on push `main`.
- [ ] Add `target-branch: development` to Dependabot.
- [ ] Delete release-please config/manifest.
- [ ] Verify YAML syntax and local `bun run lint`, `bun test`, `bun run build`.

### Task 3: Remote cleanup + push
- [ ] Commit docs, config, workflow changes on `development`; push `development`.
- [ ] Close PR #4 and delete release-please + stale npm_and_yarn remote branches.
- [ ] Retarget Dependabot PR #5 to `development`.
- [ ] Do not merge to `main`; user creates/merges the PR manually.
