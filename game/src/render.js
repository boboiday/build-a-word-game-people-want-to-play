// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat rectangles and canvas text for the tiles, the tray, the HUD and the panels.

import { BOARD, FIELD, FONT, PALETTE, TRAY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 680, top: 150, line: 34, bottom: 76 };
const TILE_FONT = 30;
const POINTS_FONT = 12;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function roundRectPath(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.arcTo(x + width, y, x + width, y + radius, radius);
  context.lineTo(x + width, y + height - radius);
  context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  context.lineTo(x + radius, y + height);
  context.arcTo(x, y + height, x, y + height - radius, radius);
  context.lineTo(x, y + radius);
  context.arcTo(x, y, x + radius, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const wordsLabel = cachedLabel('Words ');
  const comboLabel = cachedLabel('Combo x');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** Client pixels (a pointer event) into playfield coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function drawTile(tile) {
    const golden = tile.golden;
    roundRectPath(context, tile.x, tile.y, BOARD.tile, BOARD.tile, 7);
    context.fillStyle = golden ? PALETTE.golden : PALETTE.tile;
    context.fill();
    context.fillStyle = golden ? PALETTE.goldenLetter : PALETTE.tileLetter;
    text(tile.letter, tile.x + BOARD.tile / 2, tile.y + BOARD.tile / 2 + 11, TILE_FONT, golden ? PALETTE.goldenLetter : PALETTE.tileLetter, 'center', true);
    context.fillStyle = PALETTE.tilePoints;
    text(String(tile.points), tile.x + BOARD.tile - 7, tile.y + BOARD.tile - 7, POINTS_FONT, PALETTE.tilePoints, 'right');
    if (golden) text('★', tile.x + 8, tile.y + 15, 13, PALETTE.goldenLetter, 'left');
  }

  function drawBoard(state) {
    context.fillStyle = PALETTE.board;
    context.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    context.strokeStyle = PALETTE.boardEdge;
    context.lineWidth = 2;
    context.strokeRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    // The danger line: a column that stacks up to it buries you.
    context.strokeStyle = PALETTE.danger;
    context.lineWidth = 3;
    context.setLineDash([10, 8]);
    context.beginPath();
    context.moveTo(BOARD.x, BOARD.y + 4);
    context.lineTo(BOARD.x + BOARD.width, BOARD.y + 4);
    context.stroke();
    context.setLineDash([]);
    text('DANGER LINE', BOARD.x + 10, BOARD.y + 26, 13, PALETTE.danger, 'left', true);

    for (let col = 0; col < state.columns.length; col += 1) {
      const stack = state.columns[col];
      for (let row = 0; row < stack.length; row += 1) {
        const tile = stack[row];
        if (tile.state === 'tray') continue;
        drawTile(tile);
      }
      const falling = state.falling[col];
      if (falling !== null) drawTile(falling);
    }
  }

  function drawTray(state) {
    context.fillStyle = PALETTE.tray;
    context.fillRect(TRAY.x, TRAY.y, TRAY.width, TRAY.height);
    context.strokeStyle = PALETTE.boardEdge;
    context.lineWidth = 2;
    context.strokeRect(TRAY.x, TRAY.y, TRAY.width, TRAY.height);
    const tray = state.tray;
    const total = tray.length * (TRAY.tile + TRAY.gap) - TRAY.gap;
    let x = TRAY.x + (TRAY.width - total) / 2;
    for (let index = 0; index < tray.length; index += 1) {
      const tile = tray[index];
      roundRectPath(context, x, TRAY.y + (TRAY.height - TRAY.tile) / 2, TRAY.tile, TRAY.tile, 7);
      context.fillStyle = tile.golden ? PALETTE.golden : PALETTE.tile;
      context.fill();
      context.strokeStyle = PALETTE.picked;
      context.lineWidth = 3;
      context.stroke();
      context.fillStyle = tile.golden ? PALETTE.goldenLetter : PALETTE.tileLetter;
      text(tile.letter, x + TRAY.tile / 2, TRAY.y + TRAY.height / 2 + 11, TILE_FONT, tile.golden ? PALETTE.goldenLetter : PALETTE.tileLetter, 'center', true);
      x += TRAY.tile + TRAY.gap;
    }
    if (tray.length === 0) {
      text('Click a letter or type it — ENTER spells your word', FIELD.width / 2, TRAY.y + TRAY.height / 2 + 8, 20, PALETTE.muted, 'center');
    } else {
      text('ENTER spells · BACKSPACE takes a letter back', FIELD.width / 2, TRAY.y + TRAY.height - 12, 14, PALETTE.muted, 'center');
    }
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left', true);
    text(levelLabel(state.level), FIELD.width / 2 - 120, 18, 28, PALETTE.text, 'center');
    text(wordsLabel(state.words), FIELD.width / 2 + 120, 18, 28, PALETTE.text, 'center');
    if (state.combo > 1) {
      text(comboLabel(state.combo), FIELD.width - 24, 18, 28, PALETTE.combo, 'right', true);
    } else {
      text(bestLabel(best), FIELD.width - 24, 18, 28, PALETTE.muted, 'right');
    }
    const feedback = state.feedback;
    if (feedback && state.elapsed < feedback.until) {
      context.textBaseline = 'alphabetic';
      const cx = FIELD.width / 2;
      const cy = BOARD.y + BOARD.height / 2;
      context.fillStyle = 'rgba(20, 24, 36, 0.72)';
      const w = context.measureText(feedback.text).width;
      context.fillRect(cx - w / 2 - 90, cy - 44, w + 180, 62);
      text(feedback.text, cx, cy, 34, feedback.kind === 'good' ? PALETTE.good : PALETTE.bad, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt) {
    // Dim the board behind the panel so half-hidden tiles read as background, not clutter.
    context.fillStyle = 'rgba(20, 24, 36, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.board;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.boardEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.combo, 'center');
  }

  const TITLE_LINES = [
    'Letters rain down. Catch them, spell real words,',
    'and clear them before a column buries you.',
    'Click a letter or type it · ENTER spells · BACKSPACE takes back',
    'Golden ★ letters double a word · quick chains raise your combo',
    '',
  ];
  const PAUSED_LINES = ['The letters will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the board and tray, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBoard(state);
    drawTray(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('LETTER AVALANCHE', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `Words spelled ${state.words}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Buried!', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
