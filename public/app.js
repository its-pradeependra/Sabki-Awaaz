// Sabki Awaaz client. Voice first: the citizen speaks, the app speaks back.
// Everything here runs in the browser with no key: speech recognition and speech
// output come from the Web Speech API, and the server's built-in parser reads the complaint.

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ---------- icons (drawn, never emoji, so they look the same on every phone) ----------
const PATHS = {
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  speaker: 'M4 9v6h4l5 4V5L8 9H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  retry: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5',
  electricity: 'M13 2L5 13.5h6L10 22l8-11.5h-6L13 2z',
  water: 'M12 3c3.5 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.5 6-11z',
  roads: 'M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z',
  education: 'M3 6.5c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0V19c-3-1.5-6-1.5-9 0-3-1.5-6-1.5-9 0V6.5zM12 6.5V19',
  map: 'M9 4L3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.3c2.2.8 3.5 2.8 3.5 5.7',
  pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  shield: 'M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6L12 3z',
};
const icon = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
const SOLID = {
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>',
  dots: '<circle cx="5.5" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="18.5" cy="12" r="2.2" fill="currentColor"/>',
  // Status marks. Each status has its own shape, so it never depends on colour alone.
  ignored: '<path d="M12 3l10 18H2L12 3z" fill="currentColor"/><path d="M12 10v5M12 17.6v.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  open: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="3.5"/>',
  acknowledged: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17v-17z" fill="currentColor"/>',
  resolved: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
};
SOLID.work_done = SOLID.acknowledged;
const solid = (name, size = 24) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${SOLID[name]}</svg>`;

// ---------- words (Hindi and English; other speech languages use these for the screen text) ----------
const STR = {
  hi: {
    brand: 'सबकी आवाज़', navBolo: 'बोलो', navMap: 'नक्शा', navLeaders: 'नेता',
    ask: 'अपनी समस्या बोलिए', askHint: 'जैसे: "रामपुर में बीस दिन से ट्रांसफार्मर जला हुआ है"',
    micIdle: 'बोलने के लिए दबाएँ', micListen: 'सुन रहा हूँ… रुकने के लिए दबाएँ', micThink: 'समझ रहा हूँ…', micSpeak: 'सुनिए', micRetry: 'दोबारा बोलने के लिए दबाएँ', micTapOrSpeak: 'नीचे चुनिए या बोलने के लिए दबाएँ',
    mine: 'मेरी शिकायतें', replay: 'दोबारा सुनें',
    unclear: 'आवाज़ साफ़ नहीं आई। पास आकर दोबारा बोलिए।', pickInstead: 'कोई बात नहीं। नीचे से अपनी समस्या चुनिए।',
    whichCat: 'कौन सी समस्या है? बिजली, पानी, सड़क, अस्पताल या स्कूल?', multi: 'आपने एक से ज़्यादा समस्या बताई। पहले कौन सी दर्ज करें?',
    whichVil: 'कौन सा गांव?', notFound: 'यह गांव नहीं मिला। सूची से अपना गांव चुनिए।', or: 'या',
    confirm: '{village} में {cat} की समस्या{days}। यह {officer} और विधायक {mla} को जाएगी। ठीक है?', daysPart: ', {n} दिन से',
    yes: 'हाँ, सही है', no: 'नहीं, बदलें', whatChange: 'क्या बदलना है? समस्या या गांव?', chProblem: 'समस्या', chVillage: 'गांव',
    goesTo: 'किसे जाएगी', abuse: 'कृपया सिर्फ़ समस्या बताएं।',
    phoneTitle: 'अपना मोबाइल नंबर डालिए', phoneWhy: 'ताकि एक व्यक्ति की एक ही आवाज़ गिनी जाए। आपका नंबर किसी को नहीं दिखता।', phoneSay: 'अपना दस अंकों का मोबाइल नंबर डालिए।', phoneBtn: 'शिकायत दर्ज करें',
    saved: 'शिकायत दर्ज हो गई। आप अकेले नहीं हैं। {n} और लोग यही कह रहे हैं।', savedFirst: 'शिकायत दर्ज हो गई। इस समस्या पर आपकी आवाज़ पहली है।',
    voices: 'आवाज़ें', ref: 'शिकायत नंबर', seeMap: 'नक्शे पर देखें', another: 'नई शिकायत',
    typeTitle: 'यहाँ लिखकर बताइए', typeNoSpeech: 'इस ब्राउज़र में बोलकर लिखना नहीं चलता। Chrome में खोलिए या यहाँ लिखिए।', typeNoMic: 'माइक की अनुमति नहीं मिली। अनुमति दीजिए या यहाँ लिखिए।', typeNoNet: 'इंटरनेट धीमा है। यहाँ लिखिए।', send: 'भेजें',
    sIgnored: 'अनसुनी', sOpen: 'खुली', sAcknowledged: 'सुनी गई', sWork_done: 'पुष्टि बाकी', sResolved: 'ठीक हुई', all: 'सभी',
    title: '{village} में {cat} की समस्या', nVoices: 'आवाज़ें', nDays: 'दिन से', block: 'ब्लॉक',
    mapTitle: 'आपके ज़िले की आवाज़ें', mapLead: 'हर गोला एक समस्या है। जितने ज़्यादा लोग, उतना बड़ा गोला।',
    said: 'लोगों ने कहा', leaderSaid: 'विधायक का जवाब', escalated: 'ज़िलाधिकारी को भेजी गई', rti: 'RTI आवेदन डाउनलोड करें', falseClose: 'झूठा समाधान पकड़ा गया',
    fixedQ: 'क्या {village} की {cat} की समस्या ठीक हो गई?', fixedYes: 'हाँ, ठीक हो गई', fixedNo: 'नहीं हुई', voted: 'आपका जवाब दर्ज है', noMine: 'आपने अभी कोई शिकायत नहीं की। माइक दबाकर बोलिए।',
    leadersTitle: 'नेताओं का हिसाब', leadersLead: 'हर नेता के इलाक़े में कितनी समस्याएँ उठीं और कितनी सच में ठीक हुईं। ठीक तभी गिना जाता है जब नागरिक खुद कहें।',
    fixedOf: '{a} में से {b} ठीक', avgDays: 'औसत जवाब: {n} दिन', noReply: 'अभी तक कोई जवाब नहीं', falseN: 'झूठे समाधान: {n}', citizensN: '{n} नागरिक',
    method: 'ग्रेड कैसे बनता है: ठीक हुई समस्याएँ 60%, जवाब दी गई 40%, अनसुनी और झूठे समाधान पर अंक कटते हैं। यह डेमो डेटा है, नेता काल्पनिक हैं।',
    verifyTitle: 'रिकॉर्ड से छेड़छाड़ की जाँच', verifyLead: 'हर शिकायत, जवाब और पुष्टि एक ज़ंजीर में जुड़ी है। कोई भी रिकॉर्ड बदले तो ज़ंजीर टूट जाती है।', verifyBtn: 'अभी जाँचें',
    verifyOk: 'सभी {n} रिकॉर्ड सही हैं', verifyBad: 'रिकॉर्ड #{n} से छेड़छाड़ हुई है', office: 'नेता और अधिकारी का पैनल', demo: 'डेमो पैनल',
    officeTitle: 'आपके क्षेत्र की समस्याएँ', officeLead: 'सबसे ज़्यादा लोगों और सबसे पुरानी समस्या ऊपर है। नागरिकों के नाम और नंबर यहाँ कभी नहीं दिखते।',
    ack: 'देख लिया', replyVoice: 'बोलकर जवाब दें', workDone: 'काम हो गया', replyPh: 'जवाब लिखिए', replySent: 'जवाब सभी नागरिकों को भेज दिया गया', waiting: 'नागरिकों की पुष्टि का इंतज़ार',
    demoTitle: 'डेमो पैनल', demoLead: 'तीन मिनट में पूरी कहानी दिखाने के लिए।', d1: 'तीन भाषाओं में तीन आवाज़ें चलाएँ', d2: '15 दिन आगे बढ़ाएँ', d3: 'पड़ोसी कहें: नहीं हुई', d4: 'एक रिकॉर्ड से छेड़छाड़ करें', d5: 'डेमो डेटा रीसेट करें',
    dDone: 'हो गया', dMerged: '{n} आवाज़ें एक गूँज में जुड़ गईं', aiOff: 'AI समझ: key not set (बिल्ट-इन पार्सर चल रहा है)', aiOn: 'AI समझ चालू है',
    err: 'सेवा अभी उपलब्ध नहीं है। थोड़ी देर में कोशिश करें।', e_duplicate: 'आप इस समस्या पर पहले ही बोल चुके हैं।', e_bad_phone: 'सही 10 अंकों का मोबाइल नंबर डालिए।', e_not_waiting: 'अभी कोई समस्या पुष्टि के इंतज़ार में नहीं है।', e_already_voted: 'आपका जवाब पहले से दर्ज है।',
  },
  en: {
    brand: 'Sabki Awaaz', navBolo: 'Speak', navMap: 'Map', navLeaders: 'Leaders',
    ask: 'Tell us your problem', askHint: 'For example: "The transformer in Rampur has been burnt for twenty days"',
    micIdle: 'Press to speak', micListen: 'Listening… press to stop', micThink: 'Understanding…', micSpeak: 'Listen', micRetry: 'Press to speak again', micTapOrSpeak: 'Choose below or press to speak',
    mine: 'My complaints', replay: 'Hear it again',
    unclear: 'That was not clear. Please come closer and say it again.', pickInstead: 'No problem. Choose your problem below.',
    whichCat: 'Which problem is it? Electricity, water, road, hospital or school?', multi: 'You mentioned more than one problem. Which one first?',
    whichVil: 'Which village?', notFound: 'We could not find that village. Choose yours from the list.', or: 'or',
    confirm: '{cat} problem in {village}{days}. This goes to {officer} and MLA {mla}. Is that right?', daysPart: ', for {n} days',
    yes: 'Yes, correct', no: 'No, change it', whatChange: 'What should change? The problem or the village?', chProblem: 'Problem', chVillage: 'Village',
    goesTo: 'Goes to', abuse: 'Please describe only the problem.',
    phoneTitle: 'Enter your mobile number', phoneWhy: 'So each person counts as one voice. Nobody sees your number.', phoneSay: 'Enter your ten digit mobile number.', phoneBtn: 'Register complaint',
    saved: 'Complaint registered. You are not alone. {n} others are saying the same thing.', savedFirst: 'Complaint registered. Yours is the first voice on this problem.',
    voices: 'voices', ref: 'Complaint number', seeMap: 'See it on the map', another: 'New complaint',
    typeTitle: 'Type it here', typeNoSpeech: 'This browser cannot turn speech into text. Open in Chrome, or type here.', typeNoMic: 'The microphone is blocked. Allow it, or type here.', typeNoNet: 'The connection is slow. Type here.', send: 'Send',
    sIgnored: 'Ignored', sOpen: 'Open', sAcknowledged: 'Acknowledged', sWork_done: 'Awaiting citizens', sResolved: 'Fixed', all: 'All',
    title: '{cat} problem in {village}', nVoices: 'voices', nDays: 'days', block: 'block',
    mapTitle: 'Voices in your district', mapLead: 'Each circle is one problem. More people, bigger circle.',
    said: 'What people said', leaderSaid: 'MLA reply', escalated: 'Sent to the District Collector', rti: 'Download RTI application', falseClose: 'False closure caught',
    fixedQ: 'Has the {cat} problem in {village} been fixed?', fixedYes: 'Yes, fixed', fixedNo: 'Not fixed', voted: 'Your answer is recorded', noMine: 'You have not raised anything yet. Press the mic and speak.',
    leadersTitle: 'How leaders are doing', leadersLead: 'How many problems were raised in each leader\'s area and how many were truly fixed. Fixed counts only when citizens say so.',
    fixedOf: '{b} of {a} fixed', avgDays: 'Average reply: {n} days', noReply: 'No reply so far', falseN: 'False closures: {n}', citizensN: '{n} citizens',
    method: 'How the grade works: problems fixed count 60%, problems answered 40%, with marks taken off for ignored problems and false closures. This is demo data and the leaders are fictional.',
    verifyTitle: 'Check the records for tampering', verifyLead: 'Every complaint, reply and confirmation is linked in a chain. Changing any record breaks the chain.', verifyBtn: 'Check now',
    verifyOk: 'All {n} records are intact', verifyBad: 'Record #{n} has been tampered with', office: 'Leader and officer panel', demo: 'Demo panel',
    officeTitle: 'Problems in your area', officeLead: 'Problems with the most people and the longest wait come first. Citizen names and numbers are never shown here.',
    ack: 'Acknowledge', replyVoice: 'Reply by voice', workDone: 'Work done', replyPh: 'Type your reply', replySent: 'Reply sent to every citizen', waiting: 'Waiting for citizens to confirm',
    demoTitle: 'Demo panel', demoLead: 'Shows the whole story in three minutes.', d1: 'Play three voices in three languages', d2: 'Move 15 days ahead', d3: 'Neighbours say: not fixed', d4: 'Tamper with one record', d5: 'Reset demo data',
    dDone: 'Done', dMerged: '{n} voices joined one goonj', aiOff: 'AI understanding: key not set (built-in parser is running)', aiOn: 'AI understanding is on',
    err: 'Service is unavailable right now. Please try again shortly.', e_duplicate: 'You have already spoken on this problem.', e_bad_phone: 'Enter a valid 10 digit mobile number.', e_not_waiting: 'No problem is waiting for confirmation right now.', e_already_voted: 'Your answer is already recorded.',
  },
};

const state = { lang: localStorage.getItem('sa.lang') || 'hi-IN', phone: localStorage.getItem('sa.phone') || '', meta: null, lastSaid: '', filter: 'all' };
const ui = () => (['hi-IN', 'mr-IN'].includes(state.lang) ? 'hi' : 'en');
const t = (key, vars) => (STR[ui()][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] != null ? vars[k] : ''));
const dept = (cat) => state.meta.departments[cat][ui()];
const vill = (id) => state.meta.villages.find((v) => v.id === id);
const vname = (v) => (ui() === 'hi' ? v.hi : v.name);
const statusKey = (s) => 's' + s[0].toUpperCase() + s.slice(1);
const badge = (s) => `<span class="badge s-${s}">${solid(s, 18)}${t(statusKey(s))}</span>`;
const titleOf = (c) => t('title', { village: ui() === 'hi' ? c.villageHi : c.village, cat: dept(c.category) });

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3200);
}

// Raw errors never reach the screen. Known cases get a plain sentence, the rest a generic one.
async function api(url, body) {
  let res;
  try {
    res = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  } catch {
    toast(t('err'));
    throw new Error('network');
  }
  if (res.ok) return res.headers.get('content-type').includes('json') ? res.json() : res.text();
  let code = 'server';
  try { code = (await res.json()).code; } catch { /* keep generic */ }
  const key = 'e_' + code;
  toast(STR[ui()][key] ? t(key) : t('err'));
  const err = new Error(code);
  err.code = code;
  throw err;
}

// ---------- sound: speech out, speech in, and two short cues ----------
let audioCtx = null;
function earcon(rising) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const now = audioCtx.currentTime;
    o.frequency.setValueAtTime(rising ? 520 : 780, now);
    o.frequency.linearRampToValueAtTime(rising ? 780 : 520, now + 0.14);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g).connect(audioCtx.destination);
    o.start(now);
    o.stop(now + 0.2);
  } catch { /* sound is a bonus, never required */ }
}

function setMic(mode, label) {
  const b = $('#mic');
  if (!b) return;
  b.dataset.state = mode;
  b.innerHTML = { idle: icon('mic', 44), listening: solid('stop', 44), processing: solid('dots', 44), speaking: icon('speaker', 44), error: icon('retry', 44) }[mode];
  $('#miclabel').textContent = label || t({ idle: 'micIdle', listening: 'micListen', processing: 'micThink', speaking: 'micSpeak', error: 'micRetry' }[mode]);
}

function say(text) {
  state.lastSaid = text;
  const line = $('#said');
  if (line) line.textContent = text;
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve();
    let done = false;
    const finish = () => { if (!done) { done = true; setMic('idle'); resolve(); } };
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = ui() === 'hi' ? 'hi-IN' : 'en-IN';
      u.rate = 0.95;
      u.onend = finish;
      u.onerror = finish;
      setMic('speaking');
      speechSynthesis.speak(u);
      setTimeout(finish, 1500 + text.length * 95); // some phones never fire onend
    } catch { finish(); }
  });
}

let rec = null;
function listen() {
  return new Promise((resolve) => {
    if (!SR) return resolve({ unsupported: true });
    let done = false;
    let text = '';
    const finish = (out) => { if (!done) { done = true; rec = null; earcon(false); resolve(out); } };
    try {
      const r = new SR();
      rec = r;
      r.lang = state.lang;
      r.interimResults = true;
      r.onresult = (e) => {
        text = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim();
        const heard = $('#heard');
        if (heard) { heard.textContent = text; heard.classList.toggle('final', e.results[e.results.length - 1].isFinal); }
      };
      r.onerror = (e) => finish({ error: e.error, text });
      r.onend = () => finish({ text });
      r.start();
      setMic('listening');
      earcon(true);
    } catch { finish({ unsupported: true }); }
  });
}

// ---------- the citizen screen ----------
let pending = null; // while a question is open, pressing the mic answers it by voice
let busy = false;
const stage = (html) => { const el = $('#stage'); if (el) el.innerHTML = html; return el; };

function viewBolo() {
  $('#main').innerHTML = `
    <section class="bolo">
      <div class="prompt">
        <h1 id="said" aria-live="polite">${t('ask')}</h1>
        <button class="replay" id="replay" aria-label="${t('replay')}">${icon('speaker')}</button>
      </div>
      <div class="stage" id="stage"></div>
      <div>
        <div class="micwrap"><button class="mic" id="mic" aria-describedby="miclabel"></button></div>
        <p class="miclabel" id="miclabel"></p>
      </div>
      <button class="mine" id="mine">${t('mine')}</button>
    </section>`;
  resetBolo();
  $('#mic').onclick = () => {
    if (rec) return rec.stop();
    if (pending) return pending();
    startComplaint();
  };
  $('#replay').onclick = () => say(state.lastSaid || t('ask'));
  $('#mine').onclick = openMine;
}

function resetBolo() {
  pending = null;
  busy = false;
  if ($('#said')) $('#said').textContent = t('ask');
  stage(`<p class="heard" id="heard"></p><p class="hint">${t('askHint')}</p>`);
  setMic('idle');
}

// Ask one question. The answer can be tapped or spoken; a tap always works.
function ask({ prompt, card = '', options = [], parse, giveUp = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      pending = null;
      if (rec) try { rec.abort(); } catch { /* already stopped */ }
      resolve(value);
    };
    const el = stage(`${card}<p class="heard" id="heard"></p><div class="opts">${options.map((o, i) =>
      `<button class="opt ${o.cls || ''}" data-i="${i}">${o.icon || ''}<span>${esc(o.label)}${o.sub ? `<span class="small">${esc(o.sub)}</span>` : ''}</span></button>`).join('')}</div>`);
    if (!el) return done(null);
    el.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) done(options[Number(b.dataset.i)].value); };
    const byVoice = async () => {
      if (settled) return;
      if (!SR) return giveUp ? done(null) : setMic('idle', t('micTapOrSpeak'));
      const r = await listen();
      if (settled) return;
      let value = null;
      if (r.text) {
        setMic('processing');
        try { value = await parse(r.text); } catch { /* fall through to tapping */ }
      }
      if (settled) return;
      if (value != null) return done(value);
      if (giveUp) return done(null);
      setMic('error', t('micTapOrSpeak'));
    };
    pending = byVoice;
    say(prompt).then(byVoice);
  });
}

const catOption = (cat) => ({ value: cat, label: dept(cat), icon: icon(cat, 28) });
const villageOption = (id) => { const v = vill(id); return { value: id, label: vname(v), sub: t('block') + ' ' + v.block, icon: icon('pin', 24) }; };

function pickCategory(among) {
  const cats = among && among.length > 1 ? among : Object.keys(state.meta.departments);
  return ask({
    prompt: among && among.length > 1 ? t('multi') : t('whichCat'),
    options: cats.map(catOption),
    parse: async (text) => (await api('/api/extract', { transcript: text })).categories.find((c) => cats.includes(c)) ?? null,
  });
}

async function pickVillage(candidates) {
  let ids = candidates || [];
  if (ids.length < 2) {
    // First try a plain spoken answer. If that fails, show the list.
    const heard = await ask({
      prompt: t('whichVil'), giveUp: true,
      parse: async (text) => { const ex = await api('/api/extract', { transcript: text }); return ex.villageId || (ex.villageCandidates.length ? ex.villageCandidates : null); },
    });
    if (typeof heard === 'string') return heard;
    ids = Array.isArray(heard) ? heard : [];
  }
  const few = ids.length >= 2 && ids.length <= 3;
  const list = few ? ids : state.meta.villages.map((v) => v.id);
  const prompt = few ? list.map((id) => vname(vill(id)) + ' ' + (ui() === 'hi' ? vill(id).blockHi : vill(id).block)).join(' ' + t('or') + ' ') + '?' : t('notFound');
  return ask({
    prompt, options: list.map(villageOption),
    parse: async (text) => (await api('/api/extract', { transcript: text, restrict: list })).villageId,
  });
}

const YES = /(^|\s)(haa?n|ha|ji|yes|sahi|theek|thik|ok|हां|हाँ|हा|जी|सही|ठीक|ஆம்|হ্যাঁ|हो|होय)(\s|$)/i;
const NO = /(^|\s)(nahi|nahin|nai|no|galat|नहीं|नही|गलत|இல்லை|না|नाही)(\s|$)/i;
const yesNo = (text) => (NO.test(text) ? false : YES.test(text) ? true : null);

function confirmCard(d) {
  const v = vill(d.villageId);
  const mla = state.meta.leaders.find((l) => l.id === v.mla);
  const officer = state.meta.departments[d.category].officer + ', ' + v.block;
  const sentence = t('confirm', { village: vname(v), cat: dept(d.category), days: d.days ? t('daysPart', { n: d.days }) : '', officer, mla: ui() === 'hi' ? mla.hi : mla.name });
  const card = `
    <div class="card enter">
      <div class="row"><div class="caticon">${icon(d.category, 30)}</div>
        <div class="grow"><h2>${esc(t('title', { village: vname(v), cat: dept(d.category) }))}</h2>
        <p class="small">${t('block')} ${esc(v.block)}${d.days ? ' | ' + d.days + ' ' + t('nDays') : ''}</p></div></div>
      <p class="small" style="margin-top:10px">${t('goesTo')}: ${esc(officer)}; ${esc(mla.role)} ${esc(ui() === 'hi' ? mla.hi : mla.name)}</p>
    </div>`;
  return ask({
    prompt: sentence, card,
    options: [{ value: true, label: t('yes'), icon: icon('check'), cls: 'btn yes' }, { value: false, label: t('no'), icon: icon('retry'), cls: 'btn no' }],
    parse: async (text) => yesNo(text),
  });
}

function typeIt(reasonKey) {
  return new Promise((resolve) => {
    setMic('error', t('micRetry'));
    $('#said').textContent = t(reasonKey);
    stage(`<div class="card enter" style="display:grid;gap:10px"><h2>${t('typeTitle')}</h2>
      <textarea class="field" id="typed" rows="3" maxlength="400"></textarea>
      <button class="btn solid" id="typedSend">${t('send')}</button></div>`);
    $('#typedSend').onclick = () => { const text = $('#typed').value.trim(); if (text.split(/\s+/).length >= 2) resolve(text); };
    pending = () => { pending = null; resolve(null); }; // pressing the mic tries voice again
  });
}

function getPhone() {
  if (state.phone) return Promise.resolve(state.phone);
  return new Promise((resolve) => {
    openSheet(t('phoneTitle'), `<p class="small">${t('phoneWhy')}</p>
      <input class="field" id="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="98XXXXXXXX">
      <button class="btn solid" id="phoneOk">${t('phoneBtn')}</button>`, () => resolve(null));
    say(t('phoneSay'));
    $('#phoneOk').onclick = () => {
      const p = $('#phone').value.replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(p)) return toast(t('e_bad_phone'));
      state.phone = p;
      localStorage.setItem('sa.phone', p);
      closeSheet(true);
      resolve(p);
    };
  });
}

async function startComplaint() {
  if (busy) return;
  busy = true;
  try {
    let text = '';
    let fails = 0;
    while (!text && fails < 2) {
      const r = await listen();
      const blocked = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(r.error);
      if (r.unsupported || blocked || r.error === 'network') {
        text = await typeIt(r.unsupported ? 'typeNoSpeech' : blocked ? 'typeNoMic' : 'typeNoNet');
        if (!text) continue; // they pressed the mic to try voice again
        break;
      }
      if (r.text && r.text.split(/\s+/).length >= 2) { text = r.text; break; }
      fails += 1;
      if (fails < 2) await say(t('unclear'));
    }

    let d;
    if (!text) {
      // Two unclear tries: stop asking them to repeat and let them tap instead.
      await say(t('pickInstead'));
      d = { transcript: '', days: null, urgency: 'low' };
      d.category = await pickCategory();
      d.villageId = await pickVillage();
    } else {
      setMic('processing');
      const ex = await api('/api/extract', { transcript: text });
      if (ex.abusive) { await say(t('abuse')); return resetBolo(); }
      d = { transcript: ex.transcript, days: ex.days, urgency: ex.urgency, category: ex.category, villageId: ex.villageId };
      if (!d.category) d.category = await pickCategory(ex.categories);
      if (!d.villageId) d.villageId = await pickVillage(ex.villageCandidates);
    }
    if (!d.category || !d.villageId) return resetBolo();

    for (;;) {
      const ok = await confirmCard(d);
      if (ok === null) return resetBolo();
      if (ok) break;
      const what = await ask({
        prompt: t('whatChange'),
        options: [{ value: 'cat', label: t('chProblem'), icon: icon(d.category, 28) }, { value: 'vil', label: t('chVillage'), icon: icon('pin') }],
        parse: async (s) => (/samasya|problem|समस्या/i.test(s) ? 'cat' : /gaon|gaanv|village|गांव|गाँव/i.test(s) ? 'vil' : null),
      });
      if (what === 'cat') d.category = await pickCategory();
      else if (what === 'vil') d.villageId = await pickVillage();
      else return resetBolo();
    }

    const phone = await getPhone();
    if (!phone) return resetBolo();
    setMic('processing');
    const res = await api('/api/complaints', { ...d, phone });
    showSaved(res.cluster);
  } catch {
    resetBolo();
  } finally {
    busy = false;
  }
}

function showSaved(c) {
  const others = c.count - 1;
  stage(`<div class="card enter saved">
      <div class="rings"><div><div class="count" id="counter">${others}</div><div class="small">${t('voices')}</div></div></div>
      <h2>${esc(titleOf(c))}</h2>
      <p class="small">${t('ref')}: SA-${c.id}-${c.count} | ${esc(c.officer)}; MLA ${esc(ui() === 'hi' ? c.mlaHi : c.mla)}</p>
      <div class="btns" style="width:100%;margin-top:8px"><a class="btn" href="#/map">${t('seeMap')}</a><button class="btn solid" id="again">${t('another')}</button></div>
    </div>`);
  $('#again').onclick = resetBolo;
  setTimeout(() => { const el = $('#counter'); if (el) el.textContent = c.count; }, 600);
  say(others > 0 ? t('saved', { n: others }) : t('savedFirst'));
}

// ---------- sheets ----------
let onSheetClose = null;
function openSheet(title, body, onClose) {
  onSheetClose = onClose || null;
  const el = $('#sheet');
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="head"><h2>${esc(title)}</h2><button class="close" id="sheetClose" aria-label="Close">${icon('x')}</button></div>${body}</div>`;
  el.hidden = false;
  $('#sheetClose').onclick = () => closeSheet();
  el.onclick = (e) => { if (e.target === el) closeSheet(); };
}
function closeSheet(silent) {
  $('#sheet').hidden = true;
  if (!silent && onSheetClose) onSheetClose();
  onSheetClose = null;
}

