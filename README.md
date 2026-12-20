# MurdokuGen

TypeScript library to generate Murdoku boards and semantic hints. It has no runtime dependencies and works in Node.js >= 22 with both ESM and CommonJS.

A board is made of three aligned maps, each indexed `[row][column]` (so each map has `height` rows of `width` numbers):

- `zoneMap`: zone id per cell (`0` to `zonesCount - 1`).
- `solutionMap`: `1` where a person is placed, `0` otherwise.
- `obstacleMap`: `1` for blocked cells (people and obstacles), `0` for free cells.

## Installation

```bash
npm install murdokugen
```

## Quick start

```ts
import generateMurdoku from "murdokugen";

const { zoneMap, solutionMap, obstacleMap } = generateMurdoku(6, 6, 6, 3);

console.log(zoneMap);
console.log(solutionMap);
console.log(obstacleMap);
```

Example output (boards are random):

```txt
zoneMap
[
  [2, 2, 1, 1, 1, 1],
  [2, 2, 1, 4, 5, 1],
  [2, 3, 4, 4, 5, 1],
  [2, 3, 5, 5, 5, 0],
  [3, 3, 0, 0, 0, 0],
  [3, 3, 0, 0, 0, 0],
]

solutionMap
[
  [1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 1],
  [0, 0, 0, 1, 0, 0],
  [0, 0, 0, 0, 1, 0],
  [0, 0, 1, 0, 0, 0],
  [0, 1, 0, 0, 0, 0],
]

obstacleMap
[
  [1, 0, 0, 0, 0, 1],
  [0, 0, 0, 0, 0, 1],
  [0, 0, 0, 1, 0, 0],
  [0, 0, 1, 1, 1, 0],
  [0, 0, 1, 0, 0, 0],
  [0, 1, 0, 0, 0, 0],
]
```

## Guarantees

For valid inputs, `generateMurdoku` guarantees:

- Zones are contiguous (edge-adjacent cells with the same zone id) and each zone has at least 3 cells. At most 10,000 cells (`width * height`) are allowed per board.
- `solutionMap` places `min(width, height)` people, with at most one person per row and per column.
- Every person cell is marked `1` in `obstacleMap`, plus exactly `obstaclesCount` extra obstacles on cells free in `solutionMap`.
- Each zone keeps at least 2 cells that are free in both `solutionMap` and `obstacleMap` whenever it starts with at least 2 free cells. Zones with fewer than 2 free solution cells receive no extra obstacles.
- `obstaclesCount` cannot exceed the total allowed budget, `Σ max(0, zoneFreeCells - 2)`.

## API

### `generateMurdoku(width, height, zonesCount, obstaclesCount, options?)`

Default export. Returns `{ zoneMap, solutionMap, obstacleMap }`, each `number[height][width]`.

| Argument | Meaning |
| --- | --- |
| `width`, `height` | Board dimensions; positive integers with `width * height <= 10000` |
| `zonesCount` | Positive integer count of contiguous zones, each at least 3 cells |
| `obstaclesCount` | Non-negative integer number of extra obstacles |
| `options` | Optional `GenerateMurdokuOptions` |

`GenerateMurdokuOptions` has one field:

| Option | Type | Default | Behavior |
| --- | --- | --- | --- |
| `random` | `() => number` | `Math.random` | Random source in `[0, 1)` used for generation |

```ts
import generateMurdoku, { createSeededRandom } from "murdokugen";

const options = { random: createSeededRandom(42) };
const first = generateMurdoku(6, 6, 6, 3, options);
const second = generateMurdoku(6, 6, 6, 3, {
  random: createSeededRandom(42),
});
// first and second are identical
```

### `createSeededRandom(seed)`

Returns a deterministic `() => number` source (mulberry32) producing values in `[0, 1)`. `seed` must be an integer (`TypeError` otherwise).

### `validateBoard(zoneMap, solutionMap, obstacleMap)`

Returns `string[]` describing every violated rule; an empty array means the board is valid. It never throws for malformed maps.

Checked rules: all three maps are non-empty rectangular arrays of the same shape; `width * height <= 10000`; zone ids are non-negative integers forming contiguous ids `0..max` with at least 3 edge-connected cells each; solution and obstacle values are `0` or `1`; there are exactly `min(width, height)` people, at most one per row and column, and every person cell is marked with an obstacle; each zone with at least 2 free solution cells keeps at least 2 cells free of extra obstacles, and zones with fewer than 2 free solution cells receive no extra obstacles.

