// Keyboard and pointer input. Typed letters are queued and taken once by the loop, so a
// fast typist never loses a letter and never picks one twice. One-shot presses (start or
// restart, pause, spell, take back) are queued as flags and taken once, so a press between
// two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_UNPICK = 8;

const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Space']);

export function createInput(target) {
  let actions = 0;
  const letters = [];
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_SUBMIT;
    } else if (event.code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_UNPICK;
    } else if (/^Key[A-Z]$/.test(event.code)) {
      if (!event.repeat) letters.push(event.code.slice(3).toLowerCase());
    } else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup; letters are one-shot, so
  // nothing sticks, but a click queue left over a hidden tab is dropped on blur.
  window.addEventListener('blur', () => {
    letters.length = 0;
    clicks.length = 0;
  });
  target.addEventListener('pointerdown', (event) => {
    clicks.push({ x: event.clientX, y: event.clientY });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Typed letters since the last call, in order. */
    takeLetters() {
      return letters.splice(0, letters.length);
    },
    /** Clicks since the last call, in client pixels. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