function clusterDetail(c, mine) {
  const reply = c.reply ? `<div><p class="small">${t('leaderSaid')}</p><div class="reply"><button data-say="${esc(c.reply.text)}" aria-label="${t('replay')}">${icon('speaker', 20)}</button><p class="grow">${esc(c.reply.text)}</p></div></div>` : '';
  const vote = mine && c.status === 'work_done'
    ? (c.myVote == null
      ? `<div class="card" style="display:grid;gap:10px"><h3>${esc(t('fixedQ', { village: ui() === 'hi' ? c.villageHi : c.village, cat: dept(c.category) }))}</h3>
          <div class="btns"><button class="btn yes" data-vote="1" data-id="${c.id}">${icon('check')}${t('fixedYes')}</button><button class="btn no" data-vote="0" data-id="${c.id}">${icon('x')}${t('fixedNo')}</button></div></div>`
      : `<p class="small">${t('voted')}</p>`)
    : '';
  return `<div class="card item">
      <div class="row"><div class="caticon">${icon(c.category, 28)}</div><div class="grow"><h3>${esc(titleOf(c))}</h3><p class="small">${t('block')} ${esc(c.block)} | MLA ${esc(ui() === 'hi' ? c.mlaHi : c.mla)}</p></div></div>
      <div class="facts"><span><b>${c.count}</b>${t('nVoices')}</span><span><b>${c.days}</b>${t('nDays')}</span>${badge(c.status)}</div>
      ${c.falseClosures ? `<p class="badge s-ignored">${solid('ignored', 18)}${t('falseClose')}</p>` : ''}
      ${reply}${vote}
      ${c.escalated ? `<p class="small">${t('escalated')}</p><a class="btn slim" href="/api/clusters/${c.id}/rti">${t('rti')}</a>` : ''}
      ${!mine && c.samples.length ? `<div><p class="small">${t('said')}</p>${c.samples.map((s) => `<p>"${esc(s)}"</p>`).join('')}</div>` : ''}
    </div>`;
}

