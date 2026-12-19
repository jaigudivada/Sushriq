import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { VitalsForm } from './VitalsForm';
import {
  PatientVitals,
  executeReceptionUploadPipeline,
  UploadProgressInfo,
} from '../../lib/uploadService';
import { queueApi } from '../../lib/api';
import { Upload, Camera, FileText, CheckCircle2, AlertCircle, Loader2, X, RefreshCw } from 'lucide-react';

interface FileManagementPanelProps {
  hospitalId: string;
  staffId: string;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'application/pdf'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export const FileManagementPanel: React.FC<FileManagementPanelProps> = ({
  hospitalId,
  staffId,
}) => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');

  const [documentType, setDocumentType] = useState<
    'prescription' | 'lab_report' | 'imaging_report' | 'discharge_summary'
  >('prescription');

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [vitals, setVitals] = useState<PatientVitals>({});

  // Upload sequence status state
  const [stepStatus, setStepStatus] = useState<
    'idle' | 'uploading' | 'ocr' | 'ai' | 'saving' | 'completed' | 'failed'
  >('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchSessions = async () => {
    if (!hospitalId) return;
    try {
      const data = await queueApi.getHospitalQueue(hospitalId);
      setSessions(data);
      if (data.length > 0 && !selectedSessionId) {
        setSelectedSessionId(data[0].id);
      }
    } catch (err) {
      console.warn('FileManagementPanel queue fetch note:', err);
    }
  };

  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 5000);
    return () => clearInterval(interval);
  }, [hospitalId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray: File[] = Array.from(e.target.files);
      const validFiles: File[] = [];
      let sizeOrTypeErr: string | null = null;

      filesArray.forEach((f) => {
        const lowerName = f.name.toLowerCase();
        const isAllowedExt = lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.pdf');
        if (!ALLOWED_TYPES.includes(f.type) && !(!f.type && isAllowedExt)) {
          sizeOrTypeErr = `File format not supported for ${f.name}. Only JPEG/JPG and PDF files are allowed.`;
        } else if (f.size > MAX_FILE_SIZE_BYTES) {
          sizeOrTypeErr = `File ${f.name} exceeds maximum allowed size of 10MB.`;
        } else {
          validFiles.push(f);
        }
      });

      if (sizeOrTypeErr) {
        setErrorMessage(sizeOrTypeErr);
      } else {
        setErrorMessage(null);
      }

      setSelectedFiles((prev) => {
        const existingNames = new Set(prev.map((pf) => pf.name));
        const nonDuplicates = validFiles.filter((vf) => !existingNames.has(vf.name));
        return [...prev, ...nonDuplicates];
      });

      e.target.value = '';
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      if (updated.length === 0) {
        setStepStatus('idle');
        setStatusMessage('');
        setUploadProgress(0);
        setErrorMessage(null);
      }
      return updated;
    });
  };

  const handleProcessAndUpload = async () => {
    if (!selectedSessionId) {
      setErrorMessage('Please select an active visit session.');
      return;
    }
    if (selectedFiles.length === 0 && Object.keys(vitals).length === 0) {
      setErrorMessage('Please select at least one document file or input vitals.');
      return;
    }

    const currentSession = sessions.find((s) => s.id === selectedSessionId);
    if (!currentSession) {
      setErrorMessage('Selected session not found.');
      return;
    }

    setErrorMessage(null);
    setStepStatus('uploading');
    setUploadProgress(0);
    setStatusMessage(`Preparing upload for ${selectedFiles.length} file(s)...`);

    try {
      await executeReceptionUploadPipeline({
        hospitalId,
        staffId,
        sessionId: currentSession.id,
        patientId: currentSession.patient_id || currentSession.patientId,
        files: selectedFiles,
        documentType,
        vitals,
        onProgress: (info: UploadProgressInfo) => {
          setStepStatus(info.step);
          setStatusMessage(info.message);
          setUploadProgress(info.percent);
          if (info.error) {
            setErrorMessage(info.error);
          }
        },
      });

      setStepStatus('completed');
      setStatusMessage(`${selectedFiles.length} document(s) & vitals successfully attached!`);
      setSelectedFiles([]);
      setVitals({});
    } catch (err: any) {
      console.error('[FileManagementPanel] Upload error:', err);
      setStepStatus('failed');
      setErrorMessage(err.message || 'Failed to process and attach medical record.');
    }
  };

  const isWorking = stepStatus === 'uploading' || stepStatus === 'saving';

  const sessionOptions = sessions.map((s) => ({
    value: s.id,
    label: `${s.patient_name || s.patientName} (${s.op_number || s.opNumber}) — ${s.doctor_name || s.doctorName || 'Attending'}`,
  }));

  const docTypeOptions = [
    { value: 'prescription', label: 'Clinical Prescription' },
    { value: 'lab_report', label: 'Laboratory Diagnostic Report' },
    { value: 'imaging_report', label: 'Radiology / Imaging Scan' },
    { value: 'discharge_summary', label: 'Hospital Discharge Summary' },
  ];

  return (
    <Card className="bg-white border-[#E8ECF3] text-left">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2 text-[#0F172A]">
          <Upload className="w-4 h-4 text-[#2563EB]" />
          <span>Upload & Scan Patient Medical Documents</span>
        </CardTitle>
        <CardDescription>
          Attach scanned prescriptions, diagnostic lab reports, and recorded vitals to the patient's active visit record.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Session Selector */}
        <div>
          <label className="text-xs font-semibold text-[#0F172A] block mb-1">
            Target Patient Visit Session:
          </label>
          {sessionOptions.length > 0 ? (
            <Select
              options={sessionOptions}
              value={selectedSessionId}
              onChange={setSelectedSessionId}
              placeholder="Select active patient..."
              disabled={isWorking}
            />
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
              No active checked-in patients. Please check in a patient first.
            </p>
          )}
        </div>

        {/* Document Type Selector */}
        <div>
          <label className="text-xs font-semibold text-[#0F172A] block mb-1">
            Clinical Document Category:
          </label>
          <Select
            options={docTypeOptions}
            value={documentType}
            onChange={(val: any) => setDocumentType(val)}
            disabled={isWorking}
          />
        </div>

        {/* Vitals Form */}
        <VitalsForm vitals={vitals} onChange={setVitals} />

        {/* File Drag & Drop / Input Zone */}
        <div>
          <label className="text-xs font-semibold text-[#0F172A] block mb-1">
            Select Documents / Scans:
          </label>
          <div className="border-2 border-dashed border-[#E8ECF3] rounded-xl p-6 text-center hover:border-blue-400 bg-[#F8FAFC] transition-colors relative cursor-pointer">
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.pdf,image/jpeg,application/pdf"
              onChange={handleFileChange}
              disabled={isWorking}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="space-y-1">
              <Camera className="w-8 h-8 text-[#334155] mx-auto" />
              <div className="text-xs text-[#0F172A] font-medium">
                Click or drag files here to upload
              </div>
              <p className="text-[11px] text-[#1E293B]">
                Supports JPEG/JPG and PDF files up to 10MB each
              </p>
            </div>
          </div>
        </div>

        {/* Selected Files List */}
        {selectedFiles.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#0F172A] block">
              Selected Documents ({selectedFiles.length}):
            </span>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {selectedFiles.map((f, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#E8ECF3] p-2 rounded-lg flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2 truncate">
                    <FileText className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="text-[10px] text-[#334155]">
                      ({Math.round(f.size / 1024)} KB)
                    </span>
                  </div>
                  {!isWorking && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error Notification */}
        {errorMessage && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Status / Progress Box */}
        {statusMessage && (
          <div
            className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
              stepStatus === 'completed'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-blue-50 text-blue-800 border border-blue-200'
            }`}
          >
            {isWorking ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            )}
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Main Action Button */}
        <Button
          type="button"
          variant="primary"
          size="sm"
          className="w-full"
          disabled={
            isWorking ||
            !selectedSessionId ||
            (selectedFiles.length === 0 && Object.keys(vitals).length === 0)
          }
          onClick={handleProcessAndUpload}
        >
          {isWorking ? 'Uploading & Processing...' : 'Upload & Attach to Patient Record'}
        </Button>
      </CardContent>
    </Card>
  );
};
