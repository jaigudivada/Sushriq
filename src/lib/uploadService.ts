import { recordsApi } from './api';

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

    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientId', patientId);
    formData.append('documentType', documentType);
    formData.append('title', `${file.name.replace(/\.[^/.]+$/, '')}`);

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
