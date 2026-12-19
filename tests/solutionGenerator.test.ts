import { describe, expect, spyOn, test } from "bun:test";
import solutionGenerator from "../src/solutionGenerator";

function expectValidSolution(
  board: number[][],
  width: number,
  height: number,
): void {
  expect(board).toHaveLength(height);

  let totalPersons = 0;
  const colPersons = Array<number>(width).fill(0);

  for (let row = 0; row < height; row++) {
    expect(board[row]).toHaveLength(width);
    let rowPersons = 0;

    for (let col = 0; col < width; col++) {
      const cell = board[row]![col]!;
      expect([0, 1]).toContain(cell);
      rowPersons += cell;
      colPersons[col] = (colPersons[col] ?? 0) + cell;
    }

    expect(rowPersons).toBeLessThanOrEqual(1);
    totalPersons += rowPersons;
  }

  expect(totalPersons).toBe(Math.min(width, height));
  for (const colPersonsCount of colPersons) {
    expect(colPersonsCount).toBeLessThanOrEqual(1);
  }
}

describe("solutionGenerator", () => {
  test("creates a board with one person per used row/col", () => {
    expectValidSolution(solutionGenerator(7, 5), 7, 5);
    expectValidSolution(solutionGenerator(5, 7), 5, 7);
    expectValidSolution(solutionGenerator(3, 3), 3, 3);
    expectValidSolution(solutionGenerator(1, 4), 1, 4);
    expectValidSolution(solutionGenerator(4, 1), 4, 1);
  });

  test("throws when the random source returns an out-of-range index", () => {
    expect(() => solutionGenerator(3, 3, () => 1)).toThrow(
      "could not generate solution with the requested constraints",
    );
  });

  test("stays valid with extreme random values", () => {
    const randomSpy = spyOn(Math, "random").mockReturnValue(0);
    expectValidSolution(solutionGenerator(3, 3), 3, 3);

    randomSpy.mockReturnValue(0.9999999);
    expectValidSolution(solutionGenerator(3, 3), 3, 3);

    randomSpy.mockRestore();
  });
});
