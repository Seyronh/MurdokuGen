const MAX_CELLS = 10_000;
const RANDOM_ERROR = "could not generate rooms with the requested constraints";

function pickRandomIndex(length: number): number {
  const value = Math.floor(Math.random() * length);
  if (!(value >= 0 && value < length)) {
    throw new Error(RANDOM_ERROR);
  }
  return value;
}

function buildHamiltonianPath(width: number, height: number): number[] {
  const totalCells = width * height;
  const path: number[] = [];

  for (let y = 0; y < height; y++) {
    for (let offset = 0; offset < width; offset++) {
      const x = y % 2 === 0 ? offset : width - 1 - offset;
      path.push(y * width + x);
    }
  }

  // Backbite walk: move an endpoint to a random neighbor and reverse the displaced segment.
  const steps = totalCells * 6;
  for (let step = 0; step < steps; step++) {
    const atTail = pickRandomIndex(2) === 0;
    const endpoint = atTail ? path[totalCells - 1]! : path[0]!;
    const adjacent = atTail ? path[totalCells - 2] : path[1];
    const x = endpoint % width;
    const y = Math.floor(endpoint / width);
    const neighbors: number[] = [];

    if (x > 0) neighbors.push(endpoint - 1);
    if (x + 1 < width) neighbors.push(endpoint + 1);
    if (y > 0) neighbors.push(endpoint - width);
    if (y + 1 < height) neighbors.push(endpoint + width);

    const candidates = neighbors.filter((cell) => cell !== adjacent);
    if (candidates.length === 0) continue;

    const target = candidates[pickRandomIndex(candidates.length)]!;
    const index = path.indexOf(target);

    if (atTail) {
      let left = index + 1;
      let right = totalCells - 1;
      while (left < right) {
        const first = path[left]!;
        path[left] = path[right]!;
        path[right] = first;
        left++;
        right--;
      }
    } else {
      let left = 0;
      let right = index - 1;
      while (left < right) {
        const first = path[left]!;
        path[left] = path[right]!;
        path[right] = first;
        left++;
        right--;
      }
    }
  }

  return path;
}

function zoneGenerator(
  width: number,
  height: number,
  rooms: number,
  minRoomSize = 3,
): number[][] {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    !Number.isInteger(rooms) ||
    !Number.isInteger(minRoomSize)
  ) {
    throw new TypeError(
      "width, height, rooms and minRoomSize must be integers",
    );
  }

  if (width <= 0 || height <= 0 || rooms <= 0 || minRoomSize <= 0) {
    return [];
  }

  const totalCells = width * height;

  if (totalCells > MAX_CELLS) {
    throw new RangeError(`width * height cannot exceed ${MAX_CELLS} cells`);
  }

  if (rooms > totalCells) {
    throw new RangeError("rooms cannot be greater than width * height");
  }

  if (rooms * minRoomSize > totalCells) {
    throw new RangeError(
      "rooms * minimum room size cannot be greater than width * height",
    );
  }

  const path = buildHamiltonianPath(width, height);
  const map = Array.from({ length: height }, () => Array<number>(width).fill(-1));

  let position = 0;
  let remaining = totalCells;

  for (let room = 0; room < rooms; room++) {
    const roomsLeft = rooms - room - 1;
    const maxSize = remaining - roomsLeft * minRoomSize;
    const size =
      roomsLeft === 0
        ? remaining
        : minRoomSize + pickRandomIndex(maxSize - minRoomSize + 1);

    for (let i = 0; i < size; i++) {
      const cellIndex = path[position]!;
      map[Math.floor(cellIndex / width)]![cellIndex % width] = room;
      position++;
    }

    remaining -= size;
  }

  return map;
}

export default zoneGenerator;
