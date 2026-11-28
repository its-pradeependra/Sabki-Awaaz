// Sabki Awaaz server. Starts with no environment variables and no secret keys.

const express = require('express');
const path = require('path');
const store = require('./src/store');
const { extract } = require('./src/extract');
const { DEPARTMENTS, LEADERS, VILLAGES } = require('./src/seed');

const PORT = process.env.PORT || 3000;
const IGNORED_AFTER_DAYS = 15;
const CLUSTER_RADIUS_KM = 3;
const CLOSE_QUORUM = 3;
const CLOSE_YES_SHARE = 0.6;

store.load();

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules', 'leaflet', 'dist')));
app.use(express.static(path.join(__dirname, 'public')));

const village = (id) => VILLAGES.find((v) => v.id === id);
const leader = (id) => LEADERS.find((l) => l.id === id);
const fail = (res, status, code) => res.status(status).json({ code });
const validPhone = (p) => /^[6-9]\d{9}$/.test(String(p || ''));

function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function daysPending(c) {
  const end = c.resolvedAt || store.now();
  return Math.max(0, Math.floor((end - c.createdAt) / store.DAY));
}

const isIgnored = (c) => c.status === 'open' && !c.ack && daysPending(c) >= IGNORED_AFTER_DAYS;

// What the public and leaders may see: counts only, never who complained.
function publicCluster(c, citizenHash) {
  const v = village(c.villageId);
  const m = leader(c.mlaId);
  const ignored = isIgnored(c);
  const out = {
    id: c.id, category: c.category, villageId: v.id, village: v.name, villageHi: v.hi, block: v.block,
    lat: v.lat, lng: v.lng, mlaId: m.id, mla: m.name, mlaHi: m.hi, seat: m.seat,
    officer: DEPARTMENTS[c.category].officer + ', ' + v.block,
    count: c.members.length, days: daysPending(c), status: ignored ? 'ignored' : c.status,
    escalated: ignored, acknowledged: Boolean(c.ack), reply: c.reply, falseClosures: c.falseClosures,
    samples: c.samples.slice(0, 3), votes: { yes: c.votes.filter((x) => x.fixed).length, no: c.votes.filter((x) => !x.fixed).length },
  };
  if (citizenHash) out.myVote = (c.votes.find((x) => x.h === citizenHash) || {}).fixed ?? null;
  return out;
}

function findCluster(req, res) {
  const c = store.db.clusters.find((x) => x.id === Number(req.params.id));
  if (!c) fail(res, 404, 'not_found');
  return c;
}

app.get('/api/meta', (req, res) => {
  res.json({
    departments: DEPARTMENTS, leaders: LEADERS, villages: VILLAGES,
    ai: { enabled: Boolean(process.env.AI_API_KEY), note: process.env.AI_API_KEY ? 'AI key set' : 'key not set' },
    rules: { ignoredAfterDays: IGNORED_AFTER_DAYS, radiusKm: CLUSTER_RADIUS_KM, quorum: CLOSE_QUORUM, yesShare: CLOSE_YES_SHARE },
  });
});

app.post('/api/extract', (req, res) => {
  const { transcript, restrict } = req.body || {};
  if (typeof transcript !== 'string' || transcript.length > 1000) return fail(res, 400, 'bad_input');
  res.json(extract(transcript, Array.isArray(restrict) ? restrict : null));
});

app.post('/api/complaints', (req, res) => {
  const { phone, transcript, category, villageId, days, urgency } = req.body || {};
  const v = village(villageId);
  if (!validPhone(phone)) return fail(res, 400, 'bad_phone');
  if (!v || !DEPARTMENTS[category]) return fail(res, 400, 'bad_input');
  const h = store.phoneHash(phone);
  const db = store.db;
  let c = db.clusters.find((x) => x.category === category && x.status !== 'resolved' && distanceKm(village(x.villageId), v) <= CLUSTER_RADIUS_KM);
  if (c && c.members.some((m) => m.h === h)) return fail(res, 409, 'duplicate');
  const joined = Boolean(c);
  if (!c) {
    c = {
      id: db.nextCluster++, category, villageId: v.id, mlaId: v.mla, createdAt: store.now(), status: 'open',
      members: [], samples: [], votes: [], falseClosures: 0, ack: null, reply: null, workDoneAt: null, resolvedAt: null,
    };
    db.clusters.push(c);
  }
  c.members.push({ h, at: store.now() });
  const text = String(transcript || '').slice(0, 300);
  if (text && c.samples.length < 6) c.samples.unshift(text);
  store.logEvent('complaint', { cluster: c.id, citizen: h, days: Number(days) || null, urgency: urgency || 'low' });
  store.save();
  res.json({ joined, cluster: publicCluster(c, h) });
});

