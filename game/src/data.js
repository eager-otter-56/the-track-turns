// THE TRACK TURNS — season data. Every volume number the game prints is
// counted from these tables at runtime: 12 races, 6 circuits, 24 rotating
// sections (4 per circuit), 18 items, 8 rival drivers.

export const GAME_TITLE = 'THE TRACK TURNS';
export const LAPS_PER_RACE = 3;
export const CRANE_CLOCK_SECONDS = 17;

// Each circuit is a closed loop of control points in a 1600x1000 world.
// `cut` is the shortcut chord: it leaves the main line at progress `from`
// and rejoins at `to`; `gain` is the seconds it saves when open.
// Sections A-D are the four crane-rotated pieces of the circuit; the one
// named by `cutSection` carries the shortcut.
export const CIRCUITS = [
  {
    id: 'crane-yard', name: 'CRANE YARD', place: 'Dockside turntables',
    ground: '#2e7d5b', groundDark: '#256a4c', accent: '#ffb02e',
    points: [[300,760],[240,470],[360,250],[640,170],[930,210],[1180,150],[1400,300],[1360,560],[1150,720],[820,800],[540,840]],
    cut: { from: 0.52, to: 0.74, gain: 2.4 }, cutSection: 2,
    sections: ['A · GANTRY STRAIGHT','B · SLEW RING','C · TURNTABLE CUT','D · HOOK HAIRPIN'],
  },
  {
    id: 'tidal-causeway', name: 'TIDAL CAUSEWAY', place: 'Harbour wall, low tide',
    ground: '#2b7f8c', groundDark: '#226a75', accent: '#ffd23e',
    points: [[260,700],[300,380],[560,240],[900,300],[1240,220],[1420,430],[1280,700],[940,780],[600,700],[400,830]],
    cut: { from: 0.40, to: 0.60, gain: 2.1 }, cutSection: 1,
    sections: ['A · SLIPWAY','B · TIDE GATE','C · FERRY BEND','D · LIGHTHOUSE LOOP'],
  },
  {
    id: 'quarry-switchbacks', name: 'QUARRY SWITCHBACKS', place: 'Cut stone terraces',
    ground: '#8a7a4a', groundDark: '#75653c', accent: '#ff7a3e',
    points: [[320,820],[220,520],[480,430],[420,220],[760,180],[1020,330],[1380,260],[1420,580],[1080,700],[760,620],[520,780]],
    cut: { from: 0.58, to: 0.80, gain: 2.8 }, cutSection: 3,
    sections: ['A · BENCH ROAD','B · SCREE S','C · BLAST WALL','D · CHUTE CUT'],
  },
  {
    id: 'night-foundry', name: 'NIGHT FOUNDRY', place: 'Furnace yard after dark',
    ground: '#3c4a63', groundDark: '#313d52', accent: '#ff9a3e',
    points: [[300,760],[260,420],[520,260],[860,340],[1180,200],[1400,380],[1330,680],[980,790],[640,690],[430,850]],
    cut: { from: 0.46, to: 0.68, gain: 2.6 }, cutSection: 2,
    sections: ['A · COKE RUN','B · SLAG HEAP','C · MOULD CUT','D · CHIMNEY ARC'],
  },
  {
    id: 'orchard-viaduct', name: 'ORCHARD VIADUCT', place: 'Blossom rows and arches',
    ground: '#4d8f4a', groundDark: '#3f7a3d', accent: '#ff5e7a',
    points: [[280,720],[340,400],[640,300],[820,140],[1160,240],[1400,200],[1380,520],[1120,740],[780,660],[500,820]],
    cut: { from: 0.36, to: 0.57, gain: 1.9 }, cutSection: 1,
    sections: ['A · BLOSSOM ROW','B · ARCH CUT','C · CIDER BEND','D · HIVE HAIRPIN'],
  },
  {
    id: 'summit-turntables', name: 'SUMMIT TURNTABLES', place: 'Alpine crane pass',
    ground: '#5d7d8c', groundDark: '#4c6875', accent: '#ffe14d',
    points: [[320,800],[230,500],[500,360],[460,180],[820,150],[1080,300],[1400,240],[1430,560],[1100,760],[720,640],[500,830]],
    cut: { from: 0.55, to: 0.78, gain: 3.1 }, cutSection: 3,
    sections: ['A · SNOW SHED','B · RIDGE S','C · CABLE ARC','D · SUMMIT CUT'],
  },
];

// 12 races: every circuit twice, the second visit at dusk with the crane
// clock running faster and the shortcut worth more.
export const RACES = CIRCUITS.flatMap((circuit, i) => [
  { n: i + 1, circuit: i, name: `${circuit.name} GP`, dusk: false, clockScale: 1 },
]).concat(CIRCUITS.map((circuit, i) => (
  { n: i + 7, circuit: i, name: `${circuit.name} RETURN`, dusk: true, clockScale: 0.82 }
))).sort((a, b) => a.n - b.n);

