// The Quilt puzzle mechanics. Deliberately free of any canvas, DOM or pixel
// knowledge: geometry belongs to the renderer, so this stays unit-testable and
// the renderer stays swappable.

import { TILE_COLOR_COUNT } from '/src/levelData.js';
import type { Level, TileColor, TileGrid } from '/src/levelData.js';

export type ShiftDirection = 'up' | 'down' | 'left' | 'right';

/** What a shift actually moved — the renderer uses this to animate it. */
export interface ShiftResult {
  axis: 'row' | 'col';
  /** Which column (axis 'col') or row (axis 'row') moved. */
  index: number;
  /** +1 is down/right, -1 is up/left. */
  delta: -1 | 1;
}

/** Modulo that returns a non-negative result, unlike JS `%`. */
const wrap = (value: number, size: number): number => ((value % size) + size) % size;

const validateGrid = (name: string, grid: TileGrid): { width: number; height: number } => {
  if (!Array.isArray(grid) || grid.length === 0) {
    throw new Error(`TileSet: level ${name} grid must not be empty`);
  }

  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  if (width <= 0) {
    throw new Error(`TileSet: level ${name} grid must not have empty rows`);
  }

  grid.forEach((row, y) => {
    if (!Array.isArray(row) || row.length !== width) {
      throw new Error(
        `TileSet: level ${name} row ${y} has ${row?.length ?? 0} cells, expected ${width}`
      );
    }
    row.forEach((color, x) => {
      if (!Number.isInteger(color) || color < 0 || color >= TILE_COLOR_COUNT) {
        throw new Error(`TileSet: level ${name} has invalid color ${color} at (${x}, ${y})`);
      }
    });
  });

  return { width, height };
};

const copyGrid = (grid: TileGrid): TileColor[][] => grid.map(row => [...row]);

export class TileSet {
  readonly #width: number;
  readonly #height: number;
  readonly #start: TileGrid;
  readonly #goal: TileGrid;
  #tiles: TileColor[][];
  #selected = 0;

  constructor(level: Level) {
    const startSize = validateGrid('start', level.start);
    const goalSize = validateGrid('goal', level.goal);

    if (startSize.width !== goalSize.width || startSize.height !== goalSize.height) {
      throw new Error(
        `TileSet: level start is ${startSize.width}x${startSize.height}, but goal is ` +
          `${goalSize.width}x${goalSize.height}`
      );
    }

    this.#width = startSize.width;
    this.#height = startSize.height;
    this.#start = level.start;
    this.#goal = level.goal;
    this.#tiles = copyGrid(level.start);
  }

  get width(): number {
    return this.#width;
  }

  get height(): number {
    return this.#height;
  }

  /** Current tiles in visual row-major order: `tiles[y][x]`. */
  get tiles(): TileGrid {
    return this.#tiles;
  }

  /** Goal tiles in visual row-major order: `goal[y][x]`. */
  get goal(): TileGrid {
    return this.#goal;
  }

  get selected(): number {
    return this.#selected;
  }

  get selectedColumn(): number {
    return this.#selected % this.#width;
  }

  get selectedRow(): number {
    return Math.floor(this.#selected / this.#width);
  }

  tileAt(x: number, y: number): TileColor {
    return this.#tiles[y]![x]!;
  }

  get isSolved(): boolean {
    return this.#tiles.every((row, y) => row.every((color, x) => color === this.#goal[y]![x]));
  }

  /** Select by flat row-major index. Returns false if out of range. */
  selectIndex(index: number): boolean {
    const cells = this.#width * this.#height;
    if (!Number.isInteger(index) || index < 0 || index >= cells) {
      return false;
    }
    this.#selected = index;
    return true;
  }

  /** Select by grid coordinate — what the renderer calls after a tap. */
  selectCell(x: number, y: number): boolean {
    if (x < 0 || x >= this.#width || y < 0 || y >= this.#height) {
      return false;
    }
    return this.selectIndex(y * this.#width + x);
  }

  /** Move the pivot one cell, staying inside the board. Returns false if it couldn't. */
  moveSelection(direction: ShiftDirection): boolean {
    const width = this.#width;
    const selected = this.#selected;

    switch (direction) {
      case 'up':
        return selected >= width ? this.selectIndex(selected - width) : false;
      case 'down':
        return selected < this.#width * (this.#height - 1)
          ? this.selectIndex(selected + width)
          : false;
      case 'left':
        return selected % width !== 0 ? this.selectIndex(selected - 1) : false;
      case 'right':
        return selected % width !== width - 1 ? this.selectIndex(selected + 1) : false;
    }
  }

  /**
   * Cyclically shift the row or column under the selection. The selection index
   * itself never moves — the highlight stays on its cell while tiles slide
   * beneath it, matching the original game's feel.
   */
  shift(direction: ShiftDirection): ShiftResult {
    switch (direction) {
      case 'up': {
        const index = this.selectedColumn;
        this.#shiftColumn(index, -1);
        return { axis: 'col', index, delta: -1 };
      }
      case 'down': {
        const index = this.selectedColumn;
        this.#shiftColumn(index, 1);
        return { axis: 'col', index, delta: 1 };
      }
      case 'left': {
        const index = this.selectedRow;
        this.#shiftRow(index, -1);
        return { axis: 'row', index, delta: -1 };
      }
      case 'right': {
        const index = this.selectedRow;
        this.#shiftRow(index, 1);
        return { axis: 'row', index, delta: 1 };
      }
    }
  }

  reset(): void {
    this.#tiles = copyGrid(this.#start);
    this.#selected = 0;
  }

  #shiftColumn(column: number, delta: -1 | 1): void {
    const before = this.#tiles.map(row => row[column]!);

    for (let y = 0; y < this.#height; y++) {
      this.#tiles[y]![column] = before[wrap(y - delta, this.#height)]!;
    }
  }

  #shiftRow(row: number, delta: -1 | 1): void {
    const before = [...this.#tiles[row]!];

    for (let x = 0; x < this.#width; x++) {
      this.#tiles[row]![x] = before[wrap(x - delta, this.#width)]!;
    }
  }
}
