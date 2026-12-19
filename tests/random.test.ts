import { describe, expect, test } from "bun:test";
import { createSeededRandom } from "../src/index";
import { shuffleInPlace } from "../src/random";

describe("createSeededRandom", () => {
  test("produces the same sequence for the same seed", () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);

    expect([first(), first(), first()]).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099,
    ]);
    expect([
      second(),
      second(),
      second(),
    ]).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099,
    ]);
  });

  test("produces different sequences for different seeds", () => {
    expect(createSeededRandom(42)()).not.toBe(createSeededRandom(43)());
  });

  test("returns values in [0, 1)", () => {
    const random = createSeededRandom(123456);

    for (let i = 0; i < 1000; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  test("rejects non-integer seeds", () => {
    expect(() => createSeededRandom(1.5)).toThrow(TypeError);
    expect(() => createSeededRandom(Number.NaN)).toThrow(TypeError);
    expect(() => createSeededRandom(Number.POSITIVE_INFINITY)).toThrow(
      TypeError,
    );
  });
});

describe("shuffleInPlace", () => {
  test("throws with the given message on an invalid random value", () => {
    const items = [1, 2, 3];
    expect(() => shuffleInPlace(items, () => 1, "bad random")).toThrow(
      "bad random",
    );
  });

  test("permutes the array in place", () => {
    const items = [1, 2, 3, 4];
    shuffleInPlace(items, () => 0, "bad random");
    expect(items.slice().sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
    expect(items).toHaveLength(4);
  });
});
