/**
 * Competition table for the ninja game. Paste into a Google Sheet: Extensions > Apps Script,
 * then Deploy > New deployment > Web app, "Execute as: Me", "Who has access: Anyone".
 * Before deploying, set KEY to a random text and put the same one in the game (see README).
 * To remove a player, delete the row in the sheet.
 * @OnlyCurrentDoc
 */
const MAX_SCORE = 50000; // far above a perfect run

const KEY = 'CHANGE-ME'; // the real one is only in the deployed copy

function sign(text) {
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(text, KEY, Utilities.Charset.UTF_8));
}

// There is no doGet, so opening the address in a browser shows nothing.
// shortcut: the game itself carries the key, so a determined player can still fake a score, move to a real server if there are prizes
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { data, sig } = JSON.parse(e.postData.contents);
    if (sig !== sign(String(data))) return reply({ error: 'denied' });
    const r = JSON.parse(data);
    if (!r) return reply(top10()); // only reading
    // A leading = + - @ would turn the name into a spreadsheet formula.
    const name = String(r.name || '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]/g, '').replace(/^[\s=+\-@']+/, '').trim().slice(0, 16);
    const score = Number(r.score), time = Number(r.time), id = String(r.id);
    if (!/^[\w-]{16,40}$/.test(id) || !name || !Number.isInteger(score) || score <= 0 || score > MAX_SCORE || !(time > 0 && time < 36000)) return reply({ error: 'bad score' });
    scores().appendRow([new Date(), name, score, time, id]);
    SpreadsheetApp.flush();
    return reply(top10());
  } finally {
    lock.releaseLock();
  }
}

// The scores get their own tab, so the rest of the spreadsheet stays untouched.
function scores() {
  const file = SpreadsheetApp.getActive();
  let sheet = file.getSheetByName('ניקוד');
  if (!sheet) {
    sheet = file.insertSheet('ניקוד');
    sheet.appendRow(['תאריך', 'שם', 'ניקוד', 'זמן בשניות', 'מכשיר']);
    sheet.getRange('B:B').setNumberFormat('@'); // or a name like 1/2 becomes a date
  }
  return sheet;
}

// A player is a nickname on one device, so two people can share a nickname. Best run of each, highest score first, faster time wins a tie.
function top10() {
  const best = {};
  scores().getDataRange().getValues().slice(1).forEach(([, name, score, time, id]) => {
    const row = { name: String(name), score: Number(score), time: Number(time) }, key = id + ' ' + row.name, old = best[key];
    if (row.name && row.score && (!old || order(row, old) < 0)) best[key] = row;
  });
  return Object.values(best).sort(order).slice(0, 10);
}

function order(a, b) {
  return b.score - a.score || a.time - b.time;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
