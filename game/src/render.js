// Everything the eye sees: the sunset dojo, the two fighters, the sparks, the
// health bars and the banners. The renderer reads the world and paints it; it
// never changes the world. All drawing is procedural canvas art — no images,
// no fonts from the network — so the game runs from its own files alone.

import { BODY, FIGHTERS, FLOOR_Y, MAX_HP, MAX_METER, VIEW } from './config.js';
import {
  PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END,
} from './world.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN } from './fighter.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(20, 8, 4, 0.9)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function drawStage(world) {
    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#2b1055');
    sky.addColorStop(0.45, '#7a2d6e');
    sky.addColorStop(0.75, '#ff7e3d');
    sky.addColorStop(1, '#ffc46b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, FLOOR_Y + 2);

    // The low sun, with its glow.
    const sunGlow = ctx.createRadialGradient(640, 330, 20, 640, 330, 260);
    sunGlow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
    sunGlow.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(340, 30, 600, 600);
    ctx.fillStyle = '#ffe6a3';
    ctx.beginPath();
    ctx.arc(640, 330, 74, 0, TAU);
    ctx.fill();

    // Mountain ridges, far then near.
    ctx.fillStyle = '#4a2364';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= VIEW.width; x += 80) {
      ctx.lineTo(x, 470 - 70 * Math.abs(Math.sin(x * 0.004 + 1.2)) - 20 * Math.sin(x * 0.011));
    }
    ctx.lineTo(VIEW.width, FLOOR_Y);
    ctx.lineTo(0, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33184a';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    for (let x = 0; x <= VIEW.width; x += 64) {
      ctx.lineTo(x, 520 - 46 * Math.abs(Math.sin(x * 0.006 + 4)) - 12 * Math.sin(x * 0.017 + 2));
    }
    ctx.lineTo(VIEW.width, FLOOR_Y);
    ctx.lineTo(0, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    drawTorii(640, 505);

    // Torches at the stage edges, flames flickering on the world clock.
    drawTorch(108, world.frame);
    drawTorch(VIEW.width - 108, world.frame);

    // Wooden floor.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW.height);
    floor.addColorStop(0, '#7a4a26');
    floor.addColorStop(1, '#3d2210');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
    ctx.strokeStyle = 'rgba(30, 14, 4, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const y = FLOOR_Y + 8 + i * 24;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    for (let i = -6; i <= 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(640 + i * 130, FLOOR_Y);
      ctx.lineTo(640 + i * 260, VIEW.height);
      ctx.stroke();
    }
    // Centre emblem.
    ctx.strokeStyle = 'rgba(255, 197, 61, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(640, FLOOR_Y + 58, 52, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, FLOOR_Y + 58, 34, 0, TAU);
    ctx.stroke();

    // Drifting embers.
    for (const e of world.embers) {
      const twinkle = 0.45 + 0.4 * Math.sin(world.frame * 0.06 + e.phase);
      ctx.fillStyle = `rgba(255, ${Math.floor(140 + 60 * twinkle)}, 60, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawTorii(x, baseY) {
    ctx.fillStyle = '#4a1420';
    // Pillars.
    ctx.fillRect(x - 78, baseY - 132, 16, 132);
    ctx.fillRect(x + 62, baseY - 132, 16, 132);
    // Upper lintel, curved.
    ctx.beginPath();
    ctx.moveTo(x - 108, baseY - 132);
    ctx.quadraticCurveTo(x, baseY - 156, x + 108, baseY - 132);
    ctx.lineTo(x + 100, baseY - 116);
    ctx.quadraticCurveTo(x, baseY - 136, x - 100, baseY - 116);
    ctx.closePath();
    ctx.fill();
    // Lower lintel and centre plaque.
    ctx.fillRect(x - 88, baseY - 96, 176, 12);
    ctx.fillRect(x - 10, baseY - 116, 20, 34);
  }

  function drawTorch(x, frame) {
    ctx.strokeStyle = '#2c1a0c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y);
    ctx.lineTo(x, FLOOR_Y - 92);
    ctx.stroke();
    ctx.fillStyle = '#3a2410';
    ctx.fillRect(x - 12, FLOOR_Y - 104, 24, 14);
    const flick = Math.sin(frame * 0.35 + x) * 4 + Math.sin(frame * 0.9) * 2;
    const flame = ctx.createLinearGradient(0, FLOOR_Y - 160, 0, FLOOR_Y - 100);
    flame.addColorStop(0, '#ffe9a8');
    flame.addColorStop(0.5, '#ff9a3d');
    flame.addColorStop(1, '#d9382b');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y - 158 + flick * 0.4);
    ctx.quadraticCurveTo(x + 16, FLOOR_Y - 128, x + 6, FLOOR_Y - 102);
    ctx.quadraticCurveTo(x, FLOOR_Y - 96, x - 6, FLOOR_Y - 102);
    ctx.quadraticCurveTo(x - 16, FLOOR_Y - 128, x, FLOOR_Y - 158 + flick * 0.4);
    ctx.fill();
  }

  /**
   * One fighter, drawn in local space: feet at (0, 0), facing right, up is -y.
   * The caller translates to the fighter's feet and mirrors by facing.
   */
  function drawFighter(f) {
    const d = f.def;
    const frame = f.stateFrame;
    const t = f.walkPhase;
    ctx.save();
    ctx.translate(f.x, FLOOR_Y + f.y);
    ctx.scale(f.facing, 1);

    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4 - f.y, 46 - Math.min(24, -f.y * 0.12), 8, 0, 0, TAU);
    ctx.fill();

    if (f.state === STATE_KO) {
      drawKnockedOut(f, d);
      ctx.restore();
      return;
    }

    let lean = 0;
    let crouch = 0;
    if (f.state === STATE_HIT) lean = -0.28;
    if (f.state === STATE_BLOCK) {
      crouch = 22;
      lean = 0.1;
    }
    if (f.state === STATE_ATTACK && f.move === 'heavy') lean = 0.14;
    if (f.state === STATE_WIN) lean = -0.06;

    ctx.translate(0, crouch);
    ctx.rotate(lean);

    // Cloak / cape, flowing behind.
    const wave = Math.sin((f.walkPhase * 2 + frame * 0.08) * 1.4) * 5;
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.moveTo(-6, -146);
    ctx.quadraticCurveTo(-44, -110 + wave, -38, -52);
    ctx.quadraticCurveTo(-20, -58, -12, -84);
    ctx.closePath();
    ctx.fill();

    // Legs.
    const hipY = -78;
    let frontFoot = { x: 16, y: 0 };
    let backFoot = { x: -16, y: 0 };
    if (f.state === STATE_WALK) {
      frontFoot = { x: 16 + Math.sin(t) * 16, y: -Math.max(0, Math.cos(t)) * 8 };
      backFoot = { x: -16 - Math.sin(t) * 16, y: -Math.max(0, -Math.cos(t)) * 8 };
    }
    if (f.state === STATE_JUMP) {
      frontFoot = { x: 12, y: -26 };
      backFoot = { x: -12, y: -16 };
    }
    if (f.state === STATE_BLOCK) {
      frontFoot = { x: 20, y: 0 };
      backFoot = { x: -20, y: 0 };
    }
    const kicking = f.state === STATE_ATTACK && (f.move === 'heavy' || f.move === 'jumpKick');
    if (kicking) {
      const reach = f.move === 'heavy' ? 92 : 66;
      const lift = f.move === 'heavy' ? -92 : -70;
      limb(ctx, -6, hipY, -16, 0, 13, d.dark);
      limb(ctx, 4, hipY, reach, lift, 13, d.main);
      limb(ctx, reach, lift, reach + 16, lift + 4, 11, d.light);
    } else {
      limb(ctx, -6, hipY, backFoot.x, backFoot.y, 13, d.dark);
      limb(ctx, 6, hipY, frontFoot.x, frontFoot.y, 13, d.main);
    }

    // Torso.
    ctx.fillStyle = d.main;
    ctx.beginPath();
    ctx.moveTo(-20, hipY + 4);
    ctx.lineTo(-24, -128);
    ctx.quadraticCurveTo(0, -140, 24, -128);
    ctx.lineTo(20, hipY + 4);
    ctx.closePath();
    ctx.fill();
    // Chest plate / sash.
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.moveTo(-22, -118);
    ctx.lineTo(22, -118);
    ctx.lineTo(18, -100);
    ctx.lineTo(-18, -100);
    ctx.closePath();
    ctx.fill();
    // Belt.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-21, -84, 42, 8);

    // Head.
    const headY = -142;
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(6, headY, 15, 0, TAU);
    ctx.fill();
    if (f.index === 0) {
      // Kira's horned helm.
      ctx.fillStyle = d.dark;
      ctx.beginPath();
      ctx.arc(6, headY - 2, 16, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.moveTo(-8, headY - 10);
      ctx.lineTo(-26, headY - 30);
      ctx.lineTo(-4, headY - 18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, headY - 12);
      ctx.lineTo(30, headY - 26);
      ctx.lineTo(20, headY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d.light;
      ctx.fillRect(-2, headY - 18, 18, 5);
    } else {
      // Sena's hood.
      ctx.fillStyle = d.dark;
      ctx.beginPath();
      ctx.moveTo(-12, headY + 8);
      ctx.quadraticCurveTo(-14, headY - 26, 8, headY - 24);
      ctx.quadraticCurveTo(24, headY - 22, 20, headY + 6);
      ctx.quadraticCurveTo(6, headY - 2, -12, headY + 8);
      ctx.fill();
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.moveTo(6, headY - 24);
      ctx.lineTo(16, headY - 34);
      ctx.lineTo(14, headY - 20);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#14100c';
    ctx.fillRect(12, headY - 4, 4, 3);

    // Arms.
    const shoulderY = -124;
    const punching = f.state === STATE_ATTACK && f.move === 'jab';
    const casting = f.state === STATE_ATTACK && f.move === 'fireball';
    if (f.state === STATE_BLOCK) {
      // Guard up in front, with a faint guard shimmer.
      limb(ctx, -4, shoulderY, 22, -108, 11, d.dark);
      limb(ctx, 8, shoulderY, 30, -96, 11, d.main);
      ctx.strokeStyle = 'rgba(159, 216, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(30, -100, 20, -1.2, 1.2);
      ctx.stroke();
    } else if (punching) {
      const ext = f.moveFrame >= 5 ? 1 : f.moveFrame / 5;
      limb(ctx, -4, shoulderY, -14, -96, 11, d.dark);
      limb(ctx, 8, shoulderY, 8 + 62 * ext, -118, 11, d.main);
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(10 + 62 * ext, -118, 8, 0, TAU);
      ctx.fill();
    } else if (casting) {
      const charge = f.moveFrame < 13 ? f.moveFrame / 13 : 1;
      limb(ctx, -4, shoulderY, -14, -96, 11, d.dark);
      limb(ctx, 8, shoulderY, 40, -118, 11, d.main);
      const glow = ctx.createRadialGradient(46, -118, 2, 46, -118, 26 * charge + 4);
      glow.addColorStop(0, d.boltCore);
      glow.addColorStop(0.6, d.bolt);
      glow.addColorStop(1, 'rgba(255, 154, 61, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(46, -118, 26 * charge + 4, 0, TAU);
      ctx.fill();
    } else if (f.state === STATE_WIN) {
      const raise = Math.sin(frame * 0.15) * 6;
      limb(ctx, -4, shoulderY, -16, -92, 11, d.dark);
      limb(ctx, 8, shoulderY, 22, -168 + raise, 11, d.main);
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(22, -168 + raise, 8, 0, TAU);
      ctx.fill();
    } else if (f.state === STATE_HIT) {
      limb(ctx, -4, shoulderY, -20, -150, 11, d.dark);
      limb(ctx, 8, shoulderY, -6, -152, 11, d.main);
    } else {
      const swing = f.state === STATE_WALK ? Math.sin(t) * 8 : Math.sin(frame * 0.05) * 2;
      limb(ctx, -4, shoulderY, -12, -92, 11, d.dark);
      limb(ctx, 8, shoulderY, 16, -96 + swing, 11, d.main);
    }

    ctx.restore();
  }

  function drawKnockedOut(f, d) {
    // Lying flat, head toward the side they were facing away from.
    ctx.rotate(f.facing * 0.12);
    ctx.fillStyle = d.main;
    rr(ctx, -72, -26, 132, 30, 12);
    ctx.fill();
    ctx.fillStyle = d.dark;
    rr(ctx, -72, -26, 34, 30, 12);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(66, -12, 14, 0, TAU);
    ctx.fill();
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.arc(66, -14, 15, Math.PI, 0);
    ctx.fill();
    limb(ctx, -58, -24, -84, -40, 11, d.dark);
    limb(ctx, -58, -8, -88, -6, 11, d.main);
    limb(ctx, 56, -22, 84, -34, 11, d.main);
    limb(ctx, 56, -6, 88, 4, 11, d.dark);
    // Dizzy stars.
    ctx.fillStyle = d.accent;
    for (let i = 0; i < 3; i += 1) {
      const a = f.stateFrame * 0.08 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(66 + Math.cos(a) * 26, -34 + Math.sin(a) * 8, 3, 0, TAU);
      ctx.fill();
    }
  }

  function drawProjectiles(world) {
    for (const p of world.projectiles) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.ex ? 34 : 24);
      glow.addColorStop(0, p.core);
      glow.addColorStop(0.45, p.colour);
      glow.addColorStop(1, 'rgba(255, 154, 61, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.ex ? 34 : 24, 0, TAU);
      ctx.fill();
      // A comet tail behind the bolt.
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 8);
      ctx.lineTo(p.x - Math.sign(p.vx) * 44, p.y);
      ctx.lineTo(p.x, p.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.core;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.ex ? 11 : 8, 0, TAU);
      ctx.fill();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.colour;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - p.size * 2, p.y);
        ctx.lineTo(p.x + p.size * 2, p.y);
        ctx.moveTo(p.x, p.y - p.size * 2);
        ctx.lineTo(p.x, p.y + p.size * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = alpha * 0.7;
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawHealthBar(x, y, w, hp, fill, flip) {
    ctx.fillStyle = 'rgba(12, 6, 4, 0.85)';
    rr(ctx, x, y, w, 26, 6);
    ctx.fill();
    const frac = Math.max(0, hp / MAX_HP);
    const inner = w - 8;
    const fw = Math.max(0, inner * frac);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, fill);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    if (flip) rr(ctx, x + 4 + (inner - fw), y + 4, fw, 18, 4);
    else rr(ctx, x + 4, y + 4, fw, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, 26, 6);
    ctx.stroke();
    // Ticks every 25 HP.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i += 1) {
      const tx = x + 4 + (inner * i) / 4;
      ctx.beginPath();
      ctx.moveTo(tx, y + 4);
      ctx.lineTo(tx, y + 22);
      ctx.stroke();
    }
  }

  function drawHud(world) {
    const [f1, f2] = world.fighters;
    // Names.
    text(ctx, `${FIGHTERS[0].name} · ${FIGHTERS[0].title}`, 40, 22, 17, '#ffd9a8', 'left');
    text(ctx, `${FIGHTERS[1].name} · ${FIGHTERS[1].title}`, 1240, 22, 17, '#cfeef7', 'right');
    // Health bars: P1 drains toward the centre, P2 the same from the right.
    drawHealthBar(40, 36, 520, f1.hp, '#ff5a2a', false);
    drawHealthBar(720, 36, 520, f2.hp, '#2ec4e6', true);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < f1.wins ? '#ffc53d' : 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(52 + i * 26, 78, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = i < f2.wins ? '#ffc53d' : 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(1228 - i * 26, 78, 8, 0, TAU);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(12, 6, 4, 0.85)';
    ctx.beginPath();
    ctx.arc(640, 52, 32, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffc53d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, 52, 32, 0, TAU);
    ctx.stroke();
    text(ctx, String(world.timer), 640, 53, 30, world.timer <= 10 ? '#ff5a2a' : '#ffffff');

    // Meter bars.
    drawMeter(40, 676, f1, false);
    drawMeter(1240, 676, f2, true);
  }

  function drawMeter(x, y, f, flip) {
    const w = 300;
    const bx = flip ? x - w : x;
    const label = f.index === 0 ? 'EMBER' : 'FROST';
    text(ctx, f.meter >= MAX_METER ? 'BURST READY' : label, flip ? x : x + 0, y - 12, 12, '#ffd9a8', flip ? 'right' : 'left');
    ctx.fillStyle = 'rgba(12, 6, 4, 0.8)';
    rr(ctx, bx, y, w, 12, 6);
    ctx.fill();
    const frac = f.meter / MAX_METER;
    const grad = ctx.createLinearGradient(bx, y, bx + w, y);
    grad.addColorStop(0, f.def.light);
    grad.addColorStop(1, f.def.accent);
    ctx.fillStyle = grad;
    if (flip) rr(ctx, bx + (w - 8) * (1 - frac) + 4, y + 2, (w - 8) * frac, 8, 4);
    else rr(ctx, bx + 4, y + 2, (w - 8) * frac, 8, 4);
    ctx.fill();
    if (f.meter >= MAX_METER) {
      ctx.strokeStyle = 'rgba(255, 197, 61, 0.9)';
      ctx.lineWidth = 2;
      rr(ctx, bx, y, w, 12, 6);
      ctx.stroke();
    }
  }

  function banner(str, y, size, colour, sub) {
    text(ctx, str, 640, y, size, colour);
    if (sub) text(ctx, sub, 640, y + size * 0.75, Math.round(size * 0.32), '#ffffff');
  }

  function drawBanners(world) {
    if (world.phase === PHASE_INTRO) {
      if (world.phaseFrame < 90) {
        banner(`ROUND ${world.round}`, 300, 84, '#ffffff');
      } else {
        banner('FIGHT!', 300, 110, '#ffc53d');
      }
    } else if (world.phase === PHASE_ROUND_END) {
      if (world.roundWinner >= 0) {
        const winner = world.fighters[world.roundWinner];
        banner('K.O.!', 260, 120, '#ff5a2a', `${winner.def.name} TAKES ROUND ${world.round}`);
      }
    } else if (world.phase === PHASE_MATCH_END) {
      const winner = world.fighters[world.matchWinner];
      banner(`${winner.def.name} WINS THE MATCH`, 280, 72, '#ffc53d', 'PRESS ENTER OR CLICK FOR A REMATCH');
    }
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(16, 6, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Logo, flame gradient with a dark outline.
    ctx.font = '900 96px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 8, 4, 0.9)';
    ctx.strokeText('EMBER CLASH', 640, 165);
    const logoGrad = ctx.createLinearGradient(0, 110, 0, 220);
    logoGrad.addColorStop(0, '#ffe9a8');
    logoGrad.addColorStop(0.5, '#ff9a3d');
    logoGrad.addColorStop(1, '#ff5a2a');
    ctx.fillStyle = logoGrad;
    ctx.fillText('EMBER CLASH', 640, 165);
    text(ctx, 'A TWO-PLAYER FIGHTING GAME · BEST OF 3 ROUNDS', 640, 232, 22, '#ffd9a8');
    // Fighter cards.
    drawCard(300, 300, FIGHTERS[0], 'PLAYER 1', 'A / D MOVE · W JUMP · S BLOCK', 'F JAB · G HEAVY KICK · H FIREBALL');
    drawCard(980, 300, FIGHTERS[1], 'PLAYER 2', '← / → MOVE · ↑ JUMP · ↓ BLOCK', ', JAB · . HEAVY KICK · / FIREBALL');
    // Start prompt, blinking on the world clock.
    if (Math.floor(world.frame / 30) % 2 === 0) {
      text(ctx, 'CLICK OR PRESS ENTER TO START', 640, 560, 30, '#ffffff');
    }
    text(ctx, 'H — HOW TO PLAY      ·      FIRST TO 2 ROUNDS WINS', 640, 610, 18, '#ffd9a8');
    text(ctx, 'BLOCK TO CHIP AWAY NOTHING · FULL METER EMPOWERS YOUR FIREBALL', 640, 644, 16, 'rgba(255, 217, 168, 0.75)');
  }

  function drawCard(cx, y, def, player, line1, line2) {
    ctx.fillStyle = 'rgba(12, 6, 4, 0.72)';
    rr(ctx, cx - 190, y - 60, 380, 200, 14);
    ctx.fill();
    ctx.strokeStyle = def.main;
    ctx.lineWidth = 3;
    rr(ctx, cx - 190, y - 60, 380, 200, 14);
    ctx.stroke();
    text(ctx, player, cx, y - 34, 16, def.accent);
    text(ctx, def.name, cx, y + 2, 34, '#ffffff');
    text(ctx, def.title, cx, y + 32, 16, def.light);
    text(ctx, line1, cx, y + 74, 14, '#ffd9a8');
    text(ctx, line2, cx, y + 98, 14, '#ffd9a8');
  }

  function drawHowTo(world) {
    ctx.fillStyle = 'rgba(16, 6, 24, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'HOW TO PLAY', 640, 90, 56, '#ffc53d');
    const rows = [
      ['MOVE', 'A / D', '← / →'],
      ['JUMP', 'W', '↑'],
      ['BLOCK (hold)', 'S', '↓'],
      ['JAB — fast, short reach', 'F', ','],
      ['HEAVY KICK — long reach, slow', 'G', '.'],
      ['FIREBALL — projectile', 'H', '/'],
      ['JUMP KICK — attack in the air', 'F or G in air', ', or . in air'],
    ];
    text(ctx, 'PLAYER 1 — KIRA', 330, 170, 22, '#ffb199', 'center');
    text(ctx, 'PLAYER 2 — SENA', 950, 170, 22, '#a5ecff', 'center');
    let y = 210;
    for (const [move, p1, p2] of rows) {
      text(ctx, move, 640, y, 19, '#ffffff');
      text(ctx, p1, 330, y, 19, '#ffd9a8');
      text(ctx, p2, 950, y, 19, '#ffd9a8');
      y += 40;
    }
    text(ctx, 'Blocking stops all damage but 1 chip. Hits build meter — at full meter your', 640, y + 26, 18, '#ffd9a8');
    text(ctx, 'fireball becomes a BURST: faster, stronger, worth the wait.', 640, y + 52, 18, '#ffd9a8');
    text(ctx, 'First to 2 rounds takes the match. 60 seconds a round — on time, most health wins.', 640, y + 78, 18, '#ffd9a8');
    if (Math.floor(world.frame / 30) % 2 === 0) {
      text(ctx, 'PRESS ENTER OR CLICK TO GO BACK', 640, 660, 20, '#ffffff');
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16, 6, 24, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', 640, 330, 72, '#ffffff');
    text(ctx, 'PRESS P OR CLICK TO RESUME', 640, 400, 20, '#ffd9a8');
  }

  /**
   * Paint one frame. `screen` is the outer screen (title, howto, play, paused,
   * over); the world's phase decides the banners inside play.
   */
  function draw(world, screen) {
    ctx.save();
    if (world.shake > 0) {
      // Deterministic shake, driven by the world clock, so a staged frame is
      // the same frame every time it is rendered.
      const sx = Math.sin(world.frame * 13.7) * world.shake * 0.7;
      const sy = Math.cos(world.frame * 11.3) * world.shake * 0.7;
      ctx.translate(sx, sy);
    }
    drawStage(world);
    // Fighters fight furthest-first so the winner's pose never hides the loser.
    const order = [...world.fighters].sort((a, b) => a.x - b.x);
    for (const f of order) drawFighter(f);
    drawProjectiles(world);
    drawParticles(world);
    ctx.restore();

    if (screen === 'title') {
      drawTitle(world);
      return;
    }
    if (screen === 'howto') {
      drawHowTo(world);
      return;
    }
    drawHud(world);
    drawBanners(world);
    if (screen === 'paused') drawPaused();
  }

  return { draw };
}
