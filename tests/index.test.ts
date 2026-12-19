import { describe, expect, test } from "bun:test";
import generateMurdoku from "../src/index";

type Board = ReturnType<typeof generateMurdoku>;

function expectValidBoard(
  { zoneMap, solutionMap, obstacleMap }: Board,
  width: number,
  height: number,
  zonesCount: number,
  obstaclesCount: number,
): void {
  expect(zoneMap).toHaveLength(height);
  expect(solutionMap).toHaveLength(height);
  expect(obstacleMap).toHaveLength(height);

  const zoneSizes = new Map<number, number>();
  const rowPersons = Array<number>(height).fill(0);
  const colPersons = Array<number>(width).fill(0);
  const zoneInitialFree = new Map<number, number>();
  const zoneCurrentFree = new Map<number, number>();
  let placedObstacles = 0;

  for (let row = 0; row < height; row++) {
    expect(zoneMap[row]).toHaveLength(width);
    expect(solutionMap[row]).toHaveLength(width);
    expect(obstacleMap[row]).toHaveLength(width);

    for (let col = 0; col < width; col++) {
      const zone = zoneMap[row]![col]!;
      const solution = solutionMap[row]![col]!;
      const obstacle = obstacleMap[row]![col]!;

      expect(Number.isInteger(zone)).toBe(true);
      expect(zone).toBeGreaterThanOrEqual(0);
      expect(zone).toBeLessThan(zonesCount);
      expect(solution).toBeGreaterThanOrEqual(0);
      expect(solution).toBeLessThanOrEqual(1);
      expect(obstacle).toBeGreaterThanOrEqual(0);
      expect(obstacle).toBeLessThanOrEqual(1);

      zoneSizes.set(zone, (zoneSizes.get(zone) ?? 0) + 1);
      rowPersons[row] = (rowPersons[row] ?? 0) + solution;
      colPersons[col] = (colPersons[col] ?? 0) + solution;

      if (solution === 1) {
        expect(obstacle).toBe(1);
      } else {
        zoneInitialFree.set(zone, (zoneInitialFree.get(zone) ?? 0) + 1);
        if (obstacle === 1) {
          placedObstacles++;
        } else {
          zoneCurrentFree.set(zone, (zoneCurrentFree.get(zone) ?? 0) + 1);
        }
      }
    }
  }

  expect(placedObstacles).toBe(obstaclesCount);
  expect(rowPersons.reduce((sum, count) => sum + count, 0)).toBe(
    Math.min(width, height),
  );
  for (const count of rowPersons) expect(count).toBeLessThanOrEqual(1);
  for (const count of colPersons) expect(count).toBeLessThanOrEqual(1);

  for (let zone = 0; zone < zonesCount; zone++) {
    expect(zoneSizes.get(zone)).toBeGreaterThanOrEqual(3);

    const initialFree = zoneInitialFree.get(zone) ?? 0;
    const currentFree = zoneCurrentFree.get(zone) ?? 0;
    if (initialFree >= 2) {
      expect(currentFree).toBeGreaterThanOrEqual(2);
    } else {
      expect(currentFree).toBe(initialFree);
    }

    let start: [number, number] | undefined;
    for (let row = 0; row < height && !start; row++) {
      for (let col = 0; col < width; col++) {
        if (zoneMap[row]![col] === zone) {
          start = [row, col];
          break;
        }
      }
    }

    const visited = new Set<number>();
    const stack: Array<[number, number]> = [start!];
    visited.add(start![0] * width + start![1]);

    while (stack.length > 0) {
      const [row, col] = stack.pop()!;
      for (const [dRow, dCol] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nextRow = row + dRow;
        const nextCol = col + dCol;
        if (
          nextRow >= 0 &&
          nextRow < height &&
          nextCol >= 0 &&
          nextCol < width &&
          zoneMap[nextRow]![nextCol] === zone &&
          !visited.has(nextRow * width + nextCol)
        ) {
          visited.add(nextRow * width + nextCol);
          stack.push([nextRow, nextCol]);
        }
      }
    }

    expect(visited.size).toBe(zoneSizes.get(zone)!);
  }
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
      expectValidBoard(
        board,
        width,
        height,
        zonesCount,
        obstaclesCount,
      );
    }
  });

  test("validates inputs through the board generators", () => {
    expect(() => generateMurdoku(4.5, 4, 2, 0)).toThrow(TypeError);
    expect(() => generateMurdoku(4, 4, 2, 1.5)).toThrow(TypeError);
    expect(() => generateMurdoku(2, 2, 5, 0)).toThrow(RangeError);
  });
});
