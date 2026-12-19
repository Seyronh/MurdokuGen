# ADR-003: Randomness and Determinism

## Context

Generation uses randomness for room shapes, person placement, obstacle placement, and hint shuffling. Tests need repeatable behavior, and invalid random values must not corrupt results.

## Decision

- **Default source:** all modules use `Math.random`. Only `generateHints` accepts an injectable source (`options.random`), used for its final hint shuffle. It is not a seed API for boards.
- **Zone generation:** the backbite walk uses `Math.random` through `pickRandomIndex`. If the computed index is not a valid integer in range (for example, because `Math.random` was mocked to return `NaN` or `1`), it throws `Error("could not generate rooms with the requested constraints")`.
- **Person placement:** Fisher-Yates shuffles of rows and columns use `Math.random` directly.
- **Obstacle placement:** the free-cell shuffle checks the computed index and throws `Error("could not place obstacles without breaking zone limits")` on invalid values.
- **Hint shuffling:** the injected `random` function is called as `random()`. If its result is not a valid integer index in range, that step is skipped. This keeps output usable when a test injects an extreme value, and hint generation only needs a best-effort shuffle.

## Security note

`Math.random` is not cryptographically secure. These maps and hints are game content, not secrets or tokens; do not use this library for security-sensitive randomness.

## Trade-offs

- The injected `random` source is limited to hint order, matching the public `GenerateHintsOptions` type. Boards are intentionally not seedable; tests spy on `Math.random` or assert structural invariants.
- Defensive checks are covered by tests instead of coverage ignore comments.
- There is no attempt to make generation deterministic across engines; `Math.random` and typed-array iteration are platform-level.

## Consequences

- Tests run with Bun (`bun test` and `bun test --aot`) and can force deterministic room cuts or placements with `spyOn(Math, "random")`.
- Invalid random functions do not silently create `undefined` indices in zone or obstacle generation; they fail with explicit errors.
- Hint generation stays robust with injected random functions that return `NaN` or exact `1`, because out-of-range shuffle indices are skipped.
