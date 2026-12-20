import { MAX_BOARD_CELLS } from "./boardValidator.js";
import {
  Direction,
  type GenerateHintsOptions,
  type Hint,
  type HintCoordinate,
  type HintFormatterContext,
  type HintGenerationContext,
  type HintGeneratorPlugin,
  HintType,
  type PersonPosition,
} from "./hintTypes.js";
import { shuffleInPlace } from "./random.js";

const KNOWN_HINT_TYPES = new Set<string>(Object.values(HintType));

function assertRectangularMap(
  map: number[][],
  expectedHeight: number,
  expectedWidth: number,
  label: string,
): void {
  if (map.length !== expectedHeight) {
    throw new RangeError(`${label} must have the same height as zoneMap`);
  }

  for (const row of map) {
    if (row.length !== expectedWidth) {
      throw new RangeError(`${label} must have the same width as zoneMap`);
    }
  }
}

function buildContext(
  zoneMap: number[][],
  solutionMap: number[][],
  obstacleMap: number[][],
): HintGenerationContext {
  if (zoneMap.length === 0 || zoneMap[0]?.length === 0) {
    throw new RangeError("maps must be non-empty");
  }

  const height = zoneMap.length;
  const width = zoneMap[0]!.length;

  if (height * width > MAX_BOARD_CELLS) {
    throw new RangeError(
      `width * height cannot exceed ${MAX_BOARD_CELLS} cells`,
    );
  }

  for (const row of zoneMap) {
    if (row.length !== width) {
      throw new RangeError("zoneMap must be rectangular");
    }
  }

  assertRectangularMap(solutionMap, height, width, "solutionMap");
  assertRectangularMap(obstacleMap, height, width, "obstacleMap");

  const persons: PersonPosition[] = [];
  const personsByZone = new Map<number, number[]>();
  const obstaclePositions: HintCoordinate[] = [];

  let personId = 1;

  for (let row = 0; row < height; row++) {
    const zoneRow = zoneMap[row]!;
    const solutionRow = solutionMap[row]!;
    const obstacleRow = obstacleMap[row]!;

    for (let col = 0; col < width; col++) {
      const zoneId = zoneRow[col]!;
      const solutionValue = solutionRow[col]!;
      const obstacleValue = obstacleRow[col]!;

      if (!Number.isInteger(zoneId) || zoneId < 0) {
        throw new TypeError(
          "zoneMap must contain non-negative integer zone ids",
        );
      }

      if (solutionValue !== 0 && solutionValue !== 1) {
        throw new TypeError("solutionMap must contain only 0 or 1 values");
      }

      if (obstacleValue !== 0 && obstacleValue !== 1) {
        throw new TypeError("obstacleMap must contain only 0 or 1 values");
      }

      if (solutionValue === 1) {
        const person: PersonPosition = { personId, row, col, zoneId };
        persons.push(person);
        let zonePersons = personsByZone.get(zoneId);
        if (!zonePersons) {
          zonePersons = [];
          personsByZone.set(zoneId, zonePersons);
        }
        zonePersons.push(personId);
        personId++;
      }

      if (obstacleValue === 1) {
        obstaclePositions.push({ row, col });
      }
    }
  }

  return {
    zoneMap,
    solutionMap,
    obstacleMap,
    persons,
    personsByZone,
    obstaclePositions,
  };
}

const DIRECTION_OFFSETS: Record<string, readonly [number, number]> = {
  [Direction.North]: [-1, 0],
  [Direction.NorthEast]: [-1, 1],
  [Direction.East]: [0, 1],
  [Direction.SouthEast]: [1, 1],
  [Direction.South]: [1, 0],
  [Direction.SouthWest]: [1, -1],
  [Direction.West]: [0, -1],
  [Direction.NorthWest]: [-1, -1],
};

function cardinalDirection(dRow: number, dCol: number): Direction | undefined {
  const vertical =
    dRow < 0 ? Direction.North : dRow > 0 ? Direction.South : undefined;
  const horizontal =
    dCol < 0 ? Direction.West : dCol > 0 ? Direction.East : undefined;

  if (vertical === undefined) return horizontal;
  if (horizontal === undefined) return vertical;

  if (vertical === Direction.North) {
    return horizontal === Direction.East
      ? Direction.NorthEast
      : Direction.NorthWest;
  }
  return horizontal === Direction.East
    ? Direction.SouthEast
    : Direction.SouthWest;
}