### Errors

- `TypeError` in `generateMurdoku` when `width`, `height`, `zonesCount`, or `obstaclesCount` is not an integer, or when `obstaclesCount` is negative. Message examples: `"width and height must be integers"`, `"zonesCount must be an integer"`, `"obstaclesCount must be a non-negative integer"`.
- `RangeError` in `generateMurdoku` for non-positive dimensions, boards exceeding 10,000 cells, non-positive `zonesCount`, `zonesCount > width * height`, `zonesCount * 3 > width * height`, or `obstaclesCount` exceeding the allowed obstacle budget.
- `RangeError` from hint functions for empty, non-rectangular, or dimension-mismatched maps, or maps whose `width * height` exceeds 10,000 cells; `TypeError` for non-integer/negative zone ids or values other than `0`/`1` in solution/obstacle maps.
- `Error("could not generate rooms with the requested constraints")` if the injected `random` source returns invalid values during zone generation.
- `Error("could not generate solution with the requested constraints")` if the injected `random` source returns invalid values during person placement.
- `Error("could not place obstacles without breaking zone limits")` if the injected `random` source returns invalid values during obstacle placement.
- `Error("could not shuffle hints with the requested random values")` if the injected `random` source returns invalid values during the final hint shuffle.

Validation of scalar arguments is centralized in `generateMurdoku`; internal generators (`zoneGenerator`, `solutionGenerator`, `obstaclesGenerator`) are not part of the public API.

## Hints

`generateHints` produces language-agnostic, validated hints. `formatHint` renders a hint with English defaults or custom labels/templates.

```ts
import generateMurdoku, {
  Direction,
  HintType,
  formatHint,
  generateHints,
  type HintGeneratorPlugin,
} from "murdokugen";

const { zoneMap, solutionMap, obstacleMap } = generateMurdoku(6, 6, 6, 3);

const customHintPlugin: HintGeneratorPlugin = {
  id: "custom-zone-focus",
  generate: (context) => {
    const zoneId = 0;
    const personCount = context.personsByZone.get(zoneId)?.length ?? 0;

    return [
      {
        id: "custom-hint",
        type: HintType.ZoneCount,
        difficulty: "easy",
        payload: { zoneId, personCount },
      },
    ];
  },
};

const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
  hintCount: 8,
  plugins: [customHintPlugin],
  includeBuiltIns: true,
  deduplicate: false,
  strictMode: false,
});

for (const hint of hints) {
  const text = formatHint(hint, {
    personLabel: (personId) => `Person ${personId}`,
    zoneLabel: (zoneId) => `Zone ${zoneId}`,
    directionLabel: (direction) =>
      direction === Direction.North
        ? "north"
        : direction === Direction.South
          ? "south"
          : direction === Direction.East
            ? "east"
            : "west",
  });

  console.log(hint.id, text);
}
```

The plugin above returns a `ZoneCount` hint whose `personCount` matches the board, so it passes validation. Its non-empty hint `id` (`"custom-hint"`) is preserved; hints with an empty `id` receive `hint_<index>` based on their final returned position.

### Built-in hint types and difficulties

| `HintType` | Value | Built-in difficulty | Meaning |
| --- | --- | --- | --- |
| `SameZone` | `"same_zone"` | `"medium"` | Two people share a zone |
| `ZoneCount` | `"zone_count"` | `"easy"` | Number of people in a zone |
| `AdjacentObstacle` | `"adjacent_obstacle"` | `"medium"` | A person has obstacles in listed adjacent directions |
| `CardinalRelation` | `"cardinal_relation"` | `"hard"` | A person is in a cardinal or diagonal direction at a given distance from another person |

`HintDifficulty` is `"easy" | "medium" | "hard"`; `difficulty: "mixed"` (the default) applies no difficulty filter.

### `generateHints(zoneMap, solutionMap, obstacleMap, options?)`

Options (each default applies only when the option is `undefined`, so explicit `false`, `0`, or `[]` are respected):

| Option | Type | Default | Behavior |
| --- | --- | --- | --- |
| `hintCount` | `number` | unlimited | Maximum hints returned after shuffling; must be a non-negative integer |
| `allowedTypes` | `HintType[]` | all types | Keep only listed types; an empty array returns no hints |
| `difficulty` | `"easy" \| "medium" \| "hard" \| "mixed"` | `"mixed"` | Keep only hints with that difficulty; `"mixed"` keeps all |
| `includeBuiltIns` | `boolean` | `true` | Run the four built-in plugins |
| `plugins` | `HintGeneratorPlugin[]` | `[]` | Extra plugins, run after built-ins in order |
| `strictMode` | `boolean` | `false` | Invalid hints are dropped by default; `true` throws `Error("Invalid hint generated: <type>")` |
| `deduplicate` | `boolean` | `true` | Remove duplicate valid hints using a key that ignores `id` |
| `random` | `() => number` | `Math.random` | Random source for the final hint shuffle; throws on invalid random values (see Errors) |

