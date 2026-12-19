/** Kind of a semantic hint. */
export enum HintType {
  /** Two people are in the same zone. */
  SameZone = "same_zone",
  /** Number of people in a zone. */
  ZoneCount = "zone_count",
  /** A person has obstacles in the listed adjacent cells. */
  AdjacentObstacle = "adjacent_obstacle",
  /** One person is on the same row or column as another. */
  CardinalRelation = "cardinal_relation",
}

/** Cardinal or diagonal direction used by directional hints. */
export enum Direction {
  North = "north",
  NorthEast = "northeast",
  East = "east",
  SouthEast = "southeast",
  South = "south",
  SouthWest = "southwest",
  West = "west",
  NorthWest = "northwest",
}

/** Difficulty tag of a hint. */
export type HintDifficulty = "easy" | "medium" | "hard";

/** Zero-based cell coordinate. */
export type HintCoordinate = {
  row: number;
  col: number;
};

/** Fields shared by every hint. */
type HintBase = {
  id: string;
  type: HintType;
  difficulty: HintDifficulty;
  tags?: string[];
};

type SameZoneHint = HintBase & {
  type: HintType.SameZone;
  payload: {
    personIds: [number, number];
    zoneId: number;
  };
};

type ZoneCountHint = HintBase & {
  type: HintType.ZoneCount;
  payload: {
    zoneId: number;
    personCount: number;
  };
};

type AdjacentObstacleHint = HintBase & {
  type: HintType.AdjacentObstacle;
  payload: {
    personId: number;
    obstaclePositions: HintCoordinate[];
    directions: Direction[];
  };
};

type CardinalRelationHint = HintBase & {
  type: HintType.CardinalRelation;
  payload: {
    personId: number;
    referencePersonId: number;
    direction: Direction;
    distance: number;
  };
};

export type Hint =
  | SameZoneHint
  | ZoneCountHint
  | AdjacentObstacleHint
  | CardinalRelationHint;

/** Person placement extracted from `solutionMap`. */
export type PersonPosition = {
  /** One-based id assigned in row-major order. */
  personId: number;
  row: number;
  col: number;
  zoneId: number;
};

/** Read-only board data passed to hint plugins. */
export type HintGenerationContext = {
  zoneMap: number[][];
  solutionMap: number[][];
  obstacleMap: number[][];
  persons: PersonPosition[];
  /** Person ids grouped by zone id. */
  personsByZone: Map<number, number[]>;
  /** All obstacle cells (`obstacleMap` value `1`). */
  obstaclePositions: HintCoordinate[];
};

/** Plugin that adds custom hints to `generateHints`. */
export type HintGeneratorPlugin = {
  id: string;
  generate: (context: HintGenerationContext) => Hint[];
};

/** Options accepted by `generateHints`; omitted options use the defaults. */
export type GenerateHintsOptions = {
  /** Maximum number of hints returned after shuffling. */
  hintCount?: number;
  /** Keep only these hint types. An empty array returns no hints. */
  allowedTypes?: HintType[];
  /** Required difficulty; `"mixed"` (default) keeps all difficulties. */
  difficulty?: HintDifficulty | "mixed";
  /** Include the built-in generators. Defaults to `true`. */
  includeBuiltIns?: boolean;
  /** Extra generators run after the built-in ones. */
  plugins?: HintGeneratorPlugin[];
  /** Throw on invalid hints instead of dropping them. Defaults to `false`. */
  strictMode?: boolean;
  /** Remove duplicate valid hints. Defaults to `true`. */
  deduplicate?: boolean;
  /** Random source in `[0, 1)` used for shuffling. Defaults to `Math.random`. */
  random?: () => number;
};

/** Labels and templates used by `formatHint`. */
export type HintFormatterContext = {
  personLabel?: (personId: number) => string;
  zoneLabel?: (zoneId: number) => string;
  directionLabel?: (direction: Direction) => string;
  /** Per-type template; when present it overrides the default sentence. */
  templates?: Partial<Record<HintType, (hint: Hint) => string>>;
};
