import { describe, expect, test, vi } from "vitest";
import zoneGenerator from "../src/zoneGenerator";

function expectValidZones(
  map: number[][],
  width: number,
  height: number,
  rooms: number,
  minRoomSize: number,
): void {
  expect(map).toHaveLength(height);

  const roomSizes = new Map<number, number>();

  for (let y = 0; y < height; y++) {
    expect(map[y]).toHaveLength(width);
    for (let x = 0; x < width; x++) {
      const room = map[y]![x]!;
      expect(Number.isInteger(room)).toBe(true);
      expect(room).toBeGreaterThanOrEqual(0);
      expect(room).toBeLessThan(rooms);
      roomSizes.set(room, (roomSizes.get(room) ?? 0) + 1);
    }
  }

  for (let room = 0; room < rooms; room++) {
    const size = roomSizes.get(room) ?? 0;
    expect(size).toBeGreaterThanOrEqual(minRoomSize);

    let start: [number, number] | undefined;
    for (let y = 0; y < height && !start; y++) {
      for (let x = 0; x < width; x++) {
        if (map[y]![x] === room) {
          start = [y, x];
          break;
        }
      }
    }

    const visited = new Set<number>();
    const stack: Array<[number, number]> = [start!];
    visited.add(start![0] * width + start![1]);

    while (stack.length > 0) {
      const [y, x] = stack.pop()!;
      for (const [dy, dx] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const ny = y + dy;
        const nx = x + dx;
        if (
          ny >= 0 &&
          ny < height &&
          nx >= 0 &&
          nx < width &&
          map[ny]![nx] === room &&
          !visited.has(ny * width + nx)
        ) {
          visited.add(ny * width + nx);
          stack.push([ny, nx]);
        }
      }
    }

    expect(visited.size).toBe(size);
  }
}

describe("zoneGenerator", () => {
  test("throws when arguments are not integers", () => {
    expect(() => zoneGenerator(4.2, 4, 3)).toThrow(TypeError);
    expect(() => zoneGenerator(4, 4, Number.NaN)).toThrow(TypeError);
  });

  test("returns an empty map when any numeric argument is <= 0", () => {
    expect(zoneGenerator(0, 4, 3)).toEqual([]);
    expect(zoneGenerator(4, -1, 3)).toEqual([]);
    expect(zoneGenerator(4, 4, 0)).toEqual([]);
    expect(zoneGenerator(4, 4, 2, 0)).toEqual([]);
  });

  test("throws when room constraints are impossible", () => {
    expect(() => zoneGenerator(2, 2, 5)).toThrow(RangeError);
    expect(() => zoneGenerator(3, 3, 4, 3)).toThrow(RangeError);
  });

  test("throws when the board exceeds the maximum number of cells", () => {
    expect(() => zoneGenerator(101, 100, 1)).toThrow(RangeError);
  });

  test("generates contiguous zones with valid room ids", () => {
    expectValidZones(zoneGenerator(6, 5, 4, 3), 6, 5, 4, 3);
    expectValidZones(zoneGenerator(4, 4, 1), 4, 4, 1, 3);
    expectValidZones(zoneGenerator(1, 1, 1, 1), 1, 1, 1, 1);
  });

  test("generates contiguous zones on dense feasible boards", () => {
    const cases = [
      [6, 6, 12],
      [10, 10, 30],
      [20, 20, 80],
      [20, 20, 100],
      [5, 5, 8],
      [6, 6, 4],
      [1, 15, 5],
      [15, 1, 5],
    ] as const;

    for (const [width, height, rooms] of cases) {
      for (let attempt = 0; attempt < 3; attempt++) {
        expectValidZones(
          zoneGenerator(width, height, rooms),
          width,
          height,
          rooms,
          3,
        );
      }
    }
  });

  test("handles deterministic random sources", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    expectValidZones(zoneGenerator(6, 6, 4), 6, 6, 4, 3);

    randomSpy.mockReturnValue(0.9);
    expectValidZones(zoneGenerator(6, 6, 4), 6, 6, 4, 3);

    randomSpy.mockRestore();
  });

  test("throws when random source is invalid", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(Number.NaN);

    expect(() => zoneGenerator(3, 3, 2, 2)).toThrow(
      "could not generate rooms with the requested constraints",
    );

    randomSpy.mockRestore();
  });

  test("throws when random source returns out-of-range indexes", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(1);

    expect(() => zoneGenerator(4, 4, 3, 2)).toThrow(
      "could not generate rooms with the requested constraints",
    );

    randomSpy.mockRestore();
  });
});
