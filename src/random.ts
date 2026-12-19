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
