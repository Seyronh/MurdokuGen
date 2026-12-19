# ADR-003: Randomness and Determinism

## Context

Generation uses randomness for room shapes, person placement, obstacle placement, and hint shuffling. Tests need repeatable behavior, and invalid random values must not corrupt results.

## Decision

- **Default source:** all modules default to `Math.random`. `generateMurdoku` accepts `options.random` (`GenerateMurdokuOptions`), and `generateHints` accepts `options.random` for its final hint shuffle.
- **Seeded source:** `createSeededRandom(seed)` is exported and returns a mulberry32 generator producing values in `[0, 1)`. It throws `TypeError("seed must be an integer")` for non-integer seeds. Callers pass it as `options.random`.
- **Shared index helper:** `sampleIndex(length, random)` computes `Math.floor(random() * length)` and returns `undefined` when the result is not an integer in `[0, length)`. Each generator keeps its own error message.
- **Zone generation:** the backbite walk uses the injected `random` through `sampleIndex`. Invalid values throw `Error("could not generate rooms with the requested constraints")`.
- **Person placement:** Fisher-Yates shuffles of rows and columns use the injected `random` through `sampleIndex`. Invalid values throw `Error("could not generate solution with the requested constraints")`.
- **Obstacle placement:** the free-cell shuffle uses the injected `random` through `sampleIndex`. Invalid values throw `Error("could not place obstacles without breaking zone limits")`.
- **Hint shuffling:** the injected `random` function is called as `random()`. If its result is not a valid integer index in range, that step is skipped. This keeps output usable when a test injects an extreme value, and hint generation only needs a best-effort shuffle.

## Security note

`Math.random` is not cryptographically secure. These maps and hints are game content, not secrets or tokens; do not use this library for security-sensitive randomness.

## Trade-offs

- The public API exposes only a `random` function, not a `seed` argument on `generateMurdoku`; `createSeededRandom` is the convenience layer for reproducible boards. Seeded generation is deterministic for a given seed, board dimensions, and library version, but no cross-version or cross-platform stability guarantee is made (for example, floating-point and engine details may change, and mulberry32 relies on 32-bit integer operations).
- Defensive checks are covered by tests instead of coverage ignore comments.
- Hint shuffling stays best-effort and skips out-of-range indices instead of throwing.

## Consequences

- Tests can force deterministic boards with `generateMurdoku(width, height, zonesCount, obstaclesCount, { random: createSeededRandom(seed) })` without mocking globals.
- Invalid random functions do not silently create `undefined` indices in zone, solution, or obstacle generation; they fail with explicit errors.
- Hint generation stays robust with injected random functions that return `NaN` or exact `1`, because out-of-range shuffle indices are skipped.
