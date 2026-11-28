// Built-in complaint parser. It needs no API key, so the voice flow works out of the box.
// It reads a spoken transcript (Hindi, Hinglish, English and a few Tamil, Bengali and
// Marathi words) and pulls out the department, the village, how long the problem has
// lasted and how urgent it is, with a confidence value for the uncertain fields.

const { VILLAGES } = require('./seed');

const KEYWORDS = {
  electricity: ['bijli', 'bijlee', 'light', 'current', 'transformer', 'transfarmer', 'khamba', 'taar', 'power', 'electricity',
    'बिजली', 'लाइट', 'करंट', 'ट्रांसफार्मर', 'ट्रांसफॉर्मर', 'खंभा', 'तार', 'மின்சார', 'டிரான்ஸ்', 'কারেন্ট', 'বিদ্যুৎ', 'वीज'],
  water: ['paani', 'pani', 'nal', 'hand pump', 'handpump', 'tanki', 'water', 'pipeline',
    'पानी', 'नल', 'हैंडपंप', 'हैंड पंप', 'टंकी', 'தண்ணீர்', 'জল', 'পানি', 'पाणी'],
  roads: ['sadak', 'road', 'gaddha', 'gadda', 'gaddhe', 'pul', 'rasta', 'pothole', 'potholes',
    'सड़क', 'रोड', 'गड्ढा', 'गड्ढे', 'पुल', 'रास्ता', 'சாலை', 'রাস্তা', 'रस्ता'],
  health: ['aspatal', 'hospital', 'doctor', 'dawai', 'davai', 'nurse', 'ambulance',
    'अस्पताल', 'हॉस्पिटल', 'डॉक्टर', 'दवाई', 'एंबुलेंस', 'மருத்துவமனை', 'হাসপাতাল', 'दवाखाना'],
  education: ['school', 'teacher', 'master', 'vidyalaya',
    'स्कूल', 'विद्यालय', 'टीचर', 'मास्टर', 'शिक्षक', 'பள்ளி', 'স্কুল', 'शाळा'],
};

const NUMBERS = {
  ek: 1, one: 1, 'एक': 1, do: 2, two: 2, 'दो': 2, teen: 3, three: 3, 'तीन': 3, char: 4, chaar: 4, four: 4, 'चार': 4,
  panch: 5, paanch: 5, five: 5, 'पांच': 5, 'पाँच': 5, chhe: 6, che: 6, six: 6, 'छह': 6, saat: 7, seven: 7, 'सात': 7,
  aath: 8, eight: 8, 'आठ': 8, nau: 9, nine: 9, 'नौ': 9, das: 10, ten: 10, 'दस': 10, pandrah: 15, fifteen: 15, 'पंद्रह': 15,
  bees: 20, twenty: 20, 'बीस': 20, pachees: 25, 'पच्चीस': 25, tees: 30, thirty: 30, 'तीस': 30,
};

const UNITS = {
  din: 1, day: 1, days: 1, 'दिन': 1, 'दिनों': 1, hafte: 7, hafta: 7, week: 7, weeks: 7, 'हफ्ते': 7, 'हफ्ता': 7, 'हफ़्ते': 7,
  'நாட்களாக': 1, 'நாட்கள்': 1, 'நாள்': 1, 'দিন': 1, 'दिवस': 1,
  mahine: 30, mahina: 30, month: 30, months: 30, 'महीने': 30, 'महीना': 30,
};

const URGENT = ['bachche', 'bachhe', 'children', 'emergency', 'bimar', 'beemar', 'ambulance', 'doctor',
  'बच्चे', 'बीमार', 'एंबुलेंस', 'डॉक्टर', 'मरीज'];

const ABUSE = ['chor', 'kutta', 'kamina', 'harami', 'saala', 'चोर', 'कुत्ता', 'कमीना', 'हरामी', 'साला'];

const isLatin = (s) => /^[\x00-\x7f]+$/.test(s);

