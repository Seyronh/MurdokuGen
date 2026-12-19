# ADR-001: Three Maps and Generation Order

## Context

The library produces three aligned maps (`zoneMap`, `solutionMap`, `obstacleMap`) for a rectangular board. The maps are indexed `[row][column]`. Generation must guarantee contiguous zones, valid person placement, and obstacles that leave room to play.

## Decision

Maps are generated in this order:

1. **Zones first** (`zoneGenerator`). Arguments must be integers (`TypeError` otherwise). If any argument is `<= 0`, an empty array is returned. Boards with more than 10,000 cells throw `RangeError`. Impossible room counts (`rooms > width * height`) and impossible minimum sizes (`rooms * minRoomSize > width * height`) also throw `RangeError`.
   - Build a serpentine Hamiltonian path over every cell.
   - Improve it with a random "backbite" walk: repeatedly move one endpoint to a random non-adjacent grid neighbor and reverse the displaced segment. The walk runs a fixed `6 * cell count` steps, so it always terminates.
   - Cut the path into `rooms` consecutive segments. Each segment has at least `minRoomSize` cells (default `3`) and the last segment takes the remainder.
   - Fill the map with room ids `0..rooms - 1`.
2. **Solution second** (`solutionGenerator`). Validation rejects non-integer arguments (`TypeError`) and non-positive dimensions (`RangeError`). Two independent Fisher-Yates shuffles permute rows and columns; the first `min(width, height)` paired cells receive value `1`. This always places the maximum number of people with at most one per row and column, without backtracking.
3. **Obstacles third** (`obstaclesGenerator`). `obstaclesCount` must be a non-negative integer (`TypeError`). Maps are copied from `solutionMap` (person cells become `1`), shape mismatches throw `RangeError`, and an obstacle budget larger than the allowed maximum throws `RangeError`. The allowed maximum is `Σ max(0, freeCells[zone] - 2)`, so each zone keeps at least two free cells whenever it can. The free-cell list is shuffled once; a cursor skips zones that already have at most two free cells. Each placed obstacle increases the count and decrements that zone's free count.

## Trade-offs

- **Hamiltonian path instead of frontier growth.** Frontier expansion failed on dense boards (for example, 12 zones on a 6x6 board) and needed retries. Cutting a Hamiltonian path always yields contiguous rooms of at least `minRoomSize` cells. The cost is that room shapes follow path segments rather than random-walk blobs, and the 10,000-cell cap bounds worst-case CPU time.
- **Row/column shuffles instead of backtracking.** The old backtracking solver could not fail for valid boards but was much larger. The shuffle produces a valid maximum placement directly.
- **Obstacles after solution.** Starting from `solutionMap` guarantees person cells stay blocked. Zones that already have at most two free cells are never used for new obstacles.

## Consequences

- Dense-zone failures (`could not generate rooms with the requested constraints` from retries) are gone; the only remaining failure from randomness is the defensive random-index guard in `zoneGenerator`.
- Zones are contiguous, have at least `minRoomSize` cells, and 1D boards are supported.
- Person cells are always marked `1` in `obstacleMap`; extra obstacles are placed only on cells that are free in `solutionMap`.
- No coverage ignore comments are needed for generation code.
