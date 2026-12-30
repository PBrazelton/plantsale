import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stagingSql} from '../scripts/staging-sql.mjs';

test('the staging database file matches the current migrations and catalog', () => {
  assert.equal(fs.readFileSync('drafts/staging-setup.sql', 'utf8'), stagingSql,
    'Run node scripts/staging-sql.mjs');
});

test('staging deploys to its own Worker with live payments off', () => {
  const config = JSON.parse(fs.readFileSync('wrangler.jsonc', 'utf8'));
  assert.equal(config.name, 'plantsale');
  assert.equal(config.env.staging.name, 'plantsale-staging');
  assert.equal(config.env.staging.vars.ALLOW_LIVE, 'false');
  assert.equal(config.env.staging.vars.ALLOW_LIVE_REFUNDS, 'false');
});
