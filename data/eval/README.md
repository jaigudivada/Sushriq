# Evaluation Datasets

## Bill Extraction (`npm run eval:bills`)
- Place **15 sample or synthetic bill files** (PDF/JPG/PNG) in `data/eval/bills/`.
- Fill `data/eval/bills_ground_truth.csv` with columns:
  `bill_file,item_name,quantity,amount`
- Item counts as **correct** only if normalized `item_name` matches AND `amount` matches exactly.
- Target: **`>= 85%`**. Never tune the evaluator to hit the target.

## Generic Substitution (`npm run eval:substitution`)
- Place **30 faculty-reviewed sample/synthetic prescriptions** in `data/eval/prescriptions/`.
- Fill `data/eval/prescriptions_ground_truth.csv` with columns:
  `prescription_id,prescribed_brand,expected_generic_product_code,reviewed_by,reviewed_on`
- Use `NONE` in `expected_generic_product_code` when no exact equivalent exists.
- Correct only if suggested code equals expected code, or both are `NONE`.
- Target: **`>= 90%`**.

> **Privacy:** Free-tier Gemini API calls may be used by Google per their terms. Only place **sample or synthetic** bills and prescriptions here — never real patient documents.
