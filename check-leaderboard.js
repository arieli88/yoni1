// Runs leaderboard.gs against a fake sheet: node check-leaderboard.js
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm');
const sign = (text, key = 'CHANGE-ME') => crypto.createHmac('sha256', key).update(text, 'utf8').digest('base64');
function load() {
  const rows = [];
  const sheet = { appendRow: (r) => rows.push(r), getRange: () => ({ setNumberFormat() {} }), getDataRange: () => ({ getValues: () => rows }) };
  let made = false;
  const ctx = vm.createContext({
    SpreadsheetApp: { getActive: () => ({ getSheetByName: () => (made ? sheet : null), insertSheet: () => { made = true; return sheet; } }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { Charset: {}, computeHmacSha256Signature: (t, k) => crypto.createHmac('sha256', k).update(t, 'utf8').digest(), base64Encode: (b) => b.toString('base64') },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => s }) },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'leaderboard.gs'), 'utf8'), ctx);
  const send = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }));
  const post = (row) => { const data = JSON.stringify(row && { id: 'device-aaaaaaaaaa', ...row }); return send({ data, sig: sign(data) }); };
  return { rows, ctx, send, post, get: () => post(null) };
}
module.exports = load;
if (require.main === module) {
  const b = load();
  assert.deepStrictEqual(b.get(), []);
  assert.strictEqual(b.ctx.doGet, undefined, 'nothing to browse');
  const fake = JSON.stringify({ name: 'x', score: 5, time: 5 });
  for (const body of [{ data: fake }, { data: fake, sig: sign(fake, 'guess') }, { data: fake, sig: sign('null') }, { data: 'null' }, { name: 'x', score: 5, time: 5 }]) assert.strictEqual(b.send(body).error, 'denied');
  assert.strictEqual(b.rows.length, 1, 'only the header');
  b.post({ name: 'יוני', score: 500, time: 60 });
  b.post({ name: 'יוני', score: 300, time: 20 });
  assert.deepStrictEqual(b.post({ name: 'דנה', score: 500, time: 50 }).map((r) => r.name), ['דנה', 'יוני'], 'one row per player, faster time wins a tie');
  assert.strictEqual(b.get()[1].score, 500, 'keeps the best score');
  b.post({ name: '=1+1', score: 10, time: 5 });
  assert.strictEqual(b.rows.at(-1)[1], '1+1', 'no formulas');
  const same = b.post({ name: 'יוני', score: 450, time: 9, id: 'device-bbbbbbbbbb' });
  assert.deepStrictEqual(same.filter((r) => r.name === 'יוני').map((r) => r.score), [500, 450], 'same nickname on two devices is two players');
  assert.ok(!JSON.stringify(same).includes('device-'), 'device ids stay in the sheet');
  const n = b.rows.length;
  for (const bad of [{ name: 'x', score: 1e9, time: 5 }, { name: 'x', score: 1.5, time: 5 }, { name: 'x', score: 5 }, { name: ' ', score: 5, time: 5 }, { name: 'x', score: 5, time: 5, id: '=1' }, { name: 'x', score: 'a', time: 5 }]) assert.ok(b.post(bad).error);
  assert.strictEqual(b.rows.length, n, 'bad scores are not stored');
  for (let i = 0; i < 15; i++) b.post({ name: 'p' + i, score: 1000 + i, time: 9 });
  assert.strictEqual(b.get().length, 10);
  console.log('leaderboard ok');
}
