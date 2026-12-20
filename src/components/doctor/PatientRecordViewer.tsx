import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { queueApi, recordsApi, patientApi } from '../../lib/api';
import { Phone, FileText, Eye, ArrowLeft, Building2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { EmbeddedDocumentViewer } from '../patient/EmbeddedDocumentViewer';
import { PrescriptionRecordDetails, hasPrescriptionDetails } from '../patient/PrescriptionRecordDetails';

interface PatientRecordViewerProps {
  opNumber: string;
  onBack: () => void;
}

export const PatientRecordViewer: React.FC<PatientRecordViewerProps> = ({ opNumber, onBack }) => {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any | null>(null);
  const [summary, setSummary] = useState<any | null>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [viewingRecord, setViewingRecord] = useState<any | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handleStatusUpdate = async (nextStatus: 'consulted' | 'completed') => {
    if (!session?.id) return;
    setUpdatingStatus(true);
    setStatusError(null);
    try {
      await queueApi.updateStatus(session.id, nextStatus);
      setSession((prev: any) => (prev ? { ...prev, status: nextStatus } : prev));
      if (nextStatus === 'completed') {
        onBack();
      }
    } catch (err: any) {
      setStatusError(err?.message || 'Failed to update visit status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  useEffect(() => {
    async function loadData() {
      if (!opNumber) return;
      setLoading(true);
      try {
        const sess = await queueApi.getByOpNumber(opNumber);
        if (sess) {
          setSession(sess);
          if (sess.patient_id) {
            try {
              const pSummary = await patientApi.getConsentedSummary(sess.patient_id);
              setSummary(pSummary);
            } catch (pErr) {
              console.warn('Patient summary fetch note:', pErr);
            }
            try {
              const recs = await recordsApi.getPatientRecords(sess.patient_id);
              setRecords(recs);
            } catch (rErr) {
              console.warn('Records fetch note:', rErr);
            }
          }
        }
      } catch (err) {
        console.error('Error loading patient detail:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [opNumber]);

  if (loading) {
    return (
      <div className="text-center py-12 text-13 text-muted">
        Loading patient clinical record...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="space-y-4 font-sans text-left">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Queue
        </Button>
        <Card className="p-8 text-center text-13 text-muted">
          Active OPD session for <span className="font-mono text-ink">{opNumber}</span> was not found.
        </Card>
      </div>
    );
  }

  const allergies = summary?.allergies || [];

  return (
    <div className="space-y-6 font-sans text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to OPD Queue
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={`capitalize ${
              session.status === 'consulted'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : session.status === 'completed'
                ? 'bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-blue-50 text-blue-700 border-blue-200'
            }`}
          >
            {(session.status || 'waiting').replace('_', ' ')}
          </Badge>
          {(session.status === 'waiting' ||
            session.status === 'checked_in' ||
            session.status === 'registered') && (
            <Button
              size="sm"
              variant="outline"
              disabled={updatingStatus}
              className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 gap-1"
              onClick={() => handleStatusUpdate('consulted')}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {updatingStatus ? 'Updating...' : 'Mark Consulted'}
            </Button>
          )}
          {session.status === 'consulted' && (
            <Button
              size="sm"
              variant="primary"
              disabled={updatingStatus}
              onClick={() => handleStatusUpdate('completed')}
            >
              {updatingStatus ? 'Closing...' : 'Complete Visit'}
            </Button>
          )}
        </div>
      </div>

      {statusError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{statusError}</span>
        </div>
      )}

      {/* Patient Demographic Card */}
      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-18 font-semibold text-ink">{session.patient_name}</h2>
              <Badge variant="outline" className="font-mono">
                {session.op_number}
              </Badge>
              <span className="text-13 text-muted">
                {session.patient_age} yrs • Blood group {session.patient_blood_group}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-13 text-muted pt-0.5">
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-muted" /> {session.patient_phone || 'N/A'}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-muted" /> {session.hospital_name || 'Hospital Facility'}
              </span>
              {allergies.length > 0 && (
                <>
                  <span className="hidden sm:inline">•</span>
                  <span className="flex items-center gap-1 text-red-700 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                    Allergies: {allergies.map((a: any) => typeof a === 'string' ? a : a.allergen).join(', ')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Clinical Records List */}
      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-15 font-semibold flex items-center gap-2 text-ink">
            <FileText className="w-4 h-4 text-muted" />
            <span>Longitudinal health and diagnostic records</span>
          </CardTitle>
          <CardDescription className="text-13 text-muted mt-0.5">
            Read-only clinical history for attending physician evaluation.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          {records.length === 0 ? (
            <p className="text-13 text-muted text-center py-6">
              No historical medical records uploaded for this patient yet.
            </p>
          ) : (
            records.map((rec) => (
              <div key={rec.id} className="border border-border rounded-lg p-4 bg-surface space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="capitalize font-medium text-14 text-ink">
                      {rec.type.replace('_', ' ')}
                    </span>
                    <span className="text-12 text-muted">
                      {rec.createdAt
                        ? new Date(rec.createdAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'Recent'}
                    </span>
                  </div>

                  {(rec.fileUrl || rec.sourceFileUrl) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-12 flex items-center gap-1"
                      onClick={() => setViewingRecord(rec)}
                    >
                      <Eye className="w-3.5 h-3.5" /> View attachment
                    </Button>
                  )}
                </div>

                <div className="text-13 text-body">
                  <div className="font-medium text-ink">{rec.title}</div>
                  <div className="text-12 text-muted mt-0.5">
                    Facility: {rec.hospitalName} &middot; Doctor: {rec.doctorName || 'Attending Physician'}
                  </div>
                </div>

                {(hasPrescriptionDetails(rec) ||
                  (rec.vitals &&
                    (rec.vitals.bloodPressure ||
                      rec.vitals.bp ||
                      rec.vitals.heartRate ||
                      rec.vitals.pulse ||
                      rec.vitals.temperature ||
                      rec.vitals.temp ||
                      rec.vitals.spo2 ||
                      rec.vitals.weight ||
                      rec.vitals.hba1c))) && (
                  <div className="p-3 bg-canvas rounded border border-border space-y-2">
                    <span className="text-11 font-semibold text-muted block">
                      {hasPrescriptionDetails(rec) ? 'Prescription & Clinical Details' : 'Clinical Metrics & Vitals'}
                    </span>
                    {rec.vitals &&
                      (rec.vitals.bloodPressure ||
                        rec.vitals.bp ||
                        rec.vitals.heartRate ||
                        rec.vitals.pulse ||
                        rec.vitals.temperature ||
                        rec.vitals.temp ||
                        rec.vitals.spo2 ||
                        rec.vitals.weight ||
                        rec.vitals.hba1c) && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-12 text-body">
                          {(rec.vitals.bloodPressure || rec.vitals.bp) && (
                            <div>BP: {rec.vitals.bloodPressure || rec.vitals.bp}</div>
                          )}
                          {(rec.vitals.heartRate || rec.vitals.pulse) && (
                            <div>Pulse: {rec.vitals.heartRate || rec.vitals.pulse} bpm</div>
                          )}
                          {(rec.vitals.temperature || rec.vitals.temp) && (
                            <div>Temp: {rec.vitals.temperature || rec.vitals.temp}°F</div>
                          )}
                          {rec.vitals.spo2 && <div>SpO2: {rec.vitals.spo2}%</div>}
                          {rec.vitals.weight && <div>Weight: {rec.vitals.weight} kg</div>}
                          {rec.vitals.hba1c && <div>HbA1c: {rec.vitals.hba1c}</div>}
                        </div>
                      )}
                    {hasPrescriptionDetails(rec) && (
                      <PrescriptionRecordDetails record={rec} compact />
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Attachment Viewer Dialog */}
      {viewingRecord && (
        <Dialog
          isOpen={!!viewingRecord}
          onClose={() => setViewingRecord(null)}
          title={`Attachment: ${viewingRecord.title}`}
        >
          <div className="space-y-4">
            <EmbeddedDocumentViewer
              primaryUrl={viewingRecord.fileUrl || viewingRecord.sourceFileUrl}
              docTypeLabel={viewingRecord.fileName || viewingRecord.title || 'Clinical Document'}
              hospitalName={viewingRecord.hospitalName}
            />
            <div className="flex justify-end">
              <Button size="sm" variant="secondary" onClick={() => setViewingRecord(null)}>
                Close
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};
