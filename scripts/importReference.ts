import fs from 'node:fs';
import path from 'node:path';
import { db, initDatabase } from '../server/db.js';
import {
  buildStrictFormulationKey,
  normalizeSingleSalt,
  parseCsv,
} from '../src/lib/referenceCsv.js';
import { makeInteractionPairKey } from '../src/lib/substitutionEngine.js';
import { REF_DIR, validateAllReferenceData } from './validateData.js';

function readRows(filename: string): Array<Record<string, string>> {
  const full = path.join(REF_DIR, filename);
  if (!fs.existsSync(full)) return [];
  return parseCsv(fs.readFileSync(full, 'utf8')).rows.map((r) => r.values);
}

function main() {
  const validation = validateAllReferenceData(REF_DIR);
  const errors = validation.flatMap((v) => v.errors);
  if (errors.length > 0) {
    console.error('[import:reference] Aborting import — validation failed:');
    errors.forEach((e) => console.error('  ERROR:', e));
    process.exit(1);
  }

  initDatabase();

  const nppaRows = readRows('nppa_ceiling_prices.csv');
  const rateRows = readRows('cghs_pmjay_rates.csv');
  const brandRows = readRows('brand_salt_map.csv');
  const janRows = readRows('jan_aushadhi_products.csv');
  const interRows = readRows('interactions.csv');

  const nowIso = new Date().toISOString();

  const importTx = db.transaction(() => {
    db.exec(`
      DELETE FROM nppa_ceiling_prices;
      DELETE FROM cghs_pmjay_rates;
      DELETE FROM brand_salt_map;
      DELETE FROM jan_aushadhi_products;
      DELETE FROM interactions;
      DELETE FROM reference_metadata;
    `);

    const insertNppa = db.prepare(`
      INSERT INTO nppa_ceiling_prices (
        formulation_key, formulation, salt_composition, strength, dosage_form,
        unit, ceiling_price, order_notification, effective_date, source_name,
        source_url, version, license
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of nppaRows) {
      const key = buildStrictFormulationKey(r.salt_composition, r.strength, r.dosage_form);
      if (!key) continue;
      insertNppa.run(
        key, r.formulation, r.salt_composition, r.strength, r.dosage_form,
        r.unit, Number(r.ceiling_price), r.order_notification, r.effective_date,
        r.source_name, r.source_url, r.version, r.license
      );
    }

    const insertRate = db.prepare(`
      INSERT INTO cghs_pmjay_rates (
        procedure_name, code, rate, scheme, tier_or_nabh_status,
        version, effective_date, source_name, source_url, license
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of rateRows) {
      insertRate.run(
        r.procedure_name, r.code, Number(r.rate), r.scheme, r.tier_or_nabh_status,
        r.version, r.effective_date, r.source_name, r.source_url, r.license
      );
    }

    const insertBrand = db.prepare(`
      INSERT INTO brand_salt_map (
        formulation_key, brand_name, manufacturer, salt_composition, strength,
        dosage_form, pack_size, mrp, effective_date, source_name,
        source_url, version, license
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of brandRows) {
      const key = buildStrictFormulationKey(r.salt_composition, r.strength, r.dosage_form);
      if (!key) continue;
      insertBrand.run(
        key, r.brand_name, r.manufacturer, r.salt_composition, r.strength,
        r.dosage_form, r.pack_size, Number(r.mrp), r.effective_date,
        r.source_name, r.source_url, r.version, r.license
      );
    }

    const insertJan = db.prepare(`
      INSERT INTO jan_aushadhi_products (
        formulation_key, product_name, salt_composition, strength, dosage_form,
        pack_size, price_mrp, product_code, effective_date, source_name,
        source_url, version, license
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of janRows) {
      const key = buildStrictFormulationKey(r.salt_composition, r.strength, r.dosage_form);
      if (!key) continue;
      insertJan.run(
        key, r.product_name, r.salt_composition, r.strength, r.dosage_form,
        r.pack_size, Number(r.price_mrp), r.product_code, r.effective_date,
        r.source_name, r.source_url, r.version, r.license
      );
    }

    const insertInter = db.prepare(`
      INSERT INTO interactions (
        pair_key, drugA_salt, drugB_salt, severity, effect, recommendation,
        source, source_url, version, license
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of interRows) {
      insertInter.run(
        makeInteractionPairKey(r.drugA_salt, r.drugB_salt),
        normalizeSingleSalt(r.drugA_salt),
        normalizeSingleSalt(r.drugB_salt),
        r.severity.toLowerCase(),
        r.effect,
        r.recommendation,
        r.source,
        r.source_url,
        r.version,
        r.license
      );
    }

    const insertMeta = db.prepare(`
      INSERT INTO reference_metadata (dataset, row_count, source_names, versions, latest_effective_date, imported_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const recordMeta = (name: string, rows: Array<Record<string, string>>, srcCol: string) => {
      const sources = Array.from(new Set(rows.map((r) => r[srcCol]).filter(Boolean)));
      const versions = Array.from(new Set(rows.map((r) => r.version).filter(Boolean)));
      const dates = rows.map((r) => r.effective_date || '').filter(Boolean).sort();
      insertMeta.run(
        name,
        rows.length,
        JSON.stringify(sources),
        JSON.stringify(versions),
        dates.length > 0 ? dates[dates.length - 1] : null,
        nowIso
      );
    };

    recordMeta('nppa_ceiling_prices', nppaRows, 'source_name');
    recordMeta('cghs_pmjay_rates', rateRows, 'source_name');
    recordMeta('brand_salt_map', brandRows, 'source_name');
    recordMeta('jan_aushadhi_products', janRows, 'source_name');
    recordMeta('interactions', interRows, 'source');
  });

  importTx();

  // Also write Firestore-ready bundle JSON so admins can upload to Firestore cleanly
  const exportPath = path.join(REF_DIR, 'firestore-export.json');
  const exportPayload = {
    exportedAt: nowIso,
    collections: {
      reference_nppa_ceiling_prices: nppaRows,
      reference_cghs_pmjay_rates: rateRows,
      reference_brand_salt_map: brandRows,
      reference_jan_aushadhi_products: janRows,
      reference_interactions: interRows,
    },
  };
  fs.writeFileSync(exportPath, JSON.stringify(exportPayload, null, 2) + '\n', 'utf8');

  console.log('[import:reference] SQLite import complete:');
  console.log(`  - nppa_ceiling_prices:   ${nppaRows.length}`);
  console.log(`  - cghs_pmjay_rates:      ${rateRows.length}`);
  console.log(`  - brand_salt_map:        ${brandRows.length}`);
  console.log(`  - jan_aushadhi_products: ${janRows.length}`);
  console.log(`  - interactions:          ${interRows.length}`);
  console.log(`[import:reference] Firestore export written to ${exportPath}`);
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    console.log('[import:reference] Note: FIREBASE_SERVICE_ACCOUNT_JSON not set — direct Firestore Admin push skipped (use firestore-export.json when credentials are configured).');
  }
}

main();