Pipeline: resolve options, validate `hintCount`, build context from maps, run plugins (built-ins then custom), filter by `allowedTypes`, filter by `difficulty`, validate, deduplicate, shuffle, slice to `hintCount`, and assign ids.

### Validation rules

- `ZoneCount`: `personCount` equals the actual number of people in `zoneId`.
- `SameZone`: both people exist and are distinct, are in `zoneId`, and share that zone.
- `AdjacentObstacle`: the person exists, `directions` is non-empty with no duplicates and only own `Direction` values, every listed direction points inside the board to a cell with `obstacleMap === 1`, and `obstaclePositions` exactly matches the listed adjacent obstacle cells (no duplicates, missing, or extra positions).
- `CardinalRelation`: both people exist, are distinct, and the reference person is in the given cardinal or diagonal direction at the given distance. The distance is the larger of the row and column differences.
- Unknown hint types are invalid: they are dropped by default and throw in `strictMode`.

### `formatHint(hint, context?)`

Default output examples:

- `SameZone`: `"Person 1 and Person 2 are in Zone 0"`
- `ZoneCount`: `"Zone 0 has 2 people"` (`"Zone 0 has 1 person"` when the count is 1)
- `AdjacentObstacle`: `"Person 1 is adjacent to an obstacle (north, east)"`
- `CardinalRelation`: `"Person 1 is south of Person 2"`

Formatter context:

- `personLabel?: (personId: number) => string` (default `Person ${id}`)
- `zoneLabel?: (zoneId: number) => string` (default `Zone ${id}`)
- `directionLabel?: (direction: Direction) => string` (defaults to lowercase English)
- `templates?: Partial<Record<HintType, (hint: Hint) => string>>` — a template for a hint type completely overrides the default sentence for that type. Only own template keys are read; inherited prototype properties are ignored.

`formatHint` returns plain text and does not HTML-escape labels, templates, or output. Escape the result before inserting it into HTML. It throws `TypeError` for unknown hint types.

### Plugin interface and types

```ts
import type {
  GenerateHintsOptions,
  GenerateMurdokuOptions,
  Hint,
  HintCoordinate,
  HintDifficulty,
  HintFormatterContext,
  HintGenerationContext,
  HintGeneratorPlugin,
  PersonPosition,
} from "murdokugen";
```

A plugin is `{ id: string; generate: (context: HintGenerationContext) => Hint[] }`.

`HintGenerationContext` contains `zoneMap`, `solutionMap`, `obstacleMap`, `persons` (`PersonPosition[]` with one-based `personId`, `row`, `col`, `zoneId`), `personsByZone` (`Map<number, number[]>`), and `obstaclePositions` (`HintCoordinate[]` for every cell whose `obstacleMap` value is `1`, including person cells).

`Hint` is a union of four hint shapes, all sharing `id`, `type`, `difficulty`, and optional `tags`; `type` selects the payload fields.

## TypeScript imports and module formats

```ts
// ESM / TypeScript
import generateMurdoku, { generateHints, formatHint, HintType } from "murdokugen";
import type { Hint, HintGeneratorPlugin } from "murdokugen";

// CommonJS
const { default: generateMurdoku, generateHints, formatHint, HintType } = require("murdokugen");
```

`package.json` exposes `types`, `import`, `require`, and `default` conditions, so TypeScript resolves declarations automatically for both module systems.

## Development

Development uses Bun 1.5.0 (see `packageManager` in `package.json`); the published package still targets Node.js >= 22.

```bash
bun install
bun run lint
bun run typecheck
bun test
bun run test:coverage
bun run build
```

`bun run typecheck:aot` and `bun run test:aot` are also available. See [CONTRIBUTING.md](CONTRIBUTING.md) for the full script list, coverage rules, commit conventions, and release process. Releases are automated by semantic-release, and the [GitHub Releases](https://github.com/Seyronh/MurdokuGen/releases) page is the changelog. Report security issues as described in [SECURITY.md](SECURITY.md).

## License

[AGPL-3.0](LICENSE)
