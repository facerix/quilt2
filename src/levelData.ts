// Static level content for Quilt. This is content, not user data — it lives in
// source rather than in DataStore, which holds only the player's progress.

/**
 * A tile's color, as an index into the palette. The renderer maps these to the
 * `--tile-0` … `--tile-15` custom properties; nothing here knows about pixels.
 */
export const TILE_INDEX_TO_COLOR = {
  0: 'black',
  1: 'white',
  2: 'red',
  3: 'orange',
  4: 'yellow',
  5: 'green',
  6: 'blue',
  7: 'purple',
  8: 'pink',
  9: 'brown',
  10: 'gray',
  11: 'teal',
  12: 'lime',
  13: 'indigo',
  14: 'magenta',
  15: 'rose',
} as const;

export type TileColor = keyof typeof TILE_INDEX_TO_COLOR;
export const TILE_COLOR_COUNT = Object.keys(TILE_INDEX_TO_COLOR).length;

/** A board written as the player sees it: `grid[y][x]`. */
export type TileGrid = readonly (readonly TileColor[])[];

export interface Level {
  readonly start: TileGrid;
  readonly goal: TileGrid;
}

export type RandomSource = () => number;

export interface ShuffleOptions {
  /** Number of legal shifts to apply to the goal when generating a start. */
  readonly moves?: number;
  /** Injectable source returning values in the half-open interval [0, 1). */
  readonly random?: RandomSource;
}

const DEFAULT_SHUFFLE_MOVES = 8;

const validateGrid = (name: string, grid: TileGrid): { width: number; height: number } => {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  if (height <= 0 || width <= 0) {
    throw new Error(`level ${name} grid must not be empty`);
  }

  grid.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`level ${name} row ${y} has ${row.length} cells, expected ${width}`);
    }
    row.forEach((color, x) => {
      if (!Number.isInteger(color) || color < 0 || color >= TILE_COLOR_COUNT) {
        throw new Error(`level ${name} has invalid color ${color} at (${x}, ${y})`);
      }
    });
  });

  return { width, height };
};

const copyGrid = (grid: TileGrid): TileColor[][] => grid.map(row => [...row]);

const isGrid = (value: TileGrid | ShuffleOptions | undefined): value is TileGrid =>
  Array.isArray(value);

const randomIndex = (random: RandomSource, size: number): number => {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new Error(`level shuffle random source returned invalid value ${value}`);
  }
  return Math.floor(value * size);
};

const shiftRow = (grid: TileColor[][], row: number, delta: -1 | 1): void => {
  const width = grid[row]!.length;
  const before = [...grid[row]!];
  for (let x = 0; x < width; x++) {
    grid[row]![x] = before[(((x - delta) % width) + width) % width]!;
  }
};

const shiftColumn = (grid: TileColor[][], column: number, delta: -1 | 1): void => {
  const height = grid.length;
  const before = grid.map(row => row[column]!);
  for (let y = 0; y < height; y++) {
    grid[y]![column] = before[(((y - delta) % height) + height) % height]!;
  }
};

const sameGrid = (left: TileGrid, right: TileGrid): boolean =>
  left.every((row, y) => row.every((color, x) => color === right[y]![x]));

/**
 * Generate a solvable starting grid by applying legal shifts to a goal grid.
 * The reverse of the generated shifts is always a solution.
 */
export const scrambleGrid = (goal: TileGrid, options: ShuffleOptions = {}): TileGrid => {
  const { width, height } = validateGrid('goal', goal);
  const moves = options.moves ?? DEFAULT_SHUFFLE_MOVES;
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`level shuffle moves must be a non-negative integer, got ${moves}`);
  }

  const random = options.random ?? Math.random;
  const start = copyGrid(goal);

  for (let move = 0; move < moves; move++) {
    const isRow = randomIndex(random, 2) === 0;
    const index = randomIndex(random, isRow ? height : width);
    const delta = randomIndex(random, 2) === 0 ? -1 : 1;
    if (isRow) {
      shiftRow(start, index, delta);
    } else {
      shiftColumn(start, index, delta);
    }
  }

  // Avoid accidentally producing a solved starting grid when the goal has
  // repeated colors. A uniform grid is already unchanged by every legal move.
  if (moves > 0 && sameGrid(start, goal)) {
    for (let row = 0; row < height; row++) {
      shiftRow(start, row, 1);
      if (!sameGrid(start, goal)) return start;
      shiftRow(start, row, -1);
    }
    for (let column = 0; column < width; column++) {
      shiftColumn(start, column, 1);
      if (!sameGrid(start, goal)) return start;
      shiftColumn(start, column, -1);
    }
  }

  return start;
};

