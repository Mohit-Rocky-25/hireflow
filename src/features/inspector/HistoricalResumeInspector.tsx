import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useInspectorState } from './useInspectorState';
import { InspectorHeader } from './InspectorHeader';
import { CompareControls } from './CompareControls';
import { ResumePane } from './ResumePane';
import { FindingsPane } from './FindingsPane';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { ArrowLeft, Loader2 } from 'lucide-react';

interface HistoricalResumeInspectorProps {
  auditId?: string;
  onClose?: () => void;
}

export const InspectorView: React.FC<HistoricalResumeInspectorProps> = ({
  auditId: propAuditId,
  onClose: propOnClose,
}) => {
  const { auditId: routeAuditId } = useParams<{ auditId: string }>();
  const navigate = useNavigate();

  const auditId = propAuditId || routeAuditId;
  const handleClose = propOnClose || (() => navigate('/my-space/scans'));

  const {
    audit,
    resumeText,
    jdText,
    isLoading,
    error,
    compareAuditId,
    wordDiffs,
    availableCompareAudits,
    selectedFindingId,
    activeTab,
    setCompareAuditId,
    setSelectedFindingId,
    setActiveTab,
  } = useInspectorState(auditId);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--ms-canvas)] flex items-center justify-center font-mono text-xs text-[var(--ms-muted)]">
        <div className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--ms-accent-text)]" />
          <span>Loading historical audit snapshot...</span>
        </div>
      </div>
    );
  }

  if (error || !audit) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-sm text-[var(--ms-body)]">
        <div className="max-w-md w-full bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded-2xl p-6 text-center space-y-4">
          <div className="text-[var(--ms-danger)] font-semibold text-sm">
            Scan not found
          </div>
          <p className="text-[var(--ms-muted)] text-xs">
            This scan is not saved in this browser or your account. It may have been deleted, or it was made in another session.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-full bg-[var(--ms-surface)] border border-[var(--ms-border-strong)] text-[var(--ms-accent-text)] font-semibold hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer"
          >
            Back to your scans
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--ms-canvas)] text-[var(--ms-ink)] flex flex-col">
      <InspectorHeader audit={audit} onClose={handleClose} resumeText={resumeText ?? undefined} jdText={jdText ?? undefined} />

      <main className="max-w-[1600px] w-full mx-auto p-3 sm:p-6 flex-1 flex flex-col space-y-4">
        {/* Comparison Toolbar */}
        <CompareControls
          availableAudits={availableCompareAudits}
          currentCompareId={compareAuditId}
          onSelectCompare={setCompareAuditId}
        />

        {/* Dual Pane Layout */}
        <div className="flex-1 flex flex-col lg:flex-row gap-6 items-stretch">
          <ResumePane
            label={audit.resume.label}
            resumeText={resumeText}
            evidence={audit.evidence}
            wordDiffs={wordDiffs}
            selectedFindingId={selectedFindingId}
            onSelectFinding={setSelectedFindingId}
          />

          <FindingsPane
            audit={audit}
            jdText={jdText}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            selectedFindingId={selectedFindingId}
            onSelectFinding={setSelectedFindingId}
          />
        </div>
      </main>
    </div>
  );
};

export const HistoricalResumeInspector: React.FC<HistoricalResumeInspectorProps> = (props) => {
  return (
    <RequireAuth>
      <InspectorView {...props} />
    </RequireAuth>
  );
};

export default HistoricalResumeInspector;
