// MONSOON DERBY boot: canvas, fixed-step loop, screen routing, probe state.
// The game runs from static files with no network request.
import { CFG } from './config.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { drawWorld } from './render.js';
import { drawHUD, drawGoalBanner, drawKickoff, drawTitle, drawHalftime, drawFulltime, drawPause } from './screens.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { setupScene, shotReady, makeAutopilotDriver } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotScene = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '20261207', 10) || 20261207;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.canvasW;
canvas.height = CFG.canvasH;

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);
let shotPlan = null;
const autopilot = makeAutopilotDriver();
let lastWhistlePhase = world.phase;

if (shotScene) {
  shotPlan = setupScene(world, shotScene);
} else {
  world.phase = 'title';
}

function humanDriver() {
  const mv = input.moveVector();
  return {
    x: mv.x,
    y: mv.y,
    sprint: input.sprinting(),
    pass: input.passPressed || input.clicked,
    shootHold: input.keys.has('KeyX'),
    shootRelease: input.shootReleased,
    tackle: input.tacklePressed,
    aim: input.pointer,
    clickPass: input.clicked,
  };
}

function phaseWhistle() {
  if (world.phase === lastWhistlePhase) return;
  const from = lastWhistlePhase;
  lastWhistlePhase = world.phase;
  if (world.phase === 'play' && (from === 'kickoff' || from === 'title')) audio.whistle(false);
  if (world.phase === 'halftime' || world.phase === 'fulltime') audio.whistle(true);
  if (world.phase === 'goal') {
    audio.cheer();
    audio.whistle(false);
  }
}

let acc = 0;
let lastT = 0;
let shotReadyFlag = false;

function frame(t) {
  requestAnimationFrame(frame);
  if (!lastT) lastT = t;
  let dt = (t - lastT) / 1000;
  lastT = t;
  if (dt > 0.25) dt = 0.25;
  acc += dt;

  // Title and full-time advance on Space or click; pause toggles in play.
  if (!shotScene) {
    if (input.anyPressed) audio.unlock();
    if (input.pausePressed && ['play', 'kickoff', 'goal', 'halftime'].includes(world.phase)) {
      world.paused = !world.paused;
    }
    if (world.phase === 'title' && (input.passPressed || input.clicked)) {
      audio.unlock();
      startMatch(world);
    } else if (world.phase === 'fulltime' && (input.passPressed || input.clicked)) {
      audio.unlock();
      startMatch(world);
    }
  }

  const step = 1 / 60;
  let guard = 0;
  while (acc >= step && guard < 5) {
    acc -= step;
    guard++;
    const driver = shotScene ? autopilot(world) : humanDriver();
    // Kick thump when a pass or shot leaves a foot: ball just became loose.
    // Capture the charge first: stepWorld resets it on release.
    const hadOwner = world.ball.owner;
    const chargeBefore = world.charge;
    stepWorld(world, driver, step);
    if (hadOwner && !world.ball.owner) audio.kick(chargeBefore || 0.4);
    input.consumeEdges();
    phaseWhistle();
    if (shotScene && shotPlan && !shotReadyFlag && shotReady(world, shotScene, shotPlan)) {
      shotReadyFlag = true;
      window.__shotReady = true;
    }
  }

  drawWorld(ctx, world);
  if (world.phase !== 'title') drawHUD(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'kickoff') drawKickoff(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'halftime') drawHalftime(ctx, world);
  if (world.phase === 'fulltime') drawFulltime(ctx, world);
  if (world.paused) drawPause(ctx);

  // Probe state for play-testing: live match facts, nothing else.
  window.__game = {
    phase: world.phase,
    paused: world.paused,
    half: world.half,
    clock: Math.round(world.clock * 10) / 10,
    score: [...world.score],
    ball: { x: Math.round(world.ball.x), y: Math.round(world.ball.y), z: Math.round(world.ball.z), owner: world.ball.owner ? world.ball.owner.name : null },
    controlled: world.controlled ? world.controlled.name : null,
    crowdExcite: Math.round(world.crowdExcite * 100) / 100,
    banner: world.goalBanner ? world.goalBanner.name : null,
    events: world.events.map((e) => e.type),
    seed: world.seed,
  };
  if (shotScene) window.__shotReady = shotReadyFlag;
}

requestAnimationFrame(frame);
