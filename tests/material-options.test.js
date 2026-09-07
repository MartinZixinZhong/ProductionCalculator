const assert = require('assert');
const core = require('../calculator-core.js');

const liquidSelections = [
  { productType: 'liquid', liquidType: 'reed', system: 'isoparaffin' },
  { productType: 'liquid', liquidType: 'reed', system: 'dpg' },
  { productType: 'liquid', liquidType: 'reed', system: 'acm' },
  { productType: 'liquid', liquidType: 'oil', system: 'isoparaffin' },
  { productType: 'liquid', liquidType: 'oil', system: 'dpg' },
  { productType: 'liquid', liquidType: 'oil', system: 'acm' },
];

for (const selection of liquidSelections) {
  const ingredients = core.getIngredients(selection);
  assert.ok(ingredients.includes('BHT'), `${selection.system} should include BHT`);
  assert.ok(ingredients.includes('分析纯乙醇'), `${selection.system} should include 分析纯乙醇`);
}

const isoparaffin = core.getIngredients({
  productType: 'liquid',
  liquidType: 'reed',
  system: 'isoparaffin',
});
assert.ok(!isoparaffin.includes('肉豆蔻'), '异构体系 should not include 肉豆蔻');

const acm = core.getIngredients({
  productType: 'liquid',
  liquidType: 'oil',
  system: 'acm',
});
assert.deepStrictEqual(acm, isoparaffin, 'ACM体系 should use the updated 异构体系 ingredient list');

assert.strictEqual(core.SYSTEM_LABELS.acm, 'ACM体系');

console.log('PASS material option updates');
