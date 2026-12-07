// MONSOON DERBY simulation: state, fixed-step rules, AI, halves, scoring.
// The match is 2 halves of 90 seconds. Home attacks right in half 1, then sides swap.
import { CFG, TEAMS, PLAYER_NAMES } from './config.js';
import { makeRng, range, clamp, dist } from './random.js';

const P = CFG.pitch;
const CX = P.x + P.w / 2;
const CY = P.y + P.h / 2;
const DT = 1 / 60;

// Formation spots, fractions of the pitch, for a team attacking direction dir.
function formationSpot(team, role, idx, dir) {
  const spots = {
    gk: [0.04, 0.5],
    out: [
      [0.30, 0.28],
      [0.30, 0.72],
      [0.58, 0.30],
      [0.58, 0.70],
    ],
  };
  const s = role === 'gk' ? spots.gk : spots.out[idx];
  const fx = dir > 0 ? s[0] : 1 - s[0];
  return { x: P.x + fx * P.w, y: P.y + s[1] * P.h };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: 'title',
    phaseT: 0,
    paused: false,
    half: 1,
    clock: CFG.halfLengthSec,
    score: [0, 0],
    players: [],
    ball: { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, noTrap: null, noTrapT: 0, trail: [] },
    controlled: null,
    charge: 0,
    charging: false,
    goalBanner: null,
    scorer: null,
    crowdExcite: 0,
    kickoffTeam: 0,
    time: 0,
    rain: [],
    splashes: [],
    puddles: [],
    lastGoalTeam: -1,
    events: [],
  };
  for (let i = 0; i < 90; i++) {
    world.rain.push({ x: range(rng, 0, CFG.canvasW), y: range(rng, 0, CFG.canvasH), len: range(rng, 9, 18), speed: range(rng, 520, 760) });
  }
  for (let i = 0; i < 7; i++) {
    world.puddles.push({ x: range(rng, P.x + 90, P.x + P.w - 90), y: range(rng, P.y + 60, P.y + P.h - 60), rx: range(rng, 30, 64), ry: range(rng, 14, 26) });
  }
  const names = [PLAYER_NAMES.home, PLAYER_NAMES.away];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const role = i === 0 ? 'gk' : 'out';
      world.players.push({
        team, role, idx: i,
        name: names[team][i],
        number: i + 1,
        x: 0, y: 0, vx: 0, vy: 0,
        faceX: team === 0 ? 1 : -1, faceY: 0,
        stamina: 100, tackleCd: 0, kickCd: 0,
        home: { x: 0, y: 0 },
      });
    }
  }
  resetPositions(world, 0);
  return world;
}

export function attackDir(world, team) {
  // Home attacks right in half 1, left in half 2. Away the opposite.
  const homeRight = world.half === 1;
  if (team === 0) return homeRight ? 1 : -1;
  return homeRight ? -1 : 1;
}

export function ownGoalX(world, team) {
  return attackDir(world, team) > 0 ? P.x : P.x + P.w;
}

export function oppGoalX(world, team) {
  return attackDir(world, team) > 0 ? P.x + P.w : P.x;
}

function resetPositions(world, kickoffTeam) {
  world.kickoffTeam = kickoffTeam;
  for (const pl of world.players) {
    const dir = attackDir(world, pl.team);
    const spot = formationSpot(pl.team, pl.role, pl.idx - (pl.role === 'gk' ? 0 : 1), dir);
    if (pl.role === 'out' && pl.idx === 1 && kickoffTeam === pl.team) {
      pl.x = CX - dir * 14;
      pl.y = CY;
    } else {
      pl.x = spot.x;
      pl.y = spot.y;
    }
    pl.vx = 0;
    pl.vy = 0;
    pl.stamina = 100;
    pl.tackleCd = 0;
    pl.faceX = dir;
    pl.faceY = 0;
  }
  const b = world.ball;
  b.x = CX;
  b.y = CY;
  b.z = 0;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.trail.length = 0;
  const kicker = world.players.find((p) => p.team === kickoffTeam && p.role === 'out' && p.idx === 1);
  b.owner = kicker || null;
  b.noTrap = null;
  b.noTrapT = 0;
  world.controlled = world.players.find((p) => p.team === 0 && p.role === 'out' && p.idx === 1) || null;
  world.charge = 0;
  world.charging = false;
}

