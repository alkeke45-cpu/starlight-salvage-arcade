// Starlight Salvage — every tuning number, colour and count in one place.
// The playfield is a fixed 1280x480 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. HUD bar: 46 px at the top.
export const FIELD = { width: 1280, height: 480, hudHeight: 46 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 2400,
  maxSpeed: 340,
  damping: 4.2,
  fireInterval: 0.16,
  bulletSpeed: 560,
  bulletRadius: 4,
  invulnerable: 2.0,
  thrust: 0.9,
};

export const LIVES = 3;
export const MAX_LIVES = 5;

/** Enemy kinds, in spawn order of menace. hp, speed, radius, score, colour. */
export const ENEMIES = {
  drifter:  { hp: 2, speed: 70,  radius: 20, score: 20,  colour: '#9aa7b8', name: 'Drifter Rock' },
  zapper:   { hp: 2, speed: 210, radius: 13, score: 40,  colour: '#ff5d8f', name: 'Zapper' },
  drone:    { hp: 3, speed: 95,  radius: 17, score: 60,  colour: '#ff9f43', name: 'Rust Drone' },
  mite:     { hp: 2, speed: 150, radius: 12, score: 30,  colour: '#7bed9f', name: 'Shard Mite' },
  bulkhead: { hp: 8, speed: 45,  radius: 30, score: 150, colour: '#a55eea', name: 'Bulkhead' },
  titan:    { hp: 90, speed: 32, radius: 58, score: 2000, colour: '#ff4757', name: 'Scrap Titan' },
};

export const MINI = { hp: 1, speed: 230, radius: 8, score: 15, colour: '#7bed9f', name: 'Mitelet' };

/** Starshards: the salvage currency. One shard = 10 points times the combo. */
export const SHARD = { radius: 8, points: 10, magnetRadius: 130, life: 20 };

/** Power-up kinds: 8 of them, each with a colour, a letter and a duration in seconds. */
export const POWERUPS = {
  triple:   { colour: '#f2c94c', letter: '3', duration: 12, label: 'TRIPLE SHOT' },
  rapid:    { colour: '#4fc3f7', letter: 'R', duration: 10, label: 'RAPID FIRE' },
  shield:   { colour: '#70a1ff', letter: 'S', duration: 14, label: 'SHIELD RING' },
  magnet:   { colour: '#eccc68', letter: 'M', duration: 12, label: 'MAGNET' },
  overdrive:{ colour: '#ff6b81', letter: 'X', duration: 8,  label: 'OVERDRIVE x2' },
  repair:   { colour: '#2ed573', letter: '+', duration: 0,  label: '+1 LIFE' },
  bomb:     { colour: '#ff7f50', letter: 'B', duration: 0,  label: 'NOVA BOMB' },
  coil:     { colour: '#c56cf0', letter: 'T', duration: 9,  label: 'TIME COIL' },
};

/** Wave table: each wave buys enemies from a budget; the boss arrives on waves 5, 10, 15... */
export const WAVE = {
  secondsBetween: 2.2,
  budgetBase: 10,
  budgetPerWave: 6,
  maxAlive: 20,
  bossEvery: 5,
  clearBonus: 100,
  clearBonusPerWave: 25,
};

/** Combo: kills and shards within the window raise the multiplier, x1 up to x8. */
export const COMBO = { window: 3.0, max: 8 };

/** How many of each thing can exist at once; pools are allocated once, at boot. */
export const POOL = { enemies: 40, bullets: 120, enemyBullets: 80, shards: 90, powerups: 12, particles: 400, texts: 40 };

export const PALETTE = {
  backdropTop: '#070b1e',
  backdropBottom: '#12082b',
  nebulaA: 'rgba(124, 58, 237, 0.20)',
  nebulaB: 'rgba(14, 165, 233, 0.16)',
  nebulaC: 'rgba(255, 93, 143, 0.12)',
  hudBar: 'rgba(8, 12, 30, 0.82)',
  hudLine: '#2a3a5f',
  text: '#eef1f5',
  muted: '#8b93a3',
  gold: '#f2c94c',
  ship: '#4fc3f7',
  shipTrim: '#e8f7ff',
  bullet: '#ffe66d',
  enemyBullet: '#ff5d8f',
  heart: '#ff4757',
  heartEmpty: '#3a4157',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
