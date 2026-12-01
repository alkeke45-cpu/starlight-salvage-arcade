// Particles and floating score texts. One fixed pool, no allocation per frame:
// the world spawns sparks, rings and texts into slots and the renderer draws them.
export function createParticles(capacity) {
  const parts = [];
  for (let i = 0; i < capacity; i += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, colour: '#fff', ring: false });
  }
  const texts = [];
  for (let i = 0; i < 40; i += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, max: 1, text: '', colour: '#fff', size: 14 });
  }

  function spawn(x, y, vx, vy, life, size, colour, ring = false) {
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.max = life; p.size = size; p.colour = colour; p.ring = ring;
      return;
    }
  }

  return {
    parts,
    texts,
    /** A burst of `n` sparks flying out of (x, y) in the given colour. */
    burst(x, y, colour, n, speed = 260) {
      for (let k = 0; k < n; k += 1) {
        const a = (k / n) * Math.PI * 2 + 0.35;
        const s = speed * (0.4 + 0.6 * ((k * 37) % 10) / 10);
        spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.5 + ((k * 13) % 10) / 40, 2 + ((k * 7) % 3), colour);
      }
      spawn(x, y, 0, 0, 0.35, 10, colour, true);
    },
    /** Engine thrust: a few sparks behind the ship, in the opposite of its motion. */
    thrust(x, y, vx, vy) {
      spawn(x, y, -vx * 0.25 + (Math.random() - 0.5) * 40, -vy * 0.25 + (Math.random() - 0.5) * 40 + 30, 0.3, 2.5, '#7dd3fc');
    },
    /** A score that floats up and fades, e.g. "+40" over a kill. */
    floatText(x, y, text, colour, size = 14) {
      for (let i = 0; i < texts.length; i += 1) {
        const t = texts[i];
        if (t.active) continue;
        t.active = true;
        t.x = x; t.y = y; t.life = 1.0; t.max = 1.0;
        t.text = text; t.colour = colour; t.size = size;
        return;
      }
    },
    step(dt) {
      for (const p of parts) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - 2.4 * dt;
        p.vy *= 1 - 2.4 * dt;
      }
      for (const t of texts) {
        if (!t.active) continue;
        t.life -= dt;
        t.y -= 34 * dt;
        if (t.life <= 0) t.active = false;
      }
    },
    reset() {
      for (const p of parts) p.active = false;
      for (const t of texts) t.active = false;
    },
  };
}
