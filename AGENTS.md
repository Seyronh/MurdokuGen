# MurdokuGen

Dependency-free TypeScript library that generates Murdoku boards and validated hints. Published for Node.js >= 22 as ESM + CommonJS; development, tests, and tooling use Bun 1.5.0 (`packageManager` in `package.json`).

## Commands

```bash
bun install
bun run lint            # bun lint --max-warnings=0 (Bun native, not ESLint)
bun run typecheck       # bun check (Bun native checker, not tsc --noEmit)
bun run typecheck:aot   # bun check --aot src/index.ts
bun test                # full suite
bun test tests/hintsGenerator.test.ts
bun test -t "test name" # single test by name
bun run test:coverage   # enforces 100% line and function coverage
bun run test:aot
bun run build           # tsc emit via tsconfig.build/cjs/esm + scripts/write-package-types.mjs
```

CI runs, in order: `bun audit`, lint, typecheck, typecheck:aot, test:coverage, test:aot, build, `bun pm pack --dry-run`. `prepublishOnly` runs lint, build, and test.

## Constraints and gotchas

- `src/index.ts` is the only public entrypoint. Changing the public API requires updating `README.md` and `docs/decisions/` (ADR) plus a Conventional Commit.
- Board invariants live in `src/boardValidator.ts` (`MAX_BOARD_CELLS = 10000`, `MIN_ZONE_SIZE = 3`) and are shared with the public `validateBoard`. Scalar argument validation is centralized only in `generateMurdoku`; internal generators assume valid scalars — don't duplicate validation there.
- `src/` uses NodeNext resolution: relative imports need the `.js` suffix (`./random.js`). Tests import source directly without a suffix (`../src/index`).
- Error types are part of the contract (`TypeError` for non-integers/negative counts, `RangeError` for impossible constraints, explicit `Error` messages for invalid random sources). Match existing behavior and tests.
- Hints pipeline order, filtering, validation, and dedup rules are documented in `docs/decisions/ADR-002-hint-pipeline.md`; randomness helpers (`sampleIndex`, `shuffleInPlace`, `createSeededRandom`) and determinism guarantees are in `docs/decisions/ADR-003-randomness.md`. Keep these ADRs in sync with code.
- 100% line/function coverage is enforced in `bunfig.toml`. Every behavior or defensive branch change needs a test; never use coverage ignore comments. Use `createSeededRandom` for deterministic tests instead of mocking globals.
- Keep the package free of runtime dependencies; dev dependencies are limited to Bun types, TypeScript, commitlint, and Husky.
- All code comments and documentation must be in English.
- Commits must follow Conventional Commits; commitlint runs via Husky `commit-msg` and CI. Do not use `--no-verify`. Work lands on `development` and is promoted to `main`; merging to `main` triggers semantic-release and npm publishing (`scripts/release.mjs`, `.releaserc.json`). Don't hand-edit version or changelog.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- graphify-out/ is gitignored; don't commit it or treat it as part of your diff.
