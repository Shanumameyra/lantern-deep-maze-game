// Lantern Deep — shared constants: palette, level table and tuning.
// One clear job: every number the other modules agree on lives here.

export const VIEW = { w: 1280, h: 800 };
export const HUD_H = 64;          // top bar height
export const SIDE_W = 252;        // right-hand map / legend panel width
export const FOOT_H = 40;         // bottom controls strip

export const PALETTE = {
  ink: '#071018',
  deep: '#0b1c26',
  panel: '#10242f',
  panelEdge: '#2b4a55',
  wallTop: '#2e6f6a',
  wallFace: '#1d4a4c',
  wallDark: '#12333a',
  wallTrim: '#57a773',
  floorA: '#574a33',
  floorB: '#4c4030',
  floorWarm: '#3a3428',
  gold: '#ffc94d',
  goldDeep: '#e08a1e',
  cream: '#fff3d6',
  paper: '#e8dcc0',
  muted: '#9fc0bb',
  faint: '#5f7f7c',
  exit: '#7dffb0',
  exitDeep: '#1fae62',
  danger: '#ff6b5e',
  warden: '#c792ff',
  wardenDeep: '#7b4bc4',
  gem: '#5ee7ff',
  oil: '#ffb03a',
  chalk: '#ffffff',
};

export const FONT = {
  title: '800 64px Georgia, "Times New Roman", serif',
  h1: '800 40px Georgia, "Times New Roman", serif',
  h2: '700 24px Georgia, "Times New Roman", serif',
  hud: '700 19px "Trebuchet MS", Verdana, sans-serif',
  hudSmall: '600 14px "Trebuchet MS", Verdana, sans-serif',
  body: '600 17px "Trebuchet MS", Verdana, sans-serif',
  small: '600 13px "Trebuchet MS", Verdana, sans-serif',
  tiny: '600 11px "Trebuchet MS", Verdana, sans-serif',
};

// Each depth is a fresh maze: bigger, loopier, more wardens, tighter oil.
// cols/rows are maze cells (odd numbers keep the wall grid clean).
export const LEVELS = [
  { name: 'The Shallows',   cols: 17, rows: 13, loops: 6,  wardens: 1, gems: 6,  oil: 95, par: 60 },
  { name: 'Drowned Halls',  cols: 21, rows: 15, loops: 10, wardens: 2, gems: 8,  oil: 115, par: 85 },
  { name: 'The Sunken Vault', cols: 25, rows: 17, loops: 14, wardens: 3, gems: 10, oil: 135, par: 110 },
  { name: 'Warden\'s Deep', cols: 29, rows: 19, loops: 18, wardens: 4, gems: 12, oil: 155, par: 135 },
  { name: 'The Last Lantern', cols: 33, rows: 21, loops: 24, wardens: 5, gems: 14, oil: 180, par: 165 },
];

export const TUNING = {
  playerSpeed: 3.35,        // cells per second
  dashSpeed: 5.6,
  playerRadius: 0.30,       // in cells
  wardenSpeed: 1.55,
  wardenChaseSpeed: 1.9,
  wardenSight: 3.6,         // cells; line of sight down a corridor
  lightRadius: 3.6,         // lantern reach in cells at full oil
  lightRadiusLow: 2.1,      // ...and when the oil is nearly gone
  exploreRadius: 1.9,       // cells written onto the map around you
  flareRadius: 5.5,
  flareTime: 2.6,           // seconds a flare keeps the dark back
  startHearts: 3,
  startFlares: 3,
  scoreGem: 150,
  scoreKey: 400,
  scoreEscape: 1000,
  scoreParBonusPerSec: 10,
  scoreExplorePerPct: 6,
};
