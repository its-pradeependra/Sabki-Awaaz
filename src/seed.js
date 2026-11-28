// Demo data for one district (Sitapur, Uttar Pradesh).
// Village coordinates are approximate and every leader and officer is fictional.

const DEPARTMENTS = {
  electricity: { en: 'Electricity', hi: 'बिजली', icon: '⚡', officer: 'JE Electricity' },
  water: { en: 'Water', hi: 'पानी', icon: '💧', officer: 'JE Jal Nigam' },
  roads: { en: 'Roads', hi: 'सड़क', icon: '🛣️', officer: 'AE Public Works' },
  health: { en: 'Health', hi: 'अस्पताल', icon: '🏥', officer: 'Medical Officer In-charge' },
  education: { en: 'Education', hi: 'स्कूल', icon: '🏫', officer: 'Block Education Officer' },
};

const LEADERS = [
  { id: 'mla1', role: 'MLA', seat: 'Misrikh', name: 'Sunita Verma', hi: 'सुनीता वर्मा', party: 'Party A' },
  { id: 'mla2', role: 'MLA', seat: 'Biswan', name: 'Rajendra Tiwari', hi: 'राजेंद्र तिवारी', party: 'Party B' },
  { id: 'mla3', role: 'MLA', seat: 'Sidhauli', name: 'Imran Qureshi', hi: 'इमरान कुरैशी', party: 'Party A' },
  { id: 'mp1', role: 'MP', seat: 'Sitapur', name: 'Anil Kumar Singh', hi: 'अनिल कुमार सिंह', party: 'Party C' },
];

const VILLAGES = [
  { id: 'v1', name: 'Rampur', hi: 'रामपुर', block: 'Mishrikh', blockHi: 'मिश्रिख', mla: 'mla1', lat: 27.437, lng: 80.512 },
  { id: 'v2', name: 'Aurangabad', hi: 'औरंगाबाद', block: 'Mishrikh', blockHi: 'मिश्रिख', mla: 'mla1', lat: 27.398, lng: 80.561 },
  { id: 'v3', name: 'Neemsar', hi: 'नीमसार', block: 'Mishrikh', blockHi: 'मिश्रिख', mla: 'mla1', lat: 27.349, lng: 80.486 },
  { id: 'v4', name: 'Qutubnagar', hi: 'कुतुबनगर', block: 'Mishrikh', blockHi: 'मिश्रिख', mla: 'mla1', lat: 27.471, lng: 80.447 },
  { id: 'v5', name: 'Rampur', hi: 'रामपुर', block: 'Biswan', blockHi: 'बिसवां', mla: 'mla2', lat: 27.512, lng: 80.972 },
  { id: 'v6', name: 'Jahangirabad', hi: 'जहांगीराबाद', block: 'Biswan', blockHi: 'बिसवां', mla: 'mla2', lat: 27.458, lng: 81.041 },
  { id: 'v7', name: 'Manpur', hi: 'मानपुर', block: 'Biswan', blockHi: 'बिसवां', mla: 'mla2', lat: 27.541, lng: 81.063 },
  { id: 'v8', name: 'Sanda', hi: 'सांडा', block: 'Biswan', blockHi: 'बिसवां', mla: 'mla2', lat: 27.561, lng: 80.918 },
  { id: 'v9', name: 'Kamlapur', hi: 'कमलापुर', block: 'Sidhauli', blockHi: 'सिधौली', mla: 'mla3', lat: 27.331, lng: 80.781 },
  { id: 'v10', name: 'Ataria', hi: 'अटरिया', block: 'Sidhauli', blockHi: 'सिधौली', mla: 'mla3', lat: 27.214, lng: 80.842 },
  { id: 'v11', name: 'Kasmanda', hi: 'कसमंडा', block: 'Sidhauli', blockHi: 'सिधौली', mla: 'mla3', lat: 27.302, lng: 80.889 },
  { id: 'v12', name: 'Bhandia', hi: 'भंडिया', block: 'Sidhauli', blockHi: 'सिधौली', mla: 'mla3', lat: 27.258, lng: 80.765 },
];

// Each entry becomes one cluster ("goonj") with that many citizen voices.
const SEED_CLUSTERS = [
  { v: 'v1', cat: 'electricity', age: 20, n: 47, status: 'open', say: 'रामपुर में बीस दिन से ट्रांसफार्मर जला हुआ है, बच्चे पढ़ नहीं पा रहे' },
  { v: 'v3', cat: 'water', age: 9, n: 23, status: 'open', say: 'नीमसार में हैंडपंप खराब है, पानी दूर से लाना पड़ता है' },
  { v: 'v2', cat: 'roads', age: 31, n: 64, status: 'open', say: 'औरंगाबाद की सड़क में गड्ढे ही गड्ढे हैं, एंबुलेंस भी नहीं आ पाती' },
  { v: 'v4', cat: 'health', age: 5, n: 12, status: 'acknowledged', ackAfter: 2, say: 'कुतुबनगर के अस्पताल में डॉक्टर नहीं आते' },
  { v: 'v5', cat: 'water', age: 12, n: 18, status: 'open', say: 'Rampur Biswan mein paani ki tanki teen hafte se band hai' },
  { v: 'v6', cat: 'education', age: 40, n: 35, status: 'resolved', ackAfter: 6, say: 'जहांगीराबाद के स्कूल में टीचर नहीं हैं' },
  { v: 'v7', cat: 'roads', age: 18, n: 29, status: 'acknowledged', ackAfter: 11, say: 'Manpur ka pul toota hua hai, rasta band hai' },
  { v: 'v8', cat: 'electricity', age: 3, n: 8, status: 'open', say: 'सांडा में बिजली का तार टूटा पड़ा है' },
  { v: 'v9', cat: 'health', age: 25, n: 51, status: 'open', say: 'कमलापुर अस्पताल में दवाई नहीं मिलती' },
  { v: 'v10', cat: 'water', age: 14, n: 16, status: 'resolved', ackAfter: 3, say: 'Ataria mein nal se ganda paani aa raha hai' },
  { v: 'v11', cat: 'roads', age: 7, n: 9, status: 'open', say: 'The road to Kasmanda is full of potholes' },
  { v: 'v12', cat: 'education', age: 22, n: 27, status: 'acknowledged', ackAfter: 16, say: 'भंडिया के स्कूल की छत टपक रही है' },
];

module.exports = { DEPARTMENTS, LEADERS, VILLAGES, SEED_CLUSTERS };
