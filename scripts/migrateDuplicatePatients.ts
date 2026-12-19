import 'dotenv/config';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { db, initDatabase } from '../server/db.js';
import {
  normalizeAbha,
  normalizePhone10,
  isAbhaLike,
  generateUniqueAbha,
} from '../src/lib/patientIdentity.js';

interface MigrationChange {
  store: 'sqlite' | 'firestore';
  patientId: string;
  name: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
}

const changes: MigrationChange[] = [];

function migrateSqlite() {
  initDatabase();
  const rows = db
    .prepare(`
      SELECT p.user_id, u.name, u.phone, p.universal_health_id
      FROM patients p
      JOIN users u ON u.id = p.user_id
      ORDER BY u.created_at ASC, p.user_id ASC
    `)
    .all() as Array<{
    user_id: string;
    name: string;
    phone: string | null;
    universal_health_id: string;
  }>;

  const seenAbha = new Set<string>();
  const allAbha = new Set<string>(rows.map((r) => normalizeAbha(r.universal_health_id)));

  const migrateTx = db.transaction(() => {
    for (const row of rows) {
      const norm = normalizeAbha(row.universal_health_id);
      if (seenAbha.has(norm)) {
        const newAbha = generateUniqueAbha(allAbha);
        db.prepare('UPDATE patients SET universal_health_id = ? WHERE user_id = ?').run(
          newAbha,
          row.user_id
        );
        changes.push({
          store: 'sqlite',
          patientId: row.user_id,
          name: row.name,
          field: 'universal_health_id',
          oldValue: row.universal_health_id,
          newValue: newAbha,
          reason: 'Duplicate ABHA resolved (kept both records)',
        });
        seenAbha.add(normalizeAbha(newAbha));
      } else {
        seenAbha.add(norm);
      }

      if (row.phone && isAbhaLike(row.phone)) {
        const placeholder = `UNVERIFIED-${row.user_id.slice(-4)}`;
        db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(placeholder, row.user_id);
        changes.push({
          store: 'sqlite',
          patientId: row.user_id,
          name: row.name,
          field: 'phone',
          oldValue: row.phone,
          newValue: placeholder,
          reason: 'ABHA value was stored in phone field',
        });
      }
    }

    // Create normalized unique indexes (idempotent)
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_patients_abha_norm
        ON patients (REPLACE(REPLACE(LOWER(universal_health_id), ' ', ''), '-', ''));
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_norm
        ON users (SUBSTR(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), -10))
        WHERE phone IS NOT NULL AND phone NOT LIKE 'UNVERIFIED-%';
    `);
  });

  migrateTx();
  console.log(`[MIGRATION][SQLite] Checked ${rows.length} patient(s).`);
}

async function migrateFirestore() {
  const app = initializeApp({
    apiKey: process.env.VITE_FIREBASE_API_KEY || 'AIzaSyAwDAnFRvrX-ao7GWm6c4BYSRr7Mrf7fk4',
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || 'sushriq.firebaseapp.com',
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'sushriq',
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || 'sushriq.firebasestorage.app',
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '371823766084',
    appId: process.env.VITE_FIREBASE_APP_ID || '1:371823766084:web:9d65c9abdda99a8ed4ea11',
  });
  const auth = getAuth(app);
  const fdb = getFirestore(app);

  await signInWithEmailAndPassword(auth, 'rahul.mehra@demo.in', 'Patient#Rahul2026!');

  const snap = await getDocs(collection(fdb, 'patients'));
  const patients = snap.docs
    .map((d) => ({ docId: d.id, ...(d.data() as any) }))
    .sort((a, b) => a.docId.localeCompare(b.docId));

  // Keep seeded canonical IDs (e.g. pat-rahul) with their original ABHA first
  patients.sort((a, b) => {
    const aSeed = a.docId === 'pat-rahul' || a.docId === 'pat-sita' ? 0 : 1;
    const bSeed = b.docId === 'pat-rahul' || b.docId === 'pat-sita' ? 0 : 1;
    if (aSeed !== bSeed) return aSeed - bSeed;
    return a.docId.localeCompare(b.docId);
  });

  const seenAbha = new Set<string>();
  const allAbha = new Set<string>(
    patients.map((p) => normalizeAbha(p.universalHealthId || p.universal_health_id || ''))
  );

  for (const p of patients) {
    const currentAbha = String(p.universalHealthId || p.universal_health_id || '');
    const normAbha = normalizeAbha(currentAbha);
    if (normAbha && seenAbha.has(normAbha)) {
      const newAbha = generateUniqueAbha(allAbha);
      await updateDoc(doc(fdb, 'patients', p.docId), { universalHealthId: newAbha });
      // Update any consultations belonging strictly to this patientId that referenced old ABHA
      const consultSnap = await getDocs(collection(fdb, 'consultations'));
      for (const cd of consultSnap.docs) {
        const c = cd.data() as any;
        if (
          c.patientId === p.id &&
          normalizeAbha(c.universal_health_id || '') === normAbha
        ) {
          await updateDoc(doc(fdb, 'consultations', cd.id), { universal_health_id: newAbha });
        }
      }
      changes.push({
        store: 'firestore',
        patientId: p.docId,
        name: p.name,
        field: 'universalHealthId',
        oldValue: currentAbha,
        newValue: newAbha,
        reason: 'Duplicate ABHA resolved (kept both records)',
      });
      seenAbha.add(normalizeAbha(newAbha));
    } else if (normAbha) {
      seenAbha.add(normAbha);
    }

    // Fix corrupted phone fields that actually hold an ABHA number (e.g., pat-1797653365459)
    const rawPhone = String(p.phone || '');
    if (rawPhone && isAbhaLike(rawPhone) && !rawPhone.startsWith('UNVERIFIED-')) {
      const opSuffix = String(p.opNumber || p.docId).replace(/[^A-Za-z0-9]/g, '').slice(-4) || '0000';
      const placeholder = `UNVERIFIED-PHONE-${opSuffix}`;
      await updateDoc(doc(fdb, 'patients', p.docId), { phone: placeholder });
      await updateDoc(doc(fdb, 'users', p.docId), { phone: placeholder }).catch(() => {});
      changes.push({
        store: 'firestore',
        patientId: p.docId,
        name: p.name,
        field: 'phone',
        oldValue: rawPhone,
        newValue: placeholder,
        reason: 'ABHA value was stored in phone field (caused lookup collision with Rahul Mehra)',
      });
    }
  }

  // Report any remaining duplicate normalized mobile numbers (never auto-overwrite real phones)
  const phoneMap = new Map<string, string[]>();
  for (const p of patients) {
    const p10 = normalizePhone10(p.phone || '');
    if (!p10) continue;
    const arr = phoneMap.get(p10) || [];
    arr.push(`${p.docId} (${p.name})`);
    phoneMap.set(p10, arr);
  }
  const dupPhones = Array.from(phoneMap.entries()).filter(([, list]) => list.length > 1);

  console.log(`[MIGRATION][Firestore] Checked ${patients.length} patient(s).`);
  if (dupPhones.length > 0) {
    console.warn('[MIGRATION][Firestore] Remaining duplicate mobile numbers:', dupPhones);
  }
}

async function main() {
  console.log('=== Running Safe Patient Identity Migration ===');
  migrateSqlite();
  await migrateFirestore();

  console.log('\n=== Migration Changes ===');
  if (changes.length === 0) {
    console.log('No duplicate ABHA or corrupted phone records found (already clean).');
  } else {
    for (const c of changes) {
      console.log(
        `[${c.store}] ${c.patientId} (${c.name}) | ${c.field}: "${c.oldValue}" -> "${c.newValue}" | ${c.reason}`
      );
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
