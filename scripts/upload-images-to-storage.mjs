// One-shot: uploads plant-images/*.jpeg to Supabase Storage and rewrites
// plants.image_url to the public URL. Idempotent — safe to re-run.
//
// Usage: node scripts/upload-images-to-storage.mjs

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUCKET = 'plant-images';
const IMAGE_EXT = new Set(['.jpeg', '.jpg', '.png', '.webp']);

const __dirname = dirname(fileURLToPath(import.meta.url));
const imagesDir = resolve(__dirname, '..', 'plant-images');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}
const supabase = createClient(url, key);

function contentTypeFor(filename) {
  const ext = extname(filename).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

async function ensureBucket() {
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) throw error;
  if (buckets.some((b) => b.name === BUCKET)) {
    console.log(`Bucket "${BUCKET}" exists.`);
    return;
  }
  const { error: createErr } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: '10MB',
  });
  if (createErr) throw createErr;
  console.log(`Created bucket "${BUCKET}" (public).`);
}

async function uploadAll() {
  const entries = await readdir(imagesDir);
  const files = entries.filter((f) => IMAGE_EXT.has(extname(f).toLowerCase()));
  console.log(`Found ${files.length} images to upload.`);

  let ok = 0;
  let failed = 0;

  for (const filename of files) {
    const buffer = await readFile(resolve(imagesDir, filename));
    const { error } = await supabase.storage.from(BUCKET).upload(filename, buffer, {
      contentType: contentTypeFor(filename),
      upsert: true,
    });
    if (error) {
      console.error(`  upload failed: ${filename} — ${error.message}`);
      failed++;
    } else {
      ok++;
      if (ok % 25 === 0) console.log(`  ${ok}/${files.length} uploaded...`);
    }
  }

  console.log(`\nUpload summary: ${ok} ok, ${failed} failed.`);
  return files;
}

async function updateRows(files) {
  console.log('\nUpdating plants.image_url...');
  let updated = 0;
  let noMatch = 0;
  let errored = 0;

  for (const filename of files) {
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(filename);
    const publicUrl = pub.publicUrl;

    const { data, error } = await supabase
      .from('plants')
      .update({ image_url: publicUrl })
      .eq('image_filename', filename)
      .select('id');

    if (error) {
      console.error(`  update failed: ${filename} — ${error.message}`);
      errored++;
    } else if (!data || data.length === 0) {
      noMatch++;
    } else {
      updated += data.length;
    }
  }

  console.log(`Update summary: ${updated} rows updated, ${noMatch} images had no matching plant row, ${errored} errored.`);
}

await ensureBucket();
const files = await uploadAll();
await updateRows(files);
console.log('\nDone.');
