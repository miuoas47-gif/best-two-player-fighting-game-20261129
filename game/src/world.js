// The match: two fighters, their projectiles, the particles, the timer and the
// rounds. The world advances in fixed 1/60 s steps and tells the caller what
// happened in each step as an event bitmask, so the main loop can play sounds
// and the renderer can flash banners without knowing the rules.

import {
  BODY, FLOOR_Y, KO_FREEZE_FRAMES, MAX_METER, MOVES,
  ROUND_TIME, ROUNDS_TO_WIN, STEP, VIEW,
} from './config.js';
import {
  STATE_ATTACK, STATE_HIT, STATE_IDLE, STATE_KO, STATE_WIN, attackBox, createFighter,
  hurtbox, isBlocking, resetFighter, stepFighter, takeHit,
} from './fighter.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_FIREBALL = 32;
export const EVENT_JUMP = 64;

export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_FRAMES = 150; // "ROUND n" then "FIGHT!" before fists fly
const ROUND_END_FRAMES = 150;
const MATCH_END_FRAMES = 300;

/** A fresh match: round 1, both fighters at full health, intro banner up. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const world = {
    random,
    seed,
    frame: 0,
    fighters: [createFighter(0, 430), createFighter(1, VIEW.width - 430)],
    projectiles: [],
    particles: [],
    embers: [],
    phase: PHASE_INTRO,
    phaseFrame: 0,
    round: 1,
    timer: ROUND_TIME,
    timerFrames: 0,
    hitstop: 0,
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    koSlowmo: 0,
  };
  for (let i = 0; i < 42; i += 1) {
    world.embers.push({
      x: random() * VIEW.width,
      y: random() * VIEW.height,
      r: 1 + random() * 2.4,
      speed: 12 + random() * 26,
      drift: (random() - 0.5) * 14,
      phase: random() * Math.PI * 2,
    });
  }
  return world;
}

/** A fresh match from the title screen: same world, round 1, intro playing. */
export function resetMatch(world) {
  world.fighters[0].wins = 0;
  world.fighters[1].wins = 0;
  world.round = 1;
  world.matchWinner = -1;
  startRound(world);
}

/** Set both fighters up for `world.round` and play the intro banner. */
export function startRound(world) {
  resetFighter(world.fighters[0], 430);
  resetFighter(world.fighters[1], VIEW.width - 430);
  world.projectiles = [];
  world.particles = [];
  world.phase = PHASE_INTRO;
  world.phaseFrame = 0;
  world.timer = ROUND_TIME;
  world.timerFrames = 0;
  world.hitstop = 0;
  world.shake = 0;
  world.roundWinner = -1;
  world.koSlowmo = 0;
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** A burst of hit sparks at a stage point, in the attacker's accent colour. */
export function spawnSparks(world, x, y, colour, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 60,
      life: 14 + Math.floor(world.random() * 10),
      maxLife: 24,
      colour,
      size: 2 + world.random() * 3,
    });
  }
}

function spawnDust(world, x) {
  for (let i = 0; i < 6; i += 1) {
    world.particles.push({
      kind: 'dust',
      x: x + (world.random() - 0.5) * 40,
      y: FLOOR_Y - 4,
      vx: (world.random() - 0.5) * 60,
      vy: -20 - world.random() * 40,
      life: 18,
      maxLife: 18,
      colour: '#c9a37e',
      size: 3 + world.random() * 3,
    });
  }
}

/** Fire a projectile from `owner` (a fighter): full meter makes it an EX burst. */
function spawnFireball(world, owner) {
  const ex = owner.meter >= MAX_METER;
  if (ex) owner.meter = 0;
  const move = MOVES.fireball;
  const front = owner.x + (owner.facing * BODY.width) / 2;
  world.projectiles.push({
    owner: owner.index,
    x: front + owner.facing * 20,
    y: FLOOR_Y - 110, // chest height, in stage coordinates
    vx: owner.facing * (ex ? move.exSpeed : move.speed),
    damage: ex ? move.exDamage : move.damage,
    hitstun: move.hitstun,
    blockstun: move.blockstun,
    knockback: move.knockback,
    ex,
    life: 240,
    colour: owner.def.bolt,
    core: owner.def.boltCore,
  });
  return EVENT_FIREBALL;
}

