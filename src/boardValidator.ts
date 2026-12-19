export const MAX_BOARD_CELLS = 10_000;
export const MIN_ZONE_SIZE = 3;

type Shape = { width: number; height: number };

function rectangularShape(map: number[][]): Shape | undefined {
  if (!Array.isArray(map) || map.length === 0) return undefined;

  const firstRow = map[0];
  if (!Array.isArray(firstRow) || firstRow.length === 0) return undefined;

  const width = firstRow.length;
  for (const row of map) {
    if (!Array.isArray(row) || row.length !== width) return undefined;
  }

  return { width, height: map.length };
}

/** Returns human-readable errors for a board; an empty array means it is valid. */
export function validateBoard(
  zoneMap: number[][],
  solutionMap: number[][],
  obstacleMap: number[][],
): string[] {
  if (
    !Array.isArray(zoneMap) ||
    !Array.isArray(solutionMap) ||
    !Array.isArray(obstacleMap)
  ) {
    return ["zoneMap, solutionMap and obstacleMap must be arrays"];
  }

  const shape = rectangularShape(zoneMap);
  if (!shape) return ["zoneMap must be a non-empty rectangular map"];

  const solutionShape = rectangularShape(solutionMap);
  if (
    !solutionShape ||
    solutionShape.width !== shape.width ||
    solutionShape.height !== shape.height
  ) {
    return ["solutionMap must have the same rectangular shape as zoneMap"];
  }

  const obstacleShape = rectangularShape(obstacleMap);
  if (
    !obstacleShape ||
    obstacleShape.width !== shape.width ||
    obstacleShape.height !== shape.height
  ) {
    return ["obstacleMap must have the same rectangular shape as zoneMap"];
  }

  const { width, height } = shape;
  if (width * height > MAX_BOARD_CELLS) {
    return [`width * height cannot exceed ${MAX_BOARD_CELLS} cells`];
  }

  const errors: string[] = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const zone = zoneMap[row]![col]!;
      const solution = solutionMap[row]![col]!;
      const obstacle = obstacleMap[row]![col]!;

      if (!Number.isInteger(zone) || zone < 0) {
        errors.push(`zoneMap[${row}][${col}] must be a non-negative integer`);
      }
      if (solution !== 0 && solution !== 1) {
        errors.push(`solutionMap[${row}][${col}] must be 0 or 1`);
      }
      if (obstacle !== 0 && obstacle !== 1) {
        errors.push(`obstacleMap[${row}][${col}] must be 0 or 1`);
      }
    }
  }

  if (errors.length > 0) return errors;

  const zoneCells = new Map<number, Array<[number, number]>>();
  const rowCounts = Array<number>(height).fill(0);
  const colCounts = Array<number>(width).fill(0);
  const zoneInitialFree = new Map<number, number>();
  const zoneCurrentFree = new Map<number, number>();
  let maxZone = -1;
  let persons = 0;

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const zone = zoneMap[row]![col]!;
      const solution = solutionMap[row]![col]!;
      const obstacle = obstacleMap[row]![col]!;

      let cells = zoneCells.get(zone);
      if (!cells) {
        cells = [];
        zoneCells.set(zone, cells);
      }
      cells.push([row, col]);
      if (zone > maxZone) maxZone = zone;

      if (solution === 1) {
        persons++;
        rowCounts[row] = (rowCounts[row] ?? 0) + 1;
        colCounts[col] = (colCounts[col] ?? 0) + 1;
        if (obstacle !== 1) {
          errors.push(
            `person at row ${row}, column ${col} must be marked as an obstacle`,
          );
        }
      } else {
        zoneInitialFree.set(zone, (zoneInitialFree.get(zone) ?? 0) + 1);
        if (obstacle !== 1) {
          zoneCurrentFree.set(zone, (zoneCurrentFree.get(zone) ?? 0) + 1);
        }
      }
    }
  }

  const expectedPersons = Math.min(width, height);
  if (persons !== expectedPersons) {
    errors.push(
      `board must have ${expectedPersons} people, found ${persons}`,
    );
  }

  for (let row = 0; row < height; row++) {
    if (rowCounts[row]! > 1) {
      errors.push(`row ${row} must have at most one person`);
    }
  }
  for (let col = 0; col < width; col++) {
    if (colCounts[col]! > 1) {
      errors.push(`column ${col} must have at most one person`);
    }
  }

  const cellCount = width * height;
  if (maxZone >= cellCount) {
    errors.push(
      `zoneMap contains zone id ${maxZone}, which exceeds the board cell count (${cellCount})`,
    );
  }

  const lastZoneId = Math.min(maxZone, cellCount - 1);
  for (let zone = 0; zone <= lastZoneId; zone++) {
    const cells = zoneCells.get(zone);
    if (!cells) {
      errors.push(`zoneMap is missing zone id ${zone}`);
      continue;
    }

    if (cells.length < MIN_ZONE_SIZE) {
      errors.push(`zone ${zone} must have at least ${MIN_ZONE_SIZE} cells`);
    }

    const visited = new Set<number>();
    const stack: Array<[number, number]> = [cells[0]!];
    visited.add(cells[0]![0] * width + cells[0]![1]);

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

    if (visited.size !== cells.length) {
      errors.push(`zone ${zone} must be contiguous`);
    }

    const initialFree = zoneInitialFree.get(zone) ?? 0;
    const currentFree = zoneCurrentFree.get(zone) ?? 0;
    if (initialFree >= 2) {
      if (currentFree < 2) {
        errors.push(`zone ${zone} must keep at least 2 free cells`);
      }
    } else if (currentFree !== initialFree) {
      errors.push(
        `zone ${zone} cannot receive obstacles with fewer than 2 free cells`,
      );
    }
  }

  return errors;
}
