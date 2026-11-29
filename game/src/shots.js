// Screenshot scenes: each one plays the real game forward from a fresh world
// for a fixed number of steps, steered by a scripted pilot that presses the
// same buttons a player would, so the frame is what a real match looks like
// and the same seed always gives the same frame. Nothing here draws anything
// the game itself does not draw.

import { ACTION_BLOCK, ACTION_FIREBALL, ACTION_HEAVY, ACTION_JAB, ACTION_JUMP, ACTION_LEFT, ACTION_RIGHT } from './input.js';
import { EVENT_HIT, EVENT_KO, PHASE_FIGHT, PHASE_ROUND_END, PHASE_TITLE, stepWorld } from './world.js';
import { MOVES, VIEW } from './config.js';

const SAMPLE_MAX_STEPS = 60 * 90;

function gap(world) {
  return Math.abs(world.fighters[1].x - world.fighters[0].x);
}

function toward(world, fighterIndex) {
  const me = world.fighters[fighterIndex];
  const other = world.fighters[1 - fighterIndex];
  return other.x > me.x ? ACTION_RIGHT : ACTION_LEFT;
}

/** Step the world with `script` until `stop` says so; returns true if it stopped. */
function runScript(world, script, stop, maxSteps = SAMPLE_MAX_STEPS) {
  for (let i = 0; i < maxSteps; i += 1) {
    const inputs = script(world, i);
    const events = stepWorld(world, inputs);
    if (stop(world, events, i)) return true;
  }
  return false;
}

function idle(f) {
  return f.state === 'idle' || f.state === 'walk';
}

function stageTitle(world) {
  world.phase = PHASE_TITLE;
  // Stand the fighters at the stage edges, clear of the title cards, so the
  // title frame shows them as well as the logo.
  world.fighters[0].x = 150;
  world.fighters[1].x = VIEW.width - 150;
  // Let the embers drift a little so the title frame is alive, and stop on a
  // frame where the start prompt is showing (it blinks every 30 frames).
  for (let i = 0; i < 60; i += 1) stepWorld(world, [0, 0]);
  return { screen: 'title' };
}

function stageFight(world) {
  let phase = 'approach';
  let waitUntilIdle = false;
  let jabsDone = 0;
  let heavyPressed = false;
  let stopIn = -1;
  const script = (w) => {
    const [f1, f2] = w.fighters;
    if (w.phase !== PHASE_FIGHT) return [0, 0];
    if (stopIn >= 0) return [0, 0];
    if (phase === 'approach') {
      if (gap(w) <= 100) {
        phase = 'trade';
        return [0, ACTION_JAB];
      }
      return [toward(w, 0), toward(w, 1)];
    }
    // Trade: P2 lands one jab, then P1 answers jab, jab, heavy.
    if (!idle(f1)) return [0, 0];
    if (jabsDone === 0) {
      // Wait for P2's jab to land first, then answer.
      if (f2.state === 'attack') return [0, 0];
      if (f1.hp < 100 || waitUntilIdle) {
        jabsDone = 1;
        return [ACTION_JAB, 0];
      }
      return [0, 0];
    }
    if (jabsDone === 1) {
      jabsDone = 2;
      return [ACTION_JAB, 0];
    }
    if (jabsDone === 2 && !heavyPressed) {
      heavyPressed = true;
      return [ACTION_HEAVY, 0];
    }
    return [0, 0];
  };
  const stop = (w, events) => {
    const [f1] = w.fighters;
    if (stopIn >= 0) {
      stopIn -= 1;
      return stopIn < 0;
    }
    if ((events & EVENT_HIT) !== 0 && f1.state === 'attack' && f1.move === 'heavy') {
      stopIn = 2; // two frozen hitstop frames, the spark at its brightest
      return false;
    }
    return false;
  };
  runScript(world, script, stop);
  return { screen: 'play' };
}

function stageFireball(world) {
  let fired = false;
  let jumped = false;
  let firedStep = -1;
  const script = (w, i) => {
    if (w.phase !== PHASE_FIGHT) return [0, 0];
    if (!fired) {
      fired = true;
      firedStep = i;
      return [0, ACTION_FIREBALL];
    }
    // Jump as the bolt closes in, so it passes underneath.
    if (!jumped && i - firedStep >= 38) {
      jumped = true;
      return [ACTION_JUMP, 0];
    }
    return [0, 0];
  };
  const stop = (w) => {
    const [f1] = w.fighters;
    const bolt = w.projectiles[0];
    // f.y is 0 on the floor and negative above it: -60 means 60 px airborne.
    return Boolean(bolt && bolt.x <= 520 && f1.y < -60 && !f1.grounded);
  };
  runScript(world, script, stop);
  return { screen: 'play' };
}

function stageKo(world) {
  let lastMove = 'heavy';
  const script = (w) => {
    const [f1, f2] = w.fighters;
    if (w.phase !== PHASE_FIGHT) return [0, 0];
    if (f2.hp <= 0) return [0, 0];
    if (!idle(f1)) return [0, 0];
    if (gap(w) > 100) return [toward(w, 0), 0];
    // Alternate heavy and jab until the other fighter falls.
    const next = lastMove === 'heavy' ? 'jab' : 'heavy';
    lastMove = next;
    return [next === 'heavy' ? ACTION_HEAVY : ACTION_JAB, 0];
  };
  const stop = (w, events) => {
    void events;
    return w.phase === PHASE_ROUND_END && w.phaseFrame >= 30;
  };
  runScript(world, script, stop);
  return { screen: 'play' };
}

/**
 * Set `world` to the named scene (title, fight, fireball or ko; any other name
 * is the title) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  // A fresh match every time: the scene never depends on an earlier one.
  world.fighters[0].wins = 0;
  world.fighters[1].wins = 0;
  world.round = 1;
  if (name === 'fight') return stageFight(world);
  if (name === 'fireball') return stageFireball(world);
  if (name === 'ko') return stageKo(world);
  return stageTitle(world);
}

export { MOVES, EVENT_KO };
