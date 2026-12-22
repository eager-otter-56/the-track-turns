// THE TRACK TURNS — entry point: screens, keyboard/mouse input, the
// 12-race season loop, deterministic screenshot presets (?shot=...), and
// a headless self-test (?test=1) that drives the real simulation.

import { CIRCUITS, RACES, ITEMS, RIVALS, TUNING } from './data.js';
import { createRace, updateRace, rotateSection, playerPosition } from './race.js';
import { pointAt, isOnRoad } from './track.js';
import { drawGridScreen, drawRaceScreen, drawBoardScreen, drawFinishScreen, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);

const POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 0];
const season = { raceIndex: 0, points: 0, results: Array(RACES.length).fill(null), tuning: { top: 0, accel: 0, grip: 0 } };
let screen = 'board'; // board -> grid -> race -> finish -> board ...
let state = createRace(season.raceIndex, season.tuning, 7);
let lastTime = performance.now();

const keys = new Set();
let mouseSteer = 0;
let mouseDown = false;

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (screen === 'board' && (key === 'enter' || key === ' ')) startRace();
  else if (screen === 'finish' && (key === '1' || key === '2')) chooseTuning(Number(key) - 1);
  else if (screen === 'race' && key === 'r') restartRace();
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouseSteer = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
});
canvas.addEventListener('pointerdown', (event) => {
  mouseDown = true;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW_W;
  if (screen === 'board') startRace();
  else if (screen === 'finish') chooseTuning(x < VIEW_W / 2 ? 0 : 1);
});
addEventListener('pointerup', () => { mouseDown = false; });

function startRace() {
  if (season.raceIndex >= RACES.length) {
    season.raceIndex = 0; season.points = 0; season.results.fill(null);
  }
  state = createRace(season.raceIndex, season.tuning, 7 + season.raceIndex);
  screen = 'grid';
  announce(`Race ${state.race.n} of ${RACES.length}: ${state.race.name}. The track turns every lap.`);
}

function restartRace() {
  state = createRace(season.raceIndex, season.tuning, 7 + season.raceIndex);
  screen = 'grid';
}

function chooseTuning(index) {
  const choice = TUNING[index];
  season.tuning = { top: choice.top, accel: choice.accel, grip: choice.grip };
  season.raceIndex += 1;
  screen = 'board';
  if (season.raceIndex < RACES.length) {
    state = createRace(season.raceIndex, season.tuning, 7 + season.raceIndex);
  }
  announce(`${choice.name} fitted. ${choice.line}.`);
}

function readInput() {
  return {
    up: keys.has('arrowup') || keys.has('w') || mouseDown,
    down: keys.has('arrowdown') || keys.has('s'),
    left: keys.has('arrowleft') || keys.has('a') || (mouseDown && mouseSteer < -0.25),
    right: keys.has('arrowright') || keys.has('d') || (mouseDown && mouseSteer > 0.25),
    drift: keys.has('shift'),
    item: keys.has(' ') || keys.has('e'),
  };
}

function announce(text) {
  if (status) status.textContent = text;
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (screen === 'grid' || screen === 'race') {
    updateRace(state, readInput(), dt);
    if (state.phase === 'racing') screen = 'race';
    if (state.phase === 'finished' && screen !== 'finish') {
      screen = 'finish';
      const pos = playerPosition(state);
      season.results[season.raceIndex] = pos;
      season.points += POINTS[pos - 1];
      announce(`Finished P${pos} of 9. Choose tuning with 1 or 2.`);
    }
  }
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  if (screen === 'board') drawBoardScreen(ctx, state, season);
  else if (screen === 'grid') drawGridScreen(ctx, state);
  else if (screen === 'finish') drawFinishScreen(ctx, state, season);
  else drawRaceScreen(ctx, state);
}

