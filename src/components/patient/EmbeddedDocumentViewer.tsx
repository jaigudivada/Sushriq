import React, { useState } from 'react';
import { Button } from '../ui/Button';
import { FileText, Download, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';

export interface EmbeddedDocumentViewerProps {
  primaryUrl?: string;
  attachments?: Array<{ url: string; name: string; type?: string }>;
  aiExplanation?: {
    summary?: string;
    keyFindings?: string[];
    medicationGuidance?: Array<{ name: string; explanation: string }>;
    warnings?: string[];
  } | null;
  hospitalName?: string;
  docTypeLabel?: string;
}

export const EmbeddedDocumentViewer: React.FC<EmbeddedDocumentViewerProps> = ({
  primaryUrl,
  attachments = [],
  hospitalName,
  docTypeLabel,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  const allFiles: Array<{ url: string; name: string; type?: string }> = [];
  if (primaryUrl) {
    allFiles.push({ url: primaryUrl, name: `${docTypeLabel || 'Clinical Document'}` });
  }
  attachments.forEach((att) => {
    if (att?.url && !allFiles.some((f) => f.url === att.url)) {
      allFiles.push(att);
    }
  });

  const activeFile = allFiles[currentIndex] || allFiles[0] || null;

  const handleZoomIn = () => setZoomLevel((z) => Math.min(z + 25, 200));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(z - 25, 50));

  return (
    <div className="space-y-4 font-sans text-13">
      {/* File Pagination Header */}
      {allFiles.length > 1 && (
        <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-surface text-13">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-muted" />
            <span className="font-medium text-ink">
              File {currentIndex + 1} of {allFiles.length}
            </span>
            <span className="text-muted">({activeFile?.name})</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setCurrentIndex((i) => Math.max(i - 1, 0))}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Prev
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setCurrentIndex((i) => Math.min(i + 1, allFiles.length - 1))}
              disabled={currentIndex === allFiles.length - 1}
            >
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Viewer Canvas */}
      <div className="border border-border rounded-xl p-4 bg-surface flex flex-col items-center justify-center min-h-[300px] overflow-auto">
        {activeFile?.url ? (
          <div className="space-y-3 w-full flex flex-col items-center">
            <div className="flex items-center justify-between w-full pb-2 border-b border-border text-12 text-muted">
              <span>{hospitalName ? `From ${hospitalName}` : 'Attached Document'}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  className="p-1 rounded hover:bg-canvas text-muted hover:text-ink cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono">{zoomLevel}%</span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  className="p-1 rounded hover:bg-canvas text-muted hover:text-ink cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-auto max-h-[500px] w-full flex justify-center">
              <img
                src={activeFile.url}
                alt={activeFile.name}
                style={{ width: `${zoomLevel}%`, maxWidth: zoomLevel === 100 ? '100%' : 'none' }}
                className="rounded-lg object-contain border border-border"
                onError={(e) => {
                  // Fallback for non-image or PDF documents
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>

            <div className="pt-2 flex justify-end w-full">
              <a
                href={activeFile.url}
                download={activeFile.name}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-13 font-medium text-accent hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                Download original file
              </a>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-muted space-y-2">
            <FileText className="w-8 h-8 mx-auto text-muted/60" />
            <p className="text-14 font-medium text-ink">No document preview available</p>
            <p className="text-12">The clinical record does not have an attached digital scan.</p>
          </div>
        )}
      </div>
    </div>
  );
};