export function startMatch(world) {
  world.score = [0, 0];
  world.half = 1;
  world.clock = CFG.halfLengthSec;
  world.lastGoalTeam = -1;
  world.goalBanner = null;
  world.scorer = null;
  world.crowdExcite = 0;
  resetPositions(world, 0);
  world.phase = 'kickoff';
  world.phaseT = CFG.kickoffSec;
}

function ballInPuddle(world) {
  const b = world.ball;
  for (const pd of world.puddles) {
    const dx = (b.x - pd.x) / pd.rx;
    const dy = (b.y - pd.y) / pd.ry;
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

function nearestOpponent(world, x, y, team) {
  let best = null;
  let bd = Infinity;
  for (const pl of world.players) {
    if (pl.team === team) continue;
    const d = dist(x, y, pl.x, pl.y);
    if (d < bd) {
      bd = d;
      best = pl;
    }
  }
  return { pl: best, d: bd };
}

function passTarget(world, passer, aim) {
  let best = null;
  let bestScore = -Infinity;
  for (const pl of world.players) {
    if (pl.team !== passer.team || pl === passer || pl.role === 'gk') continue;
    const dx = pl.x - passer.x;
    const dy = pl.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    let score;
    if (aim) {
      // Click pass: the teammate nearest the pointer wins.
      score = -dist(pl.x, pl.y, aim.x, aim.y) + 400;
    } else {
      // Space pass: prefer a teammate ahead of the passer's facing.
      const dot = (dx * passer.faceX + dy * passer.faceY) / d;
      score = dot * 220 - d * 0.35 + (attackDir(world, passer.team) * dx > 0 ? 60 : 0);
    }
    if (score > bestScore) {
      bestScore = score;
      best = pl;
    }
  }
  return best;
}

export function doPass(world, passer, aim) {
  const target = passTarget(world, passer, aim);
  if (!target) return false;
  const b = world.ball;
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(CFG.passSpeed, 380 + d * 0.55);
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = 0;
  b.owner = null;
  b.noTrap = passer;
  b.noTrapT = 0.3;
  passer.kickCd = 0.25;
  return true;
}

export function doShoot(world, shooter, charge) {
  const b = world.ball;
  const dir = attackDir(world, shooter.team);
  const gx = oppGoalX(world, shooter.team);
  const aimY = CY + clamp((shooter.y - CY) * 0.25, -52, 52);
  const dx = gx - b.x;
  const dy = aimY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = CFG.shotMinSpeed + (CFG.shotMaxSpeed - CFG.shotMinSpeed) * charge;
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = 70 + charge * 300;
  b.owner = null;
  b.noTrap = shooter;
  b.noTrapT = 0.25;
  shooter.kickCd = 0.3;
  shooter.faceX = Math.sign(dx);
  shooter.faceY = dy / d;
  return true;
}

function doTackle(world, tackler) {
  if (tackler.tackleCd > 0) return;
  tackler.tackleCd = CFG.tackleCooldownSec;
  const b = world.ball;
  if (b.owner && b.owner.team !== tackler.team) {
    if (dist(tackler.x, tackler.y, b.owner.x, b.owner.y) < CFG.tackleRange + 14) {
      b.owner = tackler;
      tackler.faceX = b.vx >= 0 ? 1 : -1;
      return;
    }
  }
  // Lunge toward the ball even when it is loose.
  const dx = b.x - tackler.x;
  const dy = b.y - tackler.y;
  const d = Math.hypot(dx, dy) || 1;
  tackler.vx += (dx / d) * 260;
  tackler.vy += (dy / d) * 260;
}

function registerGoal(world, scoringTeam, scorer) {
  world.score[scoringTeam]++;
  world.lastGoalTeam = scoringTeam;
  world.scorer = scorer;
  world.goalBanner = { team: scoringTeam, name: scorer ? scorer.name : TEAMS[scoringTeam].name, t: 0 };
  world.crowdExcite = 1;
  world.phase = 'goal';
  world.phaseT = CFG.goalCelebrateSec;
  world.events.push({ type: 'goal', team: scoringTeam, at: world.time });
}

function endHalf(world) {
  if (world.half === 1) {
    world.phase = 'halftime';
    world.phaseT = CFG.halfTimeSec;
    world.events.push({ type: 'halftime', at: world.time });
  } else {
    world.phase = 'fulltime';
    world.phaseT = 0;
    world.events.push({ type: 'fulltime', at: world.time });
  }
}

// --- AI: one decision per tick for a non-controlled player.
function aiDrive(world, pl) {
  const b = world.ball;
  const dir = attackDir(world, pl.team);
  const hasBall = b.owner === pl;
  const teamHasBall = b.owner && b.owner.team === pl.team;
  const oppGoal = oppGoalX(world, pl.team);
  let mx = 0;
  let my = 0;
  let sprint = false;
  let wantPass = false;
  let wantShoot = false;
  let shootCharge = 0.55;

  function seek(tx, ty, speed) {
    const dx = tx - pl.x;
    const dy = ty - pl.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return { x: 0, y: 0 };
    const s = Math.min(1, d / 40);
    return { x: (dx / d) * s, y: (dy / d) * s };
  }

  if (pl.role === 'gk') {
    if (hasBall) {
      // Clear upfield after a short hold.
      pl.kickCd -= DT;
      if (pl.kickCd <= -0.5) {
        doPass(world, pl, null);
        pl.kickCd = 0.3;
      }
      return { x: 0, y: 0, sprint: false, pass: false, shoot: false, charge: 0 };
    }
    const gx = ownGoalX(world, pl.team);
    const gx2 = dir > 0 ? P.x + 26 : P.x + P.w - 26;
    let ty = CY + clamp((b.y - CY) * 0.55, -58, 58);
    let tx = gx2;
    // Dive: a fast ball heading at our goal gets a burst to the intercept point.
    const ballSpeed = Math.hypot(b.vx, b.vy);
    const headingAtGoal = dir > 0 ? b.vx < -200 : b.vx > 200;
    if (!b.owner && ballSpeed > 300 && headingAtGoal && Math.abs(b.x - gx) < 320) {
      const t = Math.abs((gx - b.x) / (b.vx || 1));
      ty = clamp(b.y + b.vy * t, CY - CFG.goalHalf, CY + CFG.goalHalf);
      tx = gx2 + (dir > 0 ? 10 : -10);
      sprint = true;
    }
    const mv = seek(tx, ty, CFG.gkSpeed);
    return { x: mv.x, y: mv.y, sprint, pass: false, shoot: false, charge: 0 };
  }

  if (hasBall) {
    const gd = dist(pl.x, pl.y, oppGoal, CY);
    const press = nearestOpponent(world, pl.x, pl.y, pl.team);
    if (gd < 250 && Math.abs(pl.y - CY) < 170) {
      wantShoot = true;
      shootCharge = clamp(0.45 + (250 - gd) / 400, 0.45, 0.95);
    } else if (press.d < 55) {
      wantPass = true;
    }
    // Dribble toward goal, steering away from the nearest opponent.
    let tx = oppGoal;
    let ty = CY + clamp((pl.y - CY) * 0.4, -140, 140);
    if (press.pl) {
      const away = Math.atan2(pl.y - press.pl.y, pl.x - press.pl.x);
      tx = pl.x + Math.cos(away) * 60 + dir * 90;
      ty = pl.y + Math.sin(away) * 60;
    }
    const mv = seek(tx, ty, CFG.aiSpeed);
    return { x: mv.x, y: mv.y, sprint: press.d < 70, pass: wantPass, shoot: wantShoot, charge: shootCharge };
  }

  if (teamHasBall) {
    // Support run: hold a spot ahead of the ball, spread wide.
    const spot = formationSpot(pl.team, 'out', pl.idx - 1, dir);
    const tx = clamp(spot.x + (b.x - CX) * 0.35, P.x + 40, P.x + P.w - 40);
    const ty = clamp(spot.y + (b.y - CY) * 0.25, P.y + 30, P.y + P.h - 30);
    const mv = seek(tx, ty, CFG.aiSpeed);
    return { x: mv.x, y: mv.y, sprint: false, pass: false, shoot: false, charge: 0 };
  }

  // Defending: nearest outfielder presses the carrier, the rest go goalside.
  const carrier = b.owner;
  const pressers = world.players.filter((q) => q.team === pl.team && q.role === 'out');
  pressers.sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
  if (pressers[0] === pl && carrier) {
    const t = 0.18;
    const tx = carrier.x + carrier.vx * t;
    const ty = carrier.y + carrier.vy * t;
    const mv = seek(tx, ty, CFG.aiSpeed);
    return { x: mv.x, y: mv.y, sprint: dist(pl.x, pl.y, b.x, b.y) > 90, pass: false, shoot: false, charge: 0 };
  }
  const spot = formationSpot(pl.team, 'out', pl.idx - 1, dir);
  const gx = ownGoalX(world, pl.team);
  const tx = clamp((spot.x + gx) / 2 + (b.x - CX) * 0.2, P.x + 40, P.x + P.w - 40);
  const ty = clamp(spot.y + (b.y - CY) * 0.3, P.y + 30, P.y + P.h - 30);
  const mv = seek(tx, ty, CFG.aiSpeed);
  return { x: mv.x, y: mv.y, sprint: false, pass: false, shoot: false, charge: 0 };
}

// Autopilot driver for a player: same brain as the AI, used for the
// controlled player in attract mode and staged screenshots.
export function autopilotDrive(world, pl) {
  return aiDrive(world, pl);
}

function movePlayer(world, pl, drive, dt) {
  const tired = pl.stamina < CFG.staminaTiredBelow;
  let speed = pl.role === 'gk' ? CFG.gkSpeed : CFG.aiSpeed;
  if (pl === world.controlled) speed = CFG.walkSpeed;
  if (drive.sprint && pl.stamina > 0 && !tired) {
    speed = pl === world.controlled ? CFG.sprintSpeed : speed * 1.35;
    pl.stamina = Math.max(0, pl.stamina - CFG.staminaDrain * dt);
  } else {
    pl.stamina = Math.min(100, pl.stamina + CFG.staminaRegen * dt);
  }
  if (tired) speed *= 0.85;
  const mx = drive.x || 0;
  const my = drive.y || 0;
  const mag = Math.hypot(mx, my);
  if (mag > 0.01) {
    pl.vx = (mx / Math.max(1, mag)) * speed * Math.min(1, mag);
    pl.vy = (my / Math.max(1, mag)) * speed * Math.min(1, mag);
    pl.faceX = mx / Math.max(1, mag);
    pl.faceY = my / Math.max(1, mag);
  } else {
    pl.vx *= 0.6;
    pl.vy *= 0.6;
  }
  pl.x = clamp(pl.x + pl.vx * dt, P.x - 8, P.x + P.w + 8);
  pl.y = clamp(pl.y + pl.vy * dt, P.y - 6, P.y + P.h + 6);
  pl.tackleCd = Math.max(0, pl.tackleCd - dt);
  pl.kickCd = Math.max(0, pl.kickCd - dt);
}

function stepBall(world, dt) {
  const b = world.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + o.faceX * 17;
    b.y = o.y + o.faceY * 17;
    b.z = 0;
    b.vx = o.vx;
    b.vy = o.vy;
    b.vz = 0;
    b.trail.length = 0;
    return;
  }
  b.noTrapT = Math.max(0, b.noTrapT - dt);
  if (b.noTrapT <= 0) b.noTrap = null;
  const inPuddle = ballInPuddle(world);
  const fr = inPuddle ? CFG.puddleFriction : CFG.ballFriction;
  const decay = Math.pow(fr, dt * 60);
  b.vx *= decay;
  b.vy *= decay;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // Loft: gravity pulls the ball back to the wet pitch.
  if (b.z > 0 || b.vz !== 0) {
    b.vz -= 900 * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
      b.vx *= 0.82;
      b.vy *= 0.82;
    }
  }
  // Trail for lofted or fast balls, so the ball reads at speed.
  const speed = Math.hypot(b.vx, b.vy);
  if (b.z > 4 || speed > 420) {
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 12) b.trail.shift();
  } else if (b.trail.length > 0) {
    b.trail.shift();
  }
  // Posts at each goal mouth.
  for (const gx of [P.x, P.x + P.w]) {
    for (const py of [CY - CFG.goalHalf, CY + CFG.goalHalf]) {
      const d = dist(b.x, b.y, gx, py);
      if (d < CFG.ballRadius + CFG.postRadius && b.z < 30) {
        const nx = (b.x - gx) / (d || 1);
        const ny = (b.y - py) / (d || 1);
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
          b.vx *= 0.7;
          b.vy *= 0.7;
        }
        b.x = gx + nx * (CFG.ballRadius + CFG.postRadius + 0.5);
        b.y = py + ny * (CFG.ballRadius + CFG.postRadius + 0.5);
      }
    }
  }
  // Goal detection: inside the mouth, low enough, past the line.
  if (b.z < 42) {
    if (b.x < P.x - 4 && Math.abs(b.y - CY) < CFG.goalHalf - 2) {
      registerGoal(world, 1, b.noTrap && b.noTrap.team === 1 ? b.noTrap : null);
      return;
    }
    if (b.x > P.x + P.w + 4 && Math.abs(b.y - CY) < CFG.goalHalf - 2) {
      registerGoal(world, 0, b.noTrap && b.noTrap.team === 0 ? b.noTrap : null);
      return;
    }
  }
  // Walls: the street fence keeps the ball in play everywhere else.
  if (b.y < P.y + CFG.ballRadius) {
    b.y = P.y + CFG.ballRadius;
    b.vy = Math.abs(b.vy) * CFG.ballWallBounce;
  }
  if (b.y > P.y + P.h - CFG.ballRadius) {
    b.y = P.y + P.h - CFG.ballRadius;
    b.vy = -Math.abs(b.vy) * CFG.ballWallBounce;
  }
  if (b.x < P.x + CFG.ballRadius && Math.abs(b.y - CY) >= CFG.goalHalf) {
    b.x = P.x + CFG.ballRadius;
    b.vx = Math.abs(b.vx) * CFG.ballWallBounce;
  }
  if (b.x > P.x + P.w - CFG.ballRadius && Math.abs(b.y - CY) >= CFG.goalHalf) {
    b.x = P.x + P.w - CFG.ballRadius;
    b.vx = -Math.abs(b.vx) * CFG.ballWallBounce;
  }
  // Behind the goal line, inside the mouth but not a goal (high ball): bounce out.
  if (b.x < P.x - CFG.goalDepth) {
    b.x = P.x - CFG.goalDepth;
    b.vx = Math.abs(b.vx) * CFG.ballWallBounce;
  }
  if (b.x > P.x + P.w + CFG.goalDepth) {
    b.x = P.x + P.w + CFG.goalDepth;
    b.vx = -Math.abs(b.vx) * CFG.ballWallBounce;
  }
  // Trapping: a nearby player collects a slow, low ball.
  if (b.z < 16 && speed < 520) {
    let best = null;
    let bd = Infinity;
    for (const pl of world.players) {
      if (pl === b.noTrap) continue;
      const d = dist(pl.x, pl.y, b.x, b.y);
      if (d < CFG.trapRadius + 6 && d < bd) {
        bd = d;
        best = pl;
      }
    }
    if (best) {
      b.owner = best;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.trail.length = 0;
      if (best.role === 'gk') best.kickCd = -0.1;
      if (best.team === 0 && best.role === 'out') world.controlled = best;
    }
  }
}