app.get('/api/clusters', (req, res) => {
  res.json({ now: store.now(), clusters: store.db.clusters.map((c) => publicCluster(c)) });
});

app.get('/api/my', (req, res) => {
  if (!validPhone(req.query.phone)) return fail(res, 400, 'bad_phone');
  const h = store.phoneHash(req.query.phone);
  const mine = store.db.clusters.filter((c) => c.members.some((m) => m.h === h));
  res.json({ clusters: mine.map((c) => publicCluster(c, h)).reverse() });
});

app.post('/api/clusters/:id/ack', (req, res) => {
  const c = findCluster(req, res);
  if (!c) return;
  if (!c.ack) {
    c.ack = { at: store.now() };
    if (c.status === 'open') c.status = 'acknowledged';
    store.logEvent('acknowledged', { cluster: c.id });
    store.save();
  }
  res.json(publicCluster(c));
});

app.post('/api/clusters/:id/reply', (req, res) => {
  const c = findCluster(req, res);
  if (!c) return;
  const text = String((req.body || {}).text || '').trim().slice(0, 400);
  if (!text) return fail(res, 400, 'bad_input');
  c.reply = { text, lang: String((req.body || {}).lang || 'hi-IN'), at: store.now() };
  if (!c.ack) c.ack = { at: store.now() };
  if (c.status === 'open') c.status = 'acknowledged';
  store.logEvent('leader_reply', { cluster: c.id, text });
  store.save();
  res.json(publicCluster(c));
});

app.post('/api/clusters/:id/workdone', (req, res) => {
  const c = findCluster(req, res);
  if (!c) return;
  if (c.status === 'resolved') return fail(res, 409, 'already_resolved');
  c.status = 'work_done';
  c.workDoneAt = store.now();
  c.votes = [];
  if (!c.ack) c.ack = { at: store.now() };
  store.logEvent('marked_work_done', { cluster: c.id });
  store.save();
  res.json(publicCluster(c));
});

// Only citizens can close a case. Once enough of them answer, the cluster is
// resolved if most say it is fixed, and reopened as a false closure if not.
function recordVote(c, h, fixed) {
  c.votes.push({ h, fixed: Boolean(fixed), at: store.now() });
  store.logEvent('citizen_confirmation', { cluster: c.id, citizen: h, fixed: Boolean(fixed) });
  const quorum = Math.min(CLOSE_QUORUM, c.members.length);
  if (c.votes.length < quorum) return;
  const yes = c.votes.filter((x) => x.fixed).length;
  if (yes / c.votes.length >= CLOSE_YES_SHARE) {
    c.status = 'resolved';
    c.resolvedAt = store.now();
    store.logEvent('resolved_by_citizens', { cluster: c.id });
  } else {
    c.status = 'acknowledged';
    c.falseClosures += 1;
    c.workDoneAt = null;
    store.logEvent('false_closure', { cluster: c.id, yes, no: c.votes.length - yes });
  }
}

app.post('/api/clusters/:id/confirm', (req, res) => {
  const c = findCluster(req, res);
  if (!c) return;
  const { phone, fixed } = req.body || {};
  if (!validPhone(phone)) return fail(res, 400, 'bad_phone');
  const h = store.phoneHash(phone);
  if (!c.members.some((m) => m.h === h)) return fail(res, 403, 'not_member');
  if (c.status !== 'work_done') return fail(res, 409, 'not_waiting');
  if (c.votes.some((x) => x.h === h)) return fail(res, 409, 'already_voted');
  recordVote(c, h, fixed);
  store.save();
  res.json(publicCluster(c, h));
});

