import obstaclesGenerator from "./obstaclesGenerator.js";
import { MAX_BOARD_CELLS, MIN_ZONE_SIZE } from "./boardValidator.js";
import { formatHint, generateHints } from "./hintsGenerator.js";
import solutionGenerator from "./solutionGenerator.js";
import zoneGenerator from "./zoneGenerator.js";

/** Options accepted by `generateMurdoku`. */
export type GenerateMurdokuOptions = {
  /** Random source in `[0, 1)` used for generation. Defaults to `Math.random`. */
  random?: () => number;
};

/**
 * Generates a Murdoku board: contiguous zones, one person per used row/col,
 * and obstacles that keep free cells available in each zone.
 *
 * @param width Board width in cells; `width * height` must not exceed 10000.
 * @param height Board height in cells.
 * @param zonesCount Number of contiguous zones, each at least 3 cells.
 * @param obstaclesCount Non-negative integer number of extra obstacles.
 * @param options Optional random source.
 * @throws TypeError When any argument is not an integer.
 * @throws RangeError When dimensions are not positive or constraints are impossible.
 */
function generateMurdoku(
  width: number,
  height: number,
  zonesCount: number,
  obstaclesCount: number,
  options: GenerateMurdokuOptions = {},
): { zoneMap: number[][]; solutionMap: number[][]; obstacleMap: number[][] } {
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw new TypeError("width and height must be integers");
  }

  if (width <= 0 || height <= 0) {
    throw new RangeError("width and height must be > 0");
  }

  const totalCells = width * height;
  if (totalCells > MAX_BOARD_CELLS) {
    throw new RangeError(
      `width * height cannot exceed ${MAX_BOARD_CELLS} cells`,
    );
  }

  if (!Number.isInteger(zonesCount)) {
    throw new TypeError("zonesCount must be an integer");
  }

  if (zonesCount <= 0) {
    throw new RangeError("zonesCount must be > 0");
  }

  if (zonesCount > totalCells) {
    throw new RangeError("zonesCount cannot be greater than width * height");
  }

  if (zonesCount * MIN_ZONE_SIZE > totalCells) {
    throw new RangeError(
      "zonesCount * minimum room size cannot be greater than width * height",
    );
  }

  if (!Number.isInteger(obstaclesCount) || obstaclesCount < 0) {
    throw new TypeError("obstaclesCount must be a non-negative integer");
  }

  const random = options.random ?? Math.random;
  const zoneMap = zoneGenerator(width, height, zonesCount, undefined, random);
  const solutionMap = solutionGenerator(width, height, random);
  const obstacleMap = obstaclesGenerator(
    zoneMap,
    solutionMap,
    obstaclesCount,
    random,
  );

  return { zoneMap, solutionMap, obstacleMap };
}
export default generateMurdoku;
export { validateBoard } from "./boardValidator.js";
export { createSeededRandom } from "./random.js";
export { generateHints, formatHint };
export {
  Direction,
  HintType,
  type GenerateHintsOptions,
  type Hint,
  type HintCoordinate,
  type HintDifficulty,
  type HintFormatterContext,
  type HintGenerationContext,
  type HintGeneratorPlugin,
  type PersonPosition,
} from "./hintTypes.js";
