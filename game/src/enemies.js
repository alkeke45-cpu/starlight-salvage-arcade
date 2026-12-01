// The six enemy kinds plus the boss and the mitelets: what each one looks like in
// code (movement, shots, drops) lives here; the world only asks for updates.
import { ENEMIES, FIELD, MINI } from './config.js';

export const KIND_DRIFTER = 'drifter';
export const KIND_ZAPPER = 'zapper';
export const KIND_DRONE = 'drone';
export const KIND_MITE = 'mite';
export const KIND_BULKHEAD = 'bulkhead';
export const KIND_TITAN = 'titan';
export const KIND_MINI = 'mini';

/** A fresh enemy of `kind` at (x, y), with its own wobble phase and fire clock. */
export function spawnEnemy(kind, x, y, rng) {
  const spec = kind === KIND_MINI ? MINI : ENEMIES[kind];
  return {
    kind,
    x, y,
    vx: 0, vy: 0,
    hp: spec.hp,
    radius: spec.radius,
    score: spec.score,
    colour: spec.colour,
    rot: rng.range(0, Math.PI * 2),
    rotSpeed: rng.range(-1.6, 1.6),
    wobble: rng.range(0, Math.PI * 2),
    wobbleSpeed: rng.range(1.5, 3.5),
    fireIn: rng.range(1.2, 2.4),
    burst: 0,
    burstIn: 0,
    t: 0,
    flash: 0,
    dead: false,
  };
}

/**
 * Steer one enemy for `dt`. Returns 'shoot' when a drone should fire a bolt,
 * 'radial' when the Titan should fire its ring, 'spawn' when the Titan should
 * release a drone. `ship` is the player, for hunters to chase.
 */
export function steerEnemy(e, dt, ship, rng) {
  e.t += dt;
  if (e.flash > 0) e.flash -= dt;
  const spec = e.kind === KIND_MINI ? MINI : ENEMIES[e.kind];
  const dx = ship.x - e.x;
  const dy = ship.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  let want = 'none';

  if (e.kind === KIND_DRIFTER) {
    e.vx = -spec.speed * (0.7 + 0.3 * Math.sin(e.wobble));
    e.vy = Math.sin(e.t * e.wobbleSpeed + e.wobble) * 26;
    e.rot += e.rotSpeed * dt;
  } else if (e.kind === KIND_ZAPPER) {
    // Circles wide, then dives straight at the ship in a telegraphed rush.
    const dive = Math.sin(e.t * 0.9 + e.wobble) > 0.55;
    const sp = dive ? spec.speed * 1.7 : spec.speed;
    e.vx += ((dive ? dx / dist : -0.4) * sp - e.vx) * 2.2 * dt;
    e.vy += ((dive ? dy / dist : Math.sin(e.t * 2 + e.wobble) * 0.8) * sp - e.vy) * 2.2 * dt;
    e.rot = Math.atan2(e.vy, e.vx);
  } else if (e.kind === KIND_DRONE) {
    e.vx += (-spec.speed * 0.6 - e.vx) * 1.4 * dt;
    e.vy += (Math.sin(e.t * e.wobbleSpeed + e.wobble) * 70 - e.vy) * 1.8 * dt;
    e.fireIn -= dt;
    if (e.fireIn <= 0 && e.x < FIELD.width - 80 && dist < 560) {
      e.fireIn = rng.range(1.8, 2.8);
      want = 'shoot';
    }
  } else if (e.kind === KIND_MITE || e.kind === KIND_MINI) {
    e.vx += ((dx / dist) * spec.speed - e.vx) * 2.6 * dt;
    e.vy += ((dy / dist) * spec.speed - e.vy) * 2.6 * dt;
    e.rot += e.rotSpeed * 3 * dt;
  } else if (e.kind === KIND_BULKHEAD) {
    e.vx = -spec.speed;
    e.vy = Math.sin(e.t * 0.8 + e.wobble) * 18;
    e.rot += 0.4 * dt;
    e.fireIn -= dt;
    if (e.fireIn <= 0 && dist < 480) {
      e.fireIn = rng.range(2.6, 3.4);
      want = 'shoot';
    }
  } else if (e.kind === KIND_TITAN) {
    // The Scrap Titan: holds station right of centre, bobs, and cycles attacks.
    const anchorX = FIELD.width - 260;
    const anchorY = FIELD.height / 2 + Math.sin(e.t * 0.6) * 90;
    e.vx += ((anchorX - e.x) * 0.9 - e.vx) * 1.2 * dt;
    e.vy += ((anchorY - e.y) * 0.9 - e.vy) * 1.2 * dt;
    e.rot += 0.25 * dt;
    e.burstIn -= dt;
    if (e.burstIn <= 0) {
      e.burstIn = e.hp < ENEMIES.titan.hp / 2 ? 2.4 : 3.4;
      e.burst += 1;
      want = e.burst % 3 === 0 ? 'spawn' : 'radial';
    }
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  const top = FIELD.hudHeight + e.radius;
  if (e.y < top) { e.y = top; e.vy = Math.abs(e.vy); }
  if (e.y > FIELD.height - e.radius) { e.y = FIELD.height - e.radius; e.vy = -Math.abs(e.vy); }
  return want;
}

/** Where a drone's aimed bolt should travel: straight at the ship, speed 240. */
export function aimAt(e, ship, speed = 240) {
  const dx = ship.x - e.x;
  const dy = ship.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  return { vx: (dx / d) * speed, vy: (dy / d) * speed };
}