// 18 items. kind drives the effect in race.js; power scales it; `from`
// is the worst position that can draw it, so comebacks are real: the
// strongest tools only reach karts running at the back.
export const ITEMS = [
  { name: 'CRANE HOOK',      kind: 'hook',   power: 1.0, from: 3, stamp: 'HOOK',  blurb: 'Winch to the kart ahead' },
  { name: 'TURBO TAR',       kind: 'boost',  power: 1.0, from: 1, stamp: 'TAR',   blurb: 'Sticky boost, 2.2s' },
  { name: 'SLICK BARREL',    kind: 'slick',  power: 1.0, from: 1, stamp: 'SLICK', blurb: 'Drop a spin-out slick' },
  { name: 'RIVET SHIELD',    kind: 'shield', power: 1.0, from: 1, stamp: 'SHLD',  blurb: 'Blocks one hit, 8s' },
  { name: 'TAILWIND KITE',   kind: 'boost',  power: 0.8, from: 1, stamp: 'KITE',  blurb: 'Gentle push, 3s' },
  { name: 'ANCHOR DROP',     kind: 'anchor', power: 1.0, from: 4, stamp: 'ANCH',  blurb: 'Leader drags an anchor, 2s' },
  { name: 'SPARK SURGE',     kind: 'boost',  power: 1.3, from: 5, stamp: 'SPARK', blurb: 'Hard boost, 2.6s' },
  { name: 'MAGNET WINCH',    kind: 'hook',   power: 1.4, from: 6, stamp: 'WINCH', blurb: 'Long winch to the pack' },
  { name: 'SPRING RAMP',     kind: 'boost',  power: 1.1, from: 2, stamp: 'RAMP',  blurb: 'Launch over the kerbs' },
  { name: 'GHOST GEAR',      kind: 'ghost',  power: 1.0, from: 2, stamp: 'GHOST', blurb: 'No collisions, 5s' },
  { name: 'BALLAST SWAP',    kind: 'anchor', power: 0.7, from: 2, stamp: 'BALL',  blurb: 'Kart ahead runs heavy' },
  { name: 'FOG HORN',        kind: 'horn',   power: 1.0, from: 3, stamp: 'HORN',  blurb: 'Rivals nearby wobble' },
  { name: 'CRATE OF BOLTS',  kind: 'slick',  power: 1.3, from: 3, stamp: 'BOLTS', blurb: 'Wide slick of bolts' },
  { name: 'SECOND WIND',     kind: 'boost',  power: 0.9, from: 1, stamp: 'WIND',  blurb: 'Boost that grows in last' },
  { name: 'TRACTION CHAINS', kind: 'grip',   power: 1.0, from: 1, stamp: 'CHAIN', blurb: 'Full grip off-road, 6s' },
  { name: 'DECOY CRATE',     kind: 'slick',  power: 0.8, from: 1, stamp: 'DECOY', blurb: 'Fake crate, real spin' },
  { name: 'OVERDRIVE COG',   kind: 'boost',  power: 1.6, from: 7, stamp: 'COG',   blurb: 'Last-place rocket, 3s' },
  { name: 'PIT LANTERN',     kind: 'shield', power: 1.4, from: 2, stamp: 'LAMP',  blurb: 'Shield + clear view, 10s' },
];

// 8 rivals, each with a named trait that changes how they actually drive.
export const RIVALS = [
  { name: 'MARA VOSS',   trait: 'LATE BRAKER',   color: '#e33e5a', pace: 1.02, corner: 0.94, itemRate: 0.5, cutLove: 0.8 },
  { name: 'JIN PARK',    trait: 'DRIFT ARTIST',  color: '#3e9be3', pace: 0.99, corner: 1.08, itemRate: 0.4, cutLove: 0.6 },
  { name: 'OTTO BRENN',  trait: 'CUT HUNTER',    color: '#ffb02e', pace: 0.98, corner: 0.97, itemRate: 0.4, cutLove: 1.0 },
  { name: 'SABLE RUIZ',  trait: 'ITEM GAMBLER',  color: '#9b5de5', pace: 0.97, corner: 0.98, itemRate: 1.0, cutLove: 0.5 },
  { name: 'KENJI ARO',   trait: 'METRONOME',     color: '#2ec4b6', pace: 1.00, corner: 1.00, itemRate: 0.3, cutLove: 0.4 },
  { name: 'IVY LINDQVIST', trait: 'KERB RIDER',  color: '#7ac74f', pace: 0.98, corner: 1.05, itemRate: 0.4, cutLove: 0.7 },
  { name: 'BORIS KETT',  trait: 'BULLDOZER',     color: '#f15bb5', pace: 1.01, corner: 0.92, itemRate: 0.6, cutLove: 0.3 },
  { name: 'NOOR HADDAD', trait: 'CLOSER',        color: '#fee440', pace: 0.96, corner: 1.02, itemRate: 0.5, cutLove: 0.9 },
];

export const PLAYER = { name: 'YOU', trait: 'CRANE READER', color: '#ff6b35' };

// Between-race tuning: a real 1-or-2 choice with concrete numbers.
export const TUNING = [
  { key: '1', name: 'LONG GEARS', line: '+14 km/h top speed', cost: '-0.4s to full speed', top: 14, accel: -0.4, grip: 0 },
  { key: '2', name: 'GRIP TIRES', line: '+18% corner grip', cost: 'shortcut gain -0.3s', top: 0, accel: 0, grip: 0.18 },
];

export function volumeLine() {
  const sections = CIRCUITS.reduce((sum, c) => sum + c.sections.length, 0);
  return `${RACES.length} RACES · ${CIRCUITS.length} CIRCUITS · ${sections} ROTATING SECTIONS · ${ITEMS.length} ITEMS · ${RIVALS.length} RIVALS`;
}
