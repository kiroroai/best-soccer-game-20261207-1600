// MONSOON DERBY: tuning, palette and team identity.
// Every number here is a live game value, not a display claim.
export const CFG = {
  canvasW: 1280,
  canvasH: 720,
  // Pitch rectangle on the canvas.
  pitch: { x: 90, y: 150, w: 1100, h: 510 },
  goalDepth: 26,
  goalHalf: 70,
  halfLengthSec: 90,
  halfTimeSec: 4,
  goalCelebrateSec: 2.6,
  kickoffSec: 1.6,
  playerRadius: 13,
  ballRadius: 9,
  // Movement, pixels per second.
  walkSpeed: 205,
  sprintSpeed: 290,
  aiSpeed: 195,
  gkSpeed: 275,
  staminaDrain: 26,
  staminaRegen: 13,
  staminaTiredBelow: 22,
  tackleRange: 30,
  tackleCooldownSec: 0.9,
  trapRadius: 20,
  passSpeed: 560,
  shotMinSpeed: 480,
  shotMaxSpeed: 820,
  chargeTimeSec: 0.5,
  // Ball drag, per second of exponential decay: a shot keeps most of its
  // pace to the goal, a pass still arrives catchable, puddles kill pace.
  ballDragPerSec: 0.55,
  puddleDragPerSec: 1.7,
  ballWallBounce: 0.62,
  postRadius: 5,
};

// Kits deepened for v3: saturated pure red vs blue-shifted cyan-teal, so the
// two teams separate instantly at contact-sheet size and neither blends
// into the green pitch. Keeper stays signal yellow.
export const TEAMS = [
  { name: 'Kampung United', short: 'KPG', kit: '#e10600', trim: '#ffffff', keeperKit: '#f2b705' },
  { name: 'Gang Melati FC', short: 'MLT', kit: '#00a6c4', trim: '#ffffff', keeperKit: '#f2b705' },
];

// Palette: indigo dusk sky, amber floodlight is the one accent, wet green pitch.
export const PALETTE = {
  skyTop: '#1b2140',
  skyBottom: '#3a2b52',
  floodAmber: '#ffb43a',
  floodGlow: 'rgba(255,180,58,0.20)',
  pitchA: '#2e6b34',
  pitchB: '#2a6130',
  pitchLine: '#eef3e6',
  puddle: 'rgba(190,215,235,0.30)',
  crowdTop: '#141a2e',
  fence: '#0d1120',
  crowdBody: '#232c47',
  crowdHi: '#3a466e',
  ball: '#f8f8f2',
  hudBg: 'rgba(10,14,28,0.88)',
  hudText: '#f4f1e6',
  bannerAmber: '#ffb43a',
  neonTeal: '#19c2b8',
  neonPink: '#ff5d8f',
};

export const PLAYER_NAMES = {
  home: ['Raka', 'Dimas', 'Fajar', 'Bimo', 'Agus'],
  away: ['Rizky', 'Putra', 'Yoga', 'Andi', 'Tono'],
};
