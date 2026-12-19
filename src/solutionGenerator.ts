function shuffle<T>(items: T[]): T[] {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j] as T;
    copy[j] = temp as T;
  }

  return copy;
}

function solutionGenerator(width: number, height: number): number[][] {
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw new TypeError("width and height must be integers");
  }

  if (width <= 0 || height <= 0) {
    throw new RangeError("width and height must be > 0");
  }

  const board = Array.from({ length: height }, () =>
    Array<number>(width).fill(0),
  );
  const rows = shuffle(Array.from({ length: height }, (_, index) => index));
  const cols = shuffle(Array.from({ length: width }, (_, index) => index));
  const persons = Math.min(width, height);

  for (let i = 0; i < persons; i++) {
    board[rows[i]!]![cols[i]!] = 1;
  }

  return board;
}

export default solutionGenerator;