// ---------- deterministic screenshot presets ----------
// One story across all four shots: race 7/12 at Crane Yard Return, the
// player starts P3, runs lap 2/3 in P2 with a Crane Hook as section C
// turns in 3s with the shortcut open for +2.4s, then crosses first.

function shotState() {
  season.raceIndex = 6;
  season.results = [3, 2, 4, 2, 3, 2, null, null, null, null, null, null];
  season.points = 41;
  const s = createRace(6, season.tuning, 13);
  s.section.open = true;
  s.section.clock = 3;
  return s;
}

function placeKart(state, kart, lap, s, lateral = 0) {
  const p = pointAt(state.track, s, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.lap = lap; kart.s = s; kart.total = (lap - 1) + s;
}

function applyShot(name) {
  state = shotState();
  if (name === 'grid') {
    screen = 'grid';
    state.phase = 'grid';
    state.countdown = 3.2;
  } else if (name === 'race') {
    screen = 'race';
    state.phase = 'racing';
    state.time = 58;
    const cutFrom = state.circuit.cut.from;
    placeKart(state, state.player, 2, cutFrom - 0.035, -14);
    state.player.speed = 318;
    state.player.vx = Math.cos(state.player.angle) * 318;
    state.player.vy = Math.sin(state.player.angle) * 318;
    state.player.item = ITEMS[0]; // CRANE HOOK, just picked up
    state.player.onRoad = true;
    const gaps = [0.028, -0.022, -0.045, -0.07, -0.095, -0.12, -0.15, -0.18];
    state.rivals.forEach((rival, i) => {
      placeKart(state, rival, 2, cutFrom - 0.035 + gaps[i], (i % 3 - 1) * 26);
      rival.speed = 305;
    });
    state.rivals[2].onCut = true;
    placeKart(state, state.rivals[2], 2, cutFrom + 0.05, 0);
    const cut = state.track;
    const t = 0.24;
    state.rivals[2].x = cut.cutA.x + (cut.cutB.x - cut.cutA.x) * t;
    state.rivals[2].y = cut.cutA.y + (cut.cutB.y - cut.cutA.y) * t;
    state.rivals[2].angle = Math.atan2(cut.cutB.y - cut.cutA.y, cut.cutB.x - cut.cutA.x);
    // Otto is physically on the cut but still behind on total progress:
    // the player runs P2, chasing Mara, with Otto third.
    state.rivals[2].total = state.player.total - 0.012;
    state.banner = 'ITEM CRATE: CRANE HOOK';
    state.bannerTime = 3;
  } else if (name === 'board') {
    screen = 'board';
    state.player.lap = 2;
  } else if (name === 'finish') {
    screen = 'finish';
    state.phase = 'finished';
    state.time = 96;
    placeKart(state, state.player, 4, 0.02, -8);
    state.player.finished = true;
    state.player.speed = 300;
    state.rivals.forEach((rival, i) => {
      placeKart(state, rival, 3, 0.972 - i * 0.016, (i % 3 - 1) * 28);
      rival.speed = 290;
    });
    season.results[6] = 1;
    season.points = 51;
  }
  draw();
}

// ---------- headless self-test ----------

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push({ name, ok: !!ok });
  const sections = CIRCUITS.reduce((sum, c) => sum + c.sections.length, 0);
  check(`volume 12 races/6 circuits/24 sections/18 items/8 rivals`,
    RACES.length === 12 && CIRCUITS.length === 6 && sections === 24 && ITEMS.length === 18 && RIVALS.length === 8);

  const s = createRace(6, { top: 0, accel: 0, grip: 0 }, 5);
  s.phase = 'racing';
  s.section.clock = 999;
  const startX = s.player.x, startY = s.player.y;
  for (let i = 0; i < 150; i++) updateRace(s, { up: true }, 1 / 60);
  check('drive: accelerates and moves', s.player.speed > 150 && Math.hypot(s.player.x - startX, s.player.y - startY) > 120);

  const angleBefore = s.player.angle;
  for (let i = 0; i < 40; i++) updateRace(s, { up: true, right: true }, 1 / 60);
  check('steer: heading changes', Math.abs(s.player.angle - angleBefore) > 0.25);

  const crate = s.crates[4];
  placeKart(s, s.player, 1, crate.s, 0);
  s.player.x = crate.x; s.player.y = crate.y; s.player.speed = 0; s.player.vx = 0; s.player.vy = 0;
  s.player.item = null;
  updateRace(s, {}, 1 / 60);
  check('item pickup from crate', s.player.item !== null);

  s.player.item = ITEMS.find((i) => i.kind === 'boost');
  placeKart(s, s.player, 1, 0.22, 0); // clear of the crate row, so no instant re-pickup
  updateRace(s, { item: true }, 1 / 60);
  check('item use consumes and boosts', s.player.item === null && s.player.boost > 0);

  const openBefore = s.section.open;
  placeKart(s, s.player, 1, 0.992, 0);
  s.player.speed = 330;
  s.player.vx = Math.cos(s.player.angle) * 330;
  s.player.vy = Math.sin(s.player.angle) * 330;
  for (let i = 0; i < 90 && s.player.lap < 2; i++) updateRace(s, { up: true }, 1 / 60);
  check('lap increments crossing the line', s.player.lap === 2);
  check('section rotates on the lap, shortcut flips', s.section.open !== openBefore && s.section.rotations >= 1);

  const midX = (s.track.cutA.x + s.track.cutB.x) / 2;
  const midY = (s.track.cutA.y + s.track.cutB.y) / 2;
  s.section.open = true;
  const viaOpen = isOnRoad(s.track, midX, midY, s.circuit.cut.from + 0.1, true);
  s.section.open = false;
  const viaClosed = isOnRoad(s.track, midX, midY, s.circuit.cut.from + 0.1, false);
  check('open shortcut is road, closed shortcut is not', viaOpen.viaCut && !viaClosed.onRoad);

  const rivalTotalBefore = s.rivals[0].total;
  for (let i = 0; i < 120; i++) updateRace(s, { up: true }, 1 / 60);
  check('rivals race on their own', s.rivals[0].total > rivalTotalBefore + 0.02);

  placeKart(s, s.player, 3, 0.992, 0);
  s.player.speed = 330;
  s.player.vx = Math.cos(s.player.angle) * 330;
  s.player.vy = Math.sin(s.player.angle) * 330;
  s.section.clock = 999;
  for (let i = 0; i < 120 && !s.player.finished; i++) updateRace(s, { up: true }, 1 / 60);
  check('finish crossing ends the race with a position',
    s.player.finished && s.phase === 'finished' && playerPosition(s) >= 1 && playerPosition(s) <= 9);
  check('tuning is a real 1-or-2 choice', TUNING.length === 2 && TUNING[0].top > 0 && TUNING[1].grip > 0);

  const passed = results.filter((r) => r.ok).length;
  window.__testResults = { passed, total: results.length, results };
  document.title = `TEST ${passed}/${results.length}`;
  if (status) status.textContent = `TEST ${passed}/${results.length}: ` + results.map((r) => `${r.ok ? 'PASS' : 'FAIL'} ${r.name}`).join(' | ');
  ctx.fillStyle = '#101c2a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#f6ecd7';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillText(`SELF-TEST ${passed}/${results.length}`, 60, 80);
  ctx.font = '700 22px Arial, sans-serif';
  results.forEach((r, i) => ctx.fillText(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`, 60, 140 + i * 38));
  return results;
}

window.addEventListener('error', (event) => {
  document.title = `JS ERROR: ${event.message}`;
  if (status) status.textContent = `JS ERROR: ${event.message}`;
});

const shot = params.get('shot');
if (params.get('test') === '1') {
  runSelfTest();
} else if (shot) {
  applyShot(shot);
} else {
  draw();
  requestAnimationFrame(frame);
}