function resolveAttack(world, attacker, defender, moveId) {
  const box = attackBox(attacker);
  if (!box) return 0;
  if (attacker.hasHit) return 0;
  const hb = hurtbox(defender);
  // Boxes are drawn from the floor up: convert both to stage coordinates.
  const attackStage = { x: box.x, y: FLOOR_Y - box.y - box.h, w: box.w, h: box.h };
  const hurtStage = { x: hb.x, y: FLOOR_Y - hb.y - hb.h, w: hb.w, h: hb.h };
  if (!overlap(attackStage, hurtStage)) return 0;
  attacker.hasHit = true;
  const move = MOVES[moveId];
  const blocked = isBlocking(defender) && defender.facing === -attacker.facing;
  const result = takeHit(defender, move, blocked);
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meterGain);
  const hitX = defender.x - attacker.facing * 30;
  const hitY = FLOOR_Y - 120;
  if (result === 'ko') {
    spawnSparks(world, hitX, hitY, attacker.def.accent, 26, 420);
    world.shake = 14;
    world.hitstop = 8;
    world.koSlowmo = KO_FREEZE_FRAMES;
    return EVENT_HIT | EVENT_KO;
  }
  if (result === 'block') {
    spawnSparks(world, hitX, hitY, '#9fd8ff', 8, 200);
    world.hitstop = 2;
    return EVENT_BLOCK;
  }
  spawnSparks(world, hitX, hitY, attacker.def.accent, 14, 320);
  world.shake = moveId === 'heavy' ? 7 : 3;
  world.hitstop = move.hitstop;
  return EVENT_HIT;
}

function resolveProjectile(world, p, target) {
  const box = { x: p.x - 14, y: p.y - 14, w: 28, h: 28 };
  const hb = hurtbox(target);
  const hurtStage = { x: hb.x, y: FLOOR_Y - hb.y - hb.h, w: hb.w, h: hb.h };
  if (!overlap(box, hurtStage)) return 0;
  const blocked = isBlocking(target) && target.facing === (p.vx > 0 ? -1 : 1);
  const move = {
    damage: p.damage, hitstun: p.hitstun, blockstun: p.blockstun, knockback: p.knockback,
  };
  const result = takeHit(target, move, blocked);
  spawnSparks(world, p.x, p.y, p.colour, result === 'ko' ? 22 : 10, 300);
  if (result === 'ko') {
    world.shake = 12;
    world.hitstop = 8;
    world.koSlowmo = KO_FREEZE_FRAMES;
    return EVENT_HIT | EVENT_KO;
  }
  if (result === 'block') return EVENT_BLOCK;
  world.hitstop = 4;
  world.shake = 4;
  return EVENT_HIT;
}

function stepParticles(world) {
  for (const p of world.particles) {
    p.life -= 1;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += p.kind === 'spark' ? 500 * STEP : -30 * STEP;
    p.vx *= 0.98;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const e of world.embers) {
    e.y -= e.speed * STEP;
    e.x += (Math.sin(world.frame * 0.02 + e.phase) * 0.6 + e.drift * 0.2) * STEP;
    if (e.y < -10) {
      e.y = VIEW.height + 10;
      e.x = world.random() * VIEW.width;
    }
  }
  if (world.shake > 0) world.shake -= 1;
}

function endRound(world, winner) {
  world.roundWinner = winner;
  world.fighters[winner].wins += 1;
  world.fighters[winner].state = STATE_WIN;
  world.fighters[winner].stateFrame = 0;
  world.phase = PHASE_ROUND_END;
  world.phaseFrame = 0;
  world.projectiles = [];
  return EVENT_ROUND_END;
}

/**
 * Advance the world one fixed step. `inputs` is [p1 actions, p2 actions].
 * Returns an event bitmask for this step.
 */
