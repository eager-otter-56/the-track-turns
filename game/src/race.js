// Race simulation: kart physics, rival drivers, item crates and effects,
// lap counting, and the crane clock that rotates a track section and
// opens or closes the shortcut every lap.

import { CIRCUITS, RACES, ITEMS, RIVALS, PLAYER, LAPS_PER_RACE, CRANE_CLOCK_SECONDS } from './data.js';
import { buildTrack, pointAt, isOnRoad, cutProgress, TRACK_HALF_WIDTH } from './track.js';

const CRATE_ROWS = [0.14, 0.34, 0.50, 0.68, 0.86];
const BASE_TOP_SPEED = 348;

export function createRace(raceIndex, tuning = { top: 0, accel: 0, grip: 0 }, seed = 1) {
  const race = RACES[raceIndex % RACES.length];
  const circuit = CIRCUITS[race.circuit];
  const track = buildTrack(circuit);
  const rng = mulberry32(seed * 7919 + raceIndex * 104729);
  const state = {
    race, circuit, track, rng,
    phase: 'grid', // grid -> racing -> finished
    countdown: 3.2,
    time: 0,
    tuning,
    banner: '',
    bannerTime: 0,
    section: {
      index: circuit.cutSection,
      open: true,
      clock: CRANE_CLOCK_SECONDS * race.clockScale,
      clockMax: CRANE_CLOCK_SECONDS * race.clockScale,
      anim: 0, // 0..1 while the crane is turning the section
      rotations: 0,
    },
    crates: CRATE_ROWS.flatMap((s) => [-30, 0, 30].map((lateral) => {
      const p = pointAt(track, s, lateral);
      return { x: p.x, y: p.y, s, taken: 0 };
    })),
    slicks: [],
    player: makeKart(PLAYER, true, tuning),
    rivals: RIVALS.map((r, i) => makeKart(r, false, null, i)),
  };
  placeOnGrid(state);
  return state;
}

function makeKart(driver, isPlayer, tuning, index = -1) {
  return {
    driver, isPlayer, index,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    s: 0, lap: 1, total: 0, finished: false, finishTime: 0,
    item: null, boost: 0, shield: 0, ghost: 0, grip: 0, anchor: 0,
    spin: 0, wobble: 0, itemTimer: 4 + Math.random() * 6,
    lateral: 0, gridSlot: 0, topBonus: tuning ? tuning.top * 2.2 : 0,
    accelBonus: tuning ? -tuning.accel * 40 : 0,
    gripBonus: tuning ? tuning.grip : 0,
  };
}

// Nine karts on an angled grid behind the line; the player starts P3.
export function placeOnGrid(state) {
  const order = [...state.rivals.slice(0, 2), state.player, ...state.rivals.slice(2)];
  order.forEach((kart, slot) => {
    const row = Math.floor(slot / 3), col = slot % 3;
    const s = 0.985 - row * 0.012;
    const p = pointAt(state.track, s, (col - 1) * 34);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.s = s; kart.total = s - 1 - slot * 0.004; kart.lap = 1; kart.gridSlot = slot;
    kart.speed = 0; kart.vx = 0; kart.vy = 0;
  });
  state.gridOrder = order;
}

export function standings(state) {
  return [state.player, ...state.rivals]
    .slice()
    .sort((a, b) => (b.finished - a.finished) || (b.total - a.total));
}

export function playerPosition(state) {
  return standings(state).indexOf(state.player) + 1;
}

// The crane turns the section: the shortcut flips open/closed and the
// next section in the circuit's ring takes its turn next lap.
export function rotateSection(state, reason = 'clock') {
  const sec = state.section;
  sec.open = !sec.open;
  sec.anim = 0.0001;
  sec.rotations += 1;
  sec.clock = sec.clockMax;
  const name = state.circuit.sections[sec.index];
  state.banner = sec.open
    ? `SECTION ${'ABCD'[sec.index]} TURNED — SHORTCUT OPEN +${state.circuit.cut.gain.toFixed(1)}s`
    : `SECTION ${'ABCD'[sec.index]} TURNED — SHORTCUT CLOSED`;
  state.bannerTime = 3.2;
  state.lastRotation = { reason, open: sec.open, name };
  return sec.open;
}

export function updateRace(state, input, dt) {
  if (state.phase === 'grid') {
    state.countdown -= dt;
    if (state.countdown <= 0) { state.phase = 'racing'; state.banner = 'GO — THE TRACK TURNS EVERY LAP'; state.bannerTime = 2.4; }
    return state;
  }
  if (state.phase !== 'racing') return state;
  state.time += dt;
  state.bannerTime = Math.max(0, state.bannerTime - dt);

  const sec = state.section;
  if (sec.anim > 0) { sec.anim = Math.min(1, sec.anim + dt / 1.6); if (sec.anim >= 1) sec.anim = 0; }
  sec.clock -= dt;
  if (sec.clock <= 0) rotateSection(state, 'clock');

  updatePlayer(state, input, dt);
  for (const rival of state.rivals) updateRival(state, rival, dt);
  updateCratesAndSlicks(state, dt);
  return state;
}

