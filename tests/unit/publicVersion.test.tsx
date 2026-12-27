// People see one version name. Internal model numbers ("V5", "6.3.0-start") never reach a page or a report.
import { describe, expect, it } from 'vitest';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { HIREFLOW_VERSION, versionLabel } from '@/config/release';
import { MethodologyPage } from '@/pages/methodology/MethodologyPage';
import { BriefMethodPage } from '@/features/suite/briefs/BriefMethodPage';
import { V6FitHeader } from '@/features/ats/components/v6/V6Report';
import { v6Markdown } from '@/features/dossier/v6Content';
import { runAtsEngine } from '@/features/ats/engine';

const INTERNAL = /\bv(?:ersion )?[3-7](?:\.\d+)*\b|\b[3-7]\.\d+\.\d+(?:-start)?\b|\bengine version\b|\bspec version\b/i;
const text = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>).replace(/<[^>]+>/g, ' ');

const RESUME = 'Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nSoftware Engineer, Lotus Pay, Kochi | Jan 2022 - Dec 2025\n- Built the refund service in Java and Spring Boot for the payments team\n- Wrote MySQL queries for the daily settlement report\n\nSkills\nJava, Spring Boot, MySQL, Git\n';
const report = runAtsEngine(RESUME, 'Java Developer\n\nRequirements\n- Java\n- Spring Boot\n- Kafka\n', { today: new Date('2026-12-27T00:00:00Z') }).result!.v6!;

describe('the public version name', () => {
  it.each([
    ['How scoring works', () => text(<MethodologyPage />)],
    ['How we check briefs', () => text(<BriefMethodPage />)],
    ['the downloaded report', () => v6Markdown(report).join('\n')],
  ])('%s shows it and no internal number', (_name, read) => {
    const said = read();
    expect(said).toContain(HIREFLOW_VERSION);
    expect(said).not.toMatch(INTERNAL);
  });
  it('the score header shows no internal number', () => {
    expect(text(<V6FitHeader report={report} variant="classic" />)).not.toMatch(INTERNAL);
  });
  it('a result from the older rules does not carry the current name', () => {
    expect(versionLabel(false)).not.toContain('2027');
  });
});
