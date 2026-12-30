// node check-level.js : every stage must be climbable from the ground to the boss and the portal.
const assert = require('assert');
const { buildLevel, TOWER: T } = require('./level.js');
const jumpH = T.JUMP_V ** 2 / (2 * T.GRAVITY), airX = (T.SPEED * 2 * T.JUMP_V) / T.GRAVITY;
for (let s = 0; s < 4; s++) {
  const L = buildLevel(s);
  const reach = new Set([L.segs[0]]);
  for (let grew = true; grew;) {
    grew = false;
    for (const a of reach) for (const b of L.segs) {
      if (reach.has(b)) continue;
      const gap = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), up = b.y - a.y;
      const jump = up < jumpH * 0.9 && gap < airX * 0.6;
      if (jump || L.ladders.some((l) => l.a === a && l.b === b)) { reach.add(b); grew = true; }
    }
  }
  assert.equal(reach.size, L.segs.length, `stage ${s}: unreachable platform`);
  for (const l of L.ladders) for (const g of [l.a, l.b]) assert(l.x > g.x + 40 && l.x < g.x + g.w - 40, `stage ${s}: ladder off platform`);
  assert(L.segs.every((g) => g.y <= L.top) && L.portal.y > L.arena.y, 'boss and portal must be on top');
  console.log(`stage ${s + 1}: ${L.segs.length} platforms, ${L.ladders.length} ladders, ${L.spawns.length} ground enemies, height ${L.top}`);
}