/**
 * Define a level in visual row/column order. Passing one grid treats it as the
 * goal and generates a solvable shuffled start; passing two grids preserves an
 * explicit start and goal.
 */
export function defineLevel(goal: TileGrid, options?: ShuffleOptions): Level;
export function defineLevel(start: TileGrid, goal: TileGrid): Level;
export function defineLevel(
  startOrGoal: TileGrid,
  goalOrOptions?: TileGrid | ShuffleOptions
): Level {
  if (isGrid(goalOrOptions)) {
    const startSize = validateGrid('start', startOrGoal);
    const goalSize = validateGrid('goal', goalOrOptions);

    if (startSize.width !== goalSize.width || startSize.height !== goalSize.height) {
      throw new Error(
        `level start is ${startSize.width}x${startSize.height}, but goal is ` +
          `${goalSize.width}x${goalSize.height}`
      );
    }

    return { start: startOrGoal, goal: goalOrOptions };
  }

  validateGrid('goal', startOrGoal);
  return { start: scrambleGrid(startOrGoal, goalOrOptions), goal: startOrGoal };
}

export const LEVELS: readonly Level[] = [
  // level 1: simple 2x2
  defineLevel(
    [
      [0, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [1, 0],
    ]
  ),
  // level 2: 3x2
  defineLevel(
    [
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [1, 0, 0],
      [0, 1, 1],
    ]
  ),
  // level 3: + to x
  defineLevel(
    [
      [1, 0, 1],
      [0, 0, 0],
      [1, 0, 1],
    ],
    [
      [0, 1, 0],
      [1, 0, 1],
      [0, 1, 0],
    ]
  ),
  // level 4: red/blue w/ yellow diagonal
  defineLevel([
    [2, 2, 4],
    [2, 4, 6],
    [4, 6, 6],
  ]),
  // level 5: black and white X
  defineLevel([
    [1, 0, 0, 1],
    [0, 1, 1, 0],
    [0, 1, 1, 0],
    [1, 0, 0, 1],
  ]),
  // level 6: Quilt logo
  defineLevel([
    [6, 6, 6, 6],
    [6, 1, 1, 6],
    [6, 1, 6, 6],
    [6, 6, 6, 6],
  ]),
  // level 7: bullseye to red up arrow over black/white field
  defineLevel(
    [
      [0, 1, 2, 1, 0],
      [1, 0, 2, 0, 1],
      [2, 2, 0, 2, 2],
      [1, 0, 2, 0, 1],
      [0, 1, 2, 1, 0],
    ],
    [
      [0, 0, 2, 0, 0],
      [0, 2, 0, 2, 0],
      [2, 0, 2, 0, 2],
      [1, 1, 2, 1, 1],
      [1, 1, 2, 1, 1],
    ]
  ),
  // level 8: rainbow flag
  defineLevel([
    [2, 3, 4, 5, 6, 7],
    [2, 3, 4, 5, 6, 7],
    [2, 3, 4, 5, 6, 7],
    [2, 3, 4, 5, 6, 7],
  ]),
  // level 9: heart-to-smiley
  defineLevel(
    [
      [1, 0, 0, 1, 0, 0, 1],
      [0, 2, 2, 0, 1, 1, 0],
      [0, 2, 2, 2, 1, 1, 0],
      [0, 2, 2, 1, 1, 1, 0],
      [1, 0, 2, 2, 1, 0, 1],
      [1, 1, 0, 1, 0, 1, 1],
      [1, 1, 1, 0, 1, 1, 1],
    ],
    [
      [1, 2, 2, 2, 2, 2, 1],
      [2, 1, 1, 1, 1, 1, 2],
      [2, 1, 0, 1, 0, 1, 2],
      [0, 1, 1, 1, 1, 1, 0],
      [0, 1, 0, 0, 0, 1, 0],
      [0, 1, 1, 1, 1, 1, 0],
      [1, 0, 0, 0, 0, 0, 1],
    ]
  ),
  // level 10: floppy disk
  defineLevel([
    [6, 1, 1, 1, 1, 1, 1, 0],
    [6, 1, 1, 1, 1, 1, 1, 6],
    [6, 1, 1, 1, 1, 1, 1, 6],
    [6, 1, 1, 1, 1, 1, 1, 6],
    [6, 10, 10, 10, 10, 10, 10, 6],
    [6, 10, 6, 6, 10, 10, 10, 6],
    [6, 10, 6, 6, 10, 10, 10, 6],
    [6, 10, 10, 10, 10, 10, 10, 6],
  ]),
  // level 11: skull
  defineLevel([
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 1, 0, 1, 1],
    [1, 0, 0, 1, 1, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 0, 0, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 0, 1, 1, 0, 1, 0],
  ]),
];
