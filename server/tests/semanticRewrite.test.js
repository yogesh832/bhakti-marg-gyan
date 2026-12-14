const test = require('node:test');
const assert = require('node:assert/strict');
const { createQueryTranslator } = require('../services/queryTranslation');
test('mixed-script queries are rewritten instead of skipping translation', async () => {
  let input;
  const translate = createQueryTranslator(async q => { input = q; return 'मुझे चिंता हो रही है'; });
  assert.equal(await translate('mujhe anxiety हो रही है'), 'मुझे चिंता हो रही है');
  assert.equal(input, 'mujhe anxiety हो रही है');
});
test('semantic mode can understand informal Hindi and preserves the original input', async () => {
  const original = 'यार दिमाग का दही हो गया';
  let input;
  const translate = createQueryTranslator(async q => { input = q; return 'मन में चिंता और उलझन हो रही है'; }, { preserveDevanagari: false });
  assert.equal(await translate(original), 'मन में चिंता और उलझन हो रही है');
  assert.equal(input, original);
});
