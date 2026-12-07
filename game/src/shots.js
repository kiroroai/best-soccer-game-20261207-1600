// Staged screenshot scenes plus the autopilot driver.
// Scenes are real renders of the live game: the autopilot steers the same
// rules a human plays with, and goal/end scenes stage real match states.
import { CFG } from './config.js';
import { createWorld, startMatch, autopilotDrive, doPass } from './world.js';

const P = CFG.pitch;
const CY = P.y + P.h / 2;

export function setupScene(world, scene) {
  if (scene === 'play') {
    startMatch(world);
    return { readyAt: world.time + 10, needPass: true, passFired: false };
  }
  if (scene === 'goal') {
    startMatch(world);
    // Stage the moment just after a goal: ball in the net, banner up,
    // crowd jumping. All fields are the live match state.
    world.score = [1, 0];
    const scorer = world.players.find((p) => p.team === 0 && p.name === 'Raka');
    world.ball.owner = null;
    world.ball.x = P.x + P.w + 12;
    world.ball.y = CY + 8;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.scorer = scorer || null;
    world.goalBanner = { team: 0, name: scorer ? scorer.name : 'Kampung United', t: 0.7 };
    world.crowdExcite = 1;
    world.phase = 'goal';
    world.phaseT = 1.9;
    return { readyAt: world.time + 0.6, needPass: false };
  }
  if (scene === 'end') {
    startMatch(world);
    world.score = [2, 1];
    world.clock = 0;
    world.phase = 'fulltime';
    world.phaseT = 0;
    return { readyAt: world.time + 0.6, needPass: false };
  }
  // 'start' (and anything unknown): title over the live attract match.
  world.phase = 'title';
  return { readyAt: world.time + 3.5, needPass: false };
}

// Ready when the scene has settled into its readable moment.
export function shotReady(world, scene, plan) {
  if (scene === 'play') {
    const b = world.ball;
    const speed = Math.hypot(b.vx, b.vy);
    const midPass = !b.owner && speed > 320;
    if (midPass && world.time > 4) return true;
    // Guarantee the cover shows a travelling ball: shortly before the
    // deadline, the carrier plays a real pass through the match rules.
    if (!plan.passFired && world.time >= plan.readyAt - 0.6 && b.owner) {
      plan.passFired = true;
      doPass(world, b.owner, null);
      return false;
    }
    return world.time >= plan.readyAt;
  }
  return world.time >= plan.readyAt;
}

// Autopilot driver: plays the controlled player with the same AI brain,
// including a real shot charge (hold, then release) when in range.
export function makeAutopilotDriver() {
  let chargeT = 0;
  let wasShooting = false;
  return function driver(world) {
    const ctrl = world.controlled;
    const b = world.ball;
    const out = { x: 0, y: 0, sprint: false, pass: false, shootHold: false, shootRelease: false, tackle: false, aim: null, clickPass: false };
    if (!ctrl) return out;
    const d = autopilotDrive(world, ctrl);
    out.x = d.x;
    out.y = d.y;
    out.sprint = d.sprint;
    if (b.owner === ctrl) {
      if (d.shoot) {
        if (!wasShooting) chargeT = 0;
        wasShooting = true;
        chargeT += 1 / 60;
        if (chargeT >= 0.5) {
          out.shootRelease = true;
          wasShooting = false;
          chargeT = 0;
        } else {
          out.shootHold = true;
        }
      } else {
        wasShooting = false;
        chargeT = 0;
        if (d.pass) out.pass = true;
      }
    }
    return out;
  };
}

export function sceneWorld(scene, seed) {
  const world = createWorld(seed);
  const plan = setupScene(world, scene);
  return { world, plan };
}