function wireDetail(root, refresh) {
  root.addEventListener('click', async (e) => {
    const sayBtn = e.target.closest('[data-say]');
    if (sayBtn) return say(sayBtn.dataset.say);
    const v = e.target.closest('[data-vote]');
    if (!v) return;
    try { await api(`/api/clusters/${v.dataset.id}/confirm`, { phone: state.phone, fixed: v.dataset.vote === '1' }); } catch { /* toast already shown */ }
    refresh();
  });
}

async function openMine() {
  if (!state.phone) return openSheet(t('mine'), `<p>${t('noMine')}</p>`);
  let data;
  try { data = await api('/api/my?phone=' + state.phone); } catch { return; }
  openSheet(t('mine'), `<div class="list" id="mineList">${data.clusters.length ? data.clusters.map((c) => clusterDetail(c, true)).join('') : `<p>${t('noMine')}</p>`}</div>`);
  wireDetail($('#mineList'), openMine);
  const waiting = data.clusters.find((c) => c.status === 'work_done' && c.myVote == null);
  if (waiting) say(t('fixedQ', { village: ui() === 'hi' ? waiting.villageHi : waiting.village, cat: dept(waiting.category) }));
}

// ---------- public map ----------
let map = null;
async function viewMap() {
  $('#main').innerHTML = `<section class="page"><h1>${t('mapTitle')}</h1><p>${t('mapLead')}</p>
    <div class="chips" id="chips"></div><div class="mapgrid"><div id="map"></div><div class="list" id="clusters"></div></div></section>`;
  let data;
  try { data = await api('/api/clusters'); } catch { return; }
  const group = (c) => (c.status === 'work_done' ? 'acknowledged' : c.status);
  const draw = () => {
    const shown = data.clusters.filter((c) => state.filter === 'all' || group(c) === state.filter).sort((a, b) => b.count * (b.days + 1) - a.count * (a.days + 1));
    $('#chips').innerHTML = ['all', 'ignored', 'open', 'acknowledged', 'resolved'].map((s) =>
      `<button class="chip" data-f="${s}" aria-pressed="${state.filter === s}">${s === 'all' ? '' : `<span class="badge s-${s}" style="padding:2px">${solid(s, 18)}</span>`}${s === 'all' ? t('all') : t(statusKey(s))} <b>${s === 'all' ? data.clusters.length : data.clusters.filter((c) => group(c) === s).length}</b></button>`).join('');
    $('#clusters').innerHTML = shown.map((c) => `<button class="card item" data-c="${c.id}">
        <div class="row"><div class="caticon">${icon(c.category, 28)}</div><div class="grow"><h3>${esc(titleOf(c))}</h3><p class="small">${t('block')} ${esc(c.block)}</p></div></div>
        <div class="facts"><span><b>${c.count}</b>${t('nVoices')}</span><span><b>${c.days}</b>${t('nDays')}</span>${badge(c.status)}</div></button>`).join('');
    if (map) { try { map.remove(); } catch { /* old map already gone */ } map = null; }
    map = L.map('map', { zoomControl: true, attributionControl: true }).setView([27.4, 80.76], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 16, attribution: '&copy; OpenStreetMap' }).addTo(map);
    for (const c of shown) {
      const size = Math.round(Math.min(58, 26 + Math.sqrt(c.count) * 4));
      const colour = getComputedStyle(document.documentElement).getPropertyValue({ ignored: '--ignored', open: '--open', acknowledged: '--ack', work_done: '--ack', resolved: '--done' }[c.status]);
      const html = `<div class="pin" style="width:${size}px;height:${size}px;background:${colour}">${c.count}<span class="mark" style="color:${colour}">${solid(c.status, 18)}</span></div>`;
      L.marker([c.lat, c.lng], { icon: L.divIcon({ html, className: '', iconSize: [size, size] }), title: titleOf(c), keyboard: true })
        .addTo(map).on('click', () => openCluster(c));
    }
  };
  draw();
  $('#chips').onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) { state.filter = b.dataset.f; draw(); } };
  $('#clusters').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) openCluster(data.clusters.find((c) => c.id === Number(b.dataset.c))); };
}

