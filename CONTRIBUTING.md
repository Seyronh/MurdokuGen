# Contributing to MurdokuGen

## Requirements

- Node.js >= 22
- pnpm 10 (see `packageManager` in `package.json`)

## Setup

```bash
pnpm install
```

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm run typecheck` | Type-check source files with `tsc --noEmit` |
| `pnpm test` | Run the Vitest suite once |
| `pnpm run test:coverage` | Run tests and enforce 100% coverage thresholds |
| `pnpm run build` | Emit types, CommonJS, and ESM builds into `dist/` |

## Guidelines

- Keep all documentation and code comments in English.
- Add or update tests with every behavior change. Coverage thresholds are 100% for statements, branches, functions, and lines; do not add `c8 ignore` comments to hide untested code.
- Public API changes need corresponding updates in `README.md` and `docs/decisions/`, and must be described by a Conventional Commit (the changelog is generated from commits).
- Keep the project dependency-free at runtime. Dev dependencies are TypeScript, Vitest, the Vitest V8 coverage provider, commitlint, and Husky.

## Commit messages

All commits must follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(optional-scope): <subject>`. Common types are `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, and `ci`; mark breaking changes with `!` after the type/scope or a `BREAKING CHANGE:` footer.

Commitlint enforces this through a Husky `commit-msg` hook (installed by `pnpm install`) and a CI job that checks every pull request and push. Do not bypass hooks with `--no-verify`; the CI check will reject non-conforming commits.

## Releases and publishing

Releases, `CHANGELOG.md`, and npm publishing are automated by `.github/workflows/publish.yml`. On every push to `main`, the release-please job opens or updates a release pull request with the version bump and generated changelog based on Conventional Commits. Merging that pull request creates the GitHub release and `vX.Y.Z` tag in the same workflow run; the `publish` job then checks out that tag, runs coverage and build, and publishes to npm using trusted publishing (OIDC) with provenance. No npm token secret is needed.

### One-time npm trusted publisher setup

On npmjs.com, open the package settings, add a GitHub Actions trusted publisher with:

- Organization or user: `Seyronh`
- Repository: `MurdokuGen`
- Workflow filename: `publish.yml`

The publish job uses Node.js 24, which includes the npm CLI version required for trusted publishing. Do not add an `NPM_TOKEN` secret.

## Continuous integration

`.github/workflows/ci.yml` validates commit messages and runs typecheck, coverage, build, and `npm pack --dry-run` on Node.js 22 and 24 for pushes and pull requests.

## License

By contributing, you agree that your contributions are licensed under AGPL-3.0.
