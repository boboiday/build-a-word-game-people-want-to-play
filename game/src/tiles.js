// The game's rules and state, with no drawing and no browser in it: the seven columns of
// falling letters, the word tray, spelling, scoring, combos and the avalanche. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns,
// except the tiles themselves as they rain down.

import {
  BOARD, COMBO_MAX, COMBO_WINDOW, FALL_SPEED, FEEDBACK_SECONDS, GOLDEN_EVERY,
  LETTER_POINTS, LETTER_WEIGHTS, LEVEL, SPAWN, TRAY,
} from './config.js';
import { isWord } from './words.js';

export const EVENT_OVER = 4;

const COL_WIDTH = BOARD.width / BOARD.columns;
const ROW_HEIGHT = BOARD.height / BOARD.rows;

/** The y of a tile resting at stack index `row` (0 is the bottom) in a column. */
function slotY(row) {
  return BOARD.y + BOARD.height - (row + 1) * ROW_HEIGHT + (ROW_HEIGHT - BOARD.tile) / 2;
}

/** The x of a tile in column `col`, centred in its column. */
function slotX(col) {
  return BOARD.x + col * COL_WIDTH + (COL_WIDTH - BOARD.tile) / 2;
}

function weightedLetter(random) {
  let total = 0;
  for (const letter in LETTER_WEIGHTS) total += LETTER_WEIGHTS[letter];
  let roll = random() * total;
  for (const letter in LETTER_WEIGHTS) {
    roll -= LETTER_WEIGHTS[letter];
    if (roll <= 0) return letter;
  }
  return 'E';
}

