// ============================================================
// TalentLens display helpers: labels, colours and the company URL slug.
// Kept apart from talentLensEngine.ts so the resume step and company grid don't load the scoring engine.
// ============================================================
import { getCanonicalSkillName } from './engine/canonicalSkillRegistry';

export const INDUSTRIES = [
  'All', 'Technology', 'Fintech', 'E-commerce', 'IT Services', 'SaaS',
  'Food Tech', 'Mobility', 'Quick Commerce', 'Stock Broking', 'Gaming',
  'Developer Tools', 'HRTech SaaS', 'Neobanking / Fintech',
  'Investment Banking Tech', 'Semiconductor / AI', 'Industrial Tech / Software',
  'Automotive Software / IoT', 'Retail Tech', 'Payments / Fintech',
  'Enterprise SaaS', 'Enterprise Software',
];

export const TIERS = ['All', 'FAANG', 'Unicorn', 'MNC', 'IT Services', 'Startup', 'Enterprise'];

export const TREND_COLOR: Record<string, string> = { up: 'text-success', down: 'text-danger', stable: 'text-warning' };
export const TREND_ICON: Record<string, string> = { up: '↑', down: '↓', stable: '→' };

export const STATUS_CONFIG = {
  expert: { label: 'Expert', color: 'text-success', bg: 'bg-success-bg', border: 'border-success/20', bar: 'bg-success' },
  strong: { label: 'Strong', color: 'text-primary', bg: 'bg-primary-light', border: 'border-primary/20', bar: 'bg-primary' },
  working: { label: 'Partial', color: 'text-warning', bg: 'bg-warning-bg', border: 'border-warning/20', bar: 'bg-warning' },
  absent: { label: 'Not Found', color: 'text-danger', bg: 'bg-danger-bg', border: 'border-danger/20', bar: 'bg-danger' },
};

export const getCompanySlug = (name: string): string => {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export function formatCompetencyName(comp: string): string {
  if (!comp) return '';
  return getCanonicalSkillName(comp);
}

