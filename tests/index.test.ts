import { describe, expect, test } from "bun:test";
import generateMurdoku, {
  createSeededRandom,
  generateHints,
  HintType,
  validateBoard,
} from "../src/index";

type Board = ReturnType<typeof generateMurdoku>;

function expectValidBoard(
  { zoneMap, solutionMap, obstacleMap }: Board,
  obstaclesCount: number,
): void {
  expect(validateBoard(zoneMap, solutionMap, obstacleMap)).toEqual([]);

  let placedObstacles = 0;
  for (let row = 0; row < solutionMap.length; row++) {
    for (let col = 0; col < solutionMap[row]!.length; col++) {
      if (solutionMap[row]![col] === 0 && obstacleMap[row]![col] === 1) {
        placedObstacles++;
      }
    }
  }

  expect(placedObstacles).toBe(obstaclesCount);
}

describe("generateMurdoku", () => {
  test("returns a full generation payload", () => {
    const width = 6;
    const height = 5;
    const zonesCount = 4;
    const obstaclesCount = 3;

    const result = generateMurdoku(width, height, zonesCount, obstaclesCount);

    expect(result.zoneMap).toHaveLength(height);
    expect(result.solutionMap).toHaveLength(height);
    expect(result.obstacleMap).toHaveLength(height);

    for (let row = 0; row < height; row++) {
      expect(result.zoneMap[row]).toHaveLength(width);
      expect(result.solutionMap[row]).toHaveLength(width);
      expect(result.obstacleMap[row]).toHaveLength(width);
    }
  });

  test("produces boards that satisfy the generation invariants", () => {
    const cases = [
      [6, 5, 4, 3],
      [6, 6, 12, 0],
      [10, 10, 30, 0],
      [8, 8, 8, 5],
    ] as const;

    for (const [width, height, zonesCount, obstaclesCount] of cases) {
      const board = generateMurdoku(
        width,
        height,
        zonesCount,
        obstaclesCount,
      );
      expectValidBoard(board, obstaclesCount);
    }
  });

  test("validates every argument upfront with a clear error", () => {
    expect(() => generateMurdoku(4.5, 4, 2, 0)).toThrow(
      "width and height must be integers",
    );
    expect(() => generateMurdoku(4, 4.5, 2, 0)).toThrow(
      "width and height must be integers",
    );
    expect(() => generateMurdoku(0, 5, 1, 0)).toThrow(
      "width and height must be > 0",
    );
    expect(() => generateMurdoku(5, 0, 1, 0)).toThrow(
      "width and height must be > 0",
    );
    expect(() => generateMurdoku(101, 100, 1, 0)).toThrow(
      "width * height cannot exceed 10000 cells",
    );
    expect(() => generateMurdoku(5, 5, 0, 0)).toThrow(
      "zonesCount must be > 0",
    );
    expect(() => generateMurdoku(5, 5, -1, 0)).toThrow(
      "zonesCount must be > 0",
    );
    expect(() => generateMurdoku(5, 5, 1.5, 0)).toThrow(
      "zonesCount must be an integer",
    );
    expect(() => generateMurdoku(2, 2, 5, 0)).toThrow(
      "zonesCount cannot be greater than width * height",
    );
    expect(() => generateMurdoku(5, 5, 9, 0)).toThrow(
      "zonesCount * minimum room size cannot be greater than width * height",
    );
    expect(() => generateMurdoku(5, 5, 1, 1.5)).toThrow(
      "obstaclesCount must be a non-negative integer",
    );
    expect(() => generateMurdoku(5, 5, 1, -1)).toThrow(
      "obstaclesCount must be a non-negative integer",
    );
    expect(() => generateMurdoku(5, 5, 1, Number.NaN)).toThrow(
      "obstaclesCount must be a non-negative integer",
    );
    expect(() => generateMurdoku(4, 4, 2, 100)).toThrow(
      "obstaclesCount is too high to keep at least 2 free cells in each zone",
    );
  });

  test("generates identical boards for the same seed", () => {
    const first = generateMurdoku(6, 5, 4, 3, {
      random: createSeededRandom(42),
    });
    const second = generateMurdoku(6, 5, 4, 3, {
      random: createSeededRandom(42),
    });

    expect(second).toEqual(first);
  });

  test("generates different boards for different seeds", () => {
    const first = generateMurdoku(6, 5, 4, 3, {
      random: createSeededRandom(42),
    });
    const second = generateMurdoku(6, 5, 4, 3, {
      random: createSeededRandom(43),
    });

    expect(second).not.toEqual(first);
  });

  test("throws when the random source returns invalid values", () => {
    expect(() =>
      generateMurdoku(6, 5, 4, 3, { random: () => 1 }),
    ).toThrow("could not generate rooms with the requested constraints");
  });

  test("generates hard cardinal hints for generated boards", () => {
    const board = generateMurdoku(2, 2, 1, 0);
    const hints = generateHints(
      board.zoneMap,
      board.solutionMap,
      board.obstacleMap,
      { allowedTypes: [HintType.CardinalRelation] },
    );
    expect(hints).toHaveLength(1);
    expect(hints[0]?.difficulty).toBe("hard");
  });
});
