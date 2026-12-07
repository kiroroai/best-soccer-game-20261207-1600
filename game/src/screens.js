// HUD and screens: scoreboard, banners, title, half-time, full-time, pause.
// Every number on screen is live game state; no invented stats anywhere.
import { CFG, TEAMS, PALETTE } from './config.js';

const P = CFG.pitch;

function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function halfLabel(world) {
  if (world.phase === 'fulltime') return 'FULL TIME';
  if (world.phase === 'halftime') return 'HALF TIME';
  return world.half === 1 ? '1ST HALF' : '2ND HALF';
}

export function drawHUD(ctx, world) {
  // Scoreboard, top centre: team names, live score, clock, half.
  const w = 580;
  const h = 52;
  const x = (CFG.canvasW - w) / 2;
  const y = 14;
  ctx.fillStyle = PALETTE.hudBg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,58,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('KAMPUNG UTD', x + 168, y + 18);
  ctx.textAlign = 'left';
  ctx.fillText('GANG MELATI', x + w - 168, y + 18);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]} - ${world.score[1]}`, x + w / 2, y + 20);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.bannerAmber;
  ctx.fillText(`${fmtClock(world.clock)}  ${halfLabel(world)}`, x + w / 2, y + 42);
  // Team colour chips on the scoreboard edges.
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillRect(x + 8, y + 10, 10, 32);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillRect(x + w - 18, y + 10, 10, 32);

  // Stamina bar for the controlled player, bottom left.
  const ctrl = world.controlled;
  if (ctrl && (world.phase === 'play' || world.phase === 'kickoff')) {
    const bw = 170;
    const bx = 24;
    const by = CFG.canvasH - 52;
    ctx.fillStyle = 'rgba(10,14,28,0.85)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 20, 8);
    ctx.fill();
    ctx.fillStyle = ctrl.stamina < 22 ? '#ff5d3a' : '#7ee787';
    ctx.beginPath();
    ctx.roundRect(bx + 4, by + 4, (bw - 8) * (ctrl.stamina / 100), 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA ${ctrl.name.toUpperCase()}`, bx + 4, by - 8);
    // Controls reminder, bottom right.
    ctx.textAlign = 'right';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,230,0.85)';
    ctx.fillText('WASD move  |  Space pass  |  X hold to shoot  |  Shift sprint  |  Z tackle  |  P pause', CFG.canvasW - 24, CFG.canvasH - 40);
  }
}

export function drawGoalBanner(ctx, world) {
  const b = world.goalBanner;
  if (!b) return;
  const t = b.t;
  const pop = t < 0.18 ? t / 0.18 : 1;
  const alpha = t > 2.1 ? Math.max(0, 1 - (t - 2.1) / 0.5) : 1;
  // v3: a slim broadcast pill directly under the scoreboard (y 68-96), the
  // one band above the pitch no player can ever reach. The old mid-pitch
  // GOOOL text overlapped midfield players; this one cannot overlap anyone.
  const team = TEAMS[b.team];
  const cy = 82;
  const h = 28;
  const goalText = 'GOOOL!';
  const scorerText = ` ${b.name} scores for ${team.name}  `;
  const scoreText = `${world.score[0]} - ${world.score[1]}`;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(CFG.canvasW / 2, cy);
  ctx.scale(pop, pop);
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const wGoal = ctx.measureText(goalText).width;
  ctx.font = '19px system-ui, sans-serif';
  const wScorer = ctx.measureText(scorerText).width;
  ctx.font = 'bold 22px system-ui, sans-serif';
  const wScore = ctx.measureText(scoreText).width;
  const pad = 22;
  const w = wGoal + wScorer + wScore + pad * 2;
  ctx.fillStyle = 'rgba(10,14,28,0.92)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bannerAmber;
  ctx.lineWidth = 2;
  ctx.stroke();
  let x = -w / 2 + pad;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.bannerAmber;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(goalText, x, 1);
  x += wGoal;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(scorerText, x, 1);
  x += wScorer;
  ctx.fillStyle = PALETTE.bannerAmber;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(scoreText, x, 1);
  ctx.restore();
}

export function drawKickoff(ctx, world) {
  const n = Math.ceil(world.phaseT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,241,230,0.95)';
  ctx.fillText(n > 0 ? `KICKOFF IN ${n}` : 'PLAY', CFG.canvasW / 2, 300);
}

export function drawTitle(ctx, world) {
  // Title over the live attract match: the game is already playing behind it.
  ctx.fillStyle = 'rgba(8,10,22,0.55)';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(8,10,22,0.9)';
  ctx.strokeText('MONSOON DERBY', CFG.canvasW / 2, 250);
  const g = ctx.createLinearGradient(0, 200, 0, 300);
  g.addColorStop(0, '#ffe9b0');
  g.addColorStop(1, PALETTE.bannerAmber);
  ctx.fillStyle = g;
  ctx.fillText('MONSOON DERBY', CFG.canvasW / 2, 250);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText('5-a-side street football in the Jakarta rain', CFG.canvasW / 2, 322);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,241,230,0.9)';
  ctx.fillText('Pass. Shoot. Don\'t let the rain stop you.', CFG.canvasW / 2, 356);
  // The kick-off prompt is always visible: staged shots caught the blink off.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.bannerAmber;
  ctx.fillText('PRESS SPACE OR CLICK TO KICK OFF', CFG.canvasW / 2, 430);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,241,230,0.75)';
  ctx.fillText('Kampung United vs Gang Melati FC  |  WASD move, Space pass, hold X to shoot, Shift sprint, Z tackle', CFG.canvasW / 2, 500);
}

export function drawHalftime(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,22,0.6)';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText('HALF TIME', CFG.canvasW / 2, 290);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.bannerAmber;
  ctx.fillText(`KAMPUNG UTD ${world.score[0]} - ${world.score[1]} GANG MELATI`, CFG.canvasW / 2, 350);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText('Sides swap. Second half starts soon.', CFG.canvasW / 2, 400);
}

export function drawFulltime(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,22,0.72)';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.bannerAmber;
  ctx.fillText('FULL TIME', CFG.canvasW / 2, 250);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${TEAMS[0].name}  ${world.score[0]} - ${world.score[1]}  ${TEAMS[1].name}`, CFG.canvasW / 2, 330);
  const winner =
    world.score[0] > world.score[1] ? TEAMS[0].name : world.score[1] > world.score[0] ? TEAMS[1].name : null;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = winner ? PALETTE.bannerAmber : PALETTE.hudText;
  ctx.fillText(winner ? `${winner} win the derby` : 'A draw in the rain', CFG.canvasW / 2, 392);
  // The restart prompt is always visible: staged shots caught the blink off.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText('PRESS SPACE OR CLICK TO PLAY AGAIN', CFG.canvasW / 2, 470);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,10,22,0.6)';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText('PAUSED', CFG.canvasW / 2, 330);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P or Esc to resume', CFG.canvasW / 2, 382);
}
