import React, { useState } from 'react';
import { CalendarDays, IndianRupee, Clock, AlertTriangle, ExternalLink } from 'lucide-react';
import type { CareerRoadmap } from '../engine/roadmapEngine';
import type { OpportunityRecord } from '../types';

const PHASE_LABEL = { '30_day': 'Days 1–30', '60_day': 'Days 31–60', '90_day': 'Days 61–90' } as const;

interface Props {
  roadmap: CareerRoadmap;
  onSelectOpportunity?: (opp: OpportunityRecord) => void;
}

/** Summary, week-by-week schedule and upcoming deadlines for the personal roadmap. */
export function RoadmapSchedule({ roadmap, onSelectOpportunity }: Props) {
  const [showAllWeeks, setShowAllWeeks] = useState(false);
  const weeks = showAllWeeks ? roadmap.weeks : roadmap.weeks.slice(0, 5);
  const totalHours = roadmap.weeks.reduce((t, w) => t + w.hours, 0);

  return (
    <section className="space-y-6" aria-label="Your 13-week plan">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <div className="flex items-center gap-2 text-xs font-bold text-text-secondary"><CalendarDays className="w-4 h-4 text-primary" />Plan</div>
          <p className="mt-1 text-lg font-black text-foreground">{roadmap.steps.length} items · 13 weeks</p>
          <p className="text-xs text-text-secondary">for {roadmap.role.label}</p>
        </div>
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <div className="flex items-center gap-2 text-xs font-bold text-text-secondary"><IndianRupee className="w-4 h-4 text-primary" />Fees</div>
          <p className="mt-1 text-lg font-black text-foreground">₹{roadmap.knownFeeTotalInr.toLocaleString('en-IN')}</p>
          <p className="text-xs text-text-secondary">
            {roadmap.unknownFeeCount ? `+ ${roadmap.unknownFeeCount} item(s) with no published fee` : 'all fees published'}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <div className="flex items-center gap-2 text-xs font-bold text-text-secondary"><Clock className="w-4 h-4 text-primary" />Time</div>
          <p className="mt-1 text-lg font-black text-foreground">~{totalHours} hours</p>
          <p className="text-xs text-text-secondary">{roadmap.weeks[0]?.hours ?? 0} hours a week</p>
        </div>
      </div>

      {/* Steps in order */}
      <ol className="space-y-2">
        {roadmap.steps.map((s, i) => (
          <li key={s.opportunity.id} className="p-4 rounded-2xl bg-surface border border-border flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="shrink-0 w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center text-xs font-black">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => onSelectOpportunity?.(s.opportunity)} className="text-sm font-black text-foreground hover:text-primary text-left cursor-pointer">
                {s.opportunity.name}
              </button>
              <p className="text-xs text-text-secondary">
                {PHASE_LABEL[s.phase]} (weeks {s.weeks[0]}–{s.weeks[1]}) · {s.feeLabel} · {s.windowNote}
              </p>
            </div>
            <a href={s.opportunity.directPortalUrl || s.opportunity.officialUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
              Official page <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </li>
        ))}
      </ol>

      {/* Week by week */}
      <div className="rounded-2xl border border-border overflow-hidden">
        <div className="px-4 py-3 bg-surface-2 text-xs font-black uppercase tracking-wider text-text-secondary">Week by week</div>
        <ul className="divide-y divide-border">
          {weeks.map((w) => (
            <li key={w.week} className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-4">
              <div>
                <p className="text-xs font-black text-foreground">Week {w.week}</p>
                <p className="text-xs text-text-tertiary">from {w.startDate}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{w.focus}</p>
                <ul className="mt-1 space-y-0.5">
                  {w.tasks.map((t, k) => (
                    <li key={k} className={`text-xs ${t.startsWith('Deadline') ? 'text-warning-text font-bold' : 'text-text-secondary'}`}>• {t}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
        {roadmap.weeks.length > 5 && (
          <button type="button" onClick={() => setShowAllWeeks((v) => !v)} className="w-full px-4 py-2.5 text-xs font-bold text-primary bg-surface hover:bg-surface-2 cursor-pointer border-t border-border">
            {showAllWeeks ? 'Show fewer weeks' : `Show all ${roadmap.weeks.length} weeks`}
          </button>
        )}
      </div>

      {/* Deadlines */}
      {roadmap.deadlines.length > 0 && (
        <div className="rounded-2xl border border-border p-4 space-y-2">
          <p className="text-xs font-black uppercase tracking-wider text-text-secondary">Upcoming deadlines in your domains (next 120 days)</p>
          <ul className="space-y-1.5">
            {roadmap.deadlines.map((d) => (
              <li key={d.opportunity.id + d.date} className="flex items-center justify-between gap-3 text-xs">
                <button type="button" onClick={() => onSelectOpportunity?.(d.opportunity)} className="text-left font-bold text-foreground hover:text-primary cursor-pointer truncate">
                  {d.opportunity.name} <span className="font-normal text-text-secondary">· {d.window.label}</span>
                </button>
                <span className="shrink-0 font-mono text-text-secondary">{d.date}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {roadmap.notes.map((n) => (
        <p key={n} className="flex items-start gap-2 text-xs text-text-secondary"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-warning-text shrink-0" />{n}</p>
      ))}
    </section>
  );
}
