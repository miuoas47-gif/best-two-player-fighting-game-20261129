// One fighter: body, state machine and moves. The fighter knows nothing about
// the match — the world drives it, resolves hits against the other fighter and
// owns the timer and the rounds.

import { BODY, CHIP_DAMAGE, FIGHTERS, MAX_HP, MAX_METER, METER_ON_TAKEN, MOVES } from './config.js';
import { ACTION_BLOCK, ACTION_FIREBALL, ACTION_HEAVY, ACTION_JAB, ACTION_JUMP, ACTION_LEFT, ACTION_RIGHT } from './input.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** A fresh fighter standing at `x`, facing `facing` (1 = right, -1 = left). */
export function createFighter(index, x) {
  const def = FIGHTERS[index];
  return {
    index,
    def,
    x,
    y: 0, // height above the floor; 0 is standing on it
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: MAX_HP,
    meter: 0,
    wins: 0,
    state: STATE_IDLE,
    stateFrame: 0,
    stunFrames: 0,
    move: null,
    moveFrame: 0,
    hasHit: false,
    grounded: true,
    walkPhase: 0,
    fireballCooldown: 0,
  };
}

/** The fighter's hurtbox, in floor-up coordinates: bottom above the floor, height.
 * f.y is 0 on the floor and negative above it, so the height above the floor is -f.y. */
export function hurtbox(f) {
  const height = f.state === STATE_BLOCK ? BODY.crouchHeight : BODY.height;
  return {
    x: f.x - BODY.width / 2,
    y: -f.y,
    w: BODY.width,
    h: height,
  };
}

/** The attack box while a move is in its active frames, else null. */
export function attackBox(f) {
  if (f.state !== STATE_ATTACK || !f.move) return null;
  const move = MOVES[f.move];
  const activeStart = move.startup;
  const activeEnd = move.startup + move.active;
  if (f.moveFrame < activeStart || f.moveFrame >= activeEnd) return null;
  if (f.move === 'fireball') return null; // the projectile carries its own box
  const reach = move.range;
  const front = f.x + (f.facing * BODY.width) / 2;
  return {
    x: f.facing === 1 ? front : front - reach,
    y: (f.move === 'jumpKick' ? 40 : 62) - f.y,
    w: reach,
    h: f.move === 'jumpKick' ? 46 : 52,
  };
}

/** True while the fighter is standing their ground behind a guard. */
export function isBlocking(f) {
  return f.state === STATE_BLOCK && f.grounded;
}

/** True while the fighter cannot be told what to do. */
export function isBusy(f) {
  return (
    f.state === STATE_ATTACK ||
    f.state === STATE_HIT ||
    f.state === STATE_KO ||
    f.state === STATE_WIN
  );
}

function startMove(f, moveId) {
  f.state = STATE_ATTACK;
  f.move = moveId;
  f.moveFrame = 0;
  f.hasHit = false;
  f.stateFrame = 0;
  if (moveId === 'jumpKick') {
    // A jump kick keeps the fighter's upward motion; the move ends on landing.
    f.vy = Math.min(f.vy, -120);
  }
}

/** Apply a hit to `f`: damage, stun, knockback and meter. Returns 'hit' or 'block'. */
export function takeHit(f, move, blocked) {
  const damage = blocked ? CHIP_DAMAGE : move.damage;
  f.hp = Math.max(0, f.hp - damage);
  f.meter = Math.min(MAX_METER, f.meter + METER_ON_TAKEN);
  if (f.hp <= 0) {
    f.state = STATE_KO;
    f.stateFrame = 0;
    f.move = null;
    f.vx = f.facing * -260;
    f.vy = -260;
    f.grounded = false;
    return 'ko';
  }
  f.stunFrames = blocked ? move.blockstun : move.hitstun;
  f.state = blocked ? STATE_BLOCK : STATE_HIT;
  f.stateFrame = 0;
  f.move = null;
  f.vx = f.facing * -move.knockback * (blocked ? 0.35 : 1);
  if (!blocked) f.vy = 0;
  return blocked ? 'block' : 'hit';
}

/**
 * Advance one fighter one fixed step. `actions` is the input bit field for this
 * step; `opponentX` is where the other fighter stands, for facing and spacing.
 * Returns the move id when a fireball is spawned this step, else null.
 */
