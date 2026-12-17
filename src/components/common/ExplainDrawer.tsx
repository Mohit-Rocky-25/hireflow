/**
 * HireFlow v4: ExplainDrawer Component (X1.7, B6.3)
 * Transparent "How is this calculated?" inspect panel for every derived metric in HireFlow.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Drawer } from './Drawer';
import { ExplainedValue } from '../../types/explain';
import { Calculator, Info, AlertCircle, FileText, Flag } from 'lucide-react';
import { Tag } from './Tag';

export interface ExplainDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  explained?: ExplainedValue | null;
  onReportWrongResult?: (metricId: string) => void;
}

export function ExplainDrawer({
  isOpen,
  onClose,
  explained,
  onReportWrongResult,
}: ExplainDrawerProps) {
  if (!explained) return null;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={explained.label}
      description={`Metric ID: ${explained.id}`}
      widthClass="sm:max-w-md md:max-w-lg"
    >
      <div className="space-y-6 text-sm text-foreground">
        {/* Calculated Value Highlight */}
        <div className="rounded-xl border border-charcoal bg-black/70 p-4">
          <span className="text-xs uppercase font-semibold tracking-wider text-silver">Current Computed Value</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-white font-mono">{explained.value}</span>
            {explained.unit && <span className="text-lg font-medium text-success-text">{explained.unit}</span>}
            {explained.confidence && (
              <span className="ml-auto">
                <Tag
                  variant={
                    explained.confidence === 'high'
                      ? 'verified'
                      : explained.confidence === 'medium'
                      ? 'needs-recheck'
                      : 'unverified'
                  }
                  size="sm"
                >
                  {explained.confidence} confidence
                </Tag>
              </span>
            )}
          </div>
        </div>

        {/* Dynamic Formula */}
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-silver mb-2">
            <Calculator className="h-4 w-4 text-success-text" />
            <span>Calculation Formula</span>
          </div>
          <div className="rounded-lg border border-charcoal bg-black p-3 font-mono text-xs text-success-text leading-relaxed overflow-x-auto">
            {explained.formula}
          </div>
        </div>

        {/* Breakdown of Inputs */}
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-silver mb-2">
            <FileText className="h-4 w-4 text-info-text" />
            <span>Contributing Inputs & Sources</span>
          </div>
          <div className="space-y-2">
            {explained.inputs.map((inp, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between rounded-lg border border-charcoal/80 bg-near-black/60 p-2.5 text-xs"
              >
                <div>
                  <span className="font-medium text-white">{inp.name}</span>
                  {inp.source && <p className="mt-0.5 text-silver text-[11px]">{inp.source}</p>}
                </div>
                <span className="font-mono font-semibold text-foreground shrink-0 ml-3">{inp.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Data Period */}
        {explained.dataPeriod && (
          <div className="rounded-lg border border-charcoal bg-near-black/40 p-3 text-xs flex items-center justify-between">
            <span className="text-silver">Underlying Data Period:</span>
            <span className="font-medium text-foreground">{explained.dataPeriod}</span>
          </div>
        )}

        {/* Honest Limitations */}
        {explained.limitations.length > 0 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-warning-text mb-2">
              <AlertCircle className="h-4 w-4" />
              <span>What this number does NOT mean</span>
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-xs text-silver">
              {explained.limitations.map((lim, idx) => (
                <li key={idx} className="leading-relaxed">{lim}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Actions & Report Wrong Result */}
        <div className="pt-4 border-t border-charcoal flex items-center justify-between">
          <Link
            to="/methodology"
            onClick={onClose}
            className="text-xs text-success-text hover:underline flex items-center gap-1 font-medium"
          >
            <Info className="h-3.5 w-3.5" />
            <span>Full Methodology</span>
          </Link>

          {onReportWrongResult && (
            <button
              type="button"
              onClick={() => onReportWrongResult(explained.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-default bg-hover-gray px-2.5 py-1 text-xs text-foreground hover:bg-charcoal hover:text-white transition-colors"
            >
              <Flag className="h-3.5 w-3.5 text-danger-text" />
              <span>Report a wrong result</span>
            </button>
          )}
        </div>
      </div>
    </Drawer>
  );
}
