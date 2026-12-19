import { shuffleInPlace } from "./random.js";

const SHUFFLE_ERROR =
  "could not generate solution with the requested constraints";

function solutionGenerator(
  width: number,
  height: number,
  random: () => number = Math.random,
): number[][] {
  const board = Array.from({ length: height }, () =>
    Array<number>(width).fill(0),
  );
  const rows = Array.from({ length: height }, (_, index) => index);
  const cols = Array.from({ length: width }, (_, index) => index);
  shuffleInPlace(rows, random, SHUFFLE_ERROR);
  shuffleInPlace(cols, random, SHUFFLE_ERROR);
  const persons = Math.min(width, height);

  for (let i = 0; i < persons; i++) {
    board[rows[i]!]![cols[i]!] = 1;
  }

  return board;
}

export default solutionGenerator;
