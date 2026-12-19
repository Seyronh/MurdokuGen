import { sampleIndex } from "./random.js";

const PLACEMENT_ERROR =
  "could not place obstacles without breaking zone limits";

function shuffleInPlace<T>(items: T[], random: () => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = sampleIndex(i + 1, random);
    if (j === undefined) {
      throw new Error(PLACEMENT_ERROR);
    }

    const temp = items[i];
    items[i] = items[j] as T;
    items[j] = temp as T;
  }
}

function obstaclesGenerator(
  zoneMap: number[][],
  solutionMap: number[][],
  obstaclesCount: number,
  random: () => number = Math.random,
): number[][] {
  const obstacleMap = solutionMap.map((row) =>
    row.map((cell) => (cell === 0 ? 0 : 1)),
  );
  const freeCells: Array<{ row: number; col: number; zone: number }> = [];
  const zoneFreeCounts = new Map<number, number>();

  if (zoneMap.length !== solutionMap.length) {
    throw new RangeError("zoneMap and solutionMap must have the same height");
  }

  for (let row = 0; row < solutionMap.length; row++) {
    if (zoneMap[row]?.length !== solutionMap[row]!.length) {
      throw new RangeError(
        "zoneMap and solutionMap must have the same width in each row",
      );
    }

    for (let col = 0; col < solutionMap[row]!.length; col++) {
      if (solutionMap[row]![col] === 0) {
        const zone = zoneMap[row]![col]!;
        freeCells.push({ row, col, zone });
        zoneFreeCounts.set(zone, (zoneFreeCounts.get(zone) ?? 0) + 1);
      }
    }
  }

  const maxObstacles = Array.from(zoneFreeCounts.values()).reduce(
    (total, remainingFreeCells) => total + Math.max(0, remainingFreeCells - 2),
    0,
  );

  if (obstaclesCount > maxObstacles) {
    throw new RangeError(
      "obstaclesCount is too high to keep at least 2 free cells in each zone",
    );
  }

  shuffleInPlace(freeCells, random);

  let cursor = 0;
  for (let i = 0; i < obstaclesCount; i++) {
    while (zoneFreeCounts.get(freeCells[cursor]!.zone)! <= 2) {
      cursor++;
    }

    const cell = freeCells[cursor]!;
    cursor++;
    obstacleMap[cell.row]![cell.col] = 1;
    zoneFreeCounts.set(cell.zone, zoneFreeCounts.get(cell.zone)! - 1);
  }

  return obstacleMap;
}

export default obstaclesGenerator;
