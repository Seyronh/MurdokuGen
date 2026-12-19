import obstaclesGenerator from "./obstaclesGenerator.js";
import { formatHint, generateHints } from "./hintsGenerator.js";
import solutionGenerator from "./solutionGenerator.js";
import zoneGenerator from "./zoneGenerator.js";

/**
 * Generates a Murdoku board: contiguous zones, one person per used row/col,
 * and obstacles that keep free cells available in each zone.
 *
 * @param width Board width in cells; `width * height` must not exceed 10000.
 * @param height Board height in cells.
 * @param zonesCount Number of contiguous zones, each at least 3 cells.
 * @param obstaclesCount Non-negative integer number of extra obstacles.
 * @throws TypeError When any argument is not an integer.
 * @throws RangeError When dimensions are not positive or constraints are impossible.
 */
function generateMurdoku(
  width: number,
  height: number,
  zonesCount: number,
  obstaclesCount: number,
): { zoneMap: number[][]; solutionMap: number[][]; obstacleMap: number[][] } {
  const zoneMap = zoneGenerator(width, height, zonesCount);
  const solutionMap = solutionGenerator(width, height);
  const obstacleMap = obstaclesGenerator(zoneMap, solutionMap, obstaclesCount);

  return { zoneMap, solutionMap, obstacleMap };
}
export default generateMurdoku;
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
