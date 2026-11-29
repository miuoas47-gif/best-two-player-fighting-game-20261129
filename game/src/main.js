// Boot and the one loop: input is read every step, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// how to play, play (with pause), and match over.
//
// ?seed=N fixes the ember drift and the spark spray. ?shot=title|fight|
// fireball|ko (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BLOCK, EVENT_FIREBALL, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, PHASE_MATCH_END, PHASE_TITLE, resetMatch, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  world.phase = PHASE_TITLE;

  // Screen readers (and anyone watching the page's text) hear screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    audio.select();
    resetMatch(world);
    input.clearBuffers();
    screen = 'play';
    announce('Round 1. Kira versus Sena. Fight!');
  }

  function endMatch() {
    const winner = world.fighters[world.matchWinner];
    if (winner && winner.index === 0) {
      best += 1;
      saveBest(best);
    }
    announce(`${winner.def.name} wins the match. Press Enter for a rematch.`);
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.hit(true);
    else if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_FIREBALL) audio.fireball();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_ROUND_END) audio.round();
    if (events & EVENT_MATCH_END) endMatch();
  }

  // H opens How to Play from the title screen.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyH' && screen === 'title') {
      screen = 'howto';
      audio.unlock();
      audio.select();
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    // Read each gesture once per frame: the flags are consumed on read.
    const click = input.takeClick();
    const confirm = input.takeConfirm();
    const pause = input.takePause();
    if (click || confirm) audio.unlock();

    if (screen === 'title') {
      if (click || confirm) {
        startMatch();
        return;
      }
      stepWorld(world, [0, 0]); // embers drift; the fighters idle on stage
      renderer.draw(world, 'title');
      return;
    }

    if (screen === 'howto') {
      if (click || confirm) screen = 'title';
      renderer.draw(world, 'howto');
      return;
    }

    if (screen === 'paused') {
      if (click || pause || confirm) screen = 'play';
      renderer.draw(world, 'paused');
      return;
    }

    if (pause) {
      screen = 'paused';
      announce('Paused.');
      renderer.draw(world, 'paused');
      return;
    }

    while (accumulator >= STEP) {
      const events = stepWorld(world, [input.actions(0), input.actions(1)]);
      handleEvents(events);
      accumulator -= STEP;
      if (world.phase === PHASE_MATCH_END) screen = 'over';
    }
    if (screen === 'over' && (click || confirm)) {
      startMatch();
      return;
    }
    renderer.draw(world, 'play');
  }

  announce('Ember Clash. Two players, one screen. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
