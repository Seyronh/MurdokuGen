import { describe, expect, test } from "bun:test";
import {
  Direction,
  type GenerateHintsOptions,
  type Hint,
  type HintGenerationContext,
  type HintGeneratorPlugin,
  HintType,
} from "../src/hintTypes";
import { formatHint, generateHints } from "../src/hintsGenerator";

describe("generateHints", () => {
  const zoneMap = [
    [0, 0, 1, 1],
    [0, 2, 2, 1],
    [3, 3, 2, 1],
    [3, 3, 2, 2],
  ];

  const solutionMap = [
    [1, 0, 1, 0],
    [0, 1, 0, 0],
    [0, 0, 0, 1],
    [1, 0, 0, 0],
  ];

  const obstacleMap = [
    [1, 1, 1, 0],
    [0, 1, 0, 1],
    [0, 0, 0, 1],
    [1, 0, 0, 0],
  ];

  const zeros = (height: number, width: number): number[][] =>
    Array.from({ length: height }, () => Array<number>(width).fill(0));

  test("throws for non-rectangular maps", () => {
    expect(() =>
      generateHints(
        [[0, 0]],
        [
          [1, 0],
          [0, 1],
        ],
        [[1, 0]],
      ),
    ).toThrow(RangeError);
  });

  test("rejects maps above MAX_BOARD_CELLS", () => {
    expect(() =>
      generateHints(zeros(101, 101), zeros(101, 101), zeros(101, 101)),
    ).toThrow("width * height cannot exceed 10000 cells");
  });

  test("creates semantic hints for built-in generators", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      random: () => 0,
    });

    expect(hints.length).toBeGreaterThan(0);

    for (const hint of hints) {
      expect(hint.id.startsWith("hint_")).toBe(true);
      expect(Object.values(HintType)).toContain(hint.type);
    }
  });

  test("can express requested hint categories", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      random: () => 0,
    });

    expect(hints.some((hint) => hint.type === HintType.SameZone)).toBe(true);
    expect(hints.some((hint) => hint.type === HintType.ZoneCount)).toBe(true);
    expect(hints.some((hint) => hint.type === HintType.AdjacentObstacle)).toBe(
      true,
    );
    expect(hints.some((hint) => hint.type === HintType.CardinalRelation)).toBe(
      true,
    );
  });

  test("filters by hint type and amount", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      hintCount: 2,
      allowedTypes: [HintType.ZoneCount],
      random: () => 0,
    });

    expect(hints).toHaveLength(2);
    for (const hint of hints) {
      expect(hint.type).toBe(HintType.ZoneCount);
    }
  });

  test("supports custom plugins and strict mode validation", () => {
    const validPlugin: HintGeneratorPlugin = {
      id: "custom-valid",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: {
            zoneId: 0,
            personCount: 1,
          },
        },
      ],
    };

    const invalidPlugin: HintGeneratorPlugin = {
      id: "custom-invalid",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: {
            zoneId: 0,
            personCount: 99,
          },
        },
      ],
    };

    const relaxed = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [validPlugin, invalidPlugin],
      strictMode: false,
      random: () => 0,
    });

    expect(relaxed).toHaveLength(1);
    expect(relaxed[0]?.payload).toEqual({ zoneId: 0, personCount: 1 });

    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        includeBuiltIns: false,
        plugins: [invalidPlugin],
        strictMode: true,
      }),
    ).toThrow("Invalid hint generated");
  });

  test("rejects directions inherited from a polluted prototype", () => {
    const directionKey = "murdoku_polluted_direction";
    Object.defineProperty(Object.prototype, directionKey, {
      value: [0, 1],
      configurable: true,
    });

    try {
      const spoofPlugin: HintGeneratorPlugin = {
        id: "spoofed",
        generate: (_context: HintGenerationContext): Hint[] => [
          {
            id: "",
            type: HintType.AdjacentObstacle,
            difficulty: "easy",
            payload: {
              personId: 1,
              directions: [directionKey] as unknown as Direction[],
              obstaclePositions: [{ row: 0, col: 1 }],
            },
          },
        ],
      };

      const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
        includeBuiltIns: false,
        plugins: [spoofPlugin],
        strictMode: false,
      });

      expect(hints).toHaveLength(0);
    } finally {
      Reflect.deleteProperty(Object.prototype, directionKey);
    }
  });

  test("formats hints with custom labels for i18n/theming", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      allowedTypes: [HintType.CardinalRelation],
      hintCount: 1,
      random: () => 0,
    });

    const hint = hints[0];
    expect(hint).toBeDefined();
    if (!hint || hint.type !== HintType.CardinalRelation) {
      return;
    }

    const text = formatHint(hint, {
      personLabel: (personId) => `Persona-${personId}`,
      zoneLabel: (zoneId) => `Sala-${zoneId}`,
      directionLabel: (direction) => {
        if (direction === Direction.North) return "norte";
        if (direction === Direction.South) return "sur";
        if (direction === Direction.East) return "este";
        return "oeste";
      },
    });

    expect(text).toContain("Persona-");
    expect(
      ["norte", "sur", "este", "oeste"].some((dir) => text.includes(dir)),
    ).toBe(true);
  });

  // Input validation tests
  const invalidMapCases: Array<{
    name: string;
    maps: [number[][], number[][], number[][]];
    error: typeof RangeError | typeof TypeError;
  }> = [
    {
      name: "throws for empty zoneMap",
      maps: [[], [[1]], [[0]]],
      error: RangeError,
    },
    {
      name: "throws for zoneMap with empty rows",
      maps: [
        [[], []],
        [
          [1, 1],
          [1, 1],
        ],
        [
          [0, 0],
          [0, 0],
        ],
      ],
      error: RangeError,
    },
    {
      name: "throws for non-rectangular solutionMap",
      maps: [
        zeros(2, 2),
        [
          [1, 0, 0],
          [1, 0],
        ],
        zeros(2, 2),
      ],
      error: RangeError,
    },
    {
      name: "throws for non-rectangular obstacleMap",
      maps: [
        zeros(2, 2),
        [
          [1, 0],
          [1, 0],
        ],
        [[0, 0]],
      ],
      error: RangeError,
    },
    {
      name: "throws for non-rectangular zoneMap with a short row",
      maps: [
        [
          [0, 0],
          [0],
        ],
        [
          [1, 0],
          [0, 1],
        ],
        [
          [1, 0],
          [0, 1],
        ],
      ],
      error: RangeError,
    },
    {
      name: "throws for non-rectangular zoneMap with a long row",
      maps: [
        [
          [0, 0],
          [0, 0, 1],
        ],
        [
          [1, 0],
          [0, 1],
        ],
        [
          [1, 0],
          [0, 1],
        ],
      ],
      error: RangeError,
    },
    {
      name: "throws for negative zone IDs",
      maps: [
        [
          [0, -1],
          [0, 0],
        ],
        [
          [1, 0],
          [0, 0],
        ],
        zeros(2, 2),
      ],
      error: TypeError,
    },
    {
      name: "throws for non-integer zone IDs",
      maps: [
        [
          [0, 1.5],
          [0, 0],
        ],
        [
          [1, 0],
          [0, 0],
        ],
        zeros(2, 2),
      ],
      error: TypeError,
    },
    {
      name: "throws for invalid solutionMap values",
      maps: [
        zeros(2, 2),
        [
          [2, 0],
          [0, 0],
        ],
        zeros(2, 2),
      ],
      error: TypeError,
    },
    {
      name: "throws for negative solutionMap values",
      maps: [
        zeros(2, 2),
        [
          [-1, 0],
          [0, 0],
        ],
        zeros(2, 2),
      ],
      error: TypeError,
    },
    {
      name: "throws for invalid obstacleMap values",
      maps: [
        zeros(2, 2),
        [
          [1, 0],
          [0, 0],
        ],
        [
          [2, 0],
          [0, 0],
        ],
      ],
      error: TypeError,
    },
    {
      name: "throws for negative obstacleMap values",
      maps: [
        zeros(2, 2),
        [
          [1, 0],
          [0, 0],
        ],
        [
          [-1, 0],
          [0, 0],
        ],
      ],
      error: TypeError,
    },
  ];

  for (const { name, maps, error } of invalidMapCases) {
    test(name, () => {
      expect(() => generateHints(...maps)).toThrow(error);
    });
  }

  // Edge case tests
  test("generates hints with single person", () => {
    const hints = generateHints(
      [
        [0, 0],
        [0, 0],
      ],
      [
        [1, 0],
        [0, 0],
      ],
      [
        [0, 0],
        [0, 0],
      ],
    );
    expect(hints).toHaveLength(1);
    expect(hints[0]?.type).toBe(HintType.ZoneCount);
    if (hints[0]?.type === HintType.ZoneCount) {
      expect(hints[0].payload).toEqual({ zoneId: 0, personCount: 1 });
    }
  });

  test("generates adjacent obstacle hints for boundary persons", () => {
    const hints = generateHints(
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
      [
        [0, 1, 0],
        [1, 0, 1],
        [0, 1, 0],
      ],
      { allowedTypes: [HintType.AdjacentObstacle] },
    );
    expect(hints.length).toBeGreaterThan(0);
  });

  test("generates cardinal hints in all orthogonal and diagonal directions", () => {
    const cases = [
      {
        solution: [
          [1, 0],
          [1, 0],
        ],
        directions: [Direction.North, Direction.South],
        distance: 1,
      },
      {
        solution: [
          [1, 1],
          [0, 0],
        ],
        directions: [Direction.East, Direction.West],
        distance: 1,
      },
      {
        solution: [
          [1, 0],
          [0, 1],
        ],
        directions: [Direction.NorthWest, Direction.SouthEast],
        distance: 1,
      },
      {
        solution: [
          [0, 1],
          [1, 0],
        ],
        directions: [Direction.NorthEast, Direction.SouthWest],
        distance: 1,
      },
    ] as const;

    for (const { solution, directions, distance } of cases) {
      const hints = generateHints(
        [
          [0, 0],
          [0, 0],
        ],
        solution.map((row) => [...row]),
        [
          [0, 0],
          [0, 0],
        ],
        {
          allowedTypes: [HintType.CardinalRelation],
          deduplicate: false,
        },
      );

      expect(hints).toHaveLength(2);
      for (const hint of hints) {
        expect(hint.type).toBe(HintType.CardinalRelation);
        if (hint.type === HintType.CardinalRelation) {
          expect(directions).toContain(hint.payload.direction);
          expect(hint.payload.distance).toBe(distance);
        }
      }
    }
  });

  test("uses the larger axis difference as diagonal distance", () => {
    const hints = generateHints(
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      [
        [1, 0, 0],
        [0, 0, 0],
        [0, 0, 1],
      ],
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      { allowedTypes: [HintType.CardinalRelation] },
    );

    for (const hint of hints) {
      expect(hint.type).toBe(HintType.CardinalRelation);
      if (hint.type === HintType.CardinalRelation) {
        expect(hint.payload.direction).toBe(Direction.NorthWest);
        expect(hint.payload.distance).toBe(2);
      }
    }
    expect(hints).toHaveLength(1);
  });

  test("deduplicates mirrored cardinal relations", () => {
    const hints = generateHints(
      [
        [0, 0],
        [0, 0],
      ],
      [
        [1, 0],
        [1, 0],
      ],
      [
        [0, 0],
        [0, 0],
      ],
      { allowedTypes: [HintType.CardinalRelation] },
    );

    expect(hints).toHaveLength(1);
  });

  // formatHint tests for all directions
  test("formats cardinal hints in all directions", () => {
    const cases = [
      [Direction.North, "north"],
      [Direction.South, "south"],
      [Direction.East, "east"],
      [Direction.West, "west"],
      [Direction.NorthEast, "northeast"],
      [Direction.NorthWest, "northwest"],
      [Direction.SouthEast, "southeast"],
      [Direction.SouthWest, "southwest"],
    ] as const;

    for (const [direction, label] of cases) {
      const text = formatHint({
        id: "hint_1",
        type: HintType.CardinalRelation,
        difficulty: "hard",
        payload: { personId: 1, referencePersonId: 2, direction, distance: 1 },
      });
      expect(text).toContain(label);
    }
  });

  test("formats all hint types correctly", () => {
    const sameZone = formatHint(
      {
        id: "hint_1",
        type: HintType.SameZone,
        difficulty: "medium",
        payload: { personIds: [1, 2], zoneId: 0 },
      },
      {},
    );
    expect(sameZone).toContain("Person 1");
    expect(sameZone).toContain("Person 2");
    expect(sameZone).toContain("Zone 0");

    const zoneCount = formatHint(
      {
        id: "hint_2",
        type: HintType.ZoneCount,
        difficulty: "easy",
        payload: { zoneId: 0, personCount: 3 },
      },
      {},
    );
    expect(zoneCount).toContain("Zone 0");
    expect(zoneCount).toContain("3 people");

    const adjacent = formatHint(
      {
        id: "hint_3",
        type: HintType.AdjacentObstacle,
        difficulty: "hard",
        payload: {
          personId: 1,
          directions: [Direction.North, Direction.East],
          obstaclePositions: [
            { row: 0, col: 1 },
            { row: 1, col: 2 },
          ],
        },
      },
      {},
    );
    expect(adjacent).toContain("Person 1");
    expect(adjacent).toContain("obstacle");
  });

  test("formats ZoneCount with singular person", () => {
    const text = formatHint({
      id: "hint_1",
      type: HintType.ZoneCount,
      difficulty: "easy",
      payload: { zoneId: 0, personCount: 1 },
    });
    expect(text).toBe("Zone 0 has 1 person");
  });

  test("uses custom template when provided", () => {
    const hint: Hint = {
      id: "hint_1",
      type: HintType.SameZone,
      difficulty: "medium",
      payload: { personIds: [1, 2], zoneId: 0 },
    };
    const text = formatHint(hint, {
      templates: {
        [HintType.SameZone]: () => "Custom template",
      },
    });
    expect(text).toBe("Custom template");
  });

  test("ignores templates inherited from a prototype", () => {
    const hint: Hint = {
      id: "hint_1",
      type: HintType.SameZone,
      difficulty: "medium",
      payload: { personIds: [1, 2], zoneId: 0 },
    };
    const templates = Object.create({
      [HintType.SameZone]: () => "Inherited template",
    }) as Partial<Record<HintType, (hint: Hint) => string>>;

    expect(formatHint(hint, { templates })).toBe(
      "Person 1 and Person 2 are in Zone 0",
    );
  });

  test("rejects hints with unknown types", () => {
    const unknownHint = {
      id: "",
      type: "unknown",
      difficulty: "hard",
      payload: {
        personId: 1,
        referencePersonId: 2,
        direction: Direction.West,
        distance: 2,
      },
    } as unknown as Hint;

    const plugin: HintGeneratorPlugin = {
      id: "unknown-type",
      generate: () => [unknownHint],
    };

    const relaxed = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [plugin],
      strictMode: false,
    });
    expect(relaxed).toEqual([]);

    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        includeBuiltIns: false,
        plugins: [plugin],
        strictMode: true,
      }),
    ).toThrow("Invalid hint generated: unknown");

    expect(() => formatHint(unknownHint)).toThrow(
      "Unknown hint type: unknown",
    );
  });

  // Options and filtering tests
  test("handles hintCount of 0", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      hintCount: 0,
      random: () => 0,
    });
    expect(hints).toHaveLength(0);
  });

  test("handles hintCount larger than available", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      hintCount: 1000,
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
    expect(hints.length).toBeLessThanOrEqual(30);
  });

  test("respects deduplication flag", () => {
    const dedup = generateHints(zoneMap, solutionMap, obstacleMap, {
      deduplicate: true,
      random: () => 0,
    });
    const noDedup = generateHints(zoneMap, solutionMap, obstacleMap, {
      deduplicate: false,
      random: () => 0,
    });
    expect(dedup.length).toBeGreaterThan(0);
    expect(noDedup.length).toBeGreaterThan(0);
  });

  test("filters by difficulty level", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      difficulty: "easy",
      random: () => 0,
    });
    for (const hint of hints) {
      expect(hint.difficulty).toBe("easy");
    }
  });

  test("generates mixed difficulty hints", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      difficulty: "mixed",
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  // Zone-specific tests
  test("generates SameZone hints for multiple persons", () => {
    const testZoneMap = [
      [0, 0],
      [0, 0],
    ];
    const testSolutionMap = [
      [1, 1],
      [1, 1],
    ];
    const testObstacleMap = [
      [0, 0],
      [0, 0],
    ];
    const hints = generateHints(testZoneMap, testSolutionMap, testObstacleMap, {
      allowedTypes: [HintType.SameZone],
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  test("handles zones with no persons", () => {
    const testZoneMap = [
      [0, 1],
      [0, 1],
    ];
    const testSolutionMap = [
      [1, 0],
      [0, 1],
    ];
    const testObstacleMap = [
      [0, 0],
      [0, 0],
    ];
    const hints = generateHints(testZoneMap, testSolutionMap, testObstacleMap, {
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  test("handles maps with many zones", () => {
    const testZoneMap = [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [8, 9, 10, 11],
      [12, 13, 14, 15],
    ];
    const testSolutionMap = [
      [1, 0, 1, 0],
      [0, 1, 0, 1],
      [1, 0, 1, 0],
      [0, 1, 0, 1],
    ];
    const testObstacleMap = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const hints = generateHints(testZoneMap, testSolutionMap, testObstacleMap, {
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  // Plugin tests
  test("strictMode validation with valid plugins", () => {
    const customPlugin: HintGeneratorPlugin = {
      id: "test-plugin",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: { zoneId: 0, personCount: 1 },
        },
      ],
    };
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [customPlugin],
      strictMode: true,
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  test("handles plugin with missing id", () => {
    const invalidPlugin = {
      generate: (_context: HintGenerationContext): Hint[] => [],
    };
    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        includeBuiltIns: false,
        // @ts-expect-error plugin id is required by the type but tolerated at runtime
        plugins: [invalidPlugin],
        random: () => 0,
      }),
    ).not.toThrow();
  });

  // Very small map tests
  test("generates hints for 1x1 map with person", () => {
    const hints = generateHints([[0]], [[1]], [[0]]);
    expect(hints.length).toBeGreaterThanOrEqual(1);
  });

  test("handles 1x1 map with only obstacles", () => {
    const hints = generateHints([[0]], [[0]], [[1]]);
    expect(hints).toHaveLength(1);
    expect(hints[0]?.type).toBe(HintType.ZoneCount);
    if (hints[0]?.type === HintType.ZoneCount) {
      expect(hints[0].payload).toEqual({ zoneId: 0, personCount: 0 });
    }
  });

  test("rejects self-referential hints in strict mode", () => {
    const selfHints: Hint[] = [
      {
        id: "",
        type: HintType.SameZone,
        difficulty: "medium",
        payload: { personIds: [1, 1], zoneId: 0 },
      },
      {
        id: "",
        type: HintType.CardinalRelation,
        difficulty: "hard",
        payload: {
          personId: 1,
          referencePersonId: 1,
          direction: Direction.North,
          distance: 0,
        },
      },
    ];
    const plugin: HintGeneratorPlugin = {
      id: "self-referential",
      generate: () => selfHints,
    };

    const relaxed = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [plugin],
      random: () => 0,
    });
    expect(relaxed).toEqual([]);

    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        includeBuiltIns: false,
        plugins: [plugin],
        strictMode: true,
      }),
    ).toThrow("Invalid hint generated");
  });

  // Complex scenarios
  test("person with adjacent obstacles on all sides", () => {
    const testZoneMap = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const testSolutionMap = [
      [0, 1, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const testObstacleMap = [
      [1, 1, 1],
      [1, 0, 1],
      [1, 1, 1],
    ];
    const hints = generateHints(testZoneMap, testSolutionMap, testObstacleMap, {
      allowedTypes: [HintType.AdjacentObstacle],
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  test("handles map with all obstacles and one person", () => {
    const testZoneMap = [
      [0, 0],
      [0, 0],
    ];
    const testSolutionMap = [
      [1, 0],
      [0, 0],
    ];
    const testObstacleMap = [
      [0, 1],
      [1, 1],
    ];
    const hints = generateHints(testZoneMap, testSolutionMap, testObstacleMap, {
      random: () => 0,
    });
    expect(hints.length).toBeGreaterThan(0);
  });

  // Test invalid hintCount to cover error handling
  test("throws for invalid hintCount", () => {
    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        hintCount: -1,
        random: () => 0,
      }),
    ).toThrow(TypeError);
  });

  test("throws for non-integer hintCount", () => {
    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        hintCount: 1.5,
        random: () => 0,
      }),
    ).toThrow(TypeError);
  });

  // Test actual deduplication behavior with duplicate hints
  const duplicateZoneCountPlugin: HintGeneratorPlugin = {
    id: "dedup-test",
    generate: (_context: HintGenerationContext): Hint[] => [
      {
        id: "",
        type: HintType.ZoneCount,
        difficulty: "easy",
        payload: { zoneId: 0, personCount: 1 },
      },
      {
        id: "",
        type: HintType.ZoneCount,
        difficulty: "easy",
        payload: { zoneId: 0, personCount: 1 },
      },
    ],
  };

  test("deduplicates duplicate zone count hints", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [duplicateZoneCountPlugin],
      deduplicate: true,
      random: () => 0,
    });

    expect(hints.length).toBe(1);
  });

  test("does not deduplicate when disabled", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [duplicateZoneCountPlugin],
      deduplicate: false,
      random: () => 0,
    });

    expect(hints.length).toBe(2);
  });

  // Test formatHint with custom context functions
  test("formats hints with custom context functions", () => {
    const hint: Hint = {
      id: "hint_1",
      type: HintType.ZoneCount,
      difficulty: "easy",
      payload: { zoneId: 0, personCount: 5 },
    };

    const text = formatHint(hint, {
      personLabel: (id) => `P${id}`,
      zoneLabel: (id) => `Z${id}`,
      directionLabel: (dir) => dir.toUpperCase(),
    });

    expect(text).toContain("Z0");
    expect(text).toContain("5 people");
  });

  // Test shuffleInPlace with actual randomness
  test("handles shuffling with custom random function", () => {
    let callCount = 0;
    const customRandom = () => {
      callCount++;
      // Return values that trigger shuffling
      return (callCount % 10) / 10;
    };

    const hints1 = generateHints(zoneMap, solutionMap, obstacleMap, {
      random: customRandom,
      hintCount: 5,
    });

    const hints2 = generateHints(zoneMap, solutionMap, obstacleMap, {
      random: () => 0,
      hintCount: 5,
    });

    // Both should return 5 hints
    expect(hints1.length).toBe(5);
    expect(hints2.length).toBe(5);
  });

  // Test adjacent obstacle for specific directions
  test("detects adjacent obstacles in north direction", () => {
    const testZoneMap = [
      [0, 0],
      [0, 0],
    ];
    const testSolutionMap = [
      [0, 1],
      [0, 0],
    ];
    const testObstacleMap = [
      [1, 0],
      [0, 0],
    ];
    const hints = generateHints(testZoneMap, testSolutionMap, testObstacleMap, {
      allowedTypes: [HintType.AdjacentObstacle],
      random: () => 0,
    });
    for (const hint of hints) {
      if (hint.type === HintType.AdjacentObstacle) {
        expect(hint.payload.directions.length).toBeGreaterThan(0);
      }
    }
  });

  // Test combination of options
  test("combines multiple filtering options correctly", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      allowedTypes: [HintType.ZoneCount],
      difficulty: "easy",
      hintCount: 3,
      deduplicate: true,
      random: () => 0,
    });

    expect(hints.length).toBeLessThanOrEqual(3);
    for (const hint of hints) {
      expect(hint.type).toBe(HintType.ZoneCount);
      expect(hint.difficulty).toBe("easy");
    }
  });

  // Test with plugin that generates invalid cardinal relation hints
  // This forces validateHint to check for non-existent persons
  test("rejects cardinal hints with invalid persons in strictMode", () => {
    const invalidPlugin: HintGeneratorPlugin = {
      id: "invalid-cardinal",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.CardinalRelation,
          difficulty: "hard",
          payload: {
            personId: 999,
            referencePersonId: 1000,
            direction: Direction.North,
            distance: 1,
          },
        },
      ],
    };

    const relaxed = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [invalidPlugin],
      strictMode: false,
      random: () => 0,
    });

    expect(relaxed.length).toBe(0);
  });

  test("throws for invalid cardinal hints in strictMode", () => {
    const invalidPlugin: HintGeneratorPlugin = {
      id: "invalid-cardinal",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.CardinalRelation,
          difficulty: "hard",
          payload: {
            personId: 999,
            referencePersonId: 1000,
            direction: Direction.North,
            distance: 1,
          },
        },
      ],
    };

    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        includeBuiltIns: false,
        plugins: [invalidPlugin],
        strictMode: true,
        random: () => 0,
      }),
    ).toThrow("Invalid hint generated");
  });

  // Test with plugin that generates invalid SameZone hints
  test("rejects SameZone hints with invalid persons", () => {
    const invalidPlugin: HintGeneratorPlugin = {
      id: "invalid-samezone",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.SameZone,
          difficulty: "medium",
          payload: {
            personIds: [999, 1000],
            zoneId: 0,
          },
        },
      ],
    };

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [invalidPlugin],
      strictMode: false,
      random: () => 0,
    });

    expect(hints.length).toBe(0);
  });

  test("accepts AdjacentObstacle hints with exact obstacle payloads", () => {
    const payload = {
      personId: 1,
      directions: [Direction.East],
      obstaclePositions: [{ row: 0, col: 1 }],
    };
    const diagonalPayload = {
      personId: 2,
      directions: [Direction.SouthWest],
      obstaclePositions: [{ row: 1, col: 1 }],
    };
    const plugin: HintGeneratorPlugin = {
      id: "valid-adjacent",
      generate: () => [
        {
          id: "",
          type: HintType.AdjacentObstacle,
          difficulty: "medium",
          payload,
        },
        {
          id: "",
          type: HintType.AdjacentObstacle,
          difficulty: "medium",
          payload: diagonalPayload,
        },
      ],
    };

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [plugin],
      random: () => 0,
    });

    expect(hints).toHaveLength(2);
  });

  test("rejects AdjacentObstacle hints with mismatched obstacle payloads", () => {
    const invalidPayloads = [
      {
        personId: 1,
        directions: [Direction.East],
        obstaclePositions: [{ row: 0, col: 3 }],
      },
      {
        personId: 1,
        directions: [Direction.East],
        obstaclePositions: [
          { row: 0, col: 1 },
          { row: 0, col: 2 },
        ],
      },
      {
        personId: 1,
        directions: [Direction.East],
        obstaclePositions: [
          { row: 0, col: 1 },
          { row: 0, col: 1 },
        ],
      },
      {
        personId: 1,
        directions: [Direction.South],
        obstaclePositions: [{ row: 1, col: 0 }],
      },
      {
        personId: 1,
        directions: [Direction.East, Direction.East],
        obstaclePositions: [{ row: 0, col: 1 }],
      },
      {
        personId: 1,
        directions: [Direction.North],
        obstaclePositions: [{ row: -1, col: 0 }],
      },
      {
        personId: 1,
        directions: ["up" as Direction],
        obstaclePositions: [],
      },
    ];

    for (const payload of invalidPayloads) {
      const plugin: HintGeneratorPlugin = {
        id: "invalid-adjacent",
        generate: () => [
          {
            id: "",
            type: HintType.AdjacentObstacle,
            difficulty: "medium",
            payload,
          },
        ],
      };

      expect(
        generateHints(zoneMap, solutionMap, obstacleMap, {
          includeBuiltIns: false,
          plugins: [plugin],
          strictMode: false,
          random: () => 0,
        }),
      ).toEqual([]);
      expect(() =>
        generateHints(zoneMap, solutionMap, obstacleMap, {
          includeBuiltIns: false,
          plugins: [plugin],
          strictMode: true,
        }),
      ).toThrow("Invalid hint generated: adjacent_obstacle");
    }
  });

  // Test with plugin that generates invalid AdjacentObstacle hints
  test("rejects AdjacentObstacle hints with invalid persons", () => {
    const invalidPlugin: HintGeneratorPlugin = {
      id: "invalid-obstacle",
      generate: (_context: HintGenerationContext): Hint[] => [
        {
          id: "",
          type: HintType.AdjacentObstacle,
          difficulty: "hard",
          payload: {
            personId: 999,
            directions: [Direction.North],
            obstaclePositions: [{ row: 0, col: 1 }],
          },
        },
      ],
    };

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [invalidPlugin],
      strictMode: false,
      random: () => 0,
    });

    expect(hints.length).toBe(0);
  });

  // Test edge case with empty obstacles in adjacent obstacle
  test("handles hint with empty obstacle directions", () => {
    const emptyObstaclePlugin: HintGeneratorPlugin = {
      id: "empty-obstacle",
      generate: (context: HintGenerationContext): Hint[] => {
        if (context.persons.length === 0) return [];
        return [
          {
            id: "",
            type: HintType.AdjacentObstacle,
            difficulty: "hard",
            payload: {
              personId: context.persons[0]!.personId,
              directions: [],
              obstaclePositions: [],
            },
          },
        ];
      },
    };

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [emptyObstaclePlugin],
      strictMode: false,
      random: () => 0,
    });

    expect(hints.length).toBe(0);
  });

  // Test shuffleInPlace with boundary random values
  test("shuffles with various random values", () => {
    let callIndex = 0;
    const sequentialRandom = () => {
      // Return values that will cause different shuffle behavior
      const values = [0, 0.5, 0.1, 0.9, 0.25, 0.75, 0, 0.5];
      return values[callIndex++ % values.length]!;
    };

    const hints1 = generateHints(zoneMap, solutionMap, obstacleMap, {
      random: sequentialRandom,
    });

    expect(hints1.length).toBeGreaterThan(0);
  });

  // Test with edge case random values
  test("handles extreme random values in shuffle", () => {
    let callIndex = 0;
    const extremeRandom = () => {
      callIndex++;
      // After every 3 calls, return values that might cause edge cases
      if (callIndex % 3 === 0) {
        return 0.9999999;
      }
      return 0.0001;
    };

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      random: extremeRandom,
    });

    expect(hints.length).toBeGreaterThan(0);
  });

  test("treats explicit undefined options as omitted", () => {
    const invalidPlugin: HintGeneratorPlugin = {
      id: "invalid",
      generate: () => [
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: { zoneId: 0, personCount: 99 },
        },
      ],
    };
    const duplicatePlugin: HintGeneratorPlugin = {
      id: "duplicate",
      generate: () => [
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: { zoneId: 0, personCount: 1 },
        },
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: { zoneId: 0, personCount: 1 },
        },
      ],
    };

    const options = {
      difficulty: undefined,
      includeBuiltIns: undefined,
      strictMode: undefined,
      deduplicate: undefined,
      hintCount: undefined,
      random: () => 0,
      plugins: [invalidPlugin, duplicatePlugin],
    } as unknown as GenerateHintsOptions;

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, options);

    expect(hints.some((hint) => hint.difficulty === "hard")).toBe(true);
    expect(hints.some((hint) => hint.difficulty === "easy")).toBe(true);
    expect(
      hints.some(
        (hint) =>
          hint.type === HintType.ZoneCount && hint.payload.personCount === 99,
      ),
    ).toBe(false);
    expect(
      hints.filter(
        (hint) =>
          hint.type === HintType.ZoneCount &&
          hint.payload.zoneId === 0 &&
          hint.payload.personCount === 1,
      ),
    ).toHaveLength(1);
  });

  test("returns no hints when allowedTypes is empty", () => {
    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      allowedTypes: [],
      random: () => 0,
    });

    expect(hints).toEqual([]);
  });

  test("preserves plugin hint ids and fills empty ids", () => {
    const idPlugin: HintGeneratorPlugin = {
      id: "ids",
      generate: () => [
        {
          id: "custom-id",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: { zoneId: 0, personCount: 1 },
        },
        {
          id: "",
          type: HintType.ZoneCount,
          difficulty: "easy",
          payload: { zoneId: 1, personCount: 2 },
        },
      ],
    };

    const hints = generateHints(zoneMap, solutionMap, obstacleMap, {
      includeBuiltIns: false,
      plugins: [idPlugin],
      random: () => 0,
    });

    const custom = hints.find(
      (hint) => hint.type === HintType.ZoneCount && hint.payload.zoneId === 0,
    );
    const generated = hints.find(
      (hint) => hint.type === HintType.ZoneCount && hint.payload.zoneId === 1,
    );

    expect(custom?.id).toBe("custom-id");
    expect(generated?.id).toMatch(/^hint_\d+$/);
  });

  test("throws for invalid random values when shuffling", () => {
    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        random: () => Number.NaN,
      }),
    ).toThrow("could not shuffle hints with the requested random values");
    expect(() =>
      generateHints(zoneMap, solutionMap, obstacleMap, {
        random: () => 1,
      }),
    ).toThrow("could not shuffle hints with the requested random values");
  });
});
