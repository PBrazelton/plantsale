#!/usr/bin/env node

/**
 * Unity Plant Sale — Square Catalog Image Extractor
 *
 * Usage:
 *   1. Set your Square access token below (or as env var SQUARE_ACCESS_TOKEN)
 *   2. Run: node extract-square-images.mjs
 *   3. Images download to ./plant-images/
 *
 * Get your token: Square Dashboard → Developer → Applications → Access Token
 * Required permission: ITEMS_READ
 */

import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

// ============================================
// SET YOUR ACCESS TOKEN HERE
// ============================================
const ACCESS_TOKEN = process.env.SQUARE_ACCESS_TOKEN || "YOUR_ACCESS_TOKEN_HERE";
// ============================================

const BASE_URL = "https://connect.squareup.com";
const API_VERSION = "2026-01-22";
const OUTPUT_DIR = "./plant-images";

async function fetchCatalog() {
  const items = [];
  const images = {};
  let cursor = null;

  console.log("Fetching catalog from Square...\n");

  do {
    const url = new URL(`${BASE_URL}/v2/catalog/list`);
    url.searchParams.set("types", "ITEM,IMAGE");
    if (cursor) url.searchParams.set("cursor", cursor);

    const res = await fetch(url.toString(), {
      headers: {
        "Square-Version": API_VERSION,
        Authorization: `Bearer ${ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      const err = await res.text();
      console.error(`Square API error (${res.status}):`, err);
      process.exit(1);
    }

    const data = await res.json();

    for (const obj of data.objects || []) {
      if (obj.type === "ITEM") {
        items.push({
          id: obj.id,
          name: obj.item_data?.name || "unknown",
          image_ids: obj.item_data?.image_ids || [],
        });
      } else if (obj.type === "IMAGE") {
        images[obj.id] = {
          url: obj.image_data?.url || null,
          name: obj.image_data?.name || "",
          caption: obj.image_data?.caption || "",
        };
      }
    }

    cursor = data.cursor || null;
    process.stdout.write(`  ...fetched ${items.length} items, ${Object.keys(images).length} images so far\r`);
  } while (cursor);

  console.log(`\nDone. Found ${items.length} items and ${Object.keys(images).length} images.\n`);
  return { items, images };
}

function sanitizeFilename(name) {
  return name
    .replace(/\s*\([^)]*\)\s*/g, "") // remove parenthetical (botanical name)
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, 80);
}

async function downloadImage(url, filepath) {
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`  Failed to download: ${url} (${res.status})`);
    return false;
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  writeFileSync(filepath, buffer);
  return true;
}

async function main() {
  if (ACCESS_TOKEN === "YOUR_ACCESS_TOKEN_HERE") {
    console.error("Error: Set your Square access token first.");
    console.error("Edit this file or set SQUARE_ACCESS_TOKEN env var.\n");
    console.error("To get a token:");
    console.error("  1. Go to https://developer.squareup.com/apps");
    console.error("  2. Create or select an application");
    console.error("  3. Copy the Production Access Token");
    process.exit(1);
  }

  const { items, images } = await fetchCatalog();

  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Build a manifest for later use (maps plant name → image filename)
  const manifest = [];
  let downloaded = 0;
  let skipped = 0;
  let noImage = 0;

  for (const item of items) {
    if (item.image_ids.length === 0) {
      noImage++;
      continue;
    }

    for (let i = 0; i < item.image_ids.length; i++) {
      const imgId = item.image_ids[i];
      const img = images[imgId];

      if (!img?.url) {
        console.warn(`  No URL for image ${imgId} on "${item.name}"`);
        skipped++;
        continue;
      }

      // Determine file extension from URL
      const urlPath = new URL(img.url).pathname;
      const ext = urlPath.match(/\.(jpg|jpeg|png|gif)$/i)?.[1] || "jpg";

      const suffix = item.image_ids.length > 1 ? `-${i + 1}` : "";
      const filename = `${sanitizeFilename(item.name)}${suffix}.${ext}`;
      const filepath = join(OUTPUT_DIR, filename);

      // Skip if already downloaded
      if (existsSync(filepath)) {
        manifest.push({
          item_name: item.name,
          item_id: item.id,
          image_id: imgId,
          filename,
          original_url: img.url,
        });
        downloaded++;
        continue;
      }

      process.stdout.write(`  Downloading: ${filename}...`);
      const ok = await downloadImage(img.url, filepath);

      if (ok) {
        downloaded++;
        manifest.push({
          item_name: item.name,
          item_id: item.id,
          image_id: imgId,
          filename,
          original_url: img.url,
        });
        console.log(" ✓");
      }

      // Be nice to Square's servers
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  // Write manifest
  const manifestPath = join(OUTPUT_DIR, "_manifest.json");
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  console.log(`\n========================================`);
  console.log(`  Downloaded: ${downloaded} images`);
  console.log(`  No image:   ${noImage} items`);
  console.log(`  Skipped:    ${skipped} (no URL)`);
  console.log(`  Manifest:   ${manifestPath}`);
  console.log(`========================================\n`);
}

main().catch(console.error);
