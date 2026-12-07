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
    // Early deadline: the cover is the kickoff pass in flight or the first
    // midfield exchange, before the first goal stops play for a celebration.
    return { readyAt: world.time + 3, needPass: true, passFired: false, extensions: 0 };
  }
  if (scene === 'goal') {
    startMatch(world);
    // Stage the moment just after a goal: ball in the net, banner up,
    // crowd jumping. All fields are the live match state.
    world.score = [1, 0];
    world.clock = 55;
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
  // Reset the score so the title always opens on a fresh 0-0, and take
  // the shot before the attract match scores its first goal.
  world.score = [0, 0];
  world.clock = 90;
  world.phase = 'title';
  return { readyAt: world.time + 2.0, needPass: false };
}

// Ready when the scene has settled into its readable moment.
export function shotReady(world, scene, plan) {
  if (scene === 'play') {
    const b = world.ball;
    const speed = Math.hypot(b.vx, b.vy);
    const inBand = Math.abs(b.x - 640) < 350;
    const ownerSpeed = b.owner ? Math.hypot(b.owner.vx, b.owner.vy) : 0;
    // The cover wants a flowing midfield moment: a travelling pass or a
    // carrier driving through the middle, never a ball parked at a goalmouth.
    const goodFrame = inBand && ((!b.owner && speed > 250) || (b.owner && ownerSpeed > 120));
    if (goodFrame && world.time > 2) return true;
    // Guarantee the cover shows a travelling ball: when the carrier is in
    // the middle, it plays a real pass through the match rules.
    if (!plan.passFired && world.time >= plan.readyAt - 0.6 && b.owner && inBand) {
      plan.passFired = true;
      doPass(world, b.owner, null);
      return false;
    }
    if (world.time >= plan.readyAt) {
      // Not a midfield moment yet: play another real pass and wait a
      // little longer for the ball to travel through the middle, up to 6 times.
      // Never settle for a goal celebration or a kickoff: the cover is live play.
      if (world.phase !== 'play' || !goodFrame) {
        if (plan.extensions < 6) {
          if (b.owner && inBand) doPass(world, b.owner, null);
          plan.readyAt += 1.2;
          plan.extensions++;
          return false;
        }
      }
      return true;
    }
    return false;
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
    // The controlled player defends too: tackle when it is the presser on
    // the carrier, or the other side strolls to goal untouched.
    if (b.owner && b.owner.team !== ctrl.team) {
      const dd = Math.hypot(b.owner.x - ctrl.x, b.owner.y - ctrl.y);
      if (dd < 30) out.tackle = true;
    }
    if (b.owner === ctrl) {
      if (d.shoot) {
        if (!wasShooting) chargeT = 0;
        wasShooting = true;
        chargeT += 1 / 60;
        // Half-second charge for a real strike, but a defender right on
        // the carrier will tackle the wind-up away: under tight pressure
        // the autopilot shoots sooner, but never with a tap, a weak shot
        // is a gift to the keeper.
        let nearest = Infinity;
        for (const q of world.players) {
          if (q.team !== ctrl.team) nearest = Math.min(nearest, Math.hypot(q.x - ctrl.x, q.y - ctrl.y));
        }
        const need = nearest < 45 ? 0.3 : 0.5;
        if (chargeT >= need) {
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
