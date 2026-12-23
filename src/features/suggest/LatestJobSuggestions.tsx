// Suggestions for the newest scan, for pages outside the report. Shows nothing until there is a scan.
import React from 'react';
import { useLatestScan } from './input';
import { JobSuggestions, type JobSuggestionsProps } from './JobSuggestions';

export function LatestJobSuggestions({ show, className }: Pick<JobSuggestionsProps, 'show' | 'className'>) {
  const scan = useLatestScan();
  if (!scan || scan.input.needs.length === 0) return null;
  return <JobSuggestions input={scan.input} show={show} heading={`Picked for ${scan.jobName}`} className={className} />;
}
