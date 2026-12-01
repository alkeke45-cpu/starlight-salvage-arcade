// The screenshot scenes behind ?shot=start|play|boss|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest shard, keep clear of enemies and bolts, aim at the
// nearest enemy and hold fire), so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 38;
const BOSS_LIMIT_SECONDS = 420;
const END_LIMIT_SECONDS = 600;

/** Nearest thing of a list to (x, y), or null. */
function nearest(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const it of list) {
    if (it.dead) continue;
    const d = (it.x - x) ** 2 + (it.y - y) ** 2;
    if (d < bestD) { bestD = d; best = it; }
  }
  return best;
}

/**
 * Steer the ship for one step. `dodge` false means the end scene's pilot: it
 * aims and fires but never moves, so the rocks catch it as they would a player
 * who froze. Returns the input the world step takes.
 */
function autopilot(state, dodge) {
  const ship = state.ship;
  let mx = 0;
  let my = 0;
  if (dodge) {
    let fx = 0;
    let fy = 0;
    const threat = nearest(state.enemies, ship.x, ship.y);
    if (threat) {
      const d = Math.hypot(threat.x - ship.x, threat.y - ship.y);
      if (d < 170) {
        fx += ((ship.x - threat.x) / (d || 1)) * 2.2;
        fy += ((ship.y - threat.y) / (d || 1)) * 2.2;
      }
    }
    const bolt = nearest(state.enemyBullets, ship.x, ship.y);
    if (bolt) {
      const d = Math.hypot(bolt.x - ship.x, bolt.y - ship.y);
      if (d < 110) {
        fx += ((ship.x - bolt.x) / (d || 1)) * 2.0;
        fy += ((ship.y - bolt.y) / (d || 1)) * 2.0;
      }
    }
    const shard = nearest(state.shards, ship.x, ship.y);
    if (shard) {
      const d = Math.hypot(shard.x - ship.x, shard.y - ship.y);
      if (d > 24 && d < 280) {
        fx += ((shard.x - ship.x) / d) * 1.1;
        fy += ((shard.y - ship.y) / d) * 1.1;
      }
    }
    // Hold station near mid-field instead of camping the spawn edge: the
    // enemies then advance across the whole sky before they die, so the
    // frame shows the fight, not one corner of it.
    fx += (560 - ship.x) / 400;
    fy += (260 - ship.y) / 300;
    // Stay in the field and drift back toward mid-field when idle.
    if (ship.x < 120) fx += 0.8;
    if (ship.x > FIELD.width - 120) fx -= 0.8;
    if (ship.y < FIELD.hudHeight + 60) fy += 0.8;
    if (ship.y > FIELD.height - 60) fy -= 0.8;
    const len = Math.hypot(fx, fy);
    if (len > 0.01) {
      mx = fx / len;
      my = fy / len;
    }
  }
  const target = nearest(state.enemies, ship.x, ship.y);
  const aimX = target ? target.x : FIELD.width - 120;
  const aimY = target ? target.y : ship.y;
  return { mx, my, aimX, aimY, firing: true };
}

/**
 * Set `world` to the named scene (start, play, boss or end) and return the screen
 * to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'boss' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state, true), false);
      if (events & EVENT_OVER) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'boss') {
    let bossTime = 0;
    for (let i = 0; i < BOSS_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state, true), false);
      if (events & EVENT_OVER) break;
      if (world.state.boss) {
        bossTime += STEP;
        if (bossTime >= 4) break;
      }
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: the frozen pilot scores a little, then the field takes all three lives.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state, false), false);
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
