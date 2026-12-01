// Starlight Salvage — the renderer: one canvas, flat neon vector art drawn in code,
// no images. It paints the world, the HUD (score top-centre, lives top-left,
// wave top-right, boss bar) and the four screens: title, play, paused, game over.
import { FIELD, PALETTE, FONT, ENEMIES, MINI, POWERUPS } from './config.js';
import { KIND_TITAN } from './enemies.js';
import { activeEffects } from './powerups.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Fixed starfield: 90 stars on three parallax layers, same sky every run. */
function makeStars() {
  let a = 1337;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({ x: next() * FIELD.width, y: FIELD.hudHeight + next() * (FIELD.height - FIELD.hudHeight), r: 0.6 + next() * 1.6, layer: 1 + Math.floor(next() * 3), tw: next() * Math.PI * 2 });
  }
  return stars;
}

function heart(ctx, x, y, size, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 7, 0, 1, 4, 1);
  ctx.bezierCurveTo(6, 1, 8, 3, 8, 4);
  ctx.bezierCurveTo(8, 3, 10, 1, 12, 1);
  ctx.bezierCurveTo(16, 1, 16, 7, 8, 14);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function rockPath(ctx, r, seed) {
  ctx.beginPath();
  const n = 8;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.78 + 0.22 * Math.abs(Math.sin(seed * 7 + i * 2.3)));
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars();
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdropTop);
    g.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Three slow nebulae, drifting with the clock.
    const neb = [
      { x: 300 + Math.sin(state.time * 0.05) * 30, y: 180, r: 260, c: PALETTE.nebulaA },
      { x: 950 + Math.cos(state.time * 0.04) * 40, y: 320, r: 300, c: PALETTE.nebulaB },
      { x: 640, y: 90 + Math.sin(state.time * 0.06) * 20, r: 200, c: PALETTE.nebulaC },
    ];
    for (const n of neb) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, n.c);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(state.time * 1.5 + s.tw);
      ctx.globalAlpha = 0.25 + 0.65 * tw * (1 / s.layer);
      ctx.fillStyle = '#cfe8ff';
      ctx.beginPath();
      ctx.arc(s.x - (state.time * 4 * s.layer) % FIELD.width, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const fl = 14 + Math.sin(state.time * 40) * 5;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - fl, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Skiff hull: dart body, cockpit, twin fins.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-16, 5);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.ellipse(4, 0, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b2a3a';
    ctx.beginPath();
    ctx.ellipse(6, 0, 3.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.timers.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(112,161,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, 26 + Math.sin(state.time * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Aim tick: a small reticle where the mouse points.
    ctx.save();
    ctx.strokeStyle = 'rgba(238,241,245,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(state.shipAimX ?? ship.x + 60, state.shipAimY ?? ship.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    ctx.fillStyle = flash ? '#ffffff' : e.colour;
    ctx.strokeStyle = flash ? '#ffffff' : e.colour;
    if (e.kind === 'drifter') {
      ctx.rotate(e.rot);
      rockPath(ctx, e.radius, e.wobble);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.3, -e.radius * 0.3, e.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'zapper') {
      ctx.rotate(e.rot);
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.7);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, e.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(e.radius * 0.3, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'drone') {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + e.rot * 0.3;
        const x = Math.cos(a) * e.radius;
        const y = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1a1a2e';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'mite' || e.kind === 'mini') {
      ctx.rotate(e.rot);
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 === 0 ? e.radius : e.radius * 0.55;
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0b2a12';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'bulkhead') {
      ctx.rotate(e.rot * 0.4);
      ctx.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(-e.radius + 5, -e.radius + 5, e.radius * 2 - 10, 7);
      // hp pips
      ctx.fillStyle = '#fff';
      const spec = ENEMIES.bulkhead;
      for (let i = 0; i < spec.hp; i += 1) {
        ctx.globalAlpha = i < e.hp ? 0.95 : 0.18;
        ctx.fillRect(-e.radius + 6 + i * 8, e.radius - 9, 6, 4);
      }
      ctx.globalAlpha = 1;
    } else if (e.kind === KIND_TITAN) {
      ctx.rotate(e.rot * 0.2);
      // Scrap beast: jagged hull, spinning arms, glowing core.
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const rr = i % 2 === 0 ? e.radius : e.radius * 0.72;
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffd32a';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.34 + Math.sin(e.t * 5) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff4757';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Small hp bar over tough enemies.
    if ((e.kind === 'bulkhead' || e.kind === KIND_TITAN) && e.hp < (e.kind === KIND_TITAN ? ENEMIES.titan.hp : ENEMIES.bulkhead.hp)) {
      const w = e.radius * 1.8;
      const max = e.kind === KIND_TITAN ? ENEMIES.titan.hp : ENEMIES.bulkhead.hp;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 5);
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / max), 5);
    }
  }

  function drawHud(state, best) {
    ctx.fillStyle = PALETTE.hudBar;
    ctx.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
    ctx.fillStyle = PALETTE.hudLine;
    ctx.fillRect(0, FIELD.hudHeight - 2, FIELD.width, 2);

    // Lives, top-left, as hearts.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('LIVES', 16, 18);
    for (let i = 0; i < 5; i += 1) {
      heart(ctx, 24 + i * 24, 30, 17, i < state.lives ? PALETTE.heart : PALETTE.heartEmpty);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`KILLS ${state.kills}`, 150, 36);
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, 240, 36);

    // Score, top-centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 15);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 39);
    if (state.comboMult > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText(`COMBO x${state.comboMult}`, FIELD.width / 2 + 150, 36);
    }

    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('WAVE', FIELD.width - 16, 15);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(String(Math.max(1, state.wave)), FIELD.width - 16, 38);

    // Boss bar, under the HUD, when the Titan lives.
    if (state.boss) {
      const w = 420;
      const x = (FIELD.width - w) / 2;
      const y = FIELD.hudHeight + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 8, y - 4, w + 16, 22);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('SCRAP TITAN', x, y + 11);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 110, y + 2, w - 110, 8);
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(x + 110, y + 2, (w - 110) * (state.boss.hp / ENEMIES.titan.hp), 8);
    }

    // Live power-up timers as pills, bottom-left.
    const effects = activeEffects(state.timers);
    effects.forEach((fx, i) => {
      const x = 16 + i * 132;
      const y = FIELD.height - 18;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.roundRect(x, y - 13, 122, 18, 9);
      ctx.fill();
      ctx.fillStyle = fx.colour;
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${fx.label} ${Math.ceil(fx.left)}s`, x + 8, y);
    });
  }

  function drawBanner(state) {
    if (state.waveState !== 'banner' || state.over) return;
    const a = Math.min(1, state.waveTimer * 2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, FIELD.height / 2 - 52, FIELD.width, 84);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(state.banner, FIELD.width / 2, FIELD.height / 2 + 2);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(state.wave === 0 ? 'Salvage the shards. Dodge the rocks. Survive the waves.' : 'Get ready — they are coming from the right.', FIELD.width / 2, FIELD.height / 2 + 26);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5, 8, 22, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
    ctx.fillRect(0, FIELD.hudHeight, FIELD.width, FIELD.height - FIELD.hudHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText('STARLIGHT SALVAGE', FIELD.width / 2, 132);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('A neon salvage arcade — fly the skiff, blast the rust, hoard the starshards.', FIELD.width / 2, 164);
    panel(FIELD.width / 2 - 330, 186, 660, 108);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', FIELD.width / 2, 214);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText('P pause   •   M music   •   R restart', FIELD.width / 2, 240);
    ctx.fillStyle = '#7bed9f';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('6 enemy kinds  •  8 power-ups  •  Scrap Titan boss every 5th wave  •  Combo to x8', FIELD.width / 2, 268);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(best > 0 ? `BEST  ${best}   —   CLICK OR PRESS SPACE TO LAUNCH` : 'CLICK OR PRESS SPACE TO LAUNCH', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText('Tip: shards build your combo — grab them fast and the multiplier climbs to x8.', FIELD.width / 2, 362);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.66)';
    ctx.fillRect(0, FIELD.hudHeight, FIELD.width, FIELD.height - FIELD.hudHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 6);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Press P or click to keep flying.', FIELD.width / 2, FIELD.height / 2 + 26);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 4, 10, 0.72)';
    ctx.fillRect(0, FIELD.hudHeight, FIELD.width, FIELD.height - FIELD.hudHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4757';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 138);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 176);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(String(state.score), FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 17px ${FONT}`;
    const bestLine = state.score >= best && state.score > 0 ? `NEW BEST!  ${state.score}` : `BEST  ${Math.max(best, state.score)}`;
    ctx.fillText(bestLine, FIELD.width / 2, 276);
    panel(FIELD.width / 2 - 300, 296, 600, 62);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(`WAVE ${Math.max(1, state.wave)}    •    ${state.kills} kills    •    ${state.shardsGot} shards salvaged`, FIELD.width / 2, 320);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText(`Accuracy ${(state.shotsFired ? Math.round((state.kills / state.shotsFired) * 100) : 0)}% of shots found a target`, FIELD.width / 2, 344);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 398);
  }

  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0) {
      const m = state.shake;
      ctx.translate(Math.sin(state.time * 91.7) * m * 0.5, Math.cos(state.time * 113.3) * m * 0.5);
    }
    drawBackground(state);

    // Shards: spinning gold diamonds.
    for (const s of state.shards) {
      const blink = s.life < 3 ? (Math.floor(state.time * 8) % 2 === 0 ? 0.25 : 1) : 1;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.t * 2);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius);
      ctx.lineTo(s.radius * 0.7, 0);
      ctx.lineTo(0, s.radius);
      ctx.lineTo(-s.radius * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff7cc';
      ctx.beginPath();
      ctx.moveTo(0, -s.radius * 0.45);
      ctx.lineTo(s.radius * 0.32, 0);
      ctx.lineTo(0, s.radius * 0.45);
      ctx.lineTo(-s.radius * 0.32, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Power-ups: glowing rounded tiles with their letter.
    for (const p of state.powerups) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.shadowColor = p.colour;
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(5,8,22,0.9)';
      ctx.beginPath();
      ctx.roundRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2, 7);
      ctx.fill();
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = p.colour;
      ctx.font = `800 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.letter, 0, 1);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }

    for (const e of state.enemies) drawEnemy(e);

    // Enemy bolts: pink orbs. Player bolts: gold streaks.
    for (const b of state.enemyBullets) {
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd1e0';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.bullet;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    if (screen !== SCREEN_OVER) drawShip(state);

    // Particles: sparks and shockwave rings.
    for (const p of state.particles.parts) {
      if (!p.active) continue;
      const a = Math.max(0, p.life / p.max);
      if (p.ring) {
        ctx.strokeStyle = p.colour;
        ctx.globalAlpha = a;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (1 - a) * 46 + 6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.colour;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
    for (const t of state.particles.texts) {
      if (!t.active) continue;
      ctx.globalAlpha = Math.max(0, t.life / t.max);
      ctx.fillStyle = t.colour;
      ctx.font = `800 ${t.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    drawHud(state, best);
    if (screen === SCREEN_PLAY) drawBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };
}