function makeDirectionalHint(
  subject: PersonPosition,
  reference: PersonPosition,
): Hint | undefined {
  const dRow = subject.row - reference.row;
  const dCol = subject.col - reference.col;
  const direction = cardinalDirection(dRow, dCol);

  if (!direction) {
    return undefined;
  }

  return {
    id: "",
    type: HintType.CardinalRelation,
    difficulty: "hard",
    payload: {
      personId: subject.personId,
      referencePersonId: reference.personId,
      direction,
      distance: Math.max(Math.abs(dRow), Math.abs(dCol)),
    },
  };
}

function invertDirection(direction: Direction): Direction {
  if (direction === Direction.North) return Direction.South;
  if (direction === Direction.South) return Direction.North;
  if (direction === Direction.East) return Direction.West;
  if (direction === Direction.West) return Direction.East;
  if (direction === Direction.NorthEast) return Direction.SouthWest;
  if (direction === Direction.SouthWest) return Direction.NorthEast;
  if (direction === Direction.NorthWest) return Direction.SouthEast;
  return Direction.NorthWest;
}

function dedupeHintKey(hint: Hint): string {
  if (hint.type === HintType.SameZone) {
    const ordered = [...hint.payload.personIds].sort((a, b) => a - b);
    return `${hint.type}:${hint.payload.zoneId}:${ordered.join(",")}`;
  }

  if (hint.type === HintType.ZoneCount) {
    return `${hint.type}:${hint.payload.zoneId}:${hint.payload.personCount}`;
  }

  if (hint.type === HintType.AdjacentObstacle) {
    const dirs = [...hint.payload.directions].sort().join(",");
    return `${hint.type}:${hint.payload.personId}:${dirs}`;
  }

  const personId = hint.payload.personId;
  const referencePersonId = hint.payload.referencePersonId;
  const isOrdered = personId < referencePersonId;
  const direction = isOrdered
    ? hint.payload.direction
    : invertDirection(hint.payload.direction);
  return `${hint.type}:${isOrdered ? personId : referencePersonId}:${
    isOrdered ? referencePersonId : personId
  }:${direction}:${hint.payload.distance}`;
}

function validateHint(
  context: HintGenerationContext,
  personsById: Map<number, PersonPosition>,
  hint: Hint,
): boolean {
  if (!KNOWN_HINT_TYPES.has(hint.type)) {
    return false;
  }

  if (hint.type === HintType.ZoneCount) {
    const count = context.personsByZone.get(hint.payload.zoneId)?.length ?? 0;
    return count === hint.payload.personCount;
  }

  if (hint.type === HintType.SameZone) {
    const personA = personsById.get(hint.payload.personIds[0]);
    const personB = personsById.get(hint.payload.personIds[1]);
    if (!personA || !personB || personA.personId === personB.personId) {
      return false;
    }
    return (
      personA.zoneId === personB.zoneId &&
      personA.zoneId === hint.payload.zoneId
    );
  }

  if (hint.type === HintType.AdjacentObstacle) {
    const person = personsById.get(hint.payload.personId);
    if (!person) return false;

    const { directions, obstaclePositions } = hint.payload;
    if (directions.length === 0) return false;
    if (new Set(directions).size !== directions.length) return false;

    const expectedPositions: HintCoordinate[] = [];
    for (const direction of directions) {
      if (
        !Object.prototype.hasOwnProperty.call(DIRECTION_OFFSETS, direction)
      ) {
        return false;
      }
      const offset = DIRECTION_OFFSETS[direction]!;

      const row = person.row + offset[0];
      const col = person.col + offset[1];
      if (context.obstacleMap[row]?.[col] !== 1) return false;
      expectedPositions.push({ row, col });
    }

    return (
      expectedPositions.length === obstaclePositions.length &&
      expectedPositions.every((position) =>
        obstaclePositions.some(
          (candidate) =>
            candidate.row === position.row && candidate.col === position.col,
        ),
      )
    );
  }

  const subject = personsById.get(hint.payload.personId);
  const reference = personsById.get(hint.payload.referencePersonId);

  if (!subject || !reference || subject.personId === reference.personId) {
    return false;
  }

  const dRow = subject.row - reference.row;
  const dCol = subject.col - reference.col;
  return (
    cardinalDirection(dRow, dCol) === hint.payload.direction &&
    Math.max(Math.abs(dRow), Math.abs(dCol)) === hint.payload.distance
  );
}