export function stepWorld(world, inputs) {
  world.frame += 1;
  let events = 0;

  if (world.hitstop > 0) {
    world.hitstop -= 1;
    stepParticles(world);
    return events; // the whole fight freezes: that is what hitstop is
  }
  if (world.koSlowmo > 0) {
    world.koSlowmo -= 1;
    stepParticles(world);
    // The fighters keep falling in slow motion while the fight is frozen.
    stepFighter(world.fighters[0], 0, world.fighters[1].x);
    stepFighter(world.fighters[1], 0, world.fighters[0].x);
    if (world.koSlowmo === 0 && world.phase === PHASE_FIGHT) {
      const loser = world.fighters.findIndex((f) => f.hp <= 0);
      const timedOut = world.timer <= 0;
      const winner = loser === -1
        ? (world.fighters[0].hp === world.fighters[1].hp ? -1 : (world.fighters[0].hp > world.fighters[1].hp ? 0 : 1))
        : 1 - loser;
      if (timedOut && winner === -1) {
        // A drawn round replays: nobody takes it.
        startRound(world);
        return EVENT_ROUND_END;
      }
      events |= endRound(world, winner);
    }
    return events;
  }

  stepParticles(world);

  if (world.phase === PHASE_INTRO) {
    world.phaseFrame += 1;
    if (world.phaseFrame >= INTRO_FRAMES) {
      world.phase = PHASE_FIGHT;
      world.phaseFrame = 0;
    }
    return events;
  }

  if (world.phase === PHASE_ROUND_END) {
    world.phaseFrame += 1;
    // The loser lies still; the winner idles in triumph.
    stepFighter(world.fighters[1 - world.roundWinner], 0, world.fighters[world.roundWinner].x);
    if (world.phaseFrame >= ROUND_END_FRAMES) {
      if (world.fighters[world.roundWinner].wins >= ROUNDS_TO_WIN) {
        world.matchWinner = world.roundWinner;
        world.phase = PHASE_MATCH_END;
        world.phaseFrame = 0;
        events |= EVENT_MATCH_END;
      } else {
        world.round += 1;
        startRound(world);
      }
    }
    return events;
  }

  if (world.phase === PHASE_MATCH_END) {
    world.phaseFrame += 1;
    return events;
  }

  if (world.phase !== PHASE_FIGHT) return events;

  // The clock.
  world.timerFrames += 1;
  if (world.timerFrames >= 60) {
    world.timerFrames = 0;
    world.timer = Math.max(0, world.timer - 1);
  }

  const [f1, f2] = world.fighters;
  const wasGrounded = [f1.grounded, f2.grounded];

  const spawn1 = stepFighter(f1, inputs[0], f2.x);
  const spawn2 = stepFighter(f2, inputs[1], f1.x);
  if (spawn1 === 'fireball') events |= spawnFireball(world, f1);
  if (spawn2 === 'fireball') events |= spawnFireball(world, f2);
  if (!f1.grounded && wasGrounded[0]) events |= EVENT_JUMP;
  if (!f2.grounded && wasGrounded[1]) events |= EVENT_JUMP;

  // Keep the fighters from walking through each other.
  const minGap = BODY.width - 6;
  const gap = f2.x - f1.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    f1.x = Math.max(BODY.minX, f1.x - push * dir);
    f2.x = Math.min(BODY.maxX, f2.x + push * dir);
  }

  // Melee hits.
  if (f1.state === STATE_ATTACK && f1.move !== 'fireball') events |= resolveAttack(world, f1, f2, f1.move);
  if (f2.state === STATE_ATTACK && f2.move !== 'fireball') events |= resolveAttack(world, f2, f1, f2.move);

  // Projectiles: fly, clash, and hit.
  for (const p of world.projectiles) {
    p.x += p.vx * STEP;
    p.life -= 1;
  }
  for (let i = world.projectiles.length - 1; i >= 0; i -= 1) {
    const p = world.projectiles[i];
    const target = world.fighters[1 - p.owner];
    if (p.life <= 0 || p.x < 20 || p.x > VIEW.width - 20) {
      world.projectiles.splice(i, 1);
      continue;
    }
    const hit = resolveProjectile(world, p, target);
    if (hit !== 0) {
      events |= hit;
      world.projectiles.splice(i, 1);
      continue;
    }
    for (let j = world.projectiles.length - 1; j >= 0; j -= 1) {
      const q = world.projectiles[j];
      if (q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < 24 && Math.abs(q.y - p.y) < 24) {
        spawnSparks(world, (p.x + q.x) / 2, (p.y + q.y) / 2, '#ffffff', 12, 260);
        world.projectiles.splice(Math.max(i, j), 1);
        world.projectiles.splice(Math.min(i, j), 1);
        break;
      }
    }
  }

  // A knockout or a timeout ends the round — after a beat of slow motion.
  const loser = world.fighters.findIndex((f) => f.hp <= 0);
  if (loser !== -1) {
    if (world.koSlowmo === 0) {
      world.koSlowmo = KO_FREEZE_FRAMES;
      events |= EVENT_KO;
    }
    return events;
  }
  if (world.timer <= 0 && world.koSlowmo === 0) {
    world.koSlowmo = KO_FREEZE_FRAMES;
    events |= EVENT_KO;
    return events;
  }

  // Dust where a fighter lands.
  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    if (f.grounded && !wasGrounded[i] && f.state !== STATE_KO) spawnDust(world, f.x);
  }
  return events;
}
