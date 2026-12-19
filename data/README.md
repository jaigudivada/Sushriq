# Sushriq Reference Data & Evaluation Guide

All reference prices, compositions, generic mappings, and drug interactions in Sushriq **must come from verified CSV files in `data/reference/`** with full provenance (`source_name`/`source`, `source_url`, `version`, `effective_date`, `license`). No fabricated rows are pre-populated.

---

## Reference Files (`data/reference/`)

### 1. `nppa_ceiling_prices.csv`
| Column | Required | Description / Format |
| --- | --- | --- |
| `formulation` | Yes | Full formulation label (e.g., `Metformin 500 mg Tablet`) |
| `salt_composition` | Yes | Salt(s), `+`-separated for combinations (e.g., `Amoxicillin + Clavulanic Acid`) |
| `strength` | Yes | Strength(s), `+`-separated in same order as salts (e.g., `500 mg + 125 mg`) |
| `dosage_form` | Yes | Dosage form (e.g., `Tablet`, `Capsule`, `Injection`, `Syrup`) |
| `unit` | Yes | Pricing unit (e.g., `1 tablet`, `1 capsule`, `1 vial`, `100 ml`, `1 stent`) |
| `ceiling_price` | Yes | Positive number in INR per unit (before GST unless specified) |
| `order_notification` | Yes | NPPA S.O. / notification number |
| `effective_date` | Yes | ISO date `YYYY-MM-DD` |
| `source_name` | Yes | Official source name (e.g., `NPPA DPCO`) |
| `source_url` | Yes | Direct `https://` URL to official notification |
| `version` | Yes | Schedule/order version label |
| `license` | Yes | Usage license (e.g., `Government Open Data - India`) |

### 2. `cghs_pmjay_rates.csv`
| Column | Required | Description / Format |
| --- | --- | --- |
| `procedure_name` | Yes | Official procedure or service name |
| `code` | Yes | Unique CGHS or PM-JAY package code |
| `rate` | Yes | Positive number in INR |
| `scheme` | Yes | Must be `CGHS` or `PM-JAY` |
| `tier_or_nabh_status` | Yes | e.g., `NABH`, `Non-NABH`, `Tier-1`, `Tier-2` |
| `version` | Yes | Rate-list version (e.g., `HBP 2.2`, `CGHS 2024`) |
| `effective_date` | Yes | ISO date `YYYY-MM-DD` |
| `source_name` | Yes | Official source name |
| `source_url` | Yes | Direct `https://` URL |
| `license` | Yes | Usage license |

### 3. `brand_salt_map.csv` (**Minimum target: 300 brands**)
| Column | Required | Description / Format |
| --- | --- | --- |
| `brand_name` | Yes | Commercial brand name (unique per strength/form/pack) |
| `manufacturer` | Yes | Marketing/manufacturing company |
| `salt_composition` | Yes | Salt(s), `+`-separated for combinations |
| `strength` | Yes | Strength(s), `+`-separated matching salt order |
| `dosage_form` | Yes | e.g., `Tablet`, `Capsule`, `Syrup`, `Injection` |
| `pack_size` | Yes | Parseable pack string (e.g., `10 tablets`, `15 capsules`, `60 ml`) |
| `mrp` | Yes | Positive number in INR for the full pack |
| `effective_date` | Yes | ISO date `YYYY-MM-DD` |
| `source_name` | Yes | Official/verified source |
| `source_url` | Yes | Direct `https://` URL |
| `version` | Yes | Dataset version |
| `license` | Yes | Usage license |

### 4. `jan_aushadhi_products.csv`
| Column | Required | Description / Format |
| --- | --- | --- |
| `product_name` | Yes | PMBJP generic product name |
| `salt_composition` | Yes | Salt(s), `+`-separated for combinations |
| `strength` | Yes | Strength(s), `+`-separated matching salt order |
| `dosage_form` | Yes | e.g., `Tablet`, `Capsule`, `Syrup`, `Injection` |
| `pack_size` | Yes | Parseable pack string (e.g., `10 tablets`, `100 ml`) |
| `price_mrp` | Yes | Positive number in INR for the full pack |
| `product_code` | Yes | Unique PMBJP drug/product code |
| `effective_date` | Yes | ISO date `YYYY-MM-DD` |
| `source_name` | Yes | e.g., `PMBJP Jan Aushadhi` |
| `source_url` | Yes | Direct `https://` URL |
| `version` | Yes | Price list version |
| `license` | Yes | Usage license |

### 5. `interactions.csv` (**Minimum target: 20 pairs**)
| Column | Required | Description / Format |
| --- | --- | --- |
| `drugA_salt` | Yes | Normalized generic salt name A |
| `drugB_salt` | Yes | Normalized generic salt name B (pair uniqueness is symmetric: A+B == B+A) |
| `severity` | Yes | Must be `major`, `moderate`, or `minor` |
| `effect` | Yes | Concise clinical interaction effect |
| `recommendation` | Yes | Actionable guidance (e.g., monitor, avoid, consult prescriber) |
| `source` | Yes | Authoritative source citation |
| `source_url` | Yes | Direct `https://` URL |
| `version` | Yes | Source version/date |
| `license` | Yes | Usage license |

---

## Commands
- `npm run validate:data` — Validates all 5 CSVs (required columns, no empty/negative prices, no duplicate keys, parseable units, normalized salts). Fails loudly with row numbers on any bad row.
- `npm run import:reference` — Validates and imports CSV rows + metadata into SQLite (`server/data/sushriq.db`) and exports Firestore JSON bundles (`data/reference/firestore-export.json`). If `FIREBASE_SERVICE_ACCOUNT_JSON` is set, also uploads directly to Firestore.
- `npm run eval:bills` — Evaluates bill extraction against `data/eval/bills/` and `data/eval/bills_ground_truth.csv` (target: `>= 85%`).
- `npm run eval:substitution` — Evaluates substitution accuracy against `data/eval/prescriptions_ground_truth.csv` (target: `>= 90%`).

## OCR Fallback Note (Tesseract)
Serverless deployments (Vercel Functions) have strict bundle-size and cold-start limits, so native/WASM Tesseract language data (~15–50 MB) is **not bundled** in the serverless API. Extraction uses:
1. Direct text extraction for text-based PDFs (`pdf-parse`), then
2. Gemini Vision (`gemini-3.5-flash-lite`) for images and scanned PDFs, then
3. Clear **manual-entry fallback** in the UI if OCR/API extraction fails or quota is exceeded.
