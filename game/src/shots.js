// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed stretch, steered by a simple autopilot (find the longest word
// the board can spell, pick its letters one by one, spell it, repeat), so the frame is what a
// short game really looks like and the same seed always gives the same frame. The end scene
// scores a couple of words first, then the pilot stops and the columns fill and bury the
// player, as a hurried player is.

import { STEP } from './config.js';
import { WORDS } from './words.js';
import { EVENT_OVER } from './tiles.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const THINK_SECONDS = 0.4;
const PICK_SECONDS = 0.12;

/** The longest word the resting tiles can spell right now, with the tiles that spell it. */
function findWord(world) {
  const pool = world.availableTiles();
  let best = null;
  for (const word of WORDS) {
    if (word.length < 3) continue;
    const spare = pool.slice();
    const tiles = [];
    let ok = true;
    for (const letter of word.toUpperCase()) {
      let at = -1;
      for (let index = 0; index < spare.length; index += 1) {
        if (spare[index].letter === letter) { at = index; break; }
      }
      if (at === -1) { ok = false; break; }
      tiles.push(spare[at]);
      spare.splice(at, 1);
    }
    if (ok && (best === null || word.length > best.word.length)) best = { word, tiles };
  }
  return best;
}

/**
 * Steer the autopilot (find the longest word, pick its letters, spell it, repeat) until
 * `done(world)` says stop, or the world ends. The play and end scenes share this driver.
 */
function autopilot(world, done) {
  let plan = null;
  let thinkTimer = 0;
  let pickTimer = 0;
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    thinkTimer -= STEP;
    pickTimer -= STEP;
    let actions = null;
    if (plan === null) {
      if (thinkTimer <= 0) {
        thinkTimer = THINK_SECONDS;
        const found = findWord(world);
        if (found !== null) {
          plan = found.tiles.slice();
          pickTimer = 0;
        }
      }
    } else if (pickTimer <= 0) {
      if (plan.length > 0) {
        actions = { tile: plan.shift() };
        pickTimer = PICK_SECONDS;
      } else {
        actions = { submit: true };
        plan = null;
      }
    }
    const events = world.step(STEP, actions, false);
    if (events & EVENT_OVER) return;
    if (done(world)) return;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // Score a couple of words first, then stop playing: the columns fill and bury a player
    // who had a real round, so the end screen shows a score instead of a blank.
    autopilot(world, (w) => w.state.words >= 2);
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, null, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // Keep playing until the board has had time to fill (30 s), then stop on the next scored
  // word while its banner is still up.
  autopilot(world, (w) => {
    if (w.state.elapsed < 30) return false;
    const feedback = w.state.feedback;
    return feedback !== null && feedback.kind === 'good' && w.state.elapsed < feedback.until - 0.3;
  });
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
