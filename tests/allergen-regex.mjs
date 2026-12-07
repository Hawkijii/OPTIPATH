const escapeRegex = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsTerm = (text, term) =>
  new RegExp(`(^|[^a-z])${escapeRegex(term)}(s|es)?([^a-z]|$)`, 'i').test(text);

const tests = [
  ['CRAFTED FROM CULTURED MILK, ENZYMES, SALT.', 'milk',    'MATCH'],
  ['PEANUT OIL, SALT',                           'peanut',  'MATCH'],
  ['CONTAINS: SHRIMP, WATER',                    'shrimp',  'MATCH'],
  ['WHEAT FLOUR, SUGAR',                          'wheat',   'MATCH'],
  ['SOY LECITHIN',                                'soy',     'MATCH'],
  ['EGG WHITES',                                  'egg',     'MATCH'],
  ['ALMOND FLOUR',                                'almond',  'MATCH'],
  ['CONTAINS MILK AND WHEAT',                     'milk',    'MATCH'],
  ['CHICKEN BREAST, WATER, SALT',                 'milk',    'MISS '],
  ['PEANUT BUTTER COOKIES',                       'peanut',  'MATCH'],
  ['GROUNDNUT OIL',                               'groundnut','MATCH'],
];

let passed = 0;
tests.forEach(([text, term, expected]) => {
  const got = containsTerm(text, term) ? 'MATCH' : 'MISS ';
  const ok  = got === expected;
  if (ok) passed++;
  console.log(ok ? '✓' : '✗', got, term.padEnd(12), '->', text.slice(0, 45));
});
console.log(`\n${passed}/${tests.length} passed`);