function switchControlOnPossession(world, prevOwnerTeam) {
  const b = world.ball;
  if (!b.owner || b.owner.team !== 0 || b.owner.role === 'gk') return;
  if (prevOwnerTeam === 0) return;
  world.controlled = b.owner;
}

// One fixed tick. driver is the human player's intent for this tick:
// {x, y, sprint, pass, shootHold, shootRelease, tackle, aim, clickPass}
export function stepWorld(world, driver, dt) {
  world.time += dt;
  // Rain always falls, even on the title screen.
  for (const drop of world.rain) {
    drop.y += drop.speed * dt;
    drop.x += drop.speed * dt * 0.18;
    if (drop.y > CFG.canvasH) {
      drop.y = -20;
      drop.x = world.rng() * CFG.canvasW;
      if (drop.y > P.y && drop.y < P.y + P.h && world.splashes.length < 42) {
        world.splashes.push({ x: drop.x, y: drop.y, t: 0 });
      }
    }
  }
  for (const s of world.splashes) s.t += dt;
  world.splashes = world.splashes.filter((s) => s.t < 0.45);
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);

  if (world.phase === 'title') {
    // Attract mode: autopilot plays both sides behind the title.
    for (const pl of world.players) {
      const d = aiDrive(world, pl);
      movePlayer(world, pl, d, dt);
      if (d.pass && world.ball.owner === pl) doPass(world, pl, null);
      if (d.shoot && world.ball.owner === pl) doShoot(world, pl, d.charge);
    }
    stepBall(world, dt);
    // A goal in attract mode must not leave the title screen: reset to a
    // fresh kickoff and keep the title up.
    if (world.phase !== 'title') {
      resetPositions(world, 1 - world.lastGoalTeam);
      world.phase = 'title';
      world.goalBanner = null;
      world.crowdExcite = 0.4;
    }
    return;
  }

  if (world.paused) return;

  if (world.phase === 'kickoff') {
    world.phaseT -= dt;
    if (world.phaseT <= 0) {
      world.phase = 'play';
      world.phaseT = 0;
    }
    return;
  }

  if (world.phase === 'goal') {
    world.phaseT -= dt;
    if (world.goalBanner) world.goalBanner.t += dt;
    if (world.phaseT <= 0) {
      world.goalBanner = null;
      const conceding = 1 - world.lastGoalTeam;
      resetPositions(world, conceding);
      world.phase = 'kickoff';
      world.phaseT = CFG.kickoffSec;
    }
    return;
  }

  if (world.phase === 'halftime') {
    world.phaseT -= dt;
    if (world.phaseT <= 0) {
      world.half = 2;
      world.clock = CFG.halfLengthSec;
      resetPositions(world, 1);
      world.phase = 'kickoff';
      world.phaseT = CFG.kickoffSec;
    }
    return;
  }

  if (world.phase === 'fulltime') return;

  // phase === 'play'
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    endHalf(world);
    return;
  }

  const prevOwner = world.ball.owner;
  const prevOwnerTeam = prevOwner ? prevOwner.team : -1;

  // Controlled player from the human driver.
  const ctrl = world.controlled;
  if (ctrl && world.ball.owner === ctrl) {
    if (driver.shootHold) {
      world.charging = true;
      world.charge = Math.min(1, world.charge + dt / CFG.chargeTimeSec);
    } else if (driver.shootRelease && world.charging) {
      doShoot(world, ctrl, Math.max(0.25, world.charge));
      world.charging = false;
      world.charge = 0;
    }
    if (driver.pass) {
      doPass(world, ctrl, driver.clickPass ? driver.aim : null);
      world.charging = false;
      world.charge = 0;
    }
  } else {
    world.charging = false;
    world.charge = 0;
  }
  if (ctrl && driver.tackle) doTackle(world, ctrl);

  for (const pl of world.players) {
    if (pl === ctrl) {
      movePlayer(world, pl, { x: driver.x, y: driver.y, sprint: driver.sprint }, dt);
    } else {
      const d = aiDrive(world, pl);
      movePlayer(world, pl, d, dt);
      if (d.pass && world.ball.owner === pl) doPass(world, pl, null);
      if (d.shoot && world.ball.owner === pl) doShoot(world, pl, d.charge);
    }
  }

  stepBall(world, dt);
  if (world.phase === 'play') switchControlOnPossession(world, prevOwnerTeam);
}
