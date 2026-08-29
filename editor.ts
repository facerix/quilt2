// Level editor page. A basic pixel-editing surface: pick a palette color, paint
// cells, size the board, and copy a paste-ready `defineLevel(...)` snippet for
// the maintainer to drop into `src/levelData.ts`.
//
// All grid logic lives in the pure, unit-tested `editorGrid` module; this file
// only owns the DOM.

import { h } from '/src/domUtils.js';
import { TILE_INDEX_TO_COLOR, TILE_COLOR_COUNT } from '/src/levelData.js';
import {
  createGrid,
  resizeGrid,
  serializeLevel,
  MIN_DIMENSION,
  MAX_DIMENSION,
} from '/src/editorGrid.js';
import type { EditorGrid } from '/src/editorGrid.js';
import type { TileColor } from '/src/levelData.js';

/** Look up a required element, failing loudly rather than silently doing nothing. */
const mustFind = <T extends Element>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`editor: required element "${selector}" is missing from the page`);
  }
  return element;
};

const clampToRange = (value: number, fallback: number): number => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Math.round(value)));
};

const inputWidth = mustFind<HTMLInputElement>('#inputWidth');
const inputHeight = mustFind<HTMLInputElement>('#inputHeight');
const inputLabel = mustFind<HTMLInputElement>('#inputLabel');
const paletteEl = mustFind<HTMLElement>('#palette');
const canvasEl = mustFind<HTMLElement>('#canvas');
const snippetEl = mustFind<HTMLTextAreaElement>('#snippet');
const copyStatus = mustFind<HTMLElement>('#copyStatus');

let grid: EditorGrid = createGrid(
  clampToRange(Number(inputWidth.value), 4),
  clampToRange(Number(inputHeight.value), 4)
);
let selectedColor: TileColor = 2;
let painting = false;

const setStatus = (text: string): void => {
  copyStatus.innerText = text;
};

const paint = (x: number, y: number): void => {
  if (grid[y]?.[x] === selectedColor) return;
  grid[y]![x] = selectedColor;
  const cell = canvasEl.querySelector<HTMLElement>(`[data-x="${x}"][data-y="${y}"]`);
  if (cell) cell.style.background = `var(--tile-${selectedColor})`;
  refreshSnippet();
};

const refreshSnippet = (): void => {
  snippetEl.value = serializeLevel(grid, inputLabel.value);
};

const renderCanvas = (): void => {
  const width = grid[0]?.length ?? 0;
  canvasEl.style.gridTemplateColumns = `repeat(${width}, 1fr)`;
  canvasEl.replaceChildren(
    ...grid.flatMap((row, y) =>
      row.map((color, x) =>
        h('button', {
          type: 'button',
          className: 'cell',
          role: 'gridcell',
          dataset: { x, y },
          ariaLabel: `Cell ${x + 1}, ${y + 1}`,
          style: `background: var(--tile-${color})`,
        })
      )
    )
  );
  refreshSnippet();
};

const renderPalette = (): void => {
  const swatches = Array.from({ length: TILE_COLOR_COUNT }, (_, index) => {
    const color = index as TileColor;
    const name = TILE_INDEX_TO_COLOR[color];
    const swatch = h('button', {
      type: 'button',
      className: 'swatch',
      title: `${index}: ${name}`,
      ariaLabel: `${index}: ${name}`,
      style: `background: var(--tile-${index})`,
    });
    swatch.setAttribute('aria-pressed', String(color === selectedColor));
    swatch.addEventListener('click', () => selectColor(color));
    return swatch;
  });
  paletteEl.replaceChildren(...swatches);
};

const selectColor = (color: TileColor): void => {
  selectedColor = color;
  paletteEl.querySelectorAll<HTMLElement>('.swatch').forEach((swatch, index) => {
    swatch.setAttribute('aria-pressed', String(index === color));
  });
};

const applyResize = (): void => {
  const width = clampToRange(Number(inputWidth.value), grid[0]?.length ?? MIN_DIMENSION);
  const height = clampToRange(Number(inputHeight.value), grid.length);
  // Reflect any clamping back into the inputs so the UI never lies.
  inputWidth.value = String(width);
  inputHeight.value = String(height);
  grid = resizeGrid(grid, width, height);
  renderCanvas();
};

const cellFrom = (target: EventTarget | null): { x: number; y: number } | null => {
  if (!(target instanceof HTMLElement)) return null;
  const cell = target.closest<HTMLElement>('.cell');
  if (!cell) return null;
  const x = Number(cell.dataset.x);
  const y = Number(cell.dataset.y);
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  return { x, y };
};

canvasEl.addEventListener('pointerdown', event => {
  const cell = cellFrom(event.target);
  if (!cell) return;
  painting = true;
  canvasEl.setPointerCapture(event.pointerId);
  paint(cell.x, cell.y);
});

canvasEl.addEventListener('pointermove', event => {
  if (!painting) return;
  // Pointer capture keeps events on the canvas, so resolve the cell under the
  // pointer ourselves rather than trusting event.target.
  const el = document.elementFromPoint(event.clientX, event.clientY);
  const cell = cellFrom(el);
  if (cell) paint(cell.x, cell.y);
});

const stopPainting = (): void => {
  painting = false;
};
canvasEl.addEventListener('pointerup', stopPainting);
canvasEl.addEventListener('pointercancel', stopPainting);

inputWidth.addEventListener('change', applyResize);
inputHeight.addEventListener('change', applyResize);
inputLabel.addEventListener('input', refreshSnippet);

mustFind('#btnFill').addEventListener('click', () => {
  grid = grid.map(row => row.map(() => selectedColor));
  renderCanvas();
});

mustFind('#btnClear').addEventListener('click', () => {
  grid = grid.map(row => row.map(() => 0 as TileColor));
  renderCanvas();
});

mustFind('#btnCopy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(snippetEl.value);
    setStatus('Copied! Paste it into the LEVELS array in src/levelData.ts.');
  } catch (error) {
    // No silent fallback: tell the user and hand them a manual path.
    console.error('editor: clipboard write failed', error);
    snippetEl.focus();
    snippetEl.select();
    setStatus('Clipboard blocked — the snippet is selected below; copy it manually.');
  }
});

renderPalette();
renderCanvas();
