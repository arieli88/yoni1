// Runs leaderboard.gs against a fake sheet: node check-leaderboard.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
function load() {
  const rows = [];
  const sheet = { appendRow: (r) => rows.push(r), getRange: () => ({ setNumberFormat() {} }), getDataRange: () => ({ getValues: () => rows }) };
  let made = false;
  const ctx = vm.createContext({
    SpreadsheetApp: { getActive: () => ({ getSheetByName: () => (made ? sheet : null), insertSheet: () => { made = true; return sheet; } }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => s }) },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'leaderboard.gs'), 'utf8'), ctx);
  return { rows, get: () => JSON.parse(ctx.doGet()), post: (r) => JSON.parse(ctx.doPost({ postData: { contents: typeof r === 'string' ? r : JSON.stringify(r) } })) };
}
module.exports = load;
if (require.main === module) {
  const b = load();
  assert.deepStrictEqual(b.get(), []);
  b.post({ name: 'יוני', score: 500, time: 60 });
  b.post({ name: 'יוני', score: 300, time: 20 });
  assert.deepStrictEqual(b.post({ name: 'דנה', score: 500, time: 50 }).map((r) => r.name), ['דנה', 'יוני'], 'one row per player, faster time wins a tie');
  assert.strictEqual(b.get()[1].score, 500, 'keeps the best score');
  b.post({ name: '=1+1', score: 10, time: 5 });
  assert.strictEqual(b.rows.at(-1)[1], '1+1', 'no formulas');
  const n = b.rows.length;
  for (const bad of [{ name: 'x', score: 1e9, time: 5 }, { name: 'x', score: 1.5, time: 5 }, { name: 'x', score: 5 }, { name: ' ', score: 5, time: 5 }, { name: 'x', score: 'a', time: 5 }]) assert.ok(b.post(bad).error);
  assert.strictEqual(b.rows.length, n, 'bad scores are not stored');
  for (let i = 0; i < 15; i++) b.post({ name: 'p' + i, score: 1000 + i, time: 9 });
  assert.strictEqual(b.get().length, 10);
  console.log('leaderboard ok');
}