function openCluster(c) {
  openSheet(titleOf(c), `<div id="detail">${clusterDetail(c, false)}</div>`);
  wireDetail($('#detail'), () => {});
}

// ---------- leaders and record integrity ----------
async function viewLeaders() {
  $('#main').innerHTML = `<section class="page"><h1>${t('leadersTitle')}</h1><p>${t('leadersLead')}</p><div class="leaders" id="cards"></div>
    <p class="small">${t('method')}</p>
    <div class="card verify"><div class="row">${icon('shield', 28)}<h2>${t('verifyTitle')}</h2></div><p class="small">${t('verifyLead')}</p>
      <button class="btn solid" id="verify">${t('verifyBtn')}</button><div id="verdict" aria-live="polite"></div></div>
    <div class="actions"><a class="btn slim" href="#/office">${t('office')}</a><a class="btn slim" href="#/demo">${t('demo')}</a></div>
    <p class="small">${state.meta.ai.enabled ? t('aiOn') : t('aiOff')}</p></section>`;
  $('#verify').onclick = verify;
  let data;
  try { data = await api('/api/scorecard'); } catch { return; }
  $('#cards').innerHTML = data.cards.map((l) => {
    const ackOnly = Math.max(0, l.acknowledged - l.resolved);
    const open = Math.max(0, l.raised - l.resolved - ackOnly - l.ignored);
    const seg = (n, cls) => (n ? `<i class="${cls}" style="flex:${n}"></i>` : '');
    return `<div class="card leader">
      <div class="row"><div class="grade" aria-label="Grade ${l.grade}">${l.grade}</div><div class="grow"><h2>${esc(ui() === 'hi' ? l.hi : l.name)}</h2><p class="small">${esc(l.role)}, ${esc(l.seat)} | ${esc(l.party)}</p></div></div>
      <div class="bar" role="img" aria-label="${t('fixedOf', { a: l.raised, b: l.resolved })}">${seg(l.resolved, 'b-resolved')}${seg(ackOnly, 'b-ack')}${seg(open, 'b-open')}${seg(l.ignored, 'b-ignored')}</div>
      <div class="facts"><span><b>${t('fixedOf', { a: l.raised, b: l.resolved })}</b></span></div>
      <div class="facts small"><span>${badge('ignored')} ${l.ignored}</span><span>${t('citizensN', { n: l.citizens })}</span><span>${l.avgResponseDays == null ? t('noReply') : t('avgDays', { n: l.avgResponseDays })}</span>${l.falseClosures ? `<span>${t('falseN', { n: l.falseClosures })}</span>` : ''}</div>
    </div>`;
  }).join('');
}

