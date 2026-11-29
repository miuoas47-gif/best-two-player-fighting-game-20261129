// Ember Clash — tuning constants. One place for every number the fight runs on,
// so a balance change never means hunting through the world or the renderer.

export const VIEW = { width: 1280, height: 720 };
/** localStorage key for the match-win count shown on the title screen. */
export const BEST_KEY = 'ember-clash-best';
export const FLOOR_Y = 600;
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;

/** The fighters' bodies, in pixels, on the 1280x720 stage. */
export const BODY = {
  width: 56,
  height: 150,
  crouchHeight: 112,
  walkSpeed: 235,
  jumpVelocity: -790,
  gravity: 2350,
  minX: 70,
  maxX: VIEW.width - 70,
};

/**
 * Every move, by id. startup/active/recovery are frames at 60 fps; range is the
 * reach of the attack box from the fighter's front edge; damage is hit points;
 * hitstun/blockstun are frames the target cannot act; knockback is px/s of
 * push; hitstop is frames the whole fight freezes on a clean hit.
 */
export const MOVES = {
  jab: {
    startup: 5, active: 3, recovery: 9, range: 64, damage: 5,
    hitstun: 13, blockstun: 9, knockback: 90, hitstop: 3, meterGain: 8,
  },
  heavy: {
    startup: 11, active: 4, recovery: 18, range: 98, damage: 12,
    hitstun: 20, blockstun: 13, knockback: 270, hitstop: 5, meterGain: 14,
  },
  jumpKick: {
    startup: 4, active: 99, recovery: 6, range: 72, damage: 9,
    hitstun: 16, blockstun: 11, knockback: 190, hitstop: 4, meterGain: 10,
  },
  fireball: {
    startup: 13, active: 1, recovery: 21, range: 0, damage: 8,
    hitstun: 15, blockstun: 11, knockback: 130, hitstop: 4, meterGain: 10,
    cooldown: 75, speed: 430, exSpeed: 640, exDamage: 14,
  },
};

/** Chip damage a blocked hit still deals. */
export const CHIP_DAMAGE = 1;
/** Meter gained by the fighter who takes a hit. */
export const METER_ON_TAKEN = 6;
/** Frames a pressed attack is remembered, so it still comes out at the end of recovery. */
export const INPUT_BUFFER_FRAMES = 7;
/** Frames of freeze on a knockout before the banner lands. */
export const KO_FREEZE_FRAMES = 42;

/** The two fighters: name, colours, and the palette the renderer paints them with. */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Knight',
    skin: '#f2b28c',
    main: '#d9382b',
    dark: '#8f1d16',
    light: '#ff7a3d',
    accent: '#ffc53d',
    bolt: '#ff9a3d',
    boltCore: '#ffe9a8',
  },
  {
    id: 'sena',
    name: 'SENA',
    title: 'Frost Warden',
    skin: '#cfe8ef',
    main: '#1f9db4',
    dark: '#0e5d70',
    light: '#7fe3f0',
    accent: '#b8f4ff',
    bolt: '#5fd4ea',
    boltCore: '#e6fbff',
  },
];

/** Key bindings, one set per player. */
export const KEYS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    jab: 'KeyF', heavy: 'KeyG', fireball: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    jab: 'Comma', heavy: 'Period', fireball: 'Slash',
  },
};
