// Starlight Salvage — the world: ship, waves, enemies, bullets, shards, power-ups,
// scoring and combo. One fixed step at a time; the renderer only paints `state`.
// All randomness comes from the seeded rng, so a seed replays the same game.
import {
  FIELD, SHIP, LIVES, MAX_LIVES, ENEMIES, MINI, SHARD, WAVE, COMBO, POOL,
} from './config.js';
import { createParticles } from './particles.js';
import {
  spawnEnemy, steerEnemy, aimAt,
  KIND_DRIFTER, KIND_ZAPPER, KIND_DRONE, KIND_MITE, KIND_BULKHEAD, KIND_TITAN, KIND_MINI,
} from './enemies.js';
import { spawnPowerup, rollPowerup, applyPowerup } from './powerups.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_BOSS = 8;

const WAVE_KINDS = [
  [KIND_DRIFTER, 5],
  [KIND_ZAPPER, 3],
  [KIND_DRONE, 3],
  [KIND_MITE, 3],
  [KIND_BULKHEAD, 2],
];

/** Which kinds a wave may buy, by wave number. */
function unlockedKinds(wave) {
  const out = [WAVE_KINDS[0]];
  if (wave >= 2) out.push(WAVE_KINDS[1], WAVE_KINDS[2]);
  if (wave >= 3) out.push(WAVE_KINDS[3]);
  if (wave >= 4) out.push(WAVE_KINDS[4]);
  return out;
}

