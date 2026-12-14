import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { catalog } from '../scripts/unity-draft.mjs';
import { reviewed } from '../scripts/lib/unity-2027.mjs';

test('catalog supplement preserves every size and pins a CC0 image for each held row', () => {
  const photos = JSON.parse(fs.readFileSync('drafts/unity-2027-photos.json','utf8'));
  const added = catalog.filter(r => reviewed.has(r.sort_order));
  assert.equal(added.length, 48);
  assert.equal(new Set(added.map(r => r.photo)).size, 44);
  assert.equal(new Set(catalog.map(r => [r.botanical_name,r.category,r.is_jumbo].join('|'))).size,231);
  for (const row of added) {
    const image = photos[row.botanical_name];
    assert.equal(image.license, 'CC0');
    assert.equal(row.photo, image.path);
    assert.match(image.photo, /^https:\/\/www\.inaturalist\.org\/photos\/\d+$/);
    assert.match(image.observation, /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/);
    assert.equal(fs.readFileSync('public'+row.photo).readUInt16BE(0), 0xffd8);
  }
  assert.equal(added.filter(r => r.available).length, 17);
  assert.equal(added.filter(r => r.category === 'shrubs-trees' && !r.available).length,14);
  assert.ok(added.filter(r => !r.available).every(r => r.cents === null));
});
