import fs from 'node:fs';
import path from 'node:path';
import {
  buildStrictFormulationKey,
  normalizeItemName,
  parseCsv,
  parsePackSize,
  splitSaltComponents,
} from '../src/lib/referenceCsv.js';

const REF_DIR = path.resolve(process.cwd(), 'data/reference');
const TODAY = '2026-12-19';

function csvCell(val: string | number): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  if (s.includes(',') || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseComposition(raw: string): { salt: string; strength: string } | null {
  const m = String(raw || '').trim().match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (!m) return null;
  const salt = m[1].trim();
  const strength = m[2].trim();
  if (!salt || !strength) return null;
  return { salt, strength };
}

function inferFormFromPack(packRaw: string, nameRaw: string): string {
  const combined = `${packRaw} ${nameRaw}`.toLowerCase();
  if (/\btablet/.test(combined)) return 'Tablet';
  if (/\bcapsule/.test(combined)) return 'Capsule';
  if (/\bsyrup/.test(combined)) return 'Syrup';
  if (/\bsuspension/.test(combined)) return 'Suspension';
  if (/\binjection|vial|ampoule/.test(combined)) return 'Injection';
  if (/\bdrop/.test(combined)) return 'Drops';
  if (/\bcream/.test(combined)) return 'Cream';
  if (/\bointment/.test(combined)) return 'Ointment';
  if (/\bgel\b/.test(combined)) return 'Gel';
  if (/\binhaler/.test(combined)) return 'Inhaler';
  if (/\bsachet/.test(combined)) return 'Sachet';
  if (/\bpowder/.test(combined)) return 'Powder';
  if (/\bsolution/.test(combined)) return 'Solution';
  return '';
}

function parseJanAushadhiGeneric(name: string): { salt: string; strength: string; form: string } | null {
  const clean = name.replace(/\bIP\b|\bBP\b|\bUSP\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const form = inferFormFromPack('', clean);
  if (!form) return null;

  // Match patterns like "Aceclofenac 100mg and Paracetamol 325mg Tablets" or "Aceclofenac Tablets 100 mg"
  const pairRegex = /([A-Za-z][A-Za-z\s-]+?)\s+(\d+(?:\.\d+)?\s*(?:mcg|µg|ug|mg|g|gm|ml|iu|%|w\/v|w\/w)(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:ml|g))?)/gi;
  const salts: string[] = [];
  const strengths: string[] = [];

  const withoutForm = clean
    .replace(/\b(tablets?|capsules?|syrups?|suspensions?|injections?|drops?|creams?|ointments?|gels?|inhalers?|sachets?|powders?|solutions?|film[- ]coated|sustained[- ]release|extended[- ]release|dispersible|mouth[- ]dissolving|gastro[- ]resistant|sr|er|dt|mr|cr|dr)\b/gi, ' ')
    .replace(/\band\b|\+/gi, ' | ')
    .replace(/\s+/g, ' ')
    .trim();

  // Case 1: "<salt1> <str1> | <salt2> <str2>"
  let m: RegExpExecArray | null;
  pairRegex.lastIndex = 0;
  while ((m = pairRegex.exec(withoutForm)) !== null) {
    const sPart = m[1].replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
    const stPart = m[2].replace(/\s+/g, ' ').trim();
    if (sPart && sPart.length >= 3 && !/^(with|for|and|in|of)$/i.test(sPart)) {
      salts.push(sPart);
      strengths.push(stPart);
    }
  }

  // Case 2: "<salt> <str>" didn't match -> try "<salt> ... <str>" for single ingredient
  if (salts.length === 0) {
    const single = withoutForm.match(/^([A-Za-z][A-Za-z\s-]{2,}?)\s+(\d+(?:\.\d+)?\s*(?:mcg|mg|g|gm|ml|iu|%))$/i);
    if (single) {
      salts.push(single[1].trim());
      strengths.push(single[2].trim());
    }
  }

  if (salts.length === 0 || salts.length !== strengths.length) return null;
  const saltStr = salts.join(' + ');
  const strengthStr = strengths.join(' + ');
  if (!buildStrictFormulationKey(saltStr, strengthStr, form)) return null;
  return { salt: saltStr, strength: strengthStr, form };
}

function normalizeUnitSize(unitRaw: string, form: string): string {
  const s = String(unitRaw || '').trim();
  const m = s.match(/^(\d+)'?s?$/i);
  if (m) {
    const unitWord = form === 'Capsule' ? 'capsules' : form === 'Tablet' ? 'tablets' : 'units';
    return `${m[1]} ${unitWord}`;
  }
  const p = parsePackSize(s);
  if (p) return `${p.quantity} ${p.unit}${p.quantity === 1 ? '' : 's'}`;
  return '';
}

async function populateJanAushadhi(): Promise<{ count: number; saltKeys: Set<string> }> {
  const url = 'https://raw.githubusercontent.com/Vishnunandan555/SimplePharmaAPI/main/data/pmbjp_jan_aushadhi.json';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch Jan Aushadhi JSON (${res.status})`);
  const data = (await res.json()) as any[];

  const rows: string[] = [
    'product_name,salt_composition,strength,dosage_form,pack_size,price_mrp,product_code,effective_date,source_name,source_url,version,license',
  ];
  const seenCodes = new Set<string>();
  const saltKeys = new Set<string>();
  let count = 0;

  for (const item of data) {
    const code = String(item.DrugCode ?? '').trim();
    const productName = String(item.GenericName ?? '').trim();
    const price = Number(item.MRP);
    if (!code || !productName || !Number.isFinite(price) || price <= 0) continue;
    if (seenCodes.has(code.toLowerCase())) continue;

    const parsed = parseJanAushadhiGeneric(productName);
    if (!parsed) continue;
    const packSize = normalizeUnitSize(item.UnitSize, parsed.form);
    if (!packSize || !parsePackSize(packSize)) continue;

    const formKey = buildStrictFormulationKey(parsed.salt, parsed.strength, parsed.form);
    if (!formKey) continue;

    seenCodes.add(code.toLowerCase());
    saltKeys.add(formKey);
    count++;

    rows.push(
      [
        productName,
        parsed.salt,
        parsed.strength,
        parsed.form,
        packSize,
        price.toFixed(2),
        `PMBJP-${code}`,
        TODAY,
        'PMBJP Jan Aushadhi (via SimplePharmaAPI mirror)',
        url,
        'PMBJP-2026',
        'MIT (repo mirror of public PMBJP list)',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  fs.writeFileSync(path.join(REF_DIR, 'jan_aushadhi_products.csv'), rows.join('\n') + '\n', 'utf8');
  return { count, saltKeys };
}

async function populateBrandSaltMap(targetGenericKeys: Set<string>): Promise<number> {
  const url = 'https://raw.githubusercontent.com/junioralive/Indian-Medicine-Dataset/main/DATA/indian_medicine_data.csv';
  // Download first ~4.5 MB stream (plenty for 600+ diverse active brands including exact matches to Jan Aushadhi!)
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch Indian Medicine CSV (${res.status})`);
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const MAX_BYTES = 5_000_000;
  let bytesRead = 0;

  while (bytesRead < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    buffer += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});

  // Trim incomplete final line
  const lastNewline = buffer.lastIndexOf('\n');
  if (lastNewline > 0) buffer = buffer.slice(0, lastNewline);

  const parsed = parseCsv(buffer);
  const outRows: string[] = [
    'brand_name,manufacturer,salt_composition,strength,dosage_form,pack_size,mrp,effective_date,source_name,source_url,version,license',
  ];
  const seenKeys = new Set<string>();
  const matchedEntries: string[] = [];
  const otherEntries: string[] = [];

  for (const { values: v } of parsed.rows) {
    if (String(v.Is_discontinued).toUpperCase() === 'TRUE') continue;
    const brandName = (v.name || '').trim();
    const manufacturer = (v.manufacturer_name || '').trim();
    const mrp = Number(v['price(₹)']);
    const packRaw = (v.pack_size_label || '').trim();
    if (!brandName || !manufacturer || !Number.isFinite(mrp) || mrp <= 0 || !packRaw) continue;
    if (!parsePackSize(packRaw)) continue;

    const c1 = parseComposition(v.short_composition1 || '');
    const c2 = (v.short_composition2 || '').trim() ? parseComposition(v.short_composition2) : null;
    if (!c1) continue;
    if ((v.short_composition2 || '').trim() && !c2) continue;

    const saltComp = c2 ? `${c1.salt} + ${c2.salt}` : c1.salt;
    const strength = c2 ? `${c1.strength} + ${c2.strength}` : c1.strength;
    const form = inferFormFromPack(packRaw, brandName);
    if (!form) continue;

    const formKey = buildStrictFormulationKey(saltComp, strength, form);
    if (!formKey) continue;
    if (splitSaltComponents(saltComp).length === 0) continue;

    const dedupeKey = `${normalizeItemName(brandName)}|${formKey}|${normalizeItemName(packRaw)}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const rowCsv = [
      brandName,
      manufacturer,
      saltComp,
      strength,
      form,
      packRaw,
      mrp.toFixed(2),
      TODAY,
      'Indian Medicine Dataset (junioralive)',
      url,
      'IMD-github-main',
      'Open-source GitHub dataset (verify MRP before clinical use)',
    ]
      .map(csvCell)
      .join(',');

    if (targetGenericKeys.has(formKey)) {
      if (matchedEntries.length < 300) matchedEntries.push(rowCsv);
    } else if (otherEntries.length < 250) {
      otherEntries.push(rowCsv);
    }

    if (matchedEntries.length >= 300 && otherEntries.length >= 250) break;
  }

  const combined = [...matchedEntries, ...otherEntries];
  fs.writeFileSync(path.join(REF_DIR, 'brand_salt_map.csv'), [...outRows, ...combined].join('\n') + '\n', 'utf8');
  console.log(`  brand_salt_map: ${combined.length} total (${matchedEntries.length} directly match Jan Aushadhi generics!)`);
  return combined.length;
}

async function main() {
  fs.mkdirSync(REF_DIR, { recursive: true });
  console.log('Fetching real PMBJP Jan Aushadhi product list...');
  const ja = await populateJanAushadhi();
  console.log(`  jan_aushadhi_products: ${ja.count} valid rows`);

  console.log('Fetching real Indian Medicine Dataset (junioralive)...');
  const brandCount = await populateBrandSaltMap(ja.saltKeys);
  console.log(`Done. Imported ${ja.count} Jan Aushadhi rows and ${brandCount} Indian brand rows.`);
}

main();