const sameZonePlugin: HintGeneratorPlugin = {
  id: "same-zone",
  generate: (context) => {
    const hints: Hint[] = [];

    for (const [zoneId, personIds] of context.personsByZone.entries()) {
      if (personIds.length < 2) continue;

      for (let i = 0; i < personIds.length; i++) {
        for (let j = i + 1; j < personIds.length; j++) {
          hints.push({
            id: "",
            type: HintType.SameZone,
            difficulty: "medium",
            payload: {
              personIds: [personIds[i]!, personIds[j]!],
              zoneId,
            },
          });
        }
      }
    }

    return hints;
  },
};

const zoneCountPlugin: HintGeneratorPlugin = {
  id: "zone-count",
  generate: (context) => {
    const zoneIds = new Set<number>();

    for (const row of context.zoneMap) {
      for (const zoneId of row) {
        zoneIds.add(zoneId);
      }
    }

    const hints: Hint[] = [];

    for (const zoneId of zoneIds) {
      hints.push({
        id: "",
        type: HintType.ZoneCount,
        difficulty: "easy",
        payload: {
          zoneId,
          personCount: context.personsByZone.get(zoneId)?.length ?? 0,
        },
      });
    }

    return hints;
  },
};

const adjacentObstaclePlugin: HintGeneratorPlugin = {
  id: "adjacent-obstacle",
  generate: (context) => {
    const hints: Hint[] = [];

    for (const person of context.persons) {
      const obstaclePositions: HintCoordinate[] = [];
      const directions: Direction[] = [];

      for (const obstacle of context.obstaclePositions) {
        if (obstacle.row === person.row - 1 && obstacle.col === person.col) {
          directions.push(Direction.North);
          obstaclePositions.push(obstacle);
        } else if (
          obstacle.row === person.row + 1 &&
          obstacle.col === person.col
        ) {
          directions.push(Direction.South);
          obstaclePositions.push(obstacle);
        } else if (
          obstacle.row === person.row &&
          obstacle.col === person.col + 1
        ) {
          directions.push(Direction.East);
          obstaclePositions.push(obstacle);
        } else if (
          obstacle.row === person.row &&
          obstacle.col === person.col - 1
        ) {
          directions.push(Direction.West);
          obstaclePositions.push(obstacle);
        }
      }

      if (directions.length === 0) {
        continue;
      }

      hints.push({
        id: "",
        type: HintType.AdjacentObstacle,
        difficulty: "medium",
        payload: {
          personId: person.personId,
          obstaclePositions,
          directions: Array.from(new Set(directions)),
        },
      });
    }

    return hints;
  },
};

const cardinalRelationPlugin: HintGeneratorPlugin = {
  id: "cardinal-relation",
  generate: (context) => {
    const hints: Hint[] = [];

    for (const subject of context.persons) {
      for (const reference of context.persons) {
        const hint = makeDirectionalHint(subject, reference);
        if (hint) {
          hints.push(hint);
        }
      }
    }

    return hints;
  },
};

const builtInPlugins: HintGeneratorPlugin[] = [
  sameZonePlugin,
  zoneCountPlugin,
  adjacentObstaclePlugin,
  cardinalRelationPlugin,
];

function withIds(hints: Hint[]): Hint[] {
  return hints.map((hint, index) => ({
    ...hint,
    id: hint.id || `hint_${index + 1}`,
  }));
}

/**
 * Generates validated, deduplicated and shuffled hints for a board.
 * Throws `RangeError` for non-rectangular/empty maps and maps above `MAX_BOARD_CELLS`,
 * `TypeError` for invalid cell values, and `Error` when `random` yields an
 * out-of-range index during the final shuffle.
 */
