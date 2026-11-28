// Data store: one JSON file on disk plus a hash-chained event log.
// Every event carries a SHA-256 hash of its own content and of the previous event's hash,
// so editing or deleting any past record breaks the chain and is detected by verify().
// Citizens are stored only as a hash of their phone number, never the number itself.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { VILLAGES, SEED_CLUSTERS } = require('./seed');

const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'db.json');
const DAY = 24 * 60 * 60 * 1000;

let db = null;

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const phoneHash = (phone) => sha('sabki-awaaz:' + phone).slice(0, 16);
const now = () => Date.now() + (db ? db.offsetMs : 0);

function hashEvent(prevHash, e) {
  return sha(prevHash + JSON.stringify([e.id, e.type, e.data, e.at]));
}

function logEvent(type, data, at) {
  const prevHash = db.events.length ? db.events[db.events.length - 1].hash : 'GENESIS';
  const e = { id: db.events.length + 1, type, data, at: at || now(), prevHash };
  e.hash = hashEvent(prevHash, e);
  db.events.push(e);
  return e;
}

function verify() {
  let prev = 'GENESIS';
  for (const e of db.events) {
    if (e.prevHash !== prev || hashEvent(prev, e) !== e.hash) return { ok: false, brokenAt: e.id, count: db.events.length };
    prev = e.hash;
  }
  return { ok: true, count: db.events.length, head: prev.slice(0, 16) };
}

function save() {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(db));
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (err) {
    console.error('Could not save data:', err.message);
  }
}

function seed() {
  db = { offsetMs: 0, nextCluster: 1, clusters: [], events: [] };
  const start = Date.now();
  SEED_CLUSTERS.forEach((s, i) => {
    const village = VILLAGES.find((v) => v.id === s.v);
    const createdAt = start - s.age * DAY;
    const c = {
      id: db.nextCluster++, category: s.cat, villageId: s.v, mlaId: village.mla, createdAt,
      status: s.status, members: [], samples: [s.say], votes: [], falseClosures: 0,
      ack: null, reply: null, workDoneAt: null, resolvedAt: null,
    };
    for (let k = 0; k < s.n; k++) {
      const h = phoneHash('seed-' + i + '-' + k);
      const at = createdAt + Math.floor((k / s.n) * s.age * DAY * 0.8);
      c.members.push({ h, at });
      logEvent('complaint', { cluster: c.id, citizen: h }, at);
    }
    if (s.ackAfter) {
      c.ack = { at: createdAt + s.ackAfter * DAY };
      logEvent('acknowledged', { cluster: c.id }, c.ack.at);
    }
    if (s.status === 'resolved') {
      c.workDoneAt = createdAt + (s.ackAfter + 3) * DAY;
      c.resolvedAt = c.workDoneAt + DAY;
      logEvent('resolved_by_citizens', { cluster: c.id }, c.resolvedAt);
    }
    db.clusters.push(c);
  });
  // Seeding writes events with past timestamps out of order, so re-chain them in time order.
  db.events.sort((a, b) => a.at - b.at);
  let prev = 'GENESIS';
  db.events.forEach((e, idx) => {
    e.id = idx + 1;
    e.prevHash = prev;
    e.hash = hashEvent(prev, e);
    prev = e.hash;
  });
  save();
}

function load() {
  try {
    db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!db || !Array.isArray(db.clusters) || !Array.isArray(db.events)) db = null;
  } catch {
    db = null;
  }
  if (!db) seed();
}

module.exports = {
  DAY, load, save, seed, now, logEvent, verify, phoneHash,
  get db() { return db; },
};