app.get('/api/scorecard', (req, res) => {
  const cards = LEADERS.map((l) => {
    const list = store.db.clusters.filter((c) => (l.role === 'MP' ? true : c.mlaId === l.id));
    const acked = list.filter((c) => c.ack);
    const resolved = list.filter((c) => c.status === 'resolved').length;
    const ignored = list.filter(isIgnored).length;
    const falseClosures = list.reduce((n, c) => n + c.falseClosures, 0);
    const avg = acked.length ? acked.reduce((n, c) => n + (c.ack.at - c.createdAt) / store.DAY, 0) / acked.length : null;
    const raised = list.length;
    const score = raised ? (resolved / raised) * 60 + (acked.length / raised) * 40 - (ignored / raised) * 30 - falseClosures * 10 : 0;
    const grade = !raised ? '-' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 45 ? 'C' : score >= 30 ? 'D' : 'F';
    return {
      id: l.id, name: l.name, hi: l.hi, role: l.role, seat: l.seat, party: l.party, raised,
      citizens: list.reduce((n, c) => n + c.members.length, 0), acknowledged: acked.length, resolved, ignored, falseClosures,
      avgResponseDays: avg === null ? null : Number(avg.toFixed(1)), grade,
    };
  });
  res.json({ cards });
});

app.get('/api/integrity', (req, res) => res.json(store.verify()));

app.get('/api/clusters/:id/rti', (req, res) => {
  const c = findCluster(req, res);
  if (!c) return;
  const p = publicCluster(c);
  const dept = DEPARTMENTS[c.category];
  const text = [
    'APPLICATION UNDER THE RIGHT TO INFORMATION ACT, 2005 (DRAFT)',
    '',
    'To: The Public Information Officer, ' + dept.en + ' Department, District Sitapur, Uttar Pradesh',
    '',
    'Subject: ' + dept.en + ' problem in ' + p.village + ', block ' + p.block + ', pending for ' + p.days + ' days',
    '',
    p.count + ' citizens have reported this problem through Sabki Awaaz (complaint group #' + p.id + ').',
    'No action has been recorded. Please provide:',
    '1. The date this problem was first recorded by your office and the action taken since.',
    '2. The name and designation of the officer responsible (' + p.officer + ').',
    '3. The expected date by which the problem will be fixed.',
    '4. Funds sanctioned and spent on this work in the current financial year.',
    '',
    '--- हिंदी ---',
    'विषय: ' + p.villageHi + ' (ब्लॉक ' + p.block + ') में ' + dept.hi + ' की समस्या, ' + p.days + ' दिन से लंबित',
    p.count + ' नागरिकों ने यह समस्या सबकी आवाज़ पर दर्ज की है। कृपया की गई कार्रवाई, ज़िम्मेदार अधिकारी का नाम,',
    'समस्या ठीक होने की संभावित तारीख और इस काम पर खर्च की गई राशि की जानकारी दें।',
    '',
    'Applicant name, address and signature: ____________________',
  ].join('\n');
  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="rti-draft-' + p.id + '.txt"');
  res.send(text);
});

// Demo controls. They exist so a three minute demo can show weeks of behaviour.
app.post('/api/demo/advance', (req, res) => {
  const days = Math.min(Math.max(Number((req.body || {}).days) || 15, 1), 60);
  store.db.offsetMs += days * store.DAY;
  store.logEvent('demo_time_advanced', { days });
  store.save();
  res.json({ ok: true, days });
});

app.post('/api/demo/neighbours', (req, res) => {
  const c = store.db.clusters.find((x) => x.id === Number((req.body || {}).clusterId));
  if (!c || c.status !== 'work_done') return fail(res, 409, 'not_waiting');
  const fixed = Boolean((req.body || {}).fixed);
  const waiting = c.members.filter((m) => !c.votes.some((x) => x.h === m.h)).slice(0, 2);
  for (const m of waiting) if (c.status === 'work_done') recordVote(c, m.h, fixed);
  store.save();
  res.json(publicCluster(c));
});

app.post('/api/demo/tamper', (req, res) => {
  const events = store.db.events;
  const target = events[Math.floor(events.length / 2)];
  target.data = { ...target.data, cluster: 999, note: 'record changed behind the scenes' };
  store.save();
  res.json({ ok: true, changed: target.id });
});

app.post('/api/demo/reset', (req, res) => {
  store.seed();
  res.json({ ok: true });
});

app.use('/api', (req, res) => fail(res, 404, 'not_found'));
app.use((err, req, res, next) => {
  console.error(err);
  fail(res, 500, 'server');
});

app.listen(PORT, () => console.log('Sabki Awaaz is running on http://localhost:' + PORT));
