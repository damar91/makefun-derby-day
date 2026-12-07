// Central tuning for Derby Day. Every gameplay number lives here so balance
// passes only ever touch this file.
export const VIEW = { width: 1280, height: 720 };

// The pitch is drawn inside a margin; play coordinates use pitch units where
// the full pitch is PITCH.w by PITCH.h, centred on (0, 0).
export const PITCH = {
  marginX: 70,
  marginTop: 86,
  marginBottom: 44,
  w: 1140,
  h: 590,
  goalW: 12,
  goalH: 132,
  boxW: 150,
  boxH: 300,
  smallBoxW: 58,
  smallBoxH: 168,
  centreR: 78,
  spotDist: 102,
};

export const MATCH = {
  seconds: 150, // a 90-minute match compressed into 150 real seconds
  minutes: 90,
  playersPerTeam: 6,
};

export const TUNING = {
  playerRadius: 13,
  ballRadius: 8,
  baseSpeed: 178,
  sprintMultiplier: 1.32,
  dribbleSpeedFactor: 0.94,
  accel: 900,
  ballFriction: 0.62, // fraction of velocity kept per second on the ground
  ballAirFriction: 0.9,
  ballBounce: 0.55,
  gravity: 620,
  passSpeed: 430,
  throughBallLead: 0.55,
  shotMinPower: 340,
  shotMaxPower: 920,
  shotChargeSeconds: 0.85,
  shotLift: 190,
  tackleRange: 30,
  tackleCooldownSeconds: 3.2,
  tackleWinChance: 0.52,
  pressersPerTeam: 2,
  keeperReach: 27,
  keeperDiveSpeed: 330,
  keeperCatchChance: 0.44,
  keeperParryChance: 0.28,
  staminaDrainPerSecond: 0.028,
  staminaSprintDrain: 0.075,
  staminaRegenPerSecond: 0.02,
  staminaFloorSpeed: 0.62, // exhausted players keep this share of their speed
  aiThinkSeconds: 0.18,
  aiShootRange: 330,
  aiPassCooldown: 0.7,
};

export const TEAMS = [
  {
    name: "Azure Athletic",
    short: "AZU",
    kit: "#2470d8",
    kitTrim: "#eaf4ff",
    shorts: "#123a75",
    keeperKit: "#ffd23e",
    keeperTrim: "#20242a",
    attackDir: 1,
  },
  {
    name: "Ember Rovers",
    short: "EMB",
    kit: "#e0483e",
    kitTrim: "#fff1e6",
    shorts: "#571d18",
    keeperKit: "#37d67a",
    keeperTrim: "#10241a",
    attackDir: -1,
  },
];

// Formation slots in pitch fractions (x from own goal, y across the width).
// Slot 0 is the goalkeeper; the rest are outfield roles.
export const FORMATION = [
  { x: 0.045, y: 0.5, role: "GK" },
  { x: 0.24, y: 0.28, role: "DF" },
  { x: 0.24, y: 0.72, role: "DF" },
  { x: 0.46, y: 0.5, role: "MF" },
  { x: 0.62, y: 0.24, role: "FW" },
  { x: 0.62, y: 0.76, role: "FW" },
];