async function verify() {
  let r;
  try { r = await api('/api/integrity'); } catch { return; }
  const msg = r.ok ? t('verifyOk', { n: r.count }) : t('verifyBad', { n: r.brokenAt });
  $('#verdict').innerHTML = `<div class="result ${r.ok ? 'ok' : 'bad'}">${solid(r.ok ? 'resolved' : 'ignored', 30)}<span>${msg}</span></div>${r.ok ? `<p class="hash">SHA-256: ${esc(r.head)}…</p>` : ''}`;
  say(msg);
}

// ---------- leader and officer panel ----------
async function viewOffice() {
  const mlas = state.meta.leaders.filter((l) => l.role === 'MLA');
  const chosen = localStorage.getItem('sa.mla') || mlas[0].id;
  $('#main').innerHTML = `<section class="page"><h1>${t('officeTitle')}</h1><p>${t('officeLead')}</p>
    <select class="field" id="who" style="max-width:420px">${mlas.map((l) => `<option value="${l.id}" ${l.id === chosen ? 'selected' : ''}>${esc(l.name)} (MLA, ${esc(l.seat)})</option>`).join('')}</select>
    <div class="list" id="work"></div></section>`;
  $('#who').onchange = (e) => { localStorage.setItem('sa.mla', e.target.value); viewOffice(); };
  let data;
  try { data = await api('/api/clusters'); } catch { return; }
  const list = data.clusters.filter((c) => c.mlaId === chosen && c.status !== 'resolved').sort((a, b) => b.count * (b.days + 1) - a.count * (a.days + 1));
  $('#work').innerHTML = list.map((c) => `<div class="card item" data-id="${c.id}">
      <div class="row"><div class="caticon">${icon(c.category, 28)}</div><div class="grow"><h3>${esc(titleOf(c))}</h3><p class="small">${esc(c.officer)}</p></div>${badge(c.status)}</div>
      <div class="facts"><span><b>${c.count}</b>${t('nVoices')}</span><span><b>${c.days}</b>${t('nDays')}</span></div>
      ${c.samples[0] ? `<p class="small">"${esc(c.samples[0])}"</p>` : ''}
      ${c.reply ? `<div class="reply"><p class="grow">${esc(c.reply.text)}</p></div>` : ''}
      ${c.status === 'work_done' ? `<p class="small">${t('waiting')} (${c.votes.yes} ${t('fixedYes')}, ${c.votes.no} ${t('fixedNo')})</p>` : `<div class="actions">
        ${c.acknowledged ? '' : `<button class="btn slim" data-act="ack">${icon('check', 20)}${t('ack')}</button>`}
        <button class="btn slim" data-act="reply">${icon('mic', 20)}${t('replyVoice')}</button>
        <button class="btn slim solid" data-act="workdone">${t('workDone')}</button></div>`}
      <div class="replybox"></div></div>`).join('');
  $('#work').onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const cardEl = b.closest('[data-id]');
    const id = cardEl.dataset.id;
    try {
      if (b.dataset.act === 'reply') {
        const r = await listen();
        const box = $('.replybox', cardEl);
        box.innerHTML = `<div style="display:grid;gap:8px;margin-top:8px"><textarea class="field" rows="2" placeholder="${t('replyPh')}">${esc(r.text || '')}</textarea><button class="btn slim solid">${t('send')}</button></div>`;
        $('button', box).onclick = async () => {
          const text = $('textarea', box).value.trim();
          if (!text) return;
          try { await api(`/api/clusters/${id}/reply`, { text, lang: state.lang }); toast(t('replySent')); } catch { /* toast shown */ }
          viewOffice();
        };
        return;
      }
      await api(`/api/clusters/${id}/${b.dataset.act}`, {});
    } catch { /* toast already shown */ }
    viewOffice();
  };
}