/** Build a wave's shopping list from its budget: kinds in, boss first on 5s. */
function buildWave(wave, rng) {
  const queue = [];
  if (wave % WAVE.bossEvery === 0) queue.push(KIND_TITAN);
  let budget = WAVE.budgetBase + WAVE.budgetPerWave * wave;
  const kinds = unlockedKinds(wave);
  let total = 0;
  for (const [, w] of kinds) total += w;
  while (budget > 0) {
    let roll = rng.next() * total;
    let kind = kinds[0][0];
    for (const [k, w] of kinds) {
      roll -= w;
      if (roll <= 0) { kind = k; break; }
    }
    const cost = kind === KIND_BULKHEAD ? 4 : kind === KIND_DRONE ? 2 : 1;
    if (cost > budget && queue.length > 0) break;
    queue.push(kind);
    budget -= cost;
  }
  // Shuffle the tail so the wave never arrives in one boring column.
  for (let i = queue.length - 1; i > 1; i -= 1) {
    const j = 1 + Math.floor(rng.next() * i);
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

export function createWorld(random, audio) {
  const particles = createParticles(POOL.particles);
  const state = {
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 0,
    waveState: 'banner',
    waveTimer: 0,
    banner: '',
    ship: { x: 220, y: 260, vx: 0, vy: 0, angle: 0, fireIn: 0, invuln: 0, thrusting: false },
    timers: { triple: 0, rapid: 0, shield: 0, magnet: 0, overdrive: 0, coil: 0 },
    comboChain: 0,
    comboTimer: 0,
    comboMult: 1,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    shards: [],
    powerups: [],
    spawnQueue: [],
    spawnIn: 0,
    boss: null,
    shake: 0,
    over: false,
    kills: 0,
    shardsGot: 0,
    shotsFired: 0,
    attract: false,
  };
  // The renderer reads particles through the state it is handed.
  state.particles = particles;

  function addScore(base, x, y, label) {
    const mult = state.comboMult * (state.timers.overdrive > 0 ? 2 : 1);
    const pts = base * mult;
    state.score += pts;
    if (label) particles.floatText(x, y, `+${pts}`, '#f2c94c', 15);
    return pts;
  }

  function bumpCombo() {
    state.comboChain += 1;
    state.comboTimer = COMBO.window;
    state.comboMult = Math.min(COMBO.max, 1 + Math.floor(state.comboChain / 4));
  }

  function dropShards(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      if (state.shards.length >= POOL.shards) return;
      state.shards.push({
        x: x + random.range(-14, 14), y: y + random.range(-14, 14),
        vx: random.range(-50, -15), vy: random.range(-30, 30),
        radius: SHARD.radius, t: random.range(0, 6), life: SHARD.life, dead: false,
      });
    }
  }

  function killEnemy(e, award) {
    e.dead = true;
    state.kills += 1;
    particles.burst(e.x, e.y, e.colour, e.kind === KIND_TITAN ? 60 : 18, e.kind === KIND_TITAN ? 340 : 260);
    audio.sfx.boom();
    if (award) {
      bumpCombo();
      addScore(e.score, e.x, e.y - 10, true);
      const shards = e.kind === KIND_TITAN ? 12 : e.kind === KIND_BULKHEAD ? 5 : 3;
      dropShards(e.x, e.y, shards);
      if (e.kind === KIND_MITE) {
        for (let i = 0; i < 2; i += 1) {
          if (state.enemies.length < POOL.enemies) {
            state.enemies.push(spawnEnemy(KIND_MINI, e.x + random.range(-16, 16), e.y + random.range(-16, 16), random));
          }
        }
      }
      if (e.kind !== KIND_MINI && random.chance(0.12)) {
        const kind = rollPowerup(random);
        if (state.powerups.length < POOL.powerups) {
          state.powerups.push(spawnPowerup(kind, e.x, e.y, random));
        }
      }
    }
    if (e.kind === KIND_TITAN) state.boss = null;
  }

  function novaBomb() {
    for (const e of state.enemies) {
      if (!e.dead && e.kind !== KIND_TITAN) {
        e.dead = true;
        state.kills += 1;
        particles.burst(e.x, e.y, e.colour, 10, 220);
        addScore(Math.floor(e.score / 2), e.x, e.y, false);
      }
    }
    state.enemyBullets.length = 0;
    state.shake = Math.max(state.shake, 10);
    audio.sfx.boom();
  }

  function startWave(n) {
    state.wave = n;
    state.waveState = 'fight';
    state.spawnQueue = buildWave(n, random);
    state.spawnIn = 0.4;
    state.banner = `WAVE ${n}`;
    state.waveTimer = WAVE.secondsBetween;
    if (n % WAVE.bossEvery === 0) {
      state.banner = `WAVE ${n} — SCRAP TITAN`;
      audio.sfx.boss();
    } else {
      audio.sfx.wave();
    }
  }

  function hurtShip() {
    const ship = state.ship;
    if (ship.invuln > 0 || state.over) return 0;
    if (state.timers.shield > 0) {
      state.timers.shield = 0;
      particles.burst(ship.x, ship.y, '#70a1ff', 22, 240);
      audio.sfx.hit();
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.comboChain = 0;
    state.comboMult = 1;
    state.shake = 12;
    particles.burst(ship.x, ship.y, '#ff4757', 30, 320);
    audio.sfx.hit();
    if (state.lives <= 0) {
      state.over = true;
      particles.burst(ship.x, ship.y, '#4fc3f7', 60, 380);
      audio.sfx.over();
      return EVENT_OVER;
    }
    ship.invuln = SHIP.invulnerable;
    return EVENT_HIT;
  }

  function fireBullet() {
    const ship = state.ship;
    const spread = state.timers.triple > 0 ? [-0.16, 0, 0.16] : [0];
    for (const off of spread) {
      if (state.bullets.length >= POOL.bullets) return;
      const a = ship.angle + off;
      state.bullets.push({
        x: ship.x + Math.cos(a) * 20,
        y: ship.y + Math.sin(a) * 20,
        vx: Math.cos(a) * SHIP.bulletSpeed,
        vy: Math.sin(a) * SHIP.bulletSpeed,
        radius: SHIP.bulletRadius,
        dead: false,
      });
    }
    state.shotsFired += 1;
    audio.sfx.shoot();
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 0;
    state.waveState = 'banner';
    state.waveTimer = 1.2;
    state.banner = 'STARLIGHT SALVAGE';
    state.ship.x = 220; state.ship.y = 260;
    state.ship.vx = 0; state.ship.vy = 0;
    state.ship.angle = 0; state.ship.fireIn = 0; state.ship.invuln = 0;
    for (const k of Object.keys(state.timers)) state.timers[k] = 0;
    state.comboChain = 0; state.comboTimer = 0; state.comboMult = 1;
    state.enemies.length = 0;
    state.bullets.length = 0;
    state.enemyBullets.length = 0;
    state.shards.length = 0;
    state.powerups.length = 0;
    state.spawnQueue = [];
    state.spawnIn = 0;
    state.boss = null;
    state.shake = 0;
    state.over = false;
    state.kills = 0;
    state.shardsGot = 0;
    state.shotsFired = 0;
    particles.reset();
  }

  function step(dt, input, attract) {
    state.time += dt;
    state.attract = !!attract;
    let events = 0;
    const ship = state.ship;
    const coil = state.timers.coil > 0 ? 0.45 : 1;

    if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.comboChain = 0; state.comboMult = 1; }
    }
    for (const k of Object.keys(state.timers)) {
      if (state.timers[k] > 0) state.timers[k] -= dt;
    }
    if (ship.invuln > 0) ship.invuln -= dt;

    // --- wave flow ---
    if (!state.over && !attract) {
      if (state.waveState === 'banner') {
        state.waveTimer -= dt;
        if (state.waveTimer <= 0) startWave(state.wave + 1);
      } else if (state.waveState === 'fight') {
        if (state.spawnQueue.length > 0 && state.enemies.length < WAVE.maxAlive) {
          state.spawnIn -= dt;
          if (state.spawnIn <= 0) {
            const kind = state.spawnQueue.shift();
            const y = random.range(FIELD.hudHeight + 40, FIELD.height - 40);
            const e = spawnEnemy(kind, FIELD.width + 40, y, random);
            state.enemies.push(e);
            if (kind === KIND_TITAN) { state.boss = e; events |= EVENT_BOSS; }
            // From wave 3, the field sends pairs so the sky stays crowded.
            if (state.wave >= 3 && state.spawnQueue.length > 0 && random.chance(0.5)) {
              const kind2 = state.spawnQueue.shift();
              const e2 = spawnEnemy(kind2, FIELD.width + 40, random.range(FIELD.hudHeight + 40, FIELD.height - 40), random);
              state.enemies.push(e2);
              if (kind2 === KIND_TITAN) { state.boss = e2; events |= EVENT_BOSS; }
            }
            state.spawnIn = Math.max(0.18, 0.6 - state.wave * 0.03);
          }
        } else if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
          const bonus = WAVE.clearBonus + WAVE.clearBonusPerWave * state.wave;
          addScore(bonus, FIELD.width / 2, FIELD.height / 2 - 40, true);
          particles.floatText(FIELD.width / 2, FIELD.height / 2 - 70, `WAVE ${state.wave} CLEAR  +${bonus}`, '#2ed573', 22);
          state.waveState = 'banner';
          state.waveTimer = WAVE.secondsBetween;
          state.banner = `WAVE ${state.wave} CLEAR`;
          events |= EVENT_WAVE;
        }
      }
    }

    // --- ship ---
    if (attract) {
      ship.x = 220 + Math.sin(state.time * 0.5) * 60;
      ship.y = 260 + Math.cos(state.time * 0.7) * 50;
      ship.angle = Math.sin(state.time * 0.5) * 0.4;
      ship.thrusting = true;
    } else if (!state.over) {
      const ix = input ? input.mx : 0;
      const iy = input ? input.my : 0;
      ship.vx += ix * SHIP.accel * dt;
      ship.vy += iy * SHIP.accel * dt;
      ship.vx -= ship.vx * SHIP.damping * dt;
      ship.vy -= ship.vy * SHIP.damping * dt;
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > SHIP.maxSpeed) {
        ship.vx = (ship.vx / sp) * SHIP.maxSpeed;
        ship.vy = (ship.vy / sp) * SHIP.maxSpeed;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      ship.x = Math.min(FIELD.width - SHIP.radius, Math.max(SHIP.radius, ship.x));
      ship.y = Math.min(FIELD.height - SHIP.radius, Math.max(FIELD.hudHeight + SHIP.radius, ship.y));
      ship.thrusting = ix !== 0 || iy !== 0;
      if (input) {
        ship.angle = Math.atan2(input.aimY - ship.y, input.aimX - ship.x);
        ship.fireIn -= dt;
        const interval = state.timers.rapid > 0 ? 0.07 : SHIP.fireInterval;
        if (input.firing && ship.fireIn <= 0) {
          ship.fireIn = interval;
          fireBullet();
        }
      }
      if (ship.thrusting) particles.thrust(ship.x - Math.cos(ship.angle) * 16, ship.y - Math.sin(ship.angle) * 16, ship.vx, ship.vy);
    }

    // --- enemies ---
    for (const e of state.enemies) {
      if (e.dead) continue;
      const want = steerEnemy(e, dt * coil, ship, random);
      if (want === 'shoot' && state.enemyBullets.length < POOL.enemyBullets) {
        const v = aimAt(e, ship);
        state.enemyBullets.push({ x: e.x, y: e.y, vx: v.vx, vy: v.vy, radius: 6, dead: false });
        audio.sfx.shoot();
      } else if (want === 'radial') {
        for (let k = 0; k < 10; k += 1) {
          if (state.enemyBullets.length >= POOL.enemyBullets) break;
          const a = (k / 10) * Math.PI * 2 + e.rot;
          state.enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, radius: 6, dead: false });
        }
        audio.sfx.shoot();
      } else if (want === 'spawn' && state.enemies.length < POOL.enemies) {
        state.enemies.push(spawnEnemy(KIND_DRONE, e.x - 60, e.y + random.range(-50, 50), random));
      }
      if (e.x < -80) e.dead = true;
    }

    // --- bullets ---
    for (const b of state.bullets) {
      if (b.dead) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) { b.dead = true; continue; }
      for (const e of state.enemies) {
        if (e.dead) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const rr = b.radius + e.radius;
        if (dx * dx + dy * dy < rr * rr) {
          b.dead = true;
          e.hp -= 1;
          e.flash = 0.12;
          particles.burst(b.x, b.y, '#ffe66d', 4, 140);
          if (e.hp <= 0) killEnemy(e, true);
          break;
        }
      }
    }

    // --- enemy bullets vs ship ---
    if (!attract && !state.over) {
      for (const b of state.enemyBullets) {
        if (b.dead) continue;
        b.x += b.vx * dt * coil;
        b.y += b.vy * dt * coil;
        if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) { b.dead = true; continue; }
        const dx = b.x - ship.x;
        const dy = b.y - ship.y;
        const rr = b.radius + SHIP.radius - 3;
        if (dx * dx + dy * dy < rr * rr) {
          b.dead = true;
          events |= hurtShip();
        }
      }
      // --- enemies vs ship ---
      for (const e of state.enemies) {
        if (e.dead) continue;
        const dx = e.x - ship.x;
        const dy = e.y - ship.y;
        const rr = e.radius + SHIP.radius - 3;
        if (dx * dx + dy * dy < rr * rr) {
          if (e.kind !== KIND_TITAN) killEnemy(e, false);
          events |= hurtShip();
        }
      }
    } else {
      for (const b of state.enemyBullets) {
        if (b.dead) continue;
        b.x += b.vx * dt * coil;
        b.y += b.vy * dt * coil;
        if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) b.dead = true;
      }
    }

    // --- shards ---
    const magnetR = state.timers.magnet > 0 ? 280 : SHARD.magnetRadius;
    for (const s of state.shards) {
      if (s.dead) continue;
      s.t += dt;
      s.life -= dt;
      if (s.life <= 0) { s.dead = true; continue; }
      const dx = ship.x - s.x;
      const dy = ship.y - s.y;
      const d = Math.hypot(dx, dy);
      if (!attract && !state.over && d < magnetR) {
        const pull = state.timers.magnet > 0 ? 520 : 300;
        s.vx += (dx / (d || 1)) * pull * dt;
        s.vy += (dy / (d || 1)) * pull * dt;
      } else {
        s.vx += (-40 - s.vx) * 0.8 * dt;
        s.vy *= 1 - 1.2 * dt;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt + Math.sin(s.t * 4) * 12 * dt;
      if (s.x < -20) { s.dead = true; continue; }
      if (!attract && !state.over && d < SHIP.radius + s.radius + 4) {
        s.dead = true;
        state.shardsGot += 1;
        bumpCombo();
        addScore(SHARD.points, s.x, s.y - 8, true);
        particles.burst(s.x, s.y, '#f2c94c', 6, 160);
        audio.sfx.shard();
      }
    }

    // --- power-ups ---
    for (const p of state.powerups) {
      if (p.dead) continue;
      p.t += dt;
      p.x += p.vx * dt;
      p.y += Math.sin(p.t * 3 + p.wobble) * 20 * dt;
      if (p.x < -30) { p.dead = true; continue; }
      if (!attract && !state.over) {
        const dx = p.x - ship.x;
        const dy = p.y - ship.y;
        if (dx * dx + dy * dy < (SHIP.radius + p.radius + 4) ** 2) {
          p.dead = true;
          const line = applyPowerup(p.kind, state.timers, state);
          if (line === 'NOVA') novaBomb();
          else if (line === '+1 LIFE') { addScore(50, p.x, p.y, true); audio.sfx.power(); }
          else { audio.sfx.power(); particles.floatText(ship.x, ship.y - 26, line, p.colour, 17); }
        }
      }
    }

    // --- sweep the dead ---
    state.enemies = state.enemies.filter((e) => !e.dead);
    state.bullets = state.bullets.filter((b) => !b.dead);
    state.enemyBullets = state.enemyBullets.filter((b) => !b.dead);
    state.shards = state.shards.filter((s) => !s.dead);
    state.powerups = state.powerups.filter((p) => !p.dead);

    // Title-screen drift: keep a few rocks floating so the menu is alive.
    if (attract && state.enemies.length < 5 && random.chance(dt * 0.5)) {
      state.enemies.push(spawnEnemy(KIND_DRIFTER, FIELD.width + 40, random.range(90, FIELD.height - 40), random));
    }

    particles.step(dt);
    return events;
  }

  return { state, particles, reset, step, startWave, hurtShip };
}