export function createWorld(random) {
  const columns = [];
  const falling = [];
  const spawnTimers = [];
  for (let col = 0; col < BOARD.columns; col += 1) {
    columns.push([]);
    falling.push(null);
    spawnTimers.push(0.5 + col * SPAWN.stagger);
  }
  const state = {
    columns, falling, tray: [], score: 0, level: 1, elapsed: 0, words: 0,
    combo: 1, comboTimer: 0, feedback: null, over: false, spawnCount: 0,
  };

  function reset() {
    for (let col = 0; col < BOARD.columns; col += 1) {
      columns[col].length = 0;
      falling[col] = null;
      spawnTimers[col] = 0.5 + col * SPAWN.stagger;
    }
    state.tray.length = 0;
    state.score = 0;
    state.level = 1;
    state.elapsed = 0;
    state.words = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.feedback = null;
    state.over = false;
    state.spawnCount = 0;
  }

  function spawnInterval() {
    return Math.max(SPAWN.min, SPAWN.interval * SPAWN.perLevel ** (state.level - 1));
  }

  /** Drop one fresh letter into column `col`, or end the game when the column is full. */
  function spawn(col, harmless) {
    if (falling[col] !== null) return 0;
    if (columns[col].length >= BOARD.rows) {
      if (harmless) return 0;
      state.over = true;
      return EVENT_OVER;
    }
    const letter = weightedLetter(random);
    state.spawnCount += 1;
    const tile = {
      letter,
      points: LETTER_POINTS[letter],
      golden: state.spawnCount % GOLDEN_EVERY === 0,
      col,
      x: slotX(col),
      y: BOARD.y - BOARD.tile - 10,
      targetY: slotY(columns[col].length),
      state: 'falling',
    };
    falling[col] = tile;
    return 0;
  }

  /** Slide every tile toward the slot it belongs in; a landed one joins its column's stack. */
  function settle(dt) {
    for (let col = 0; col < BOARD.columns; col += 1) {
      const tile = falling[col];
      if (tile === null) continue;
      tile.y = Math.min(tile.targetY, tile.y + FALL_SPEED * dt);
      if (tile.y >= tile.targetY) {
        tile.y = tile.targetY;
        tile.state = 'rest';
        columns[col].push(tile);
        falling[col] = null;
      }
    }
    for (let col = 0; col < BOARD.columns; col += 1) {
      const stack = columns[col];
      for (let row = 0; row < stack.length; row += 1) {
        const tile = stack[row];
        const want = slotY(row);
        tile.targetY = want;
        if (tile.y > want) tile.y = Math.max(want, tile.y - FALL_SPEED * dt);
        else if (tile.y < want) tile.y = Math.min(want, tile.y + FALL_SPEED * dt);
      }
    }
  }

  /**
   * One fixed step. `actions` carries what the player did since the last step: picked letters,
   * a spell (Enter) or a take-back (Backspace). With `harmless` set (the title screen's
   * backdrop) letters fall but nothing can end the game and nothing scores.
   */
  function step(dt, actions, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.comboTimer = 0;
        state.combo = 1;
      }
    }

    if (actions) {
      if (actions.letter) pickLetter(actions.letter);
      if (actions.tile) pickTile(actions.tile);
      if (actions.unpick) unpickLast();
      if (actions.submit && !harmless) submit();
    }

    for (let col = 0; col < BOARD.columns; col += 1) {
      spawnTimers[col] -= dt;
      if (spawnTimers[col] <= 0) {
        spawnTimers[col] += spawnInterval();
        events |= spawn(col, harmless);
        if (events & EVENT_OVER) break;
      }
    }
    settle(dt);
    return events;
  }

  /** Pick the topmost resting tile carrying `letter`, leftmost column first. */
  function pickLetter(letter) {
    const want = letter.toUpperCase();
    for (let col = 0; col < BOARD.columns; col += 1) {
      const stack = columns[col];
      for (let row = stack.length - 1; row >= 0; row -= 1) {
        const tile = stack[row];
        if (tile.state === 'rest' && tile.letter === want) return pickTile(tile);
      }
    }
    return false;
  }

  function pickTile(tile) {
    if (tile === null || tile.state !== 'rest') return false;
    tile.state = 'tray';
    state.tray.push(tile);
    return true;
  }

  /** Take the last picked letter back to its column, where it rests again. */
  function unpickLast() {
    const tile = state.tray.pop();
    if (tile === undefined) return false;
    tile.state = 'rest';
    return true;
  }

  function trayWord() {
    let word = '';
    for (const tile of state.tray) word += tile.letter;
    return word.toLowerCase();
  }

  /**
   * Spell the tray. A real word scores (letter points times word length, doubled by a golden
   * letter, times the combo) and its letters vanish; anything else shakes the tray and stays.
   */
  function submit() {
    const word = trayWord();
    if (word.length === 0) return null;
    if (!isWord(word)) {
      state.feedback = {
        text: `"${word.toUpperCase()}" is not a word`,
        kind: 'bad',
        until: state.elapsed + FEEDBACK_SECONDS,
      };
      return { ok: false, word };
    }
    let base = 0;
    let golden = false;
    for (const tile of state.tray) {
      base += tile.points;
      if (tile.golden) golden = true;
    }
    const mult = state.combo;
    const points = base * word.length * (golden ? 2 : 1) * mult;
    state.score += points;
    state.words += 1;
    state.combo = Math.min(state.combo + 1, COMBO_MAX);
    state.comboTimer = COMBO_WINDOW;
    let text = `+${points} — ${word.toUpperCase()}!`;
    if (golden) text += '  ★ x2';
    if (mult > 1) text += `  COMBO x${mult}`;
    state.feedback = { text, kind: 'good', until: state.elapsed + FEEDBACK_SECONDS };
    for (const tile of state.tray) {
      const stack = columns[tile.col];
      const at = stack.indexOf(tile);
      if (at !== -1) stack.splice(at, 1);
    }
    state.tray.length = 0;
    return { ok: true, word, points };
  }

  /** The resting tile under a point in field coordinates, or null. */
  function tileAt(fx, fy) {
    if (fx < BOARD.x || fx >= BOARD.x + BOARD.width || fy < BOARD.y || fy >= BOARD.y + BOARD.height) return null;
    const col = Math.floor((fx - BOARD.x) / COL_WIDTH);
    const rowFromTop = Math.floor((fy - BOARD.y) / ROW_HEIGHT);
    const row = BOARD.rows - 1 - rowFromTop;
    const stack = columns[col];
    if (row < 0 || row >= stack.length) return null;
    const tile = stack[row];
    if (tile.state !== 'rest') return null;
    if (fx < tile.x || fx > tile.x + BOARD.tile || fy < tile.y || fy > tile.y + BOARD.tile) return null;
    return tile;
  }

  /** Is a point inside the tray strip (a click there takes the last letter back)? */
  function inTray(fx, fy) {
    return fx >= TRAY.x && fx < TRAY.x + TRAY.width && fy >= TRAY.y && fy < TRAY.y + TRAY.height;
  }

  /** Every resting tile, for the autopilot: what the player could pick right now. */
  function availableTiles() {
    const found = [];
    for (let col = 0; col < BOARD.columns; col += 1) {
      for (const tile of columns[col]) if (tile.state === 'rest') found.push(tile);
    }
    return found;
  }

  reset();
  return { state, reset, step, pickLetter, pickTile, unpickLast, submit, trayWord, tileAt, inTray, availableTiles };
}
