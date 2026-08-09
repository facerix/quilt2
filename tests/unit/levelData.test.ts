import { test } from 'node:test';
import assert from 'node:assert/strict';

import { defineLevel, LEVELS, TILE_COLOR_COUNT } from '../../src/levelData.ts';

test('the palette exposes sixteen tile colors', () => {
  assert.equal(TILE_COLOR_COUNT, 16);
});

test('a single-grid definition treats the grid as the goal and scrambles its start', () => {
  const goal = [
    [0, 1],
    [2, 3],
  ] as const;
  const randomValues = [0, 0, 0.9];

  const level = defineLevel(goal, {
    moves: 1,
    random: () => randomValues.shift()!,
  });

  assert.deepEqual(level.goal, goal);
  assert.deepEqual(level.start, [
    [1, 0],
    [2, 3],
  ]);
  assert.deepEqual(
    goal,
    [
      [0, 1],
      [2, 3],
    ],
    'scrambling must not mutate the goal'
  );
});

test('the full palette range is valid level data', () => {
  const level = defineLevel(
    [
      [0, 8],
      [15, 1],
    ],
    [
      [0, 8],
      [15, 1],
    ]
  );

  assert.deepEqual(level.start, level.goal);
});

test('every level has rectangular start and goal grids with matching dimensions', () => {
  LEVELS.forEach((level, i) => {
    const height = level.start.length;
    const width = level.start[0]?.length ?? 0;

    assert.ok(width > 0 && height > 0, `level ${i + 1} must not be empty`);
    assert.equal(level.goal.length, height, `level ${i + 1} goal has wrong row count`);

    level.start.forEach((row, y) => {
      assert.equal(row.length, width, `level ${i + 1} start row ${y} has wrong cell count`);
    });
    level.goal.forEach((row, y) => {
      assert.equal(row.length, width, `level ${i + 1} goal row ${y} has wrong cell count`);
    });
  });
});

test('every tile color is within the 0-15 palette', () => {
  LEVELS.forEach((level, i) => {
    [...level.start, ...level.goal].forEach(row => {
      row.forEach(color => {
        assert.ok(
          Number.isInteger(color) && color >= 0 && color < TILE_COLOR_COUNT,
          `level ${i + 1} has out-of-range color ${color}`
        );
      });
    });
  });
});

/**
 * Shifting only ever permutes tiles — no tile is created, destroyed or
 * recolored. So a goal that is not a rearrangement of the start is
 * *unreachable*, and the level can never be completed.
 */
test('every level goal is a permutation of its start (i.e. is solvable)', () => {
  const tally = (colors: readonly (readonly number[])[]): Map<number, number> => {
    const counts = new Map<number, number>();
    colors.flat().forEach(color => counts.set(color, (counts.get(color) ?? 0) + 1));
    return counts;
  };

  LEVELS.forEach((level, i) => {
    const startCounts = tally(level.start);
    const goalCounts = tally(level.goal);
    const colors = new Set([...startCounts.keys(), ...goalCounts.keys()]);

    colors.forEach(color => {
      assert.equal(
        goalCounts.get(color) ?? 0,
        startCounts.get(color) ?? 0,
        `level ${i + 1} is unsolvable: color ${color} appears ${startCounts.get(color) ?? 0}x ` +
          `in start but ${goalCounts.get(color) ?? 0}x in goal`
      );
    });
  });
});

test('no level starts already solved', () => {
  LEVELS.forEach((level, i) => {
    const identical = level.start.every((row, y) =>
      row.every((color, x) => color === level.goal[y]![x])
    );
    assert.ok(!identical, `level ${i + 1} starts in its solved state`);
  });
});
