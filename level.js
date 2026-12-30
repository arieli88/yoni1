// Tower layout. y points up, units are the pixels of the original game. No rendering here, so node can check it.
const TOWER = { W: 1800, FLOOR_H: 185, FLOORS: 12, JUMP_V: 675, GRAVITY: 1520, SPEED: 315 };

const FLOOR_PATTERNS = [
  [[60, 700], [900, 840]],
  [[0, 480], [620, 560], [1320, 480]],
  [[200, 1400]],
  [[0, 820], [950, 360], [1440, 360]],
  [[120, 420], [660, 420], [1200, 500]],
];

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildLevel(stage) {
  const { W, FLOOR_H, FLOORS } = TOWER;
  const rnd = seeded(stage * 977 + 41);
  const segs = [{ x: 0, w: W, y: 0, h: 420, floor: 0 }];
  const ladders = [], spawns = [];
  let floorSegs = [segs[0]], last = -1;

  const connect = (lower, upper, preferLeft, avoid) => {
    const spots = [];
    for (const a of lower) for (const b of upper) {
      const lo = Math.max(a.x, b.x) + 50, hi = Math.min(a.x + a.w, b.x + b.w) - 50;
      for (let x = lo; x <= hi; x += 30) if (avoid.every((o) => Math.abs(o - x) > 110)) spots.push({ x, a, b });
    }
    spots.sort((p, q) => (preferLeft ? p.x - q.x : q.x - p.x));
    const pick = spots[Math.floor(rnd() * Math.min(6, spots.length))];
    const l = { x: pick.x, y0: pick.a.y, y1: pick.b.y, a: pick.a, b: pick.b, rope: rnd() < 0.4 };
    ladders.push(l);
    return l.x;
  };

  let used = [];
  for (let f = 1; f < FLOORS; f++) {
    let k;
    do k = Math.floor(rnd() * FLOOR_PATTERNS.length); while (k === last);
    last = k;
    const mirror = rnd() < 0.5;
    const next = FLOOR_PATTERNS[k].map(([x, w]) => ({
      x: mirror ? W - x - w : x, w, y: f * FLOOR_H + Math.round((rnd() - 0.5) * 2) * 22, h: 36, floor: f,
    }));
    // The main ladder changes side every floor, so the climb zigzags through the enemies.
    const xs = [connect(floorSegs, next, f % 2 === 0, used)];
    if (rnd() < 0.55) xs.push(connect(floorSegs, next, f % 2 === 1, [...used, ...xs]));
    if (f > 1) {
      // A floating step halfway up is a second route for good jumpers.
      const over = next[Math.floor(rnd() * next.length)];
      const x = over.x + 40 + rnd() * (over.w - 200);
      if (xs.concat(used).every((o) => o < x - 40 || o > x + 160)) segs.push({ x, w: 120, y: f * FLOOR_H - 92, h: 22, floor: f - 0.5, step: true });
    }
    segs.push(...next);
    floorSegs = next;
    used = xs;
    // One enemy on most platforms, a pair on the widest ones, robots only from floor 4 up.
    next.forEach((s, i) => {
      if ((f + i) % 4 === 0 && next.length > 1) return;
      const kinds = f < 4 ? ['walker', 'hopper'] : ['walker', 'bot', 'hopper'];
      spawns.push({ kind: kinds[(f + i) % kinds.length], seg: s, x: s.x + s.w * 0.6 });
      if (s.w > 800 && f > 3) spawns.push({ kind: kinds[(f + i + 1) % kinds.length], seg: s, x: s.x + s.w * 0.25 });
    });
  }
  spawns.push({ kind: 'walker', seg: segs[0], x: 950 });

  const arena = { x: 300, w: 1200, y: FLOORS * FLOOR_H + 20, h: 44, floor: FLOORS, arena: true };
  connect(floorSegs, [arena], FLOORS % 2 === 0, used);
  const pedestal = { x: 810, w: 180, y: arena.y + 125, h: 26, floor: FLOORS + 0.5, step: true };
  segs.push(arena, pedestal);
  return { segs, ladders, spawns, arena, portal: { x: 900, y: pedestal.y + 62 }, top: pedestal.y };
}

if (typeof module !== 'undefined') module.exports = { buildLevel, TOWER };
