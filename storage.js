// storage.js
const fs = require('fs/promises');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const CARDS_FILE = path.join(DATA_DIR, 'cards.json');
const LOGS_FILE = path.join(DATA_DIR, 'logs.json');

// 간단한 메모리 락 (Render 프로세스 내 동시성 보호)
let lock = false;
async function acquire() {
  while (lock) await new Promise(r => setTimeout(r, 10));
  lock = true;
}
function release() { lock = false; }

async function ensureFiles() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try { await fs.access(CARDS_FILE); } catch { await fs.writeFile(CARDS_FILE, JSON.stringify({}), 'utf8'); }
  try { await fs.access(LOGS_FILE); } catch { await fs.writeFile(LOGS_FILE, JSON.stringify([]), 'utf8'); }
}

async function readJson(file) {
  const raw = await fs.readFile(file, 'utf8');
  return JSON.parse(raw);
}
async function writeJsonAtomic(file, obj) {
  const tmp = file + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(obj, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

async function getBalance(cardNumber) {
  await ensureFiles();
  const cards = await readJson(CARDS_FILE);
  if (!(cardNumber in cards)) return null;
  // stored as string to support big integers
  return BigInt(cards[cardNumber]);
}

async function createCard(cardNumber) {
  await ensureFiles();
  await acquire();
  try {
    const cards = await readJson(CARDS_FILE);
    if (!(cardNumber in cards)) {
      cards[cardNumber] = '0';
      await writeJsonAtomic(CARDS_FILE, cards);
      await appendLog({ card: cardNumber, type: 'CREATE', amount: 0, balance: '0', ts: new Date().toISOString() });
      return true;
    }
    return false;
  } finally {
    release();
  }
}

async function addBalance(cardNumber, amount) {
  await ensureFiles();
  await acquire();
  try {
    const cards = await readJson(CARDS_FILE);
    if (!(cardNumber in cards)) cards[cardNumber] = '0';
    const cur = BigInt(cards[cardNumber]);
    const next = cur + BigInt(amount);
    cards[cardNumber] = next.toString();
    await writeJsonAtomic(CARDS_FILE, cards);
    await appendLog({ card: cardNumber, type: 'CHARGE', amount: Number(amount), balance: next.toString(), ts: new Date().toISOString() });
    return next;
  } finally {
    release();
  }
}

async function useBalance(cardNumber, amount) {
  await ensureFiles();
  await acquire();
  try {
    const cards = await readJson(CARDS_FILE);
    if (!(cardNumber in cards)) return { ok: false, reason: 'not_found' };
    const cur = BigInt(cards[cardNumber]);
    const amt = BigInt(amount);
    if (cur < amt) return { ok: false, reason: 'insufficient', balance: cur.toString() };
    const next = cur - amt;
    cards[cardNumber] = next.toString();
    await writeJsonAtomic(CARDS_FILE, cards);
    await appendLog({ card: cardNumber, type: 'USE', amount: Number(amount), balance: next.toString(), ts: new Date().toISOString() });
    return { ok: true, balance: next.toString() };
  } finally {
    release();
  }
}

async function appendLog(entry) {
  await ensureFiles();
  const logs = await readJson(LOGS_FILE);
  logs.push(entry);
  await writeJsonAtomic(LOGS_FILE, logs);
}

async function getLogs(cardNumber = null, limit = 50) {
  await ensureFiles();
  const logs = await readJson(LOGS_FILE);
  const filtered = cardNumber ? logs.filter(l => l.card === cardNumber) : logs;
  return filtered.slice(-limit);
}

module.exports = {
  ensureFiles,
  getBalance,
  createCard,
  addBalance,
  useBalance,
  getLogs
};