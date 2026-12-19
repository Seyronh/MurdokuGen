# ADR-001: Three Maps and Generation Order

## Context

The library produces three aligned maps (`zoneMap`, `solutionMap`, `obstacleMap`) for a rectangular board. The maps are indexed `[row][column]`. Generation must guarantee contiguous zones, valid person placement, and obstacles that leave room to play.

## Decision

Scalar validation is centralized in `generateMurdoku` before any generation runs, so invalid input never pays for zone generation. It checks that `width`, `height`, `zonesCount`, and `obstaclesCount` are integers (`TypeError`), dimensions and `zonesCount` are positive, `width * height <= 10000`, `zonesCount <= width * height`, `zonesCount * 3 <= width * height`, and `obstaclesCount >= 0`; violations throw `RangeError` except non-integer or negative `obstaclesCount`, which throws `TypeError`. Internal generators assume validated scalar arguments.

Maps are generated in this order:

1. **Zones first** (`zoneGenerator`). Argument validation is gone from this internal module. 
   - Build a serpentine Hamiltonian path over every cell.
   - Improve it with a random "backbite" walk: repeatedly move one endpoint to a random non-adjacent grid neighbor and reverse the displaced segment. The walk runs a fixed `6 * cell count` steps, so it always terminates.
   - Cut the path into `rooms` consecutive segments. Each segment has at least `minRoomSize` cells (default `3`) and the last segment takes the remainder.
   - Fill the map with room ids `0..rooms - 1`.
2. **Solution second** (`solutionGenerator`). Scalar validation is handled by `generateMurdoku`. Two independent Fisher-Yates shuffles permute rows and columns; the first `min(width, height)` paired cells receive value `1`. This always places the maximum number of people with at most one per row and column, without backtracking.
3. **Obstacles third** (`obstaclesGenerator`). Scalar validation is handled by `generateMurdoku`. Shape mismatches between the provided maps throw `RangeError`, and an obstacle budget larger than the allowed maximum throws `RangeError`. The allowed maximum is `Σ max(0, freeCells[zone] - 2)`, so each zone keeps at least two free cells whenever it can. The free-cell list is shuffled once; a cursor skips zones that already have at most two free cells. Each placed obstacle increases the count and decrements that zone's free count.

## Trade-offs

- **Hamiltonian path instead of frontier growth.** Frontier expansion failed on dense boards (for example, 12 zones on a 6x6 board) and needed retries. Cutting a Hamiltonian path always yields contiguous rooms of at least `minRoomSize` cells. The cost is that room shapes follow path segments rather than random-walk blobs, and the 10,000-cell cap bounds worst-case CPU time.
- **Row/column shuffles instead of backtracking.** The old backtracking solver could not fail for valid boards but was much larger. The shuffle produces a valid maximum placement directly.
- **Obstacles after solution.** Starting from `solutionMap` guarantees person cells stay blocked. Zones that already have at most two free cells are never used for new obstacles.

## Consequences

- Dense-zone failures (`could not generate rooms with the requested constraints` from retries) are gone; the only remaining failures from randomness are the defensive random-index guards in the generators.
- `validateBoard` exposes the same board invariants as a public validator that returns `string[]` without throwing on malformed maps; tests use it instead of duplicating invariant checks.
- Internal generators no longer duplicate scalar validation; only `generateMurdoku` enforces the public input contract.
- Zones are contiguous, have at least `minRoomSize` cells, and 1D boards are supported.
- Person cells are always marked `1` in `obstacleMap`; extra obstacles are placed only on cells that are free in `solutionMap`.
- No coverage ignore comments are needed for generation code.
