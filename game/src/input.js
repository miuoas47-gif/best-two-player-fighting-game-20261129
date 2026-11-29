// Keyboard and mouse input, one reader for both players. Attacks and jumps are
// edge-triggered and held in a short buffer (INPUT_BUFFER_FRAMES), so a press
// made a few frames before recovery ends still comes out — inputs fire when the
// player means them, not only on the exact frame. Movement and block are level.

import { INPUT_BUFFER_FRAMES, KEYS } from './config.js';

/** Bit flags for one player's actions in one step. */
export const ACTION_LEFT = 1;
export const ACTION_RIGHT = 2;
export const ACTION_JUMP = 4;
export const ACTION_BLOCK = 8;
export const ACTION_JAB = 16;
export const ACTION_HEAVY = 32;
export const ACTION_FIREBALL = 64;
export const ACTION_CONFIRM = 128;
export const ACTION_PAUSE = 256;

const EDGE_ACTIONS = [
  ['jump', ACTION_JUMP],
  ['jab', ACTION_JAB],
  ['heavy', ACTION_HEAVY],
  ['fireball', ACTION_FIREBALL],
];

export function createInput(canvas) {
  const down = new Set();
  /** Buffered edge presses, per player: action bit -> frames left. */
  const buffers = [new Map(), new Map()];
  let click = null;
  let confirmPressed = false;
  let pausePressed = false;

  function codeOf(player, action) {
    return KEYS[player === 0 ? 'p1' : 'p2'][action];
  }

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    down.add(code);
    if (code === 'Enter' || code === 'Space') confirmPressed = true;
    if (code === 'KeyP' || code === 'Escape') pausePressed = true;
    for (let p = 0; p < 2; p += 1) {
      for (const [action, bit] of EDGE_ACTIONS) {
        if (code === codeOf(p, action)) buffers[p].set(bit, INPUT_BUFFER_FRAMES);
      }
    }
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  function level(player) {
    let bits = 0;
    if (down.has(codeOf(player, 'left'))) bits |= ACTION_LEFT;
    if (down.has(codeOf(player, 'right'))) bits |= ACTION_RIGHT;
    if (down.has(codeOf(player, 'block'))) bits |= ACTION_BLOCK;
    return bits;
  }

  return {
    /**
     * One step's actions for `player` (0 or 1): level bits plus any buffered
     * edge press. Buffered presses are consumed by this call.
     */
    actions(player) {
      let bits = level(player);
      const buf = buffers[player];
      for (const [bit, frames] of [...buf.entries()]) {
        bits |= bit;
        if (frames <= 1) buf.delete(bit);
        else buf.set(bit, frames - 1);
      }
      return bits;
    },
    /** True while the player holds the block key. */
    blocking(player) {
      return down.has(codeOf(player, 'block'));
    },
    /** True while the player holds toward the opponent (used for nothing yet). */
    takeConfirm() {
      const value = confirmPressed;
      confirmPressed = false;
      return value;
    },
    takePause() {
      const value = pausePressed;
      pausePressed = false;
      return value;
    },
    /** The latest click in canvas pixels, or null; consumed by this call. */
    takeClick() {
      const value = click;
      click = null;
      return value;
    },
    /** Drop any buffered presses (round transitions, screenshots). */
    clearBuffers() {
      buffers[0].clear();
      buffers[1].clear();
    },
  };
}
