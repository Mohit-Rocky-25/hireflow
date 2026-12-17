/**
 * HireFlow v4: Guided Improvement Loop (A2)
 * 5-step guided cycle: Scan -> Pick top gaps -> Bridge via Brief/Credential ->
 * Add user-entered accomplishments -> Re-scan with Before/After delta report.
 */

import React, { useState } from 'react';
import { useProfileStore } from '../../store/profileStore';
import { useScanHistoryStore } from '../../store/scanHistoryStore';
import { GapItem } from '../../lib/gaps/gapList';
import { Tag } from '../common/Tag';
import { toast } from '../ui/Toast';
import {
  CheckCircle2,
  ChevronRight,
  Check,
  Plus,
  ExternalLink,
  PlusCircle,
  RotateCw,
  TrendingUp,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

export interface BeforeAfterReport {
  previousScore: number;
  newScore: number;
  scoreDelta: number;
  gapsClosed: string[];
  skillsImproved: string[];
}

export interface GuidedImprovementLoopProps {
  currentScanId?: string;
  targetLabel: string;
  targetHash: string;
  gaps: GapItem[];
  onTriggerRescan: () => Promise<BeforeAfterReport | null>;
}

export function GuidedImprovementLoop({
  currentScanId,
  targetLabel,
  targetHash,
  gaps,
  onTriggerRescan,
}: GuidedImprovementLoopProps) {
  const [activeStep, setActiveStep] = useState<number>(2); // Step 1 is Scan (Done)
  const [selectedGaps, setSelectedGaps] = useState<string[]>(
    gaps.slice(0, 3).map((g) => g.skillId)
  );

  // Form state for "Add what you really did"
  const [entryType, setEntryType] = useState<'project' | 'internship' | 'certification'>('project');
  const [title, setTitle] = useState('');
  const [techUsed, setTechUsed] = useState<string[]>([]);
  const [customTechInput, setCustomTechInput] = useState('');
  const [bulletText, setBulletText] = useState('');

  // Rescan state
  const [isRescanning, setIsRescanning] = useState(false);
  const [rescanReport, setRescanReport] = useState<BeforeAfterReport | null>(null);

  const { activeResume, addResumeVersion } = useProfileStore();

  const topGaps = gaps.slice(0, 5);

  const handleToggleGap = (skillId: string) => {
    setSelectedGaps((prev) => {
      if (prev.includes(skillId)) return prev.filter((id) => id !== skillId);
      if (prev.length >= 3) {
        toast('info', 'You can focus on up to 3 gaps at a time.');
        return prev;
      }
      return [...prev, skillId];
    });
  };

  const handleToggleTechSuggestion = (tech: string) => {
    setTechUsed((prev) =>
      prev.includes(tech) ? prev.filter((t) => t !== tech) : [...prev, tech]
    );
  };

  const handleAddCustomTech = () => {
    if (customTechInput.trim() && !techUsed.includes(customTechInput.trim())) {
      setTechUsed([...techUsed, customTechInput.trim()]);
      setCustomTechInput('');
    }
  };

  const handleSaveAccomplishment = () => {
    if (!title.trim() || !bulletText.trim()) {
      toast('warning', 'Please provide a title and at least one accomplishment bullet.');
      return;
    }

    if (!activeResume) {
      toast('error', 'No active resume found in profile.');
      return;
    }

    // Append new project / internship / certification into ledger non-destructively
    const updatedLedger = { ...activeResume.ledger };
    if (entryType === 'project') {
      const projects = Array.isArray(updatedLedger.projects) ? [...updatedLedger.projects] : [];
      projects.push({
        name: title,
        techStack: techUsed,
        bullets: [bulletText],
        links: [],
      });
      updatedLedger.projects = projects;
    } else if (entryType === 'internship') {
      const experience = Array.isArray(updatedLedger.experience) ? [...updatedLedger.experience] : [];
      experience.push({
        role: title,
        bullets: [bulletText],
      });
      updatedLedger.experience = experience;
    } else {
      const certs = Array.isArray(updatedLedger.certifications) ? [...updatedLedger.certifications] : [];
      certs.push({
        name: title,
        bullets: [bulletText],
      });
      updatedLedger.certifications = certs;
    }

    // Save as new version
    addResumeVersion(
      `${activeResume.label} (+${title.slice(0, 15)})`,
      updatedLedger,
      activeResume.textHash
    );

    toast('success', `Saved ${title} to your resume fact ledger.`);
    setActiveStep(5); // Move to Re-scan step
  };

  const handleRunRescan = async () => {
    setIsRescanning(true);
    try {
      const report = await onTriggerRescan();
      if (report) {
        setRescanReport(report);
        toast('success', 'Re-scan complete! Review your Before/After delta below.');
      } else {
        toast('info', 'Re-scan completed with no score change.');
      }
    } catch (err: any) {
      toast('error', `Re-scan failed: ${err.message}`);
    } finally {
      setIsRescanning(false);
    }
  };

  return (
    <div className="rounded-xl border border-charcoal bg-near-black/60 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-charcoal pb-4">
        <div>
          <div className="flex items-center gap-2">
            <RotateCw className="h-5 w-5 text-success-text" />
            <h3 className="text-base font-semibold text-white">Guided Improvement Loop</h3>
          </div>
          <p className="mt-0.5 text-xs text-silver">
            Target: <strong className="text-foreground">{targetLabel}</strong>
          </p>
        </div>

        {/* Stepper Indicator */}
        <div className="flex items-center gap-1.5 text-xs font-mono">
          {[1, 2, 3, 4, 5].map((s) => (
            <div
              key={s}
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                s < activeStep
                  ? 'bg-success-bg/60 text-success-text border border-success-border'
                  : s === activeStep
                  ? 'bg-black text-white shadow-sm'
                  : 'bg-hover-gray text-silver'
              }`}
            >
              {s < activeStep ? <Check className="w-3.5 h-3.5 inline" aria-hidden="true" /> : s}
            </div>
          ))}
        </div>
      </div>

      {/* Step 2: Pick Top Gaps */}
      {activeStep === 2 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-white">Step 2: Pick Up to 3 Top Gaps to Close</h4>
            <span className="text-xs text-silver font-mono">Selected: {selectedGaps.length}/3</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {topGaps.map((g) => {
              const isSelected = selectedGaps.includes(g.skillId);
              return (
                <div
                  key={g.skillId}
                  onClick={() => handleToggleGap(g.skillId)}
                  className={`cursor-pointer rounded-lg border p-3 transition-all flex items-center justify-between ${
                    isSelected
                      ? 'border-success-border bg-success-bg/30'
                      : 'border-charcoal bg-near-black/40 hover:bg-near-black'
                  }`}
                >
                  <div>
                    <span className="font-semibold text-white text-xs">{g.displayName}</span>
                    <div className="mt-1">
                      <Tag variant={g.weightClass === 'mandatory' ? 'danger' : 'warning'} size="sm">
                        {g.weightClass}
                      </Tag>
                    </div>
                  </div>
                  <div
                    className={`h-5 w-5 rounded flex items-center justify-center border ${
                      isSelected ? 'border-success-text bg-black text-white' : 'border-border-default'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={selectedGaps.length === 0}
              onClick={() => setActiveStep(3)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-black hover:bg-hover-gray disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition-colors border border-white/25"
            >
              <span>Continue to Action Plan</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Bridge Each Gap */}
      {activeStep === 3 && (
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-white">Step 3: Close Selected Gaps with Projects or Credentials</h4>
          <p className="text-xs text-silver">
            Choose an official credential or portfolio project designed to demonstrate each missing skill.
          </p>

          <div className="space-y-3">
            {selectedGaps.map((skillId) => {
              const gapItem = gaps.find((g) => g.skillId === skillId);
              return (
                <div key={skillId} className="rounded-lg border border-charcoal bg-black/60 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white text-xs">{gapItem?.displayName || skillId}</span>
                    <Tag variant="needs-recheck" size="sm">Open Gap</Tag>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <a
                      href={`/tools/build-briefs?skill=${encodeURIComponent(skillId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded border border-border-default bg-near-black px-2.5 py-1 text-xs text-foreground hover:bg-hover-gray hover:text-white transition-colors"
                    >
                      <ExternalLink className="h-3 w-3 text-success-text" />
                      <span>Find matching Build Brief</span>
                    </a>
                    <a
                      href={`/tools/credential-engine?skill=${encodeURIComponent(skillId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded border border-border-default bg-near-black px-2.5 py-1 text-xs text-foreground hover:bg-hover-gray hover:text-white transition-colors"
                    >
                      <ExternalLink className="h-3 w-3 text-info-text" />
                      <span>Find verified Credential</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setActiveStep(2)}
              className="rounded-lg border border-border-default bg-hover-gray px-4 py-2 text-xs font-semibold text-foreground hover:bg-charcoal"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(4)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-black hover:bg-hover-gray px-4 py-2 text-xs font-semibold text-white transition-colors border border-white/25"
            >
              <span>I Built It: Add to Resume</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Add What You Really Did (User-entered, Truth Gate grounded) */}
      {activeStep === 4 && (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-white">Step 4: Record What You Actually Built</h4>
            <p className="mt-1 text-xs text-silver leading-relaxed">
              Never invent statistics. Tick only the technologies you directly implemented. All accomplishments are saved to your resume ledger.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            {/* Entry type */}
            <div>
              <label className="block text-silver font-medium mb-1">Accomplishment Category</label>
              <div className="inline-flex rounded-lg border border-charcoal bg-black p-1">
                {(['project', 'internship', 'certification'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setEntryType(type)}
                    className={`rounded px-3 py-1 font-medium capitalize transition-colors ${
                      entryType === type ? 'bg-hover-gray text-white' : 'text-silver hover:text-foreground'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="block text-silver font-medium mb-1">Title</label>
              <input
                type="text"
                placeholder={entryType === 'project' ? 'e.g. Distributed Task Queue' : 'e.g. Backend Intern'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-md border border-border-default bg-near-black px-3 py-2 text-white placeholder-slate-500 focus:border-success-text focus:outline-none"
              />
            </div>

            {/* Technologies used checklist */}
            <div>
              <label className="block text-silver font-medium mb-1">
                Technologies Used <span className="text-silver">(Tick only what you actually coded)</span>
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedGaps.map((id) => {
                  const isChecked = techUsed.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleToggleTechSuggestion(id)}
                      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs transition-colors ${
                        isChecked
                          ? 'border-success-text bg-success-bg/60 text-success-text font-semibold'
                          : 'border-charcoal bg-near-black text-silver hover:border-border-default'
                      }`}
                    >
                      <span>{isChecked ? <Check className="w-3 h-3 inline" aria-hidden="true" /> : <Plus className="w-3 h-3 inline" aria-hidden="true" />}</span>
                      <span>{id}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom tech input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add another tech (e.g. Redis, Docker)..."
                  value={customTechInput}
                  onChange={(e) => setCustomTechInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomTech();
                    }
                  }}
                  className="flex-1 rounded-md border border-border-default bg-near-black px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-success-text focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTech}
                  className="rounded-md border border-border-default bg-hover-gray px-3 py-1.5 text-xs text-foreground hover:bg-charcoal"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Bullet description */}
            <div>
              <label className="block text-silver font-medium mb-1">
                Accomplishment Bullet <span className="text-silver">(Quantify outcomes where honest)</span>
              </label>
              <textarea
                rows={3}
                placeholder="Architected async task processing pipeline handling 5,000 requests/sec with Redis broker..."
                value={bulletText}
                onChange={(e) => setBulletText(e.target.value)}
                className="w-full rounded-md border border-border-default bg-near-black px-3 py-2 text-white font-mono placeholder-slate-500 focus:border-success-text focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="rounded-lg border border-border-default bg-hover-gray px-4 py-2 text-xs font-semibold text-foreground hover:bg-charcoal"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleSaveAccomplishment}
              className="inline-flex items-center gap-1.5 rounded-lg bg-black hover:bg-hover-gray px-4 py-2 text-xs font-semibold text-white transition-colors border border-white/25"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Save & Proceed to Re-scan</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 5: Re-scan with Same Target */}
      {activeStep === 5 && (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-white">Step 5: Re-scan with Updated Resume Fact Ledger</h4>
            <p className="mt-1 text-xs text-silver">
              Run evaluation against <strong className="text-white">{targetLabel}</strong> to verify if gaps closed and metrics improved.
            </p>
          </div>

          <div className="flex justify-center py-4">
            <button
              type="button"
              disabled={isRescanning}
              onClick={handleRunRescan}
              className="inline-flex items-center gap-2 rounded-xl bg-black hover:bg-hover-gray disabled:opacity-50 px-6 py-3 text-sm font-semibold text-white shadow-lg transition-all border border-white/25"
            >
              <RotateCw className={`h-4 w-4 ${isRescanning ? 'animate-spin' : ''}`} />
              <span>{isRescanning ? 'Re-scanning Resume...' : 'Run Targeted Re-scan'}</span>
            </button>
          </div>

          {/* Before/After Delta Report Card */}
          {rescanReport && (
            <div className="rounded-xl border border-success-border/60 bg-success-bg/20 p-5 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between border-b border-success-border/40 pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-success-text" />
                  <h5 className="text-sm font-semibold text-white">Before vs After Comparison</h5>
                </div>
                <Tag variant={rescanReport.scoreDelta >= 0 ? 'verified' : 'needs-recheck'} size="sm">
                  {rescanReport.scoreDelta >= 0 ? `+${rescanReport.scoreDelta} pts` : `${rescanReport.scoreDelta} pts`}
                </Tag>
              </div>

              <div className="grid grid-cols-2 gap-4 text-center">
                <div className="rounded-lg bg-near-black/60 p-3">
                  <span className="text-[11px] text-silver uppercase font-medium">Previous Score</span>
                  <div className="text-2xl font-bold font-mono text-foreground mt-1">
                    {rescanReport.previousScore}
                  </div>
                </div>
                <div className="rounded-lg bg-success-bg/60 border border-success-border/60 p-3">
                  <span className="text-[11px] text-success-text uppercase font-medium">New Score</span>
                  <div className="text-2xl font-bold font-mono text-success-text mt-1">
                    {rescanReport.newScore}
                  </div>
                </div>
              </div>

              {rescanReport.gapsClosed.length > 0 ? (
                <div>
                  <span className="text-xs font-semibold text-success-text uppercase tracking-wider">
                    Gaps Closed in This Re-scan:
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {rescanReport.gapsClosed.map((gap) => (
                      <span
                        key={gap}
                        className="inline-flex items-center gap-1 rounded bg-success-bg/60 px-2 py-0.5 text-xs text-success-text border border-success-border/40"
                      >
                        <CheckCircle2 className="h-3 w-3 text-success-text" />
                        <span>{gap}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-charcoal bg-near-black/40 p-3 text-xs text-silver flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-warning-text shrink-0" />
                  <span>No gaps were closed yet. Ensure the new bullets explicitly match target requirements.</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
