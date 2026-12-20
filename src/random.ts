/** Deterministic PRNG (mulberry32) returning values in `[0, 1)`. */
export function createSeededRandom(seed: number): () => number {
  if (!Number.isInteger(seed)) {
    throw new TypeError("seed must be an integer");
  }

  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Samples an index in `[0, length)` or returns `undefined` for invalid random values. */
export function sampleIndex(
  length: number,
  random: () => number,
): number | undefined {
  const value = Math.floor(random() * length);
  return value >= 0 && value < length ? value : undefined;
}

/** Fisher-Yates shuffle in place; throws `errorMessage` when `random` yields an out-of-range index. */
export function shuffleInPlace<T>(
  items: T[],
  random: () => number,
  errorMessage: string,
): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = sampleIndex(i + 1, random);
    if (j === undefined) {
      throw new Error(errorMessage);
    }
    const temp = items[i];
    items[i] = items[j] as T;
    items[j] = temp as T;
  }
}
