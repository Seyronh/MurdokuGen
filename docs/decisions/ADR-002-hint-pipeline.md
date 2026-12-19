# ADR-002: Hint Pipeline and Validation

## Context

`generateHints(zoneMap, solutionMap, obstacleMap, options)` combines built-in and user plugins into language-agnostic hints. It must handle defaults, filtering, validation, deduplication, shuffling, and optional limiting.

## Decision

Pipeline:

1. **Resolve options** individually with `??`. Explicit `undefined` uses the default; explicit `false`, `0`, or `[]` is preserved. Defaults: `difficulty: "mixed"`, `includeBuiltIns: true`, `strictMode: false`, `deduplicate: true`, `random: Math.random`. `allowedTypes: []` means no hint types are allowed and returns no hints; `allowedTypes: undefined` allows every type.
2. **Validate `hintCount`** if present: it must be a non-negative integer, otherwise `TypeError`.
3. **Build context** from the three maps. Empty or non-rectangular maps throw `RangeError`; non-integer/negative zone ids and values other than `0`/`1` throw `TypeError`. Persons are numbered `1..n` in row-major order and grouped by zone in `personsByZone`. `obstaclePositions` lists cells whose `obstacleMap` value is `1`, including person cells.
4. **Run plugins**: built-ins first, in order `same-zone`, `zone-count`, `adjacent-obstacle`, `cardinal-relation` (unless `includeBuiltIns` is `false`), then user plugins in the order supplied.
5. **Filter by `allowedTypes`** when provided, then by `difficulty` unless it is `"mixed"`.
   - Built-in difficulties: `ZoneCount` = `"easy"`, `SameZone` and `AdjacentObstacle` = `"medium"`, `CardinalRelation` = `"hard"`.
6. **Validate** each remaining hint:
   - `ZoneCount`: `personCount` equals the actual number of people in `zoneId`.
   - `SameZone`: both people exist, are in `zoneId`, and share that zone.
   - `AdjacentObstacle`: the person exists, at least one direction is listed, and every listed direction has an obstacle at the matching adjacent coordinate.
   - `CardinalRelation`: both people exist and the reference person is in the given direction at the given distance.
   - Validation uses a `Map<personId, PersonPosition>` so lookups are constant time instead of scanning the person list.
   - Invalid hints are dropped when `strictMode` is `false` (default); when `true`, generation throws `Error("Invalid hint generated: <type>")`.
7. **Deduplicate** when `deduplicate` is `true` (default), using a type-specific key that ignores `id`.
8. **Shuffle** with `random` (Fisher-Yates).
9. **Slice** to `hintCount` when provided.
10. **Assign ids**: every hint keeps a non-empty plugin-supplied `id`; otherwise it receives `hint_<index>` where `index` is its 1-based position in the returned array.

## Trade-offs

- Built-ins run before user plugins so custom hints are added on top of the core set. Users can disable built-ins with `includeBuiltIns: false`.
- Validation happens before deduplication, so invalid hints never suppress valid ones with the same key.
- The plugin's own `id` field is metadata; per-hint ids come from each generated hint. A missing per-hint `id` is tolerated and replaced with `hint_N`.

## Consequences

- Passing `{ difficulty: undefined }` yields the default `"mixed"`, not an empty result.
- `allowedTypes: []` returns `[]`.
- User plugin ids for individual hints survive the pipeline.
- Invalid random values from injected `random` functions are skipped during hint shuffling rather than producing `undefined` indices.
