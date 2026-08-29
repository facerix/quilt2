// Pure grid model for the level editor. Like the rest of the game logic, this
// knows nothing about pixels or the DOM: it builds, resizes, and serializes a
// visual `grid[y][x]` of palette indices so it can be unit-tested on its own.

import { TILE_COLOR_COUNT } from '/src/levelData.js';
import type { TileColor } from '/src/levelData.js';

/** A mutable editor grid, written as the player sees it: `grid[y][x]`. */
export type EditorGrid = TileColor[][];

/** Smallest and largest board the editor will let you build. */
export const MIN_DIMENSION = 1;
export const MAX_DIMENSION = 12;

const isColor = (value: number): value is TileColor =>
  Number.isInteger(value) && value >= 0 && value < TILE_COLOR_COUNT;

const clampDimension = (name: string, value: number): number => {
  if (!Number.isInteger(value)) {
    throw new Error(`editor grid ${name} must be an integer, got ${value}`);
  }
  return Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, value));
};

const assertColor = (fill: TileColor): void => {
  if (!isColor(fill)) {
    throw new Error(`editor grid fill must be a palette index 0..${TILE_COLOR_COUNT - 1}, got ${fill}`);
  }
};

/** Build a fresh grid of a single color. Dimensions are clamped to the allowed range. */
export const createGrid = (width: number, height: number, fill: TileColor = 0): EditorGrid => {
  assertColor(fill);
  const w = clampDimension('width', width);
  const h = clampDimension('height', height);
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
};

/**
 * Resize a grid to new dimensions, keeping the tiles that still fit in the
 * top-left and filling any newly exposed cells. Never mutates the input.
 */
export const resizeGrid = (
  grid: EditorGrid,
  width: number,
  height: number,
  fill: TileColor = 0
): EditorGrid => {
  assertColor(fill);
  const w = clampDimension('width', width);
  const h = clampDimension('height', height);
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => grid[y]?.[x] ?? fill)
  );
};

/** A deep copy, so callers can paint on a grid without disturbing the source. */
export const cloneGrid = (grid: EditorGrid): EditorGrid => grid.map(row => [...row]);

const dimensionsOf = (grid: EditorGrid): { width: number; height: number } => ({
  width: grid[0]?.length ?? 0,
  height: grid.length,
});

/**
 * Render the grid as a paste-ready `defineLevel([...])` snippet, indented and
 * formatted to drop straight into the `LEVELS` array in `levelData.ts`.
 * An optional label becomes a leading `// level: ...` comment.
 */
export const serializeLevel = (grid: EditorGrid, label?: string): string => {
  const { width, height } = dimensionsOf(grid);
  if (width <= 0 || height <= 0) {
    throw new Error('editor grid must not be empty');
  }
  grid.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`editor grid row ${y} has ${row.length} cells, expected ${width}`);
    }
    row.forEach((color, x) => {
      if (!isColor(color)) {
        throw new Error(`editor grid has invalid color ${color} at (${x}, ${y})`);
      }
    });
  });

  const rows = grid.map(row => `    [${row.join(', ')}],`).join('\n');
  const comment = label && label.trim() ? `  // ${label.trim()}\n` : '';
  return `${comment}  defineLevel([\n${rows}\n  ]),`;
};
