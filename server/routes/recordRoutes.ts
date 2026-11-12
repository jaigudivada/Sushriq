import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { recordRepo } from '../repo/recordRepo.js';
import { patientRepo } from '../repo/patientRepo.js';
import { auditRepo } from '../repo/auditRepo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer disk storage engine
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const cleanBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    cb(null, `${cleanBase}-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Only JPEG, PNG, WEBP, and PDF documents are supported.'));
    }
  },
});

export const recordRouter = Router();

// 1. Fetch Patient Clinical Records
recordRouter.get('/patient/:patientId', requireAuth, (req: AuthenticatedRequest, res) => {
  const { patientId } = req.params;
  const caller = req.user!;

  // Role validation: patient can only view their own records; staff can view within their operational scope
  if (caller.role === 'patient' && caller.user_id !== patientId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to other patient records.' } });
  }

  const rawRecords = recordRepo.findByPatient(patientId);
  const records = rawRecords.map((r) => {
    let parsedVitals = null;
    try {
      parsedVitals = JSON.parse(r.vitals || '{}');
    } catch {
      parsedVitals = null;
    }

    return {
      id: r.id,
      patientId: r.patient_id,
      type: r.type,
      title: r.title,
      hospitalName: r.hospital_name,
      doctorName: r.doctor_name,
      vitals: parsedVitals,
      sourceFileUrl: r.file_path ? `/api/uploads/${path.basename(r.file_path)}` : null,
      fileName: r.file_name,
      createdAt: r.created_at,
    };
  });

  res.json({ records });
});

// 2. Upload Record (Multi-part Form Data with Local Disk Storage)
recordRouter.post('/upload', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
  const caller = req.user!;
  const patientId = req.body.patientId || caller.user_id;

  // Authorization check
  if (caller.role === 'patient' && caller.user_id !== patientId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot upload files to another patient profile.' } });
  }

  const patient = patientRepo.findById(patientId);
  if (!patient) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient profile not found.' } });
  }

  const recordId = `rec-${Date.now()}`;
  const file = req.file;

  let vitalsPayload = '{}';
  if (req.body.vitals) {
    try {
      vitalsPayload = typeof req.body.vitals === 'string' ? req.body.vitals : JSON.stringify(req.body.vitals);
    } catch {
      vitalsPayload = '{}';
    }
  }

  const documentType = req.body.documentType || 'external_doc';
  const title = req.body.title || `${documentType.replace('_', ' ').toUpperCase()} Record`;

  recordRepo.create({
    id: recordId,
    patient_id: patientId,
    type: documentType,
    title,
    hospital_name: req.body.hospitalName || 'Clinical Facility',
    doctor_name: req.body.doctorName || caller.name,
    vitals: vitalsPayload,
    file_path: file ? file.path : null,
    file_name: file ? file.originalname : null,
    created_by: caller.user_id,
  });

  auditRepo.log({
    actor_id: caller.user_id,
    actor_name: caller.name,
    actor_role: caller.role,
    action: 'UPLOAD_RECORD',
    target_resource: 'records',
    target_id: recordId,
    details: `Attached clinical document "${title}" for patient ${patient.name}.`,
    ip_address: req.ip,
  });

  res.status(201).json({
    message: 'Medical record attached successfully.',
    recordId,
    fileUrl: file ? `/api/uploads/${file.filename}` : null,
  });
});

// 3. Authenticated File Retrieval
recordRouter.get('/download/:filename', requireAuth, (req: AuthenticatedRequest, res) => {
  const safeFilename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, safeFilename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document file not found.' } });
  }

  res.sendFile(filePath);
});
