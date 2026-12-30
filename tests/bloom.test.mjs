import test from 'node:test';
import assert from 'node:assert/strict';
import {expandBloom} from '../src/lib/helpers.js';

test('bloom codes read as the right months', () => {
  const expected = {AM:'Apr–May', AMJ:'Apr–Jun', JJ:'Jun–Jul', JA:'Jul–Aug', JJA:'Jun–Aug', JAS:'Jul–Sep', JJAS:'Jun–Sep',
    AS:'Aug–Sep', ASO:'Aug–Oct', MJJA:'May–Aug', MJAS:'May–Sep', AMJJAS:'Apr–Sep', 'Months:':'', '':''};
  for (const [code, text] of Object.entries(expected)) assert.equal(expandBloom(code), text, code);
  assert.equal(expandBloom(null), '');
});
