// Rendering: pit-board timing tower, stamped item crates, crane and
// turntable ring, and the four screens the game is judged and played by:
// grid hero, mid-race rotation, season board, finish + tuning choice.

import { CIRCUITS, RACES, ITEMS, RIVALS, TUNING, LAPS_PER_RACE, volumeLine } from './data.js';
import { pointAt, sectionCentre, TRACK_HALF_WIDTH, CUT_HALF_WIDTH } from './track.js';
import { standings, playerPosition } from './race.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const INK = '#14202e';
const PAPER = '#f6ecd7';
const ORANGE = '#ff6b35';
const TEAL = '#19c2b8';
const YELLOW = '#ffb02e';

function font(size, weight = 900) {
  return `${weight} ${size}px "Arial Black", Arial, Helvetica, sans-serif`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, size, color = PAPER, align = 'left', weight = 900) {
  ctx.font = font(size, weight);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function panel(ctx, x, y, w, h, fill = 'rgba(16,28,42,0.92)', stroke = PAPER) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

// ---------- world drawing (inside camera transform) ----------

function drawGround(ctx, state) {
  const c = state.circuit;
  ctx.fillStyle = state.race.dusk ? shade(c.ground, -16) : c.ground;
  ctx.fillRect(-1600, -1200, 4800, 3400);
  ctx.fillStyle = state.race.dusk ? shade(c.groundDark, -14) : c.groundDark;
  for (let i = -8; i < 16; i++) {
    if (i % 2 === 0) ctx.fillRect(i * 220, -1200, 110, 3400);
  }
  // Deterministic scenery ringed around the circuit: trees, cones, crates.
  for (let i = 0; i < 90; i++) {
    const s = i / 90;
    const side = i % 2 === 0 ? 1 : -1;
    const p = pointAt(state.track, s, side * (128 + (i * 37) % 90));
    if (i % 5 === 0) drawCone(ctx, p.x, p.y);
    else if (i % 7 === 0) drawCrateStack(ctx, p.x, p.y, i);
    else drawTree(ctx, p.x, p.y, 16 + (i * 13) % 16, state.race.dusk);
  }
  drawGrandstand(ctx, state);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function drawTree(ctx, x, y, r, dusk) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x + 5, y + 7, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dusk ? '#1d4a34' : '#1f6b43';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dusk ? '#276244' : '#2c8a57';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.62, 0, Math.PI * 2); ctx.fill();
}

function drawCone(ctx, x, y) {
  ctx.fillStyle = ORANGE;
  ctx.beginPath(); ctx.moveTo(x, y - 13); ctx.lineTo(x + 10, y + 10); ctx.lineTo(x - 10, y + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - 6, y - 1, 12, 5);
}

function drawCrateStack(ctx, x, y, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((seed % 5) * 0.12);
  ctx.fillStyle = '#a9743c';
  ctx.fillRect(-17, -17, 34, 34);
  ctx.strokeStyle = '#6e4a24'; ctx.lineWidth = 3;
  ctx.strokeRect(-17, -17, 34, 34);
  ctx.beginPath(); ctx.moveTo(-17, -17); ctx.lineTo(17, 17); ctx.moveTo(17, -17); ctx.lineTo(-17, 17); ctx.stroke();
  ctx.restore();
}

function drawGrandstand(ctx, state) {
  const p = pointAt(state.track, 0.0, -185);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.fillStyle = '#22344c';
  rr(ctx, -190, -58, 380, 116, 10); ctx.fill();
  const crowd = ['#ffd23e', '#ff6b35', '#19c2b8', '#f6ecd7', '#e33e5a', '#3e9be3'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(-172 + i * 10.4, -38 + row * 24, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = YELLOW;
  ctx.fillRect(-190, -72, 380, 14);
  // Keep the stand's name readable whichever way the circuit runs.
  ctx.save();
  if (Math.cos(p.angle) < 0) ctx.rotate(Math.PI);
  label(ctx, state.circuit.name, 0, Math.cos(p.angle) < 0 ? 88 : -88, 26, PAPER, 'center');
  ctx.restore();
  ctx.restore();
}

function strokeCentreline(ctx, track, width, style, dash = null, dashOffset = 0) {
  ctx.beginPath();
  track.line.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.lineDashOffset = dashOffset;
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawTrack(ctx, state) {
  const { track, section } = state;
  // Shortcut bed first, under the main line's kerbs.
  drawCut(ctx, state);
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2 + 26, 'rgba(0,0,0,0.28)');
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2 + 18, '#e8e3d8');
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2 + 18, '#d63a3a', [42, 42]);
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2, '#3a4150');
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2 - 10, '#454e60');
  strokeCentreline(ctx, track, 5, 'rgba(246,236,215,0.85)', [30, 34]);
  drawStartLine(ctx, state);
  drawTurntable(ctx, state);
  if (section.open) drawCutChevrons(ctx, state);
}

