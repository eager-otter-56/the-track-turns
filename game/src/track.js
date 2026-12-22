// Track geometry: a closed Catmull-Rom centreline per circuit, the
// shortcut chord the crane opens and closes, and progress measurement.

export const TRACK_HALF_WIDTH = 52;
export const CUT_HALF_WIDTH = 40;
const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(circuit) {
  const pts = circuit.points;
  const n = pts.length;
  const line = [];
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n;
    const k = Math.floor(f) % n;
    const t = f - Math.floor(f);
    const [x, y] = catmullRom(pts[(k + n - 1) % n], pts[k], pts[(k + 1) % n], pts[(k + 2) % n], t);
    line.push({ x, y });
  }
  // Cumulative length so progress can be read in metres as well as laps.
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = line[i], b = line[(i + 1) % SAMPLES];
    length += Math.hypot(b.x - a.x, b.y - a.y);
    line[i].dist = length;
  }
  const cutA = pointAtRaw(line, circuit.cut.from);
  const cutB = pointAtRaw(line, circuit.cut.to);
  return { circuit, line, length, cutA, cutB };
}

function pointAtRaw(line, s) {
  const wrapped = ((s % 1) + 1) % 1;
  const f = wrapped * SAMPLES;
  const i = Math.floor(f) % SAMPLES;
  const j = (i + 1) % SAMPLES;
  const t = f - Math.floor(f);
  return {
    x: line[i].x + (line[j].x - line[i].x) * t,
    y: line[i].y + (line[j].y - line[i].y) * t,
  };
}

// Position and heading at lap progress s (0..1, wraps).
export function pointAt(track, s, lateral = 0) {
  const p = pointAtRaw(track.line, s);
  const ahead = pointAtRaw(track.line, s + 0.004);
  const angle = Math.atan2(ahead.y - p.y, ahead.x - p.x);
  return {
    x: p.x + Math.cos(angle + Math.PI / 2) * lateral,
    y: p.y + Math.sin(angle + Math.PI / 2) * lateral,
    angle,
  };
}

// Nearest centreline progress near a hint, so a kart on a hairpin is not
// teleported to the parallel straight. Returns s in 0..1 and distance.
export function nearestProgress(track, x, y, hintS) {
  const centre = Math.round((((hintS % 1) + 1) % 1) * SAMPLES);
  let best = null;
  for (let d = -90; d <= 90; d++) {
    const i = ((centre + d) % SAMPLES + SAMPLES) % SAMPLES;
    const p = track.line[i];
    const dist = Math.hypot(p.x - x, p.y - y);
    if (!best || dist < best.dist) best = { s: i / SAMPLES, dist, index: i };
  }
  return best;
}

function distanceToSegment(x, y, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / len2));
  const px = a.x + vx * t, py = a.y + vy * t;
  return { dist: Math.hypot(x - px, y - py), t, x: px, y: py };
}

// Where a kart sits relative to the shortcut chord. When the crane has
// the cut open, progress along the chord maps onto the main line's
// from..to span, so taking it genuinely skips that piece of circuit.
export function cutProgress(track, x, y) {
  const { cut } = track.circuit;
  const hit = distanceToSegment(x, y, track.cutA, track.cutB);
  return {
    dist: hit.dist,
    t: hit.t,
    s: cut.from + (cut.to - cut.from) * hit.t,
    angle: Math.atan2(track.cutB.y - track.cutA.y, track.cutB.x - track.cutA.x),
  };
}

export function isOnRoad(track, x, y, hintS, cutOpen) {
  const near = nearestProgress(track, x, y, hintS);
  if (near.dist <= TRACK_HALF_WIDTH) return { onRoad: true, s: near.s, dist: near.dist, viaCut: false };
  if (cutOpen) {
    const cut = cutProgress(track, x, y);
    if (cut.dist <= CUT_HALF_WIDTH) return { onRoad: true, s: cut.s, dist: cut.dist, viaCut: true };
  }
  return { onRoad: false, s: near.s, dist: near.dist, viaCut: false };
}

// The rotating section's footprint: the piece of centreline the crane
// lifts and turns, drawn as a turntable ring around the cut entrance.
export function sectionCentre(track) {
  const { cut } = track.circuit;
  return {
    x: (track.cutA.x + track.cutB.x) / 2,
    y: (track.cutA.y + track.cutB.y) / 2,
    radius: Math.hypot(track.cutB.x - track.cutA.x, track.cutB.y - track.cutA.y) / 2 + 70,
    from: cut.from, to: cut.to,
  };
}
