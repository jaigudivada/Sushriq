import { validateAndReconcileBill } from '../../src/lib/billAuditEngine.js';
import { runDeterministicAuditLocal } from '../../src/lib/autoBillAudit.js';
import { PROCEDURE_PRICING_DATABASE } from '../../src/lib/healthcareSolutionsData.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const validated = validateAndReconcileBill(req.body);
  if (!validated.valid) {
    res.status(400).json({
      error: 'Bill contains no valid line items to audit.',
      warnings: validated.warnings,
    });
    return;
  }

  // Pick matching procedure benchmark if item mentions one
  const joinedText = validated.bill.items.map((i) => i.name.toLowerCase()).join(' ');
  const matchedProc = PROCEDURE_PRICING_DATABASE.find((p) => {
    const keyWord = p.name.toLowerCase().split(' ')[0];
    return keyWord.length >= 5 && joinedText.includes(keyWord);
  }) || PROCEDURE_PRICING_DATABASE[0];

  const audit = runDeterministicAuditLocal(validated.bill, validated.warnings, {
    procedure: matchedProc,
    roomTypeMultiplier: 1,
  });
  res.status(200).json(audit);
}
