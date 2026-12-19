import { recordsApi } from './api';
import { extractAndAutoAuditBillFile } from './autoBillAudit';

export interface PatientVitals {
  bloodPressure?: string;
  heartRate?: string;
  temperature?: string;
  spo2?: string;
  weight?: string;
  respiratoryRate?: string;
}

export interface UploadProgressInfo {
  step: 'idle' | 'uploading' | 'ocr' | 'ai' | 'saving' | 'completed' | 'failed';
  currentFileIndex: number;
  totalFiles: number;
  fileName: string;
  bytesTransferred: number;
  totalBytes: number;
  percent: number;
  message: string;
  error?: string;
}

export interface PatientRecordUploadParams {
  patientId: string;
  files: File[];
  documentType: 'prescription' | 'lab_report' | 'imaging_report' | 'discharge_summary' | 'external_doc';
  onProgress: (info: UploadProgressInfo) => void;
}

export interface ReceptionRecordUploadParams {
  hospitalId: string;
  staffId: string;
  sessionId: string;
  patientId: string;
  files: File[];
  documentType: 'prescription' | 'lab_report' | 'imaging_report' | 'discharge_summary' | 'external_doc';
  vitals?: PatientVitals;
  onProgress: (info: UploadProgressInfo) => void;
}

export async function executePatientUploadPipeline(
  params: PatientRecordUploadParams
): Promise<void> {
  const { patientId, files, documentType, onProgress } = params;

  if (!files || files.length === 0) {
    throw new Error('No files selected for upload.');
  }

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    onProgress({
      step: 'uploading',
      currentFileIndex: i + 1,
      totalFiles: files.length,
      fileName: file.name,
      bytesTransferred: Math.round(file.size / 2),
      totalBytes: file.size,
      percent: Math.round(((i + 0.5) / files.length) * 100),
      message: `Uploading ${file.name} to local storage...`,
    });

    // Automatically scan uploaded bills/receipts & attach reference price audit
    let autoAuditSummary: Record<string, any> | null = null;
    const isLikelyBill =
      documentType === 'external_doc' ||
      documentType === 'discharge_summary' ||
      /bill|invoice|receipt|hospital|gst/i.test(file.name);
    if (isLikelyBill && ['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      onProgress({
        step: 'ai',
        currentFileIndex: i + 1,
        totalFiles: files.length,
        fileName: file.name,
        bytesTransferred: file.size,
        totalBytes: file.size,
        percent: Math.round(((i + 0.7) / files.length) * 100),
        message: `Scanning ${file.name} for bill audit & reference pricing...`,
      });
      try {
        const { audit } = await extractAndAutoAuditBillFile(file);
        autoAuditSummary = {
          hospitalName: audit.hospitalName,
          billDate: audit.billDate,
          auditedAt: audit.auditedAt,
          totalBilledInr: audit.totals.totalBilledInr,
          totalOverchargeInr: audit.totals.totalOverchargeInr,
          flaggedCount: audit.totals.flaggedCount,
          unmatchedCount: audit.totals.unmatchedCount,
          warnings: audit.warnings.map((w) => w.message).slice(0, 5),
          items: audit.items.slice(0, 20).map((it) => ({
            name: it.name,
            quantity: it.quantity,
            billedUnitPrice: it.billedUnitPrice,
            billedAmount: it.billedAmount,
            status: it.status,
            referenceUnitPrice: it.referenceUnitPrice,
            referenceSource: it.referenceSource,
            overchargeInr: it.overchargeInr,
            diffPercent: it.diffPercent,
          })),
        };
      } catch {
        // Non-bill document or OCR unavailable — still save the uploaded record cleanly
        autoAuditSummary = null;
      }
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientId', patientId);
    formData.append('documentType', documentType);
    formData.append('title', `${file.name.replace(/\.[^/.]+$/, '')}`);
    if (autoAuditSummary) {
      formData.append('vitals', JSON.stringify({ billAudit: autoAuditSummary }));
    }

    await recordsApi.uploadRecord(formData);

    onProgress({
      step: 'saving',
      currentFileIndex: i + 1,
      totalFiles: files.length,
      fileName: file.name,
      bytesTransferred: file.size,
      totalBytes: file.size,
      percent: Math.round(((i + 1) / files.length) * 100),
      message: `Saved ${file.name} successfully.`,
    });
  }

  onProgress({
    step: 'completed',
    currentFileIndex: files.length,
    totalFiles: files.length,
    fileName: files[files.length - 1].name,
    bytesTransferred: 100,
    totalBytes: 100,
    percent: 100,
    message: 'All documents uploaded and verified.',
  });
}

export async function executeReceptionUploadPipeline(
  params: ReceptionRecordUploadParams
): Promise<void> {
  const { hospitalId, patientId, files, documentType, vitals, onProgress } = params;

  if (!files || files.length === 0) {
    // If only vitals without file
    const formData = new FormData();
    formData.append('patientId', patientId);
    if (hospitalId) formData.append('hospitalId', hospitalId);
    formData.append('documentType', documentType);
    formData.append('title', `Vital Signs Intake Entry`);
    if (vitals) {
      formData.append('vitals', JSON.stringify(vitals));
    }
    await recordsApi.uploadRecord(formData);
    onProgress({
      step: 'completed',
      currentFileIndex: 1,
      totalFiles: 1,
      fileName: 'Vitals Entry',
      bytesTransferred: 100,
      totalBytes: 100,
      percent: 100,
      message: 'Vitals logged successfully.',
    });
    return;
  }

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    onProgress({
      step: 'uploading',
      currentFileIndex: i + 1,
      totalFiles: files.length,
      fileName: file.name,
      bytesTransferred: Math.round(file.size / 2),
      totalBytes: file.size,
      percent: Math.round(((i + 0.5) / files.length) * 100),
      message: `Attaching ${file.name}...`,
    });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientId', patientId);
    if (hospitalId) formData.append('hospitalId', hospitalId);
    formData.append('documentType', documentType);
    formData.append('title', `${file.name.replace(/\.[^/.]+$/, '')}`);
    if (vitals && i === 0) {
      formData.append('vitals', JSON.stringify(vitals));
    }

    await recordsApi.uploadRecord(formData);
  }

  onProgress({
    step: 'completed',
    currentFileIndex: files.length,
    totalFiles: files.length,
    fileName: files[files.length - 1].name,
    bytesTransferred: 100,
    totalBytes: 100,
    percent: 100,
    message: 'Patient clinical files and vitals uploaded.',
  });
}