export function stepFighter(f, actions, opponentX) {
  f.stateFrame += 1;
  if (f.fireballCooldown > 0) f.fireballCooldown -= 1;

  if (f.state === STATE_KO || f.state === STATE_WIN) {
    stepPhysics(f);
    return null;
  }

  if (f.state === STATE_HIT) {
    stepPhysics(f);
    f.stunFrames -= 1;
    if (f.stunFrames <= 0) {
      f.state = STATE_IDLE;
      f.stateFrame = 0;
    }
    return null;
  }

  if (f.state === STATE_BLOCK && f.stunFrames > 0) {
    // Blockstun: the guard holds and the fighter cannot act yet.
    stepPhysics(f);
    f.stunFrames -= 1;
    return null;
  }

  if (f.state === STATE_ATTACK) {
    f.moveFrame += 1;
    const move = MOVES[f.move];
    if (f.move === 'fireball' && f.moveFrame === move.startup) {
      // The projectile leaves the hands on its startup frame.
      if (f.grounded) f.vx = 0;
      return 'fireball';
    }
    const total = move.startup + move.active + move.recovery;
    if (f.move === 'jumpKick') {
      stepPhysics(f);
      if (f.grounded && f.stateFrame > 2) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
        f.move = null;
      }
      return null;
    }
    stepPhysics(f);
    if (f.moveFrame >= total) {
      f.state = STATE_IDLE;
      f.stateFrame = 0;
      f.move = null;
    }
    return null;
  }

  // Idle, walk, jump and block: the fighter takes orders.
  const toward = opponentX > f.x ? 1 : -1;
  f.facing = toward;
  const wantLeft = (actions & ACTION_LEFT) !== 0;
  const wantRight = (actions & ACTION_RIGHT) !== 0;
  const moveDir = (wantRight ? 1 : 0) - (wantLeft ? 1 : 0);

  if (f.grounded && (actions & ACTION_BLOCK) !== 0 && moveDir === 0) {
    f.state = STATE_BLOCK;
    f.vx = 0;
  } else if (f.grounded && moveDir !== 0) {
    f.state = STATE_WALK;
    f.vx = moveDir * BODY.walkSpeed;
    f.walkPhase += 0.22;
  } else if (f.grounded) {
    f.state = STATE_IDLE;
    f.vx = 0;
  }

  if (f.grounded && (actions & ACTION_JUMP) !== 0) {
    f.vy = BODY.jumpVelocity;
    f.grounded = false;
    f.state = STATE_JUMP;
    f.vx = moveDir * BODY.walkSpeed * 0.9;
  }

  if (!f.grounded) {
    if ((actions & ACTION_HEAVY) !== 0 && f.state !== STATE_ATTACK) {
      startMove(f, 'jumpKick');
      return null;
    }
    if ((actions & ACTION_JAB) !== 0 && f.state !== STATE_ATTACK) {
      startMove(f, 'jumpKick');
      return null;
    }
    f.state = STATE_JUMP;
  }

  if (f.grounded) {
    if ((actions & ACTION_FIREBALL) !== 0 && f.fireballCooldown <= 0) {
      startMove(f, 'fireball');
      f.fireballCooldown = MOVES.fireball.cooldown + 34;
      return null;
    }
    if ((actions & ACTION_HEAVY) !== 0) {
      startMove(f, 'heavy');
      return null;
    }
    if ((actions & ACTION_JAB) !== 0) {
      startMove(f, 'jab');
      return null;
    }
  }

  stepPhysics(f);
  return null;
}

/** Gravity, floor and wall clamps, with knockback decay. */
function stepPhysics(f) {
  if (!f.grounded) {
    f.vy += BODY.gravity * (1 / 60);
    f.y += f.vy * (1 / 60);
    if (f.y >= 0) {
      f.y = 0;
      f.vy = 0;
      f.grounded = true;
      if (f.state === STATE_JUMP) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
      }
    }
  }
  f.x += f.vx * (1 / 60);
  if (f.grounded) f.vx *= 0.86;
  else f.vx *= 0.995;
  if (Math.abs(f.vx) < 4) f.vx = 0;
  if (f.x < BODY.minX) f.x = BODY.minX;
  if (f.x > BODY.maxX) f.x = BODY.maxX;
}

/** Reset a fighter for a new round, keeping the match wins. */
export function resetFighter(f, x) {
  f.x = x;
  f.y = 0;
  f.vx = 0;
  f.vy = 0;
  f.hp = MAX_HP;
  f.meter = 0;
  f.state = STATE_IDLE;
  f.stateFrame = 0;
  f.stunFrames = 0;
  f.move = null;
  f.moveFrame = 0;
  f.hasHit = false;
  f.grounded = true;
  f.fireballCooldown = 0;
}
