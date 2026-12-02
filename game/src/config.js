// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The board: 7 columns, 8 rows a column can hold before the avalanche buries you. */
export const BOARD = {
  columns: 7,
  rows: 8,
  x: 60,
  y: 96,
  width: 1160,
  height: 480,
  tile: 54,
  gap: 6,
};

/** The word tray along the bottom: picked letters wait here until you spell or take them back. */
export const TRAY = { x: 60, y: 612, width: 1160, height: 76, tile: 54, gap: 6 };

/** Seconds of play per level; spawn rates stop growing at the last level. */
export const LEVEL = { seconds: 25, max: 10 };

/** A new letter falls into a column this often at level 1, faster each level. */
export const SPAWN = { interval: 4.0, perLevel: 0.94, min: 1.1, stagger: 0.35 };

/** How fast a falling letter drops, in pixels per second. */
export const FALL_SPEED = 170;

/** A golden letter doubles the word it is spelled in. One letter in this many is golden. */
export const GOLDEN_EVERY = 12;

/** Seconds after a scored word during which the next scored word raises the combo. */
export const COMBO_WINDOW = 6;
export const COMBO_MAX = 5;

/** How long the scored / not-a-word banner stays up, in seconds. */
export const FEEDBACK_SECONDS = 1.8;

/** Scrabble-style point values, by letter. */
export const LETTER_POINTS = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2, B: 3, C: 3, M: 3, P: 3, F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5, J: 8, X: 8, Q: 10, Z: 10,
};

/** How often each letter rains down: common letters fall most, rare ones least. */
export const LETTER_WEIGHTS = {
  E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4, D: 4,
  G: 3, B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, W: 2, Y: 2, V: 2, K: 1,
  J: 1, X: 1, Q: 1, Z: 1,
};

export const PALETTE = {
  backdrop: '#141824',
  board: '#1e2338',
  boardEdge: '#2c3350',
  tile: '#ece5d0',
  tileLetter: '#232838',
  tilePoints: '#6d6a58',
  golden: '#f2c94c',
  goldenLetter: '#4a3600',
  picked: '#4fc3f7',
  tray: '#1a1f31',
  text: '#eef1f5',
  muted: '#9aa1b5',
  danger: '#e5534b',
  good: '#7bc96f',
  bad: '#e5534b',
  combo: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letter-avalanche.best';