function updatePlayer(state, input, dt) {
  const k = state.player;
  if (k.finished) { coastKart(k, dt); return; }
  tickEffects(k, dt);
  const road = isOnRoad(state.track, k.x, k.y, k.s, state.section.open);
  const offRoad = !road.onRoad && k.grip <= 0;
  const top = (BASE_TOP_SPEED + k.topBonus) * (k.boost > 0 ? 1.38 : 1) * (offRoad ? 0.45 : 1) * (k.anchor > 0 ? 0.55 : 1);

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 9;
    k.speed = Math.max(0, k.speed - 320 * dt);
  } else {
    if (input.up) k.speed += (250 + k.accelBonus) * dt;
    else if (input.down) k.speed -= 300 * dt;
    else k.speed -= 60 * dt;
    k.speed = Math.max(-90, Math.min(top, k.speed));
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const authority = Math.min(1, Math.abs(k.speed) / 130);
    k.angle += steer * dt * 2.55 * authority * (1 + k.gripBonus) * Math.sign(k.speed || 1);
    if (input.drift && Math.abs(k.speed) > 180) k.angle += steer * dt * 1.1;
  }
  // Velocity chases the heading; the lag is the drift.
  const gripRate = input.drift ? 2.2 : 6.5 + k.gripBonus * 6;
  const tx = Math.cos(k.angle) * k.speed, ty = Math.sin(k.angle) * k.speed;
  const blend = Math.min(1, gripRate * dt);
  k.vx += (tx - k.vx) * blend;
  k.vy += (ty - k.vy) * blend;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  advanceProgress(state, k, road);
  if (input.item) useItem(state, k);
}

function coastKart(k, dt) {
  k.speed = Math.max(0, k.speed - 120 * dt);
  k.x += Math.cos(k.angle) * k.speed * dt;
  k.y += Math.sin(k.angle) * k.speed * dt;
}

// Lap counting from centreline progress; crossing the line is one of the
// two things that makes the crane turn the section (the clock is the
// other, tuned to a lap's length so the track turns every lap).
function advanceProgress(state, k, roadBefore) {
  const road = isOnRoad(state.track, k.x, k.y, k.s, state.section.open);
  const prevS = k.s;
  let s = road.s;
  // On the open cut, progress maps along the chord; keep it monotonic.
  if (road.viaCut) s = Math.max(s, Math.min(prevS + 0.02, s));
  if (prevS > 0.9 && s < 0.1) {
    k.lap += 1;
    if (k.isPlayer && k.lap <= LAPS_PER_RACE) {
      rotateSection(state, 'lap');
      state.banner = k.lap === LAPS_PER_RACE
        ? `FINAL LAP — ${state.banner}` : `LAP ${k.lap}/${LAPS_PER_RACE} — ${state.banner}`;
      state.bannerTime = 3.2;
    }
    if (k.lap > LAPS_PER_RACE && !k.finished) {
      k.finished = true;
      k.finishTime = state.time;
      if (k.isPlayer) state.phase = 'finished';
    }
  } else if (prevS < 0.1 && s > 0.9 && k.lap > 1) {
    k.lap -= 1;
  }
  k.s = s;
  k.total = (k.lap - 1) + s;
  k.onRoad = road.onRoad;
  k.viaCut = road.viaCut;
  return roadBefore;
}

function updateRival(state, k, dt) {
  tickEffects(k, dt);
  if (k.finished) { k.total += dt * 0.004; placeRival(state, k); return; }
  const d = k.driver;
  // Corner speed from centreline curvature ahead; traits bend the pace.
  const here = pointAt(state.track, k.s);
  const ahead = pointAt(state.track, k.s + 0.03);
  let bend = Math.abs(angleDiff(ahead.angle, here.angle));
  const cut = state.circuit.cut;
  const nearCut = state.section.open && k.s > cut.from - 0.06 && k.s < cut.from;
  let pace = 0.068 * d.pace * (1 - Math.min(0.42, bend * 1.15 * (2 - d.corner)));
  if (k.boost > 0) pace *= 1.3;
  if (k.anchor > 0) pace *= 0.55;
  if (k.spin > 0) { k.spin -= dt; pace *= 0.25; }
  if (k.wobble > 0) { k.wobble -= dt; pace *= 0.82; }
  // Mild rubber-banding keeps the pack, and the comeback items, honest.
  const gap = state.player.total - k.total;
  pace *= 1 + Math.max(-0.05, Math.min(0.07, gap * 0.10));
  // Final-lap closers find pace; that is their named trait, in numbers.
  if (d.trait === 'CLOSER' && k.lap === LAPS_PER_RACE) pace *= 1.05;

  const prevS = k.s;
  k.s += pace * dt;
  if (nearCut && state.rng() < d.cutLove * dt * 2.2) k.s = Math.max(k.s, cut.from + 0.005);
  if (k.s >= 1) {
    k.s -= 1;
    k.lap += 1;
    if (k.lap > LAPS_PER_RACE && !k.finished) { k.finished = true; k.finishTime = state.time; }
  }
  if (prevS < cut.from && k.s >= cut.from && state.section.open && state.rng() < d.cutLove) {
    k.onCut = true;
  }
  if (k.s > cut.to) k.onCut = false;
  k.total = (k.lap - 1) + k.s;
  k.speed = pace * state.track.length;
  k.lateral = Math.sin(state.time * 0.7 + k.index * 1.7) * 20;
  placeRival(state, k);

  k.itemTimer -= dt * d.itemRate;
  if (k.itemTimer <= 0) {
    k.itemTimer = 7 + state.rng() * 8;
    rivalUsesItem(state, k);
  }
}