function drawCut(ctx, state) {
  const { track, section } = state;
  const a = track.cutA, b = track.cutB;
  ctx.lineCap = 'round';
  if (section.open) {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = CUT_HALF_WIDTH * 2 + 16; ctx.strokeStyle = TEAL; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = CUT_HALF_WIDTH * 2; ctx.strokeStyle = '#4a5468'; ctx.stroke();
  } else {
    // Closed cut: ghost of the line that will open, barriers across it.
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = CUT_HALF_WIDTH * 2; ctx.strokeStyle = 'rgba(25,194,184,0.20)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = 6; ctx.strokeStyle = TEAL; ctx.setLineDash([18, 14]); ctx.stroke(); ctx.setLineDash([]);
    for (const t of [0.06, 0.5, 0.94]) {
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      drawBarrier(ctx, x, y, Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2);
    }
  }
  // Ghost before/after outline: where the section sits now vs turned.
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.rotate(ang + (section.open ? -0.5 : 0.5) * (section.anim > 0 ? section.anim : 1) * 0.38);
  ctx.strokeStyle = 'rgba(255,176,46,0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  rr(ctx, -len / 2, -CUT_HALF_WIDTH - 8, len, (CUT_HALF_WIDTH + 8) * 2, 18);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawCutChevrons(ctx, state) {
  const { cutA: a, cutB: b } = state.track;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.save();
  ctx.fillStyle = TEAL;
  for (const t of [0.22, 0.5, 0.78]) {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-8, -17); ctx.lineTo(-2, 0); ctx.lineTo(-8, 17);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBarrier(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d63a3a' : PAPER;
    ctx.fillRect(i * 22 - 11, -9, 22, 18);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.strokeRect(-55, -9, 110, 18);
  ctx.restore();
}

function drawStartLine(ctx, state) {
  const p = pointAt(state.track, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cell = 13;
  for (let row = 0; row < 3; row++) {
    for (let col = -4; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#101820' : PAPER;
      ctx.fillRect(row * cell - cell, col * cell, cell, cell);
    }
  }
  // Gantry over the line.
  ctx.fillStyle = INK;
  ctx.fillRect(-8, -TRACK_HALF_WIDTH - 34, 16, 30);
  ctx.fillRect(-8, TRACK_HALF_WIDTH + 4, 16, 30);
  ctx.fillStyle = 'rgba(255,176,46,0.85)';
  ctx.fillRect(-4, -TRACK_HALF_WIDTH - 40, 8, (TRACK_HALF_WIDTH + 40) * 2);
  ctx.restore();
}

// Crane + turntable ring around the rotating section: the mechanic, drawn
// big enough to read in a still frame.
function drawTurntable(ctx, state) {
  const c = sectionCentre(state.track);
  const sec = state.section;
  const ringR = Math.min(215, c.radius);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.strokeStyle = YELLOW;
  ctx.lineWidth = 7;
  ctx.setLineDash([26, 16]);
  ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Rotation arrowheads on the ring.
  ctx.fillStyle = YELLOW;
  for (const a of [0.4, 2.5, 4.6]) {
    const spin = sec.anim > 0 ? sec.anim * 0.9 : 0;
    const x = Math.cos(a + spin) * ringR, y = Math.sin(a + spin) * ringR;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a + spin + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -13); ctx.lineTo(-12, 13); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  drawCrane(ctx, state, c);
}

function drawCrane(ctx, state, c) {
  const ringR = Math.min(215, c.radius);
  const base = { x: c.x - ringR - 96, y: c.y - ringR * 0.35 };
  const hook = state.track.cutA;
  ctx.save();
  ctx.strokeStyle = '#f2a007';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  // Tower beside the ring, jib reaching over the cut entrance, cables
  // down to the hook block that lifts the section.
  const jibY = base.y - 248;
  ctx.beginPath(); ctx.moveTo(base.x, base.y + 170); ctx.lineTo(base.x, jibY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(base.x - 92, jibY); ctx.lineTo(hook.x, jibY); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,32,46,0.85)';
  ctx.beginPath(); ctx.moveTo(base.x, jibY - 46); ctx.lineTo(hook.x, jibY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(base.x, jibY - 46); ctx.lineTo(base.x - 92, jibY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hook.x, jibY); ctx.lineTo(hook.x, hook.y - 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(base.x - 26, base.y + 170); ctx.lineTo(base.x + 26, base.y + 40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(base.x + 26, base.y + 170); ctx.lineTo(base.x - 26, base.y + 40); ctx.stroke();
  // Cab, counterweight, hook block.
  ctx.fillStyle = INK;
  rr(ctx, base.x - 24, jibY + 4, 48, 40, 6); ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.fillRect(base.x - 16, jibY + 12, 32, 16);
  ctx.fillStyle = '#5a6678';
  ctx.fillRect(base.x - 108, jibY + 4, 30, 44);
  ctx.fillStyle = ORANGE;
  rr(ctx, hook.x - 15, hook.y - 42, 30, 22, 4); ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, kart, scale = 1) {
  const { driver } = kart;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  ctx.scale(scale, scale);
  if (kart.ghost > 0) ctx.globalAlpha = 0.45;
  // Shadow, boost flame, wheels.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 7, 36, 19, 0, 0, Math.PI * 2); ctx.fill();
  if (kart.boost > 0) {
    ctx.fillStyle = '#ff8a2a';
    ctx.beginPath(); ctx.moveTo(-32, -8); ctx.lineTo(-58 - (kart.boost % 0.3) * 40, 0); ctx.lineTo(-32, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(-32, -4); ctx.lineTo(-46, 0); ctx.lineTo(-32, 4); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#141a22';
  for (const [wx, wy] of [[20, -21], [20, 21], [-20, -22], [-20, 22]]) {
    rr(ctx, wx - 10, wy - 7, 20, 14, 5); ctx.fill();
  }
  // Body: nose, side pods, seat, spoiler — own chunky yard-kart shape.
  ctx.fillStyle = driver.color;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(24, -15); ctx.lineTo(-6, -19); ctx.lineTo(-28, -15);
  ctx.lineTo(-32, 0); ctx.lineTo(-28, 15); ctx.lineTo(-6, 19); ctx.lineTo(24, 15);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,16,24,0.65)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(24, -15); ctx.lineTo(8, -13); ctx.lineTo(18, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK;
  rr(ctx, -38, -22, 9, 44, 3); ctx.fill(); // spoiler
  rr(ctx, -16, -12, 22, 24, 6); ctx.fill(); // seat
  // Driver: suit, helmet, visor.
  ctx.fillStyle = shade(driver.color, -46);
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.arc(2, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = driver.color;
  ctx.beginPath(); ctx.arc(2, 0, 10.5, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.fillStyle = '#16222f';
  rr(ctx, 5, -7, 8, 14, 3); ctx.fill();
  // Number roundel on the nose.
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.arc(24, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  label(ctx, String(kart.isPlayer ? 7 : kart.index + 1), 24, 1, 12, INK, 'center');
  if (kart.shield > 0) {
    ctx.strokeStyle = TEAL; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (kart.isPlayer) {
    ctx.save();
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 52 * scale);
    ctx.lineTo(kart.x - 12 * scale, kart.y - 72 * scale);
    ctx.lineTo(kart.x + 12 * scale, kart.y - 72 * scale);
    ctx.closePath(); ctx.fill();
    label(ctx, 'YOU', kart.x, kart.y - 86 * scale, 19 * scale, PAPER, 'center');
    ctx.restore();
  }
}

function drawCrates(ctx, state) {
  for (const crate of state.crates) {
    if (crate.taken > 0) continue;
    ctx.save();
    ctx.translate(crate.x, crate.y);
    ctx.rotate(0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-17, -12, 38, 38);
    ctx.fillStyle = '#c98a45';
    rr(ctx, -20, -20, 40, 40, 5); ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#6e4a24'; ctx.stroke();
    ctx.strokeStyle = '#8a5c2c';
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.moveTo(0, -20); ctx.lineTo(0, 20); ctx.stroke();
    // Stamped label, like a yard crate stencil.
    ctx.fillStyle = PAPER;
    ctx.fillRect(-14, -9, 28, 18);
    label(ctx, '?', 0, 1, 19, '#b23a2e', 'center');
    ctx.restore();
  }
}

function drawSlicks(ctx, state) {
  for (const slick of state.slicks) {
    ctx.fillStyle = 'rgba(18,22,30,0.82)';
    ctx.beginPath();
    ctx.ellipse(slick.x, slick.y, slick.wide ? 34 : 24, slick.wide ? 20 : 15, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,200,255,0.35)';
    ctx.beginPath(); ctx.ellipse(slick.x - 6, slick.y - 4, 10, 5, 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

function withCamera(ctx, cam, draw) {
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.rotate(cam.rot || 0);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  draw();
  ctx.restore();
}

// ---------- HUD pieces ----------

function sectionLetter(state) {
  return 'ABCD'[state.section.index];
}

function mechanicStrip(ctx, state) {
  const sec = state.section;
  const cut = state.circuit.cut;
  ctx.fillStyle = 'rgba(13,22,34,0.95)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 64, VIEW_W, 5);
  label(ctx, 'THE TRACK TURNS EVERY LAP', 20, 33, 25, PAPER);
  const chips = [
    `LAP ${Math.min(state.player.lap, LAPS_PER_RACE)}/${LAPS_PER_RACE}`,
    `P${playerPosition(state)}/9`,
    `SECTION ${sectionLetter(state)} ROTATES IN ${Math.max(0, Math.ceil(sec.clock))}s`,
    sec.open ? `SHORTCUT OPEN +${cut.gain.toFixed(1)}s` : 'SHORTCUT CLOSED',
  ];
  let x = 452;
  chips.forEach((chip, i) => {
    ctx.font = font(19);
    const w = ctx.measureText(chip).width + 22;
    rr(ctx, x, 12, w, 40, 8);
    ctx.fillStyle = i === 3 ? (sec.open ? TEAL : '#d63a3a') : '#22344c';
    ctx.fill();
    label(ctx, chip, x + w / 2, 33, 19, i === 3 && sec.open ? INK : PAPER, 'center');
    x += w + 8;
  });
}

// Timing tower as a chalk pit-board hung at the side of the track.
function pitBoard(ctx, state, x, y, w = 252) {
  const order = standings(state);
  panel(ctx, x, y, w, 52 + order.length * 30, 'rgba(24,34,28,0.94)', '#8a6b42');
  label(ctx, 'PIT BOARD', x + 16, y + 26, 21, YELLOW);
  label(ctx, `RACE ${state.race.n}/12`, x + w - 14, y + 26, 17, PAPER, 'right');
  order.forEach((kart, i) => {
    const ry = y + 62 + i * 30;
    if (kart.isPlayer) {
      ctx.fillStyle = ORANGE;
      rr(ctx, x + 8, ry - 13, w - 16, 27, 6); ctx.fill();
    }
    ctx.fillStyle = kart.driver.color;
    ctx.beginPath(); ctx.arc(x + 26, ry, 8, 0, Math.PI * 2); ctx.fill();
    const gap = i === 0 ? 'LEADER' : `+${((order[0].total - kart.total) * 15).toFixed(1)}s`;
    label(ctx, `${i + 1} ${kart.driver.name}`, x + 42, ry, 14.5, kart.isPlayer ? INK : PAPER, 'left', 800);
    label(ctx, gap, x + w - 12, ry, 13.5, kart.isPlayer ? INK : '#bfe3d8', 'right', 800);
  });
}

function itemStamp(ctx, state, x, y) {
  const item = state.player.item;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.03);
  rr(ctx, 0, 0, 300, 86, 10);
  ctx.fillStyle = '#c98a45'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#6e4a24'; ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.fillRect(14, 12, 272, 62);
  if (item) {
    label(ctx, `ITEM: ${item.name}`, 28, 34, 23, '#b23a2e');
    label(ctx, `${item.blurb} · SPACE`, 28, 60, 15, INK, 'left', 800);
  } else {
    label(ctx, 'ITEM: —', 28, 34, 23, '#8a7a5c');
    label(ctx, 'Drive through a crate', 28, 60, 16, INK, 'left', 800);
  }
  ctx.restore();
}

function banner(ctx, state) {
  if (!state.banner || state.bannerTime <= 0) return;
  ctx.font = font(24);
  const w = Math.min(760, ctx.measureText(state.banner).width + 48);
  const x = (VIEW_W - w) / 2;
  rr(ctx, x, VIEW_H - 176, w, 50, 10);
  ctx.fillStyle = YELLOW; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, state.banner, VIEW_W / 2, VIEW_H - 150, 24, INK, 'center');
}

// ---------- screens ----------

export function drawGridScreen(ctx, state) {
  const cam = { x: 855, y: 575, zoom: 0.52, rot: -0.045 };
  withCamera(ctx, cam, () => {
    drawGround(ctx, state);
    drawTrack(ctx, state);
    drawCrates(ctx, state);
    for (const kart of [...state.rivals, state.player]) drawKart(ctx, kart, 1.55);
  });
  // Giant headline block, top-left, clear of the grid.
  ctx.fillStyle = 'rgba(13,22,34,0.88)';
  ctx.fillRect(0, 0, 760, 196);
  ctx.fillStyle = YELLOW; ctx.fillRect(0, 196, 760, 6);
  label(ctx, 'THE TRACK', 30, 52, 74, PAPER);
  label(ctx, 'TURNS', 30, 128, 74, YELLOW);
  label(ctx, 'EVERY LAP', 300, 128, 74, PAPER);
  label(ctx, `RACE ${state.race.n}/12 · ${state.race.name} · LAP 1/${LAPS_PER_RACE} · YOU START P3/9`, 32, 172, 21, TEAL);
  pitBoard(ctx, state, VIEW_W - 276, 84);
  // Rival traits strip under the pit board.
  panel(ctx, VIEW_W - 276, 452, 252, 150, 'rgba(16,28,42,0.92)', TEAL);
  label(ctx, '8 RIVALS, 8 TRAITS', VIEW_W - 260, 476, 18, YELLOW);
  RIVALS.slice(0, 4).forEach((r, i) => {
    label(ctx, `${r.name} — ${r.trait}`, VIEW_W - 260, 504 + i * 24, 15, PAPER, 'left', 800);
  });
  // Volume banner along the bottom.
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, VIEW_H - 58, VIEW_W, 58);
  label(ctx, volumeLine(), VIEW_W / 2, VIEW_H - 29, 27, INK, 'center');
  if (state.phase === 'grid' && state.countdown > 0 && state.countdown < 3.05) {
    label(ctx, String(Math.ceil(state.countdown)), VIEW_W / 2, 330, 120, PAPER, 'center');
  }
}

export function drawRaceScreen(ctx, state) {
  const p = state.player;
  const look = 90;
  // Near the cut, the camera leans toward the turntable so the rotating
  // section, crane and shortcut stay in frame with the player.
  const centre = sectionCentre(state.track);
  const nearCut = Math.hypot(centre.x - p.x, centre.y - p.y) < 620;
  const blend = nearCut ? 0.38 : 0;
  const cam = {
    x: (p.x + Math.cos(p.angle) * look) * (1 - blend) + centre.x * blend,
    y: (p.y + Math.sin(p.angle) * look) * (1 - blend) + centre.y * blend,
    zoom: 1.02, rot: 0,
  };
  withCamera(ctx, cam, () => {
    drawGround(ctx, state);
    drawTrack(ctx, state);
    drawSlicks(ctx, state);
    drawCrates(ctx, state);
    for (const kart of [...state.rivals, state.player]) drawKart(ctx, kart, 1.15);
    // Section tag floating over the turntable.
    const c = sectionCentre(state.track);
    const tag = `SECTION ${sectionLetter(state)} · ${state.section.open ? 'OPEN' : 'CLOSED'}`;
    ctx.font = font(25);
    const w = ctx.measureText(tag).width + 32;
    const ringR = Math.min(215, c.radius);
    const tagX = c.x - ringR - 6;
    const tagY = c.y - ringR - 58;
    rr(ctx, tagX, tagY, w, 44, 10);
    ctx.fillStyle = INK; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = YELLOW; ctx.stroke();
    label(ctx, tag, tagX + w / 2, tagY + 23, 25, YELLOW, 'center');
  });
  mechanicStrip(ctx, state);
  pitBoard(ctx, state, 18, 88, 240);
  itemStamp(ctx, state, VIEW_W - 324, VIEW_H - 108);
  // Speed + controls, bottom-left.
  panel(ctx, 18, VIEW_H - 108, 238, 86);
  const kmh = Math.round(Math.abs(p.speed) * 0.42);
  label(ctx, `${kmh} km/h`, 36, VIEW_H - 78, 34, PAPER);
  label(ctx, p.viaCut ? 'ON THE CUT!' : (p.onRoad === false ? 'OFF ROAD — SLOW' : 'WASD drive · SPACE item'), 36, VIEW_H - 42, 15.5, p.viaCut ? TEAL : '#bfe3d8', 'left', 800);
  banner(ctx, state);
}

function miniCircuit(ctx, circuit, x, y, w, h, current) {
  panel(ctx, x, y, w, h, current ? 'rgba(38,52,74,0.97)' : 'rgba(16,28,42,0.92)', current ? YELLOW : '#5a6b80');
  const pts = circuit.points;
  const sx = (w - 36) / 1600, sy = (h - 86) / 1000;
  const s = Math.min(sx, sy);
  const ox = x + (w - 1600 * s) / 2, oy = y + 8;
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const X = ox + px * s, Y = oy + py * s;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.closePath();
  ctx.lineWidth = 13; ctx.strokeStyle = '#e8e3d8'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.lineWidth = 9; ctx.strokeStyle = '#3a4150'; ctx.stroke();
  // Shortcut chord + section markers A-D around the loop.
  const at = (f) => {
    const pos = f * pts.length;
    const i = Math.floor(pos) % pts.length, j = (i + 1) % pts.length, t = pos - Math.floor(pos);
    return [ox + (pts[i][0] + (pts[j][0] - pts[i][0]) * t) * s, oy + (pts[i][1] + (pts[j][1] - pts[i][1]) * t) * s];
  };
  const [ax, ay] = at(circuit.cut.from), [bx, by] = at(circuit.cut.to);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  ctx.lineWidth = 6; ctx.strokeStyle = TEAL; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
  'ABCD'.split('').forEach((letter, i) => {
    const [mx, my] = at(i / 4 + 0.06);
    ctx.fillStyle = i === circuit.cutSection ? YELLOW : '#22344c';
    ctx.beginPath(); ctx.arc(mx, my, 11, 0, Math.PI * 2); ctx.fill();
    label(ctx, letter, mx, my + 1, 13, i === circuit.cutSection ? INK : PAPER, 'center');
  });
  label(ctx, circuit.name, x + 16, y + h - 42, 19, current ? YELLOW : PAPER);
  label(ctx, `${circuit.place} · cut +${circuit.cut.gain.toFixed(1)}s`, x + 16, y + h - 17, 14.5, '#bfe3d8', 'left', 800);
}

export function drawBoardScreen(ctx, state, season) {
  ctx.fillStyle = '#101c2a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = YELLOW; ctx.fillRect(0, 76, VIEW_W, 5);
  label(ctx, 'SEASON BOARD — THE TRACK TURNS', 26, 32, 32, PAPER);
  label(ctx, volumeLine(), 28, 62, 16, TEAL, 'left', 800);
  label(ctx, `RACE ${state.race.n}/12 · LAP ${Math.min(state.player.lap, LAPS_PER_RACE)}/${LAPS_PER_RACE} · SECTION ${sectionLetter(state)} ROTATES IN ${Math.max(0, Math.ceil(state.section.clock))}s · SHORTCUT ${state.section.open ? `OPEN +${state.circuit.cut.gain.toFixed(1)}s` : 'CLOSED'}`,
    VIEW_W - 26, 40, 16, YELLOW, 'right', 800);
  // Six circuit cards, each with its rotating-section map.
  CIRCUITS.forEach((circuit, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    miniCircuit(ctx, circuit, 22 + col * 282, 98 + row * 238, 268, 224, circuit === state.circuit);
  });
  // Twelve-race list on the right.
  const x = 884, w = 374;
  panel(ctx, x, 98, w, 462);
  label(ctx, '12 RACES', x + 18, 126, 24, YELLOW);
  label(ctx, 'POINTS', x + w - 18, 126, 16, '#bfe3d8', 'right', 800);
  RACES.forEach((race, i) => {
    const ry = 160 + i * 33;
    const done = season && season.results[i] != null;
    const current = race.n === state.race.n;
    if (current) { ctx.fillStyle = ORANGE; rr(ctx, x + 10, ry - 14, w - 20, 29, 6); ctx.fill(); }
    label(ctx, `${race.n}. ${race.name}${race.dusk ? ' ☾' : ''}`, x + 20, ry, 15, current ? INK : (done ? '#8fa5b8' : PAPER), 'left', 800);
    label(ctx, done ? `P${season.results[i]}` : (current ? 'NOW' : '—'), x + w - 20, ry, 15, current ? INK : TEAL, 'right', 800);
  });
  // Item stamps along the bottom: all 18, as crate stencils.
  label(ctx, `${ITEMS.length} ITEMS IN THE CRATES:`, 26, 596, 18, YELLOW);
  ITEMS.forEach((item, i) => {
    const col = i % 9, row = Math.floor(i / 9);
    const ix = 22 + col * 138, iy = 618 + row * 46;
    rr(ctx, ix, iy, 128, 38, 6);
    ctx.fillStyle = '#c98a45'; ctx.fill();
    ctx.fillStyle = PAPER; ctx.fillRect(ix + 6, iy + 6, 116, 26);
    label(ctx, item.stamp, ix + 64, iy + 20, 15, '#b23a2e', 'center');
  });
  label(ctx, 'ENTER — to the grid · ☾ dusk return', VIEW_W - 26, 596, 17, PAPER, 'right', 800);
}

export function drawFinishScreen(ctx, state, season) {
  const line = pointAt(state.track, 0);
  const cam = { x: line.x + 40, y: line.y - 34, zoom: 0.98, rot: -0.03 };
  withCamera(ctx, cam, () => {
    drawGround(ctx, state);
    drawTrack(ctx, state);
    drawCrates(ctx, state);
    for (const kart of [...state.rivals, state.player]) drawKart(ctx, kart, 1.2);
    drawConfetti(ctx, state);
  });
  mechanicStrip(ctx, state);
  // Result banner.
  const pos = playerPosition(state);
  const headline = pos === 1 ? 'P1 — CROSSED FIRST!' : `P${pos} OF 9 — FINISH`;
  ctx.font = font(56);
  const w = ctx.measureText(headline).width + 64;
  rr(ctx, (VIEW_W - w) / 2, 92, w, 84, 14);
  ctx.fillStyle = pos === 1 ? YELLOW : PAPER; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, headline, VIEW_W / 2, 136, 56, INK, 'center');
  label(ctx, `LAP ${LAPS_PER_RACE}/${LAPS_PER_RACE} · SHORTCUT +${state.circuit.cut.gain.toFixed(1)}s USED · RACE ${state.race.n}/12 DONE`,
    VIEW_W / 2, 200, 21, PAPER, 'center');
  pitBoard(ctx, state, 18, 96, 240);
  // Between-race tuning decision: press 1 or 2.
  panel(ctx, 300, VIEW_H - 176, 680, 156, 'rgba(13,22,34,0.96)', YELLOW);
  label(ctx, 'PIT CALL — TUNE FOR THE NEXT RACE', VIEW_W / 2, VIEW_H - 146, 24, YELLOW, 'center');
  TUNING.forEach((choice, i) => {
    const x = 326 + i * 336;
    rr(ctx, x, VIEW_H - 122, 318, 88, 10);
    ctx.fillStyle = i === 0 ? '#22344c' : '#1d3a34'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = i === 0 ? TEAL : ORANGE; ctx.stroke();
    label(ctx, `[${choice.key}] ${choice.name}`, x + 18, VIEW_H - 96, 23, PAPER);
    label(ctx, choice.line, x + 18, VIEW_H - 66, 18, TEAL, 'left', 800);
    label(ctx, choice.cost, x + 18, VIEW_H - 42, 16, '#f0b8a0', 'left', 800);
  });
  if (season) {
    label(ctx, `SEASON POINTS ${season.points}`, VIEW_W - 30, 120, 22, PAPER, 'right');
  }
}

function drawConfetti(ctx, state) {
  const line = pointAt(state.track, 0);
  const colors = [YELLOW, ORANGE, TEAL, '#e33e5a', PAPER];
  for (let i = 0; i < 90; i++) {
    const x = line.x - 160 + ((i * 73) % 420);
    const y = line.y - 190 + ((i * 47) % 330);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i * 0.7);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
}
