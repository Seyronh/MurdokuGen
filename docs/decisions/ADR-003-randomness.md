# ADR-003: Randomness and Determinism

## Context

Generation uses randomness for room shapes, person placement, obstacle placement, and hint shuffling. Tests need repeatable behavior, and invalid random values must not corrupt results.

## Decision

- **Default source:** all modules default to `Math.random`. `generateMurdoku` accepts `options.random` (`GenerateMurdokuOptions`), and `generateHints` accepts `options.random` for its final hint shuffle.
- **Seeded source:** `createSeededRandom(seed)` is exported and returns a mulberry32 generator producing values in `[0, 1)`. It throws `TypeError("seed must be an integer")` for non-integer seeds. Callers pass it as `options.random`.
- **Shared index helper:** `sampleIndex(length, random)` computes `Math.floor(random() * length)` and returns `undefined` when the result is not an integer in `[0, length)`. Each caller supplies its own error message.
- **Shared shuffle helper:** `shuffleInPlace(items, random, errorMessage)` runs Fisher-Yates in place through `sampleIndex` and throws `Error(errorMessage)` when an index is invalid. Solution, obstacle, and hint generation use it.
- **Zone generation:** the backbite walk uses the injected `random` through `sampleIndex`. Invalid values throw `Error("could not generate rooms with the requested constraints")`.
- **Person placement:** Fisher-Yates shuffles of rows and columns use the injected `random` through `sampleIndex`. Invalid values throw `Error("could not generate solution with the requested constraints")`.
- **Obstacle placement:** the free-cell shuffle uses the injected `random` through `sampleIndex`. Invalid values throw `Error("could not place obstacles without breaking zone limits")`.
- **Hint shuffling:** the final hint shuffle uses `shuffleInPlace` with the injected `random`. Invalid values throw `Error("could not shuffle hints with the requested random values")`.

## Security note

`Math.random` is not cryptographically secure. These maps and hints are game content, not secrets or tokens; do not use this library for security-sensitive randomness.

## Trade-offs

- The public API exposes only a `random` function, not a `seed` argument on `generateMurdoku`; `createSeededRandom` is the convenience layer for reproducible boards. Seeded generation is deterministic for a given seed, board dimensions, and library version, but no cross-version or cross-platform stability guarantee is made (for example, floating-point and engine details may change, and mulberry32 relies on 32-bit integer operations).
- Defensive checks are covered by tests instead of coverage ignore comments.
- Hint shuffling throws on out-of-range indices instead of skipping them, so an invalid random source fails loudly and never returns a partially shuffled result.

## Consequences

- Tests can force deterministic boards with `generateMurdoku(width, height, zonesCount, obstaclesCount, { random: createSeededRandom(seed) })` without mocking globals.
- Invalid random functions do not silently create `undefined` indices in zone, solution, obstacle, or hint generation; all fail with explicit errors.