function placeRival(state, k) {
  if (k.onCut && state.section.open) {
    const cut = state.circuit.cut;
    const t = Math.max(0, Math.min(1, (k.s - cut.from) / (cut.to - cut.from)));
    k.x = state.track.cutA.x + (state.track.cutB.x - state.track.cutA.x) * t;
    k.y = state.track.cutA.y + (state.track.cutB.y - state.track.cutA.y) * t;
    k.angle = Math.atan2(state.track.cutB.y - state.track.cutA.y, state.track.cutB.x - state.track.cutA.x);
  } else {
    const p = pointAt(state.track, k.s, k.lateral);
    k.x = p.x; k.y = p.y; k.angle = p.angle;
  }
}

function rivalUsesItem(state, k) {
  const roll = state.rng();
  if (roll < 0.45) k.boost = 2;
  else if (roll < 0.7) {
    state.slicks.push({ x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34, life: 14, owner: k });
  } else if (roll < 0.85 && standings(state)[0] === state.player) {
    state.player.anchor = Math.max(state.player.anchor, 1.4);
    state.banner = `${k.driver.name} DROPS AN ANCHOR ON YOU`;
    state.bannerTime = 2.2;
  } else k.shield = 6;
}

function updateCratesAndSlicks(state, dt) {
  const k = state.player;
  for (const crate of state.crates) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    if (!k.item && !k.finished && Math.hypot(crate.x - k.x, crate.y - k.y) < 40) {
      crate.taken = 6;
      k.item = drawItem(state, playerPosition(state));
      state.banner = `ITEM CRATE: ${k.item.name}`;
      state.bannerTime = 2.6;
      state.lastPickup = k.item.name;
    }
  }
  state.slicks = state.slicks.filter((slick) => (slick.life -= dt) > 0);
  for (const kart of [state.player, ...state.rivals]) {
    if (kart.spin > 0 || kart.ghost > 0) continue;
    for (const slick of state.slicks) {
      if (slick.owner === kart) continue;
      if (Math.hypot(slick.x - kart.x, slick.y - kart.y) < 30) {
        if (kart.shield > 0) { kart.shield = 0; slick.life = 0; }
        else { kart.spin = 1.15; slick.life = 0; if (kart.isPlayer) { state.banner = 'SLICK! YOU SPIN ONCE'; state.bannerTime = 2; } }
      }
    }
  }
}

// Comeback-weighted draw: only items whose `from` the position reaches.
export function drawItem(state, position) {
  const pool = ITEMS.filter((item) => position >= item.from);
  return pool[Math.floor(state.rng() * pool.length)];
}

export function useItem(state, k) {
  if (!k.item) return false;
  const item = k.item;
  k.item = null;
  const order = standings(state);
  const leader = order[0];
  const ahead = order[Math.max(0, order.indexOf(k) - 1)];
  switch (item.kind) {
    case 'boost': k.boost = 2.2 * item.power + (item.name === 'SECOND WIND' && order.indexOf(k) >= 6 ? 1.2 : 0); break;
    case 'shield': k.shield = 8 * item.power; break;
    case 'ghost': k.ghost = 5; break;
    case 'grip': k.grip = 6; break;
    case 'slick':
      state.slicks.push({ x: k.x - Math.cos(k.angle) * 36, y: k.y - Math.sin(k.angle) * 36, life: 16, owner: k, wide: item.power > 1.1 });
      break;
    case 'hook': {
      const target = ahead === k ? leader : ahead;
      if (target && target !== k) {
        k.angle = Math.atan2(target.y - k.y, target.x - k.x);
        k.boost = Math.max(k.boost, 1.6 * item.power);
        k.hookTarget = target;
      } else k.boost = 1.6;
      break;
    }
    case 'anchor':
      if (leader !== k) { leader.anchor = Math.max(leader.anchor, 2 * item.power); }
      break;
    case 'horn':
      for (const rival of state.rivals) {
        if (Math.hypot(rival.x - k.x, rival.y - k.y) < 260) rival.wobble = 2.2;
      }
      break;
    default: k.boost = 1.5;
  }
  state.banner = `${item.name} USED`;
  state.bannerTime = 1.8;
  state.lastUsed = item.name;
  return true;
}

function tickEffects(k, dt) {
  for (const key of ['boost', 'shield', 'ghost', 'grip', 'anchor']) {
    if (k[key] > 0) k[key] = Math.max(0, k[key] - dt);
  }
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { TRACK_HALF_WIDTH, cutProgress };
