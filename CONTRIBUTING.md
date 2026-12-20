# Contributing to MurdokuGen

## Requirements

- Bun 1.5.0 (see `packageManager` in `package.json`)

The published package targets Node.js >= 22 with ESM and CommonJS builds; development, tests, and coverage use Bun.

## Setup

```bash
bun install
```

## Scripts

| Command | Purpose |
| --- | --- |
| `bun run lint` | Lint source and tests with `bun lint --max-warnings=0` |
| `bun run typecheck` | Type-check source and tests with `bun check` |
| `bun run typecheck:aot` | Run the AOT compile type checks with `bun check --aot src/index.ts` |
| `bun test` | Run the Bun test suite once |
| `bun run test:coverage` | Run tests and enforce 100% line/function coverage thresholds |
| `bun run test:aot` | Compile and run tests ahead of time with `bun test --aot` |
| `bun run build` | Emit types, CommonJS, and ESM builds into `dist/` |
| `bun run release` | Run the local semantic-release script (dry-run outside CI) |

## Guidelines

- Keep all documentation and code comments in English.
- Add or update tests with every behavior change. Coverage thresholds are 100% for lines and functions (configured in `bunfig.toml`); do not add coverage ignore comments to hide untested code.
- Public API changes need corresponding updates in `README.md` and `docs/decisions/`, and must be described by a Conventional Commit (the changelog is generated from commits).
- Keep the project dependency-free at runtime. Dev dependencies are Bun's type declarations, TypeScript (for declaration and build emit), commitlint, and Husky.

## Commit messages

All commits must follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(optional-scope): <subject>`. Common types are `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, and `ci`; mark breaking changes with `!` after the type/scope or a `BREAKING CHANGE:` footer.

Commitlint enforces this through a Husky `commit-msg` hook (installed by `bun install`) and a CI job that checks every pull request and push. Do not bypass hooks with `--no-verify`; the CI check will reject non-conforming commits.

## Releases and publishing

Releases and npm publishing are automated by `.github/workflows/publish.yml`. Work lands on `development` and is promoted with a manual pull request into `main`. When `development` is merged into `main`, semantic-release reads the Conventional Commits since the last `vX.Y.Z` tag, creates the GitHub release with its changelog and the `vX.Y.Z` tag, and publishes to npm using trusted publishing (OIDC) with provenance. The release job runs `scripts/release.mjs` via `@semantic-release/core`; `@semantic-release/exec` bumps `package.json` with `npm version` in its prepare step and runs `npm publish` in its publish step. The [GitHub Releases](https://github.com/Seyronh/MurdokuGen/releases) page is the changelog. No npm token secret is needed.

### One-time npm trusted publisher setup

On npmjs.com, open the package settings, add a GitHub Actions trusted publisher with:

- Organization or user: `Seyronh`
- Repository: `MurdokuGen`
- Workflow filename: `publish.yml`

The publish job runs lint, tests, and build with Bun 1.5.0, then uses Node.js 26's npm CLI (required for trusted publishing) to publish. Do not add an `NPM_TOKEN` secret.

## Continuous integration

`.github/workflows/ci.yml` validates commit messages and runs `bun lint --max-warnings=0`, `bun check`, `bun check --aot`, coverage, `bun test --aot`, build, and `bun pm pack --dry-run` on Bun 1.5.0 for pushes and pull requests.

## License

By contributing, you agree that your contributions are licensed under AGPL-3.0.
