// Every tuning number, team and colour for Derby Day in one place. The field is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Pitch coordinates are pixels inside that area.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const VIEW = { width: 1280, height: 720 };

/** The scoreboard bar across the top of the screen. */
export const HUD = { height: 60 };

/** The pitch rectangle: touchlines and goal lines are drawn on its edges. */
export const PITCH = { x: 64, y: 96, width: 1152, height: 584 };

/** Half the goal mouth's height; the posts stand at centre +/- this on each goal line. */
export const GOAL_HALF = 46;

/** Where the goals sit outside the lines, in pixels beyond each goal line. */
export const GOAL_DEPTH = 22;

/** A real match compressed: this many seconds of play run the clock from 00:00 to 90:00. */
export const MATCH_SECONDS = 150;

/** Seconds the GOAL banner and the crowd celebration last after a goal. */
export const GOAL_CELEBRATION = 2.4;

/** Seconds players stand at kick-off before the whistle lets them move. */
export const KICKOFF_PAUSE = 0.8;

export const PLAYER = {
  radius: 13,
  walkSpeed: 152,
  sprintSpeed: 238,
  keeperSpeed: 196,
  dribbleOffset: 17,
  tackleRange: 22,
  tackleCooldown: 0.9,
  controlCooldown: 0.22,
};

export const BALL = {
  radius: 8,
  friction: 1.15,
  maxSpeed: 920,
  passSpeed: 540,
  shotSpeed: 860,
  shotRise: 30,
};

export const STAMINA = {
  sprintDrain: 24,
  pressDrain: 7,
  regen: 10,
  floor: 0.7,
};

/**
 * The two clubs. `attack` is the x direction the team shoots: Azure play left to right,
 * Ember right to left. Formation spots are fractions of the pitch (x from the team's own
 * goal line, y from the top touchline) in the order: keeper, two defenders, two
 * midfielders, one striker.
 */
export const TEAMS = [
  {
    name: 'Azure Athletic',
    short: 'AZU',
    shirt: '#39a7e8',
    trim: '#ffffff',
    shorts: '#f4f7fa',
    keeper: '#f6c945',
    attack: 1,
    formation: [
      [0.045, 0.5],
      [0.24, 0.28],
      [0.24, 0.72],
      [0.46, 0.38],
      [0.46, 0.64],
      [0.68, 0.5],
    ],
  },
  {
    name: 'Ember Rovers',
    short: 'EMB',
    shirt: '#e8542f',
    trim: '#1d1d22',
    shorts: '#23232a',
    keeper: '#9b6ef3',
    attack: -1,
    formation: [
      [0.045, 0.5],
      [0.24, 0.28],
      [0.24, 0.72],
      [0.46, 0.38],
      [0.46, 0.64],
      [0.68, 0.5],
    ],
  },
];

export const PALETTE = {
  backdrop: '#0c1410',
  stand: '#17251d',
  standSeat: '#22382b',
  grassLight: '#34a24f',
  grassDark: '#26823d',
  line: 'rgba(255,255,255,0.92)',
  hudBar: '#101c14',
  hudPanel: '#1b2b20',
  text: '#f2f6f0',
  muted: '#9db8a6',
  gold: '#f6c945',
  banner: 'rgba(10,18,12,0.82)',
};

/** The crowd's shirt colours, picked by a fixed hash of each seat so the stands never flicker. */
export const CROWD_COLOURS = ['#d9d3c3', '#7fa6c9', '#c96f5a', '#8fc97f', '#c9b458', '#a58fc9', '#5a7d8c', '#e0e6ea'];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