export function generateHints(
  zoneMap: number[][],
  solutionMap: number[][],
  obstacleMap: number[][],
  options: GenerateHintsOptions = {},
): Hint[] {
  const difficulty = options.difficulty ?? "mixed";
  const includeBuiltIns = options.includeBuiltIns ?? true;
  const strictMode = options.strictMode ?? false;
  const deduplicate = options.deduplicate ?? true;
  const random = options.random ?? Math.random;
  const { hintCount } = options;

  if (
    hintCount !== undefined &&
    (!Number.isInteger(hintCount) || hintCount < 0)
  ) {
    throw new TypeError("hintCount must be a non-negative integer");
  }

  const context = buildContext(zoneMap, solutionMap, obstacleMap);
  const personsById = new Map(
    context.persons.map((person) => [person.personId, person]),
  );

  const plugins: HintGeneratorPlugin[] = [
    ...(includeBuiltIns ? builtInPlugins : []),
    ...(options.plugins ?? []),
  ];

  let hints = plugins.flatMap((plugin) => plugin.generate(context));

  if (options.allowedTypes !== undefined) {
    const allowed = new Set(options.allowedTypes);
    hints = hints.filter((hint) => allowed.has(hint.type));
  }

  if (difficulty !== "mixed") {
    hints = hints.filter((hint) => hint.difficulty === difficulty);
  }

  const validatedHints: Hint[] = [];

  for (const hint of hints) {
    const isValid = validateHint(context, personsById, hint);

    if (!isValid) {
      if (strictMode) {
        throw new Error(`Invalid hint generated: ${hint.type}`);
      }
      continue;
    }

    validatedHints.push(hint);
  }

  if (deduplicate) {
    const seen = new Set<string>();
    hints = validatedHints.filter((hint) => {
      const key = dedupeHintKey(hint);
      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
  } else {
    hints = validatedHints;
  }

  shuffleInPlace(
    hints,
    random,
    "could not shuffle hints with the requested random values",
  );

  if (hintCount !== undefined) {
    hints = hints.slice(0, hintCount);
  }

  return withIds(hints);
}

function defaultDirectionLabel(direction: Direction): string {
  if (direction === Direction.North) return "north";
  if (direction === Direction.South) return "south";
  if (direction === Direction.East) return "east";
  if (direction === Direction.West) return "west";
  if (direction === Direction.NorthEast) return "northeast";
  if (direction === Direction.SouthEast) return "southeast";
  if (direction === Direction.SouthWest) return "southwest";
  return "northwest";
}

/**
 * Renders a hint as English plain text using optional custom labels or a per-type template.
 * The output is not HTML-escaped; escape it before inserting into HTML.
 * @throws TypeError when `hint.type` is not a known `HintType`.
 */
export function formatHint(
  hint: Hint,
  context: HintFormatterContext = {},
): string {
  if (!KNOWN_HINT_TYPES.has(hint.type)) {
    throw new TypeError(`Unknown hint type: ${hint.type}`);
  }

  const templates = context.templates;
  if (
    templates &&
    Object.prototype.hasOwnProperty.call(templates, hint.type)
  ) {
    const template = templates[hint.type];
    if (template) {
      return template(hint);
    }
  }

  const personLabel =
    context.personLabel ?? ((personId: number) => `Person ${personId}`);
  const zoneLabel = context.zoneLabel ?? ((zoneId: number) => `Zone ${zoneId}`);
  const directionLabel = context.directionLabel ?? defaultDirectionLabel;

  if (hint.type === HintType.SameZone) {
    const [personA, personB] = hint.payload.personIds;
    return `${personLabel(personA)} and ${personLabel(personB)} are in ${zoneLabel(
      hint.payload.zoneId,
    )}`;
  }

  if (hint.type === HintType.ZoneCount) {
    const noun = hint.payload.personCount === 1 ? "person" : "people";
    return `${zoneLabel(hint.payload.zoneId)} has ${hint.payload.personCount} ${noun}`;
  }

  if (hint.type === HintType.AdjacentObstacle) {
    const directions = hint.payload.directions.map(directionLabel).join(", ");
    return `${personLabel(hint.payload.personId)} is adjacent to an obstacle (${directions})`;
  }

  return `${personLabel(hint.payload.personId)} is ${directionLabel(
    hint.payload.direction,
  )} of ${personLabel(hint.payload.referencePersonId)}`;
}
