import { sampleIndex } from "./random.js";

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = sampleIndex(i + 1, random);
    if (j === undefined) {
      throw new Error(
        "could not generate solution with the requested constraints",
      );
    }
    const temp = copy[i];
    copy[i] = copy[j] as T;
    copy[j] = temp as T;
  }

  return copy;
}

function solutionGenerator(
  width: number,
  height: number,
  random: () => number = Math.random,
): number[][] {
  const board = Array.from({ length: height }, () =>
    Array<number>(width).fill(0),
  );
  const rows = shuffle(
    Array.from({ length: height }, (_, index) => index),
    random,
  );
  const cols = shuffle(
    Array.from({ length: width }, (_, index) => index),
    random,
  );
  const persons = Math.min(width, height);

  for (let i = 0; i < persons; i++) {
    board[rows[i]!]![cols[i]!] = 1;
  }

  return board;
}

export default solutionGenerator;
