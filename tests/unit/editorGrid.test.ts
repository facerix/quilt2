import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createGrid,
  resizeGrid,
  cloneGrid,
  serializeLevel,
  MIN_DIMENSION,
  MAX_DIMENSION,
} from '../../src/editorGrid.ts';
import type { EditorGrid } from '../../src/editorGrid.ts';

// The palette indices are a union type; plain numeric literals in tests need a
// nudge to be accepted as an EditorGrid.
const asGrid = (rows: number[][]): EditorGrid => rows as EditorGrid;

test('createGrid builds a grid of the requested size filled with one color', () => {
  const grid = createGrid(3, 2, 5);
  assert.deepEqual(grid, [
    [5, 5, 5],
    [5, 5, 5],
  ]);
});

test('createGrid defaults to color 0', () => {
  assert.deepEqual(createGrid(2, 2), [
    [0, 0],
    [0, 0],
  ]);
});

test('createGrid clamps dimensions to the allowed range', () => {
  assert.equal(createGrid(999, 999).length, MAX_DIMENSION);
  assert.equal(createGrid(999, 999)[0]!.length, MAX_DIMENSION);
  assert.equal(createGrid(0, 0).length, MIN_DIMENSION);
});

test('createGrid rejects an out-of-range fill color', () => {
  assert.throws(() => createGrid(2, 2, 16 as never), /palette index/);
  assert.throws(() => createGrid(2, 2, -1 as never), /palette index/);
});

test('resizeGrid preserves overlapping tiles and fills new cells', () => {
  const grid = asGrid([
    [1, 2],
    [3, 4],
  ]);
  assert.deepEqual(resizeGrid(grid, 3, 3, 0), [
    [1, 2, 0],
    [3, 4, 0],
    [0, 0, 0],
  ]);
});

test('resizeGrid crops when shrinking', () => {
  const grid = asGrid([
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ]);
  assert.deepEqual(resizeGrid(grid, 2, 2), [
    [1, 2],
    [4, 5],
  ]);
});

test('resizeGrid does not mutate its input', () => {
  const grid = asGrid([
    [1, 2],
    [3, 4],
  ]);
  resizeGrid(grid, 3, 3);
  assert.deepEqual(grid, [
    [1, 2],
    [3, 4],
  ]);
});

test('cloneGrid produces an independent copy', () => {
  const grid = asGrid([
    [1, 2],
    [3, 4],
  ]);
  const copy = cloneGrid(grid);
  copy[0]![0] = 9;
  assert.equal(grid[0]![0], 1);
});

test('serializeLevel emits a paste-ready defineLevel snippet', () => {
  const grid = asGrid([
    [0, 1],
    [1, 0],
  ]);
  assert.equal(
    serializeLevel(grid),
    ['  defineLevel([', '    [0, 1],', '    [1, 0],', '  ]),'].join('\n')
  );
});

test('serializeLevel prefixes a label as a comment', () => {
  const grid = asGrid([[2, 3]]);
  assert.equal(
    serializeLevel(grid, 'level 11: sunrise'),
    ['  // level 11: sunrise', '  defineLevel([', '    [2, 3],', '  ]),'].join('\n')
  );
});

test('serializeLevel ignores a blank label', () => {
  const grid = asGrid([[0]]);
  assert.ok(!serializeLevel(grid, '   ').startsWith('  //'));
});

test('serializeLevel rejects a ragged grid', () => {
  const ragged = asGrid([[0, 1], [2]]);
  assert.throws(() => serializeLevel(ragged), /expected 2/);
});

test('serializeLevel rejects an empty grid', () => {
  assert.throws(() => serializeLevel([]), /must not be empty/);
});
