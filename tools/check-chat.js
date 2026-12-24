// Checks which topic the FAQ assistant picks for real questions.  Run:  node tools/check-chat.js
const answer = require('../chat.js');
const cases = {
  'How much does a PE stamp cost?': 'price', 'What are your fees for fire alarm review?': 'price', 'How is pricing worked out?': 'price', 'Do you offer fixed-fee quotes?': 'price',
  'Can I send DWG files?': 'files', 'What files do you accept?': 'files', 'Do you accept Revit?': 'files', 'Can I upload drawings?': 'files',
  'Do you work in another state?': 'area', 'Where do you work?': 'area', 'Do you serve Tampa?': 'area', 'Are projects outside Florida ok?': 'area', 'Do you work in Springfield?': 'area',
  'How fast can you seal fire alarm plans?': 'speed', 'How fast can you seal drawings?': 'speed', 'Is there a 24 hour rush?': 'speed',
  'What is included in the review?': 'included', 'What if the AHJ rejects my drawings?': 'ahj', 'Who do you work with?': 'who', 'What is your registry number?': 'license',
  'Who can stamp sprinkler drawings?': 'stamp', 'What services do you offer?': 'services', 'How do I talk to a person?': 'contact', 'How do I start?': 'need', 'What codes do you design to?': 'codes', 'Is my data private?': 'private',
  'Do I need sprinklers in a 5000 sf restaurant?': 'code', 'How many smoke detectors do I need?': 'code', 'Is a fire alarm required in my building?': 'code', 'What does NFPA 13 say about spacing?': 'code',
  'What is the weather today?': 'none', 'asdf': 'none', '': 'none', 'How much does a PE seal cost?': 'price'
};
let bad = 0;
for (const [q, want] of Object.entries(cases)) { const got = answer(q).id; if (got !== want) { bad++; console.log('FAIL', JSON.stringify(q), 'wanted', want, 'got', got); } }
const all = require('fs').readFileSync(__dirname + '/../chat.js', 'utf8'); if (/\$\s?\d/.test(all)) { bad++; console.log('FAIL a dollar amount is in chat.js'); }
console.log(Object.keys(cases).length - bad, 'of', Object.keys(cases).length, 'questions passed'); process.exit(bad ? 1 : 0);
