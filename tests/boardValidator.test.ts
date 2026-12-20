import { describe, expect, test } from "bun:test";
import generateMurdoku, { validateBoard } from "../src/index";

const zoneMap = [
  [0, 0, 2, 2],
  [0, 0, 2, 2],
  [1, 1, 3, 3],
  [1, 1, 3, 3],
];

const solutionMap = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];

const obstacleMap = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];

const clone = (map: number[][]): number[][] => map.map((row) => [...row]);

describe("validateBoard", () => {
  test("accepts a valid board and generated boards", () => {
    expect(validateBoard(zoneMap, solutionMap, obstacleMap)).toEqual([]);

    const board = generateMurdoku(6, 5, 4, 2);
    expect(
      validateBoard(board.zoneMap, board.solutionMap, board.obstacleMap),
    ).toEqual([]);
  });

  test("reports non-array and empty maps", () => {
    expect(
      validateBoard(
        null as unknown as number[][],
        solutionMap,
        obstacleMap,
      ),
    ).toEqual(["zoneMap, solutionMap and obstacleMap must be arrays"]);
    expect(validateBoard([], [], [])).toEqual([
      "zoneMap must be a non-empty rectangular map",
    ]);
  });

  test("reports non-rectangular or misaligned maps", () => {
    const irregularZoneMap = clone(zoneMap);
    irregularZoneMap[1]!.pop();
    expect(validateBoard(irregularZoneMap, solutionMap, obstacleMap)).toEqual([
      "zoneMap must be a non-empty rectangular map",
    ]);

    const irregularSolutionMap = clone(solutionMap);
    irregularSolutionMap[0]!.push(0);
    expect(validateBoard(zoneMap, irregularSolutionMap, obstacleMap)).toEqual([
      "solutionMap must have the same rectangular shape as zoneMap",
    ]);

    expect(validateBoard(zoneMap, solutionMap, obstacleMap.slice(1))).toEqual([
      "obstacleMap must have the same rectangular shape as zoneMap",
    ]);
  });

  test("reports boards over 10000 cells", () => {
    const emptyMap = Array.from({ length: 100 }, () =>
      Array<number>(101).fill(0),
    );
    expect(validateBoard(emptyMap, emptyMap, emptyMap)).toEqual([
      "width * height cannot exceed 10000 cells",
    ]);
  });

  test("reports invalid cell values", () => {
    const badZone = clone(zoneMap);
    badZone[0]![0] = -1;
    expect(validateBoard(badZone, solutionMap, obstacleMap)).toContain(
      "zoneMap[0][0] must be a non-negative integer",
    );

    const fractionalZone = clone(zoneMap);
    fractionalZone[0]![0] = 1.5;
    expect(validateBoard(fractionalZone, solutionMap, obstacleMap)).toContain(
      "zoneMap[0][0] must be a non-negative integer",
    );

    const badSolution = clone(solutionMap);
    badSolution[0]![0] = 2;
    expect(validateBoard(zoneMap, badSolution, obstacleMap)).toEqual([
      "solutionMap[0][0] must be 0 or 1",
    ]);

    const badObstacle = clone(obstacleMap);
    badObstacle[0]![0] = -1;
    expect(validateBoard(zoneMap, solutionMap, badObstacle)).toEqual([
      "obstacleMap[0][0] must be 0 or 1",
    ]);
  });

  test("reports missing zone ids", () => {
    const withGap = zoneMap.map((row) => row.map((id) => (id === 3 ? 4 : id)));
    expect(validateBoard(withGap, solutionMap, obstacleMap)).toContain(
      "zoneMap is missing zone id 3",
    );
  });

  test("rejects a zone id above the cell count without scanning every id", () => {
    const errors = validateBoard(
      [[100_000_000]],
      [[0]],
      [[1]],
    );
    expect(errors).toContain(
      "zoneMap contains zone id 100000000, which exceeds the board cell count (1)",
    );
  });

  test("reports zones smaller than 3 cells", () => {
    const smallZoneMap = [
      [0, 0, 1, 1],
      [1, 1, 1, 1],
      [1, 1, 1, 1],
      [1, 1, 1, 1],
    ];
    expect(validateBoard(smallZoneMap, solutionMap, obstacleMap)).toContain(
      "zone 0 must have at least 3 cells",
    );
  });

  test("reports disconnected zones", () => {
    const disconnected = clone(zoneMap);
    disconnected[0]![0] = 4;
    disconnected[1]![1] = 4;
    expect(validateBoard(disconnected, solutionMap, obstacleMap)).toContain(
      "zone 4 must be contiguous",
    );
  });

  test("reports wrong person count and duplicate rows or columns", () => {
    const missingPerson = clone(solutionMap);
    const missingObstacle = clone(obstacleMap);
    missingPerson[0]![0] = 0;
    missingObstacle[0]![0] = 0;
    expect(validateBoard(zoneMap, missingPerson, missingObstacle)).toContain(
      "board must have 4 people, found 3",
    );

    const duplicateRow = clone(solutionMap);
    const duplicateRowObstacles = clone(obstacleMap);
    duplicateRow[3]![3] = 0;
    duplicateRowObstacles[3]![3] = 0;
    duplicateRow[0]![3] = 1;
    duplicateRowObstacles[0]![3] = 1;
    expect(validateBoard(zoneMap, duplicateRow, duplicateRowObstacles)).toContain(
      "row 0 must have at most one person",
    );

    const duplicateColumn = clone(solutionMap);
    const duplicateColumnObstacles = clone(obstacleMap);
    duplicateColumn[1]![1] = 0;
    duplicateColumnObstacles[1]![1] = 0;
    duplicateColumn[1]![0] = 1;
    duplicateColumnObstacles[1]![0] = 1;
    expect(
      validateBoard(zoneMap, duplicateColumn, duplicateColumnObstacles),
    ).toContain("column 0 must have at most one person");
  });

  test("reports a person not marked as an obstacle", () => {
    const badObstacles = clone(obstacleMap);
    badObstacles[0]![0] = 0;
    expect(validateBoard(zoneMap, solutionMap, badObstacles)).toContain(
      "person at row 0, column 0 must be marked as an obstacle",
    );
  });

  test("reports zones that lose free cells", () => {
    const crowdedObstacles = clone(obstacleMap);
    crowdedObstacles[0]![1] = 1;
    expect(validateBoard(zoneMap, solutionMap, crowdedObstacles)).toContain(
      "zone 0 must keep at least 2 free cells",
    );

    const lowFreeZoneMap = [
      [0, 0, 1, 1],
      [1, 0, 1, 1],
      [1, 1, 1, 1],
      [1, 1, 1, 1],
    ];
    const extraObstacle = clone(obstacleMap);
    extraObstacle[0]![1] = 1;
    expect(validateBoard(lowFreeZoneMap, solutionMap, extraObstacle)).toContain(
      "zone 0 cannot receive obstacles with fewer than 2 free cells",
    );
  });
});