function tokenize(text) {
  return String(text || '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
}

// A keyword matches as a whole word when it is in Latin script, and as a
// substring otherwise, because Indian scripts attach endings to the word.
function hasWord(text, tokens, kw) {
  if (kw.includes(' ') || !isLatin(kw)) return text.includes(kw);
  return tokens.includes(kw);
}

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

function similarity(a, b) {
  if (a === b) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

function findCategories(text, tokens) {
  const hits = [];
  for (const [cat, words] of Object.entries(KEYWORDS)) {
    const score = words.filter((w) => hasWord(text, tokens, w)).length;
    if (score) hits.push({ cat, score });
  }
  return hits.sort((a, b) => b.score - a.score).map((h) => h.cat);
}

// Returns every village whose name sounds like a word in the transcript.
// Accents and spelling slips ("Raampur", "Rampurr") still match.
function findVillages(text, tokens, restrictIds) {
  const pool = restrictIds && restrictIds.length ? VILLAGES.filter((v) => restrictIds.includes(v.id)) : VILLAGES;
  const scored = [];
  for (const v of pool) {
    let best = 0;
    for (const name of [v.name.toLowerCase(), v.hi]) {
      for (const t of tokens) {
        if (t.length < 3) continue;
        best = Math.max(best, similarity(t, name));
      }
    }
    if (best >= 0.78) scored.push({ v, best });
  }
  if (!scored.length) {
    // A follow-up answer may name only the block: "Mishrikh wala".
    if (restrictIds && restrictIds.length) {
      const byBlock = pool.filter((v) => tokens.some((t) => similarity(t, v.block.toLowerCase()) >= 0.78 || similarity(t, v.blockHi) >= 0.78));
      if (byBlock.length === 1) return { matches: byBlock, confidence: 0.85 };
    }
    return { matches: [], confidence: 0 };
  }
  const top = Math.max(...scored.map((s) => s.best));
  let matches = scored.filter((s) => s.best >= top - 0.02).map((s) => s.v);
  if (matches.length > 1) {
    const withBlock = matches.filter((v) => tokens.some((t) => similarity(t, v.block.toLowerCase()) >= 0.78 || similarity(t, v.blockHi) >= 0.78));
    if (withBlock.length === 1) matches = withBlock;
  }
  return { matches, confidence: matches.length === 1 ? top : 0.5 };
}

function findDays(tokens) {
  for (let i = 1; i < tokens.length; i++) {
    const unit = UNITS[tokens[i]];
    if (!unit) continue;
    const prev = tokens[i - 1];
    const n = /^\d+$/.test(prev) ? parseInt(prev, 10) : NUMBERS[prev];
    if (n) return Math.min(n * unit, 3650);
  }
  return null;
}

function extract(transcript, restrictVillageIds) {
  const text = String(transcript || '').toLowerCase().trim();
  const tokens = tokenize(text);
  const categories = findCategories(text, tokens);
  const village = findVillages(text, tokens, restrictVillageIds);
  const days = findDays(tokens);
  const urgentWord = URGENT.some((w) => hasWord(text, tokens, w));
  const urgency = urgentWord || (days && days >= 15) ? 'high' : days && days >= 5 ? 'medium' : 'low';
  return {
    transcript: String(transcript || '').trim(),
    tooShort: tokens.length < 2,
    abusive: ABUSE.some((w) => hasWord(text, tokens, w)),
    categories,
    category: categories.length === 1 ? categories[0] : null,
    categoryConfidence: categories.length === 1 ? 0.9 : categories.length ? 0.5 : 0,
    villageId: village.matches.length === 1 ? village.matches[0].id : null,
    villageCandidates: village.matches.map((v) => v.id),
    villageConfidence: Number(village.confidence.toFixed(2)),
    days,
    urgency,
    engine: 'built-in parser',
  };
}

module.exports = { extract, tokenize, similarity };