// ---------- demo panel ----------
const DEMO_VOICES = [
  { phone: '9000000001', lang: 'हिंदी', text: 'रामपुर मिश्रिख में बीस दिन से ट्रांसफार्मर जला हुआ है, बच्चे पढ़ नहीं पा रहे' },
  { phone: '9000000002', lang: 'English', text: 'The transformer in Rampur, Mishrikh has been burnt for 20 days and we have no electricity' },
  { phone: '9000000003', lang: 'தமிழ்', text: 'Rampur Mishrikh கிராமத்தில் 20 நாட்களாக மின்சாரம் இல்லை, டிரான்ஸ்ஃபார்மர் எரிந்துவிட்டது' },
];

function viewDemo() {
  $('#main').innerHTML = `<section class="page"><h1>${t('demoTitle')}</h1><p>${t('demoLead')}</p>
    <div class="list" style="max-width:520px">
      <button class="btn solid" data-d="voices">${t('d1')}</button><button class="btn" data-d="advance">${t('d2')}</button>
      <button class="btn" data-d="neighbours">${t('d3')}</button><button class="btn" data-d="tamper">${t('d4')}</button><button class="btn no" data-d="reset">${t('d5')}</button>
    </div><div class="list" id="demoOut" aria-live="polite" style="max-width:520px"></div></section>`;
  $('#main').onclick = async (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const out = $('#demoOut');
    try {
      if (b.dataset.d === 'voices') {
        out.innerHTML = '';
        let last = null;
        for (const v of DEMO_VOICES) {
          const ex = await api('/api/extract', { transcript: v.text });
          if (!ex.category || !ex.villageId) continue;
          try { last = (await api('/api/complaints', { phone: v.phone, transcript: ex.transcript, category: ex.category, villageId: ex.villageId, days: ex.days, urgency: ex.urgency })).cluster; } catch { continue; }
          out.insertAdjacentHTML('beforeend', `<div class="card enter"><p class="small">${esc(v.lang)}</p><p>"${esc(v.text)}"</p><div class="facts"><span><b>${last.count}</b>${t('nVoices')}</span></div></div>`);
          await new Promise((r) => setTimeout(r, 700));
        }
        if (last) toast(t('dMerged', { n: last.count }));
        return;
      }
      if (b.dataset.d === 'advance') await api('/api/demo/advance', { days: 15 });
      if (b.dataset.d === 'tamper') await api('/api/demo/tamper', {});
      if (b.dataset.d === 'reset') await api('/api/demo/reset', {});
      if (b.dataset.d === 'neighbours') {
        const waiting = (await api('/api/clusters')).clusters.find((c) => c.status === 'work_done');
        if (!waiting) return toast(t('e_not_waiting'));
        await api('/api/demo/neighbours', { clusterId: waiting.id, fixed: false });
      }
      toast(t('dDone'));
    } catch { /* toast already shown */ }
  };
}

