// Power-ups: the 8 kinds, their spawn weights, and what each one does to the ship.
// A power-up drifts left like salvage, bobs, and is collected on touch.
import { POWERUPS } from './config.js';

export const DROP_TABLE = [
  ['triple', 3],
  ['rapid', 3],
  ['shield', 2],
  ['magnet', 2],
  ['overdrive', 2],
  ['repair', 1],
  ['bomb', 1],
  ['coil', 2],
];

/** Pick a power-up kind by weight, from the seeded random. */
export function rollPowerup(rng) {
  let total = 0;
  for (const [, w] of DROP_TABLE) total += w;
  let roll = rng.next() * total;
  for (const [kind, w] of DROP_TABLE) {
    roll -= w;
    if (roll <= 0) return kind;
  }
  return 'triple';
}

export function spawnPowerup(kind, x, y, rng) {
  const spec = POWERUPS[kind];
  return {
    kind, x, y,
    vx: -46, vy: 0,
    radius: 15,
    colour: spec.colour,
    letter: spec.letter,
    label: spec.label,
    duration: spec.duration,
    wobble: rng.range(0, Math.PI * 2),
    t: 0,
    dead: false,
  };
}

/**
 * Apply a collected power-up to the ship's `timers` (seconds left per effect).
 * `owner` is the world state, whose `lives` repair raises. Returns a banner line
 * for the HUD, or null. Repair and bomb act at once.
 */
export function applyPowerup(kind, timers, owner) {
  const spec = POWERUPS[kind];
  if (kind === 'repair') {
    owner.lives = Math.min(owner.lives + 1, 5);
    return '+1 LIFE';
  }
  if (kind === 'bomb') return 'NOVA';
  timers[kind] = spec.duration;
  return spec.label;
}

/** Which timed effects are live right now, for the renderer and the world. */
export function activeEffects(timers) {
  const out = [];
  for (const [kind, left] of Object.entries(timers)) {
    if (left > 0) out.push({ kind, left, label: POWERUPS[kind].label, colour: POWERUPS[kind].colour });
  }
  return out;
}
