// Quick checks for the complaint parser. Run with: npm test
const assert = require('assert');
const { extract } = require('../src/extract');

let r = extract('रामपुर में बीस दिन से ट्रांसफार्मर जला हुआ है, बच्चे पढ़ नहीं पा रहे');
assert.strictEqual(r.category, 'electricity');
assert.deepStrictEqual(r.villageCandidates.sort(), ['v1', 'v5']);
assert.strictEqual(r.villageId, null, 'two Rampurs must stay ambiguous');
assert.strictEqual(r.days, 20);
assert.strictEqual(r.urgency, 'high');

r = extract('Rampur Mishrikh mein 20 din se transformer jala hua hai');
assert.strictEqual(r.villageId, 'v1');
assert.strictEqual(r.days, 20);

r = extract('Raampur Biswan me paani ki tanki teen hafte se band hai');
assert.strictEqual(r.villageId, 'v5');
assert.strictEqual(r.category, 'water');
assert.strictEqual(r.days, 21);

r = extract('The road to Kasmanda is full of potholes');
assert.strictEqual(r.category, 'roads');
assert.strictEqual(r.villageId, 'v11');

r = extract('मिश्रिख वाला', ['v1', 'v5']);
assert.strictEqual(r.villageId, 'v1', 'block name answers the follow-up question');

r = extract('hamare gaon mein bijli nahi hai aur sadak bhi tooti hai');
assert.deepStrictEqual(r.categories.sort(), ['electricity', 'roads']);
assert.strictEqual(r.category, null);
assert.strictEqual(r.villageId, null);

r = extract('ரம்பூர் கிராமத்தில் மின்சாரம் இல்லை');
assert.strictEqual(r.category, 'electricity');

assert.strictEqual(extract('haan').tooShort, true);
assert.strictEqual(extract('MLA chor hai').abusive, true);

console.log('All parser checks passed.');