// ---------- routing ----------
const ROUTES = { bolo: viewBolo, map: viewMap, leaders: viewLeaders, office: viewOffice, demo: viewDemo };
function render() {
  const route = (location.hash.replace('#/', '') || 'bolo').split('?')[0];
  if (rec) try { rec.abort(); } catch { /* nothing to stop */ }
  if (window.speechSynthesis) speechSynthesis.cancel();
  pending = null;
  busy = false;
  $('#main').onclick = null;
  $('#sheet').hidden = true;
  document.documentElement.lang = ui();
  $('#brandName').textContent = t('brand');
  $('#nav').innerHTML = [['bolo', 'mic', 'navBolo'], ['map', 'map', 'navMap'], ['leaders', 'people', 'navLeaders']].map(([r, i, k]) =>
    `<a href="#/${r}" ${route === r ? 'aria-current="page"' : ''}><span class="pill">${icon(i, 26)}</span>${t(k)}</a>`).join('');
  (ROUTES[route] || viewBolo)();
}

async function boot() {
  $('#lang').value = state.lang;
  $('#lang').onchange = (e) => { state.lang = e.target.value; localStorage.setItem('sa.lang', state.lang); render(); };
  try {
    state.meta = await api('/api/meta');
  } catch {
    $('#main').innerHTML = `<section class="page"><h1>${t('err')}</h1></section>`;
    return;
  }
  window.addEventListener('hashchange', render);
  render();
}
boot();
