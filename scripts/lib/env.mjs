// Environment loading for the v3 scripts.
//
// The repo has two env files with the SAME variable names pointing at
// DIFFERENT stacks:
//   .env        → the hosted (prod) Supabase project
//   .env.local  → the local `supabase start` stack
//
// `import 'dotenv/config'` loads .env — i.e. PROD. Every v3 script that
// writes data must therefore load .env.local explicitly and refuse
// non-local write targets unless --allow-remote is passed.

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const projectRoot = resolve(__dirname, '..', '..');

function parseEnvFile(filename) {
  const path = resolve(projectRoot, filename);
  if (!existsSync(path)) return null;
  return dotenv.parse(readFileSync(path, 'utf8'));
}

function isLocalUrl(url) {
  // Exact hostname match — a substring test would pass e.g.
  // "localhost.evil.example.com".
  try {
    const host = new URL(url).hostname;
    return host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1';
  } catch {
    return false;
  }
}

/**
 * Service-role client for the WRITE target (the local stack).
 * Refuses to build a client for a remote URL unless allowRemote is set.
 */
export function createTargetClient({ allowRemote = false } = {}) {
  const env = parseEnvFile('.env.local');
  const url = env?.SUPABASE_URL || env?.VITE_SUPABASE_URL;
  const key = env?.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local');
  }
  if (!isLocalUrl(url) && !allowRemote) {
    throw new Error(
      `Write target ${url} is not a local Supabase stack. ` +
      'Pass --allow-remote if you really mean to write to a remote project.'
    );
  }
  return { client: createClient(url, key), url, isLocal: isLocalUrl(url) };
}

/**
 * Service-role client for READ-ONLY access to the prod project (.env).
 * Callers must never write through this client.
 */
export function createProdSourceClient() {
  const env = parseEnvFile('.env');
  const url = env?.SUPABASE_URL || env?.VITE_SUPABASE_URL;
  const key = env?.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env');
  }
  if (isLocalUrl(url)) {
    console.warn('Note: .env points at a local stack; --from-prod is reading local data.');
  }
  return { client: createClient(url, key), url };
}

/**
 * Anon-key client for the write target — used for storefront smoke tests
 * (proves the public read path works through RLS, not just service role).
 */
export function createTargetAnonClient() {
  const env = parseEnvFile('.env.local');
  const url = env?.VITE_SUPABASE_URL || env?.SUPABASE_URL;
  const key = env?.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in .env.local');
  }
  return { client: createClient(url, key), url };
}

/** Local Postgres connection string for the `pg` client (transactions). */
export function localDbUrl() {
  return 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
}
