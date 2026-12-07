// Player figures: readable humanoid footballers, top-down.
// v3: figures drawn 2x larger than v2 so they read as footballers at a
// glance (the v2 duel's unanimous complaint), with deeper kit contrast and
// a bigger shirt number. Hitbox stays CFG.playerRadius; only the drawing
// changes, so balance and mechanics are untouched.
// Head forward of the kit torso, stripe plus number on the chest, two legs
// that swing with real running speed. Hitbox stays CFG.playerRadius; only
// the drawing changes, so balance and mechanics are untouched.
// Animation is a pure function of world.time and the player's velocity, so
// replays stay deterministic: no random, no wall clock.
import { CFG, TEAMS } from './config.js';

// Visual scale of the figure vs the v2 drawing. Hitboxes do not use this.
// 2.0 is the top of the brief's range: the duel's complaint was emphatic,
// so the revision takes the full allowed scale.
const S = 2.0;

// Two skin tones, picked by shirt number, so neighbours read as distinct
// people instead of clones. One dark hair tone for all.
const SKIN = ['#c98d64', '#a06b42'];
const HAIR = '#241a12';
const LEG_DARK = '#1e2433';
const BOOT_DARK = '#14161f';

export function drawPlayers(ctx, world) {
  // Defenders first so the eye meets the front line last; same order as v1.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const pl of sorted) drawPlayer(ctx, world, pl);
}

function drawPlayer(ctx, world, pl) {
  const team = TEAMS[pl.team];
  const kit = pl.role === 'gk' ? team.keeperKit : team.kit;
  const fx = pl.faceX;
  const fy = pl.faceY;
  // Perpendicular axis, for the two legs and the torso width.
  const px = -fy;
  const py = fx;
  const speed = Math.hypot(pl.vx, pl.vy);
  const running = speed > 12;
  // Leg swing: phase from sim time, frequency and reach grow with speed,
  // so a sprint visibly pumps harder than a walk. At rest the boots sit
  // in a narrow ready stance.
  const phase = world.time * (6 + speed / 26);
  const swing = running ? Math.sin(phase) * Math.min(11, 3.5 + speed / 25) : 0;
  const diving = pl.role === 'gk' && pl.diving;

  // Wet-pitch reflection: a faint flipped smear under the figure.
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y + 16 * S, 13 * S, 5 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y + 11 * S, 12 * S, 4.5 * S, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs: two boots swinging forward and back along the facing axis.
  // A diving keeper trails both legs behind, body stretched flat.
  const hipSpread = diving ? 2 * S : 5 * S;
  const trail = diving ? -11 * S : 0;
  const bootA = bootPos(pl, fx, fy, px, py, hipSpread, swing, trail);
  const bootB = bootPos(pl, fx, fy, px, py, -hipSpread, -swing, trail);
  ctx.strokeStyle = LEG_DARK;
  ctx.lineWidth = 4 * S;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pl.x + px * hipSpread * 0.6, pl.y + py * hipSpread * 0.6);
  ctx.lineTo(bootA.x, bootA.y);
  ctx.moveTo(pl.x - px * hipSpread * 0.6, pl.y - py * hipSpread * 0.6);
  ctx.lineTo(bootB.x, bootB.y);
  ctx.stroke();
  for (const b of [bootA, bootB]) {
    ctx.fillStyle = BOOT_DARK;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 5 * S, 3.5 * S, Math.atan2(fy, fx), 0, Math.PI * 2);
    ctx.fill();
    // White sock band where boot meets leg, so the swing reads at a glance.
    ctx.strokeStyle = '#f4f1e6';
    ctx.lineWidth = 1.5 * S;
    ctx.beginPath();
    ctx.moveTo(b.x - fx * 3 * S, b.y - fy * 3 * S);
    ctx.lineTo(b.x - fx * 1 * S, b.y - fy * 1 * S);
    ctx.stroke();
  }

  // Torso: kit ellipse stretched along the facing axis, with a chest stripe
  // in team trim and the shirt number printed on it.
  const torsoRx = diving ? 15 * S : 11 * S;
  const torsoRy = diving ? 8 * S : 9 * S;
  ctx.save();
  ctx.translate(pl.x, pl.y);
  ctx.rotate(Math.atan2(fy, fx));
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.ellipse(0, 0, torsoRx, torsoRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  // Chest stripe, clipped to the torso so it never spills past the kit.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, torsoRx, torsoRy, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-torsoRx, -2 * S, torsoRx * 2, 4 * S);
  ctx.restore();
  ctx.restore();
  // Shirt number, upright on screen so it reads at any facing. Dark outline
  // keeps it legible on both kits at contact-sheet size.
  ctx.font = `bold ${Math.round(10 * S)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(String(pl.number), pl.x, pl.y + 0.5);
  ctx.fillStyle = pl.role === 'gk' ? '#1a1a1a' : '#ffffff';
  ctx.fillText(String(pl.number), pl.x, pl.y + 0.5);

  // Keeper gloves: two white dots at the torso sides, so the keeper reads
  // as a keeper even before the yellow kit registers.
  if (pl.role === 'gk') {
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath();
    ctx.arc(pl.x + px * 10 * S, pl.y + py * 10 * S, 2.5 * S, 0, Math.PI * 2);
    ctx.arc(pl.x - px * 10 * S, pl.y - py * 10 * S, 2.5 * S, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head: skin circle forward of the torso, hair cap on the trailing half.
  const headX = pl.x + fx * (diving ? 14 * S : 11 * S);
  const headY = pl.y + fy * (diving ? 14 * S : 11 * S);
  ctx.fillStyle = SKIN[pl.number % 2];
  ctx.beginPath();
  ctx.arc(headX, headY, 6 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1 * S;
  ctx.stroke();
  const hairA = Math.atan2(fy, fx) + Math.PI / 2;
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.arc(headX, headY, 6 * S, hairA, hairA + Math.PI);
  ctx.closePath();
  ctx.fill();

  // Controlled player: white ring plus name tag, as in v1. Ring sits
  // outside the bigger figure; tag floats clear of the head.
  if (pl === world.controlled && (world.phase === 'play' || world.phase === 'kickoff')) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, CFG.playerRadius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,14,28,0.85)';
    const label = pl.name;
    ctx.font = 'bold 13px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 12;
    ctx.beginPath();
    ctx.roundRect(pl.x - w / 2, pl.y - 66, w, 19, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, pl.x, pl.y - 56);
  }
  // Shot charge bar above the carrier while charging, as in v1.
  if (world.charging && world.ball.owner === pl) {
    const bw = 64;
    ctx.fillStyle = 'rgba(10,14,28,0.85)';
    ctx.fillRect(pl.x - bw / 2, pl.y - 88, bw, 10);
    ctx.fillStyle = world.charge > 0.66 ? '#ff5d3a' : '#ffb43a';
    ctx.fillRect(pl.x - bw / 2 + 1, pl.y - 87, (bw - 2) * world.charge, 8);
  }
}

function bootPos(pl, fx, fy, px, py, side, swing, trail) {
  return {
    x: pl.x + px * side + fx * (swing + trail),
    y: pl.y + py * side + fy * (swing + trail),
  };
}
