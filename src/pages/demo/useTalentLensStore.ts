// ============================================================
// HireFlow — TalentLens™ Shared State Store
// Persists resume, company, role selection and analysis
// in sessionStorage across navigation and browser history
// ============================================================
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AnalysisResult } from './talentLensEngine';
import type { Company, Role } from './talentLensData';
import { roleKey } from './engine/roleOrder';

let _companiesResolver: (() => Company[]) | null = null;
export function setCompaniesResolver(resolver: () => Company[]) {
  _companiesResolver = resolver;
}

export const DEMO_TALENTLENS_RESUME = {
  fileName: 'resume-final-2.pdf',
  text: `Senior Software Engineer with 5+ years of experience building high-scale distributed systems in enterprise production environments. Architected and deployed cloud-native microservices using Java, Spring Boot, and Kubernetes on AWS, processing 15M+ requests daily with 99.99% uptime. Led full-stack feature delivery with TypeScript and React, reducing p99 API latency by 42% and accelerating page performance. Designed resilient event-driven data pipelines and solved complex DSA problems for algorithmic optimization and system design bottlenecks across distributed clusters. Mentored 4 engineers and established automated CI/CD deployment pipelines. Collaborated closely with cross-functional product stakeholders to deliver robust enterprise software architectures.`,
} as const;

export type TalentLensStep = 1 | 2 | 3;

/**
 * TalentLens opens one step at a time: 1 your resume, 2 company and role (needs a resume),
 * 3 evaluation and report (needs a resume, a chosen role and its result). This is the furthest step
 * the visitor may see; every way into a step goes through it.
 */
export function maxAllowedStep(s: {
  resumeText: string;
  selectedRoleTitle: string | null;
  result: unknown;
}): TalentLensStep {
  if (!s.resumeText.trim()) return 1;
  if (!s.selectedRoleTitle || !s.result) return 2;
  return 3;
}

/** The sample resume once filled in automatically. A copy left in a visitor's session is cleared. */
function isOldAutoSample(text: string): boolean {
  return text.trim() === DEMO_TALENTLENS_RESUME.text.trim();
}

export interface TalentLensState {
  resumeText: string;
  resumeFileName: string;
  uploadMode: 'paste' | 'upload';
  companySearch: string;
  industryFilter: string;
  tierFilter: string;
  depthFilter: string;
  selectedCompany: Company | null;
  selectedCompanyId: string | null;
  selectedRole: Role | null;
  selectedRoleTitle: string | null;
  /** Tells apart two openings that share a title. */
  selectedRoleKey: string | null;
  result: AnalysisResult | null;
  step: 1 | 2 | 3;

  // Actions
  setResume: (text: string, fileName?: string) => void;
  setUploadMode: (mode: 'paste' | 'upload') => void;
  setCompanySearch: (search: string) => void;
  setIndustryFilter: (industry: string) => void;
  setTierFilter: (tier: string) => void;
  setDepthFilter: (depth: string) => void;
  selectCompany: (company: Company | null) => void;
  selectRole: (role: Role | null) => void;
  setResult: (result: AnalysisResult | null) => void;
  setStep: (step: 1 | 2 | 3) => void;
  resetToNewResume: () => void;
  resetToCompanies: () => void;
  resetToRoles: () => void;

  // Getters / Resolvers
  getSelectedCompany: () => Company | null;
  getSelectedRole: () => Role | null;
}

export const useTalentLensStore = create<TalentLensState>()(
  persist(
    (set, get) => ({
      resumeText: '',
      resumeFileName: '',
      uploadMode: 'paste',
      companySearch: '',
      industryFilter: 'All',
      tierFilter: 'All',
      depthFilter: 'All',
      selectedCompany: null,
      selectedCompanyId: null,
      selectedRole: null,
      selectedRoleTitle: null,
      selectedRoleKey: null,
      result: null,
      step: 1,

      setResume: (text: string, fileName = '') =>
        set({ resumeText: text, resumeFileName: fileName }),

      setUploadMode: (mode: 'paste' | 'upload') =>
        set({ uploadMode: mode }),

      setCompanySearch: (search: string) =>
        set({ companySearch: search }),

      setIndustryFilter: (industry: string) =>
        set({ industryFilter: industry }),

      setTierFilter: (tier: string) =>
        set({ tierFilter: tier }),

      setDepthFilter: (depth: string) =>
        set({ depthFilter: depth }),

      selectCompany: (company: Company | null) =>
        set((state) => ({
          selectedCompany: company,
          selectedCompanyId: company ? company.id : null,
          selectedRole:
            company && state.selectedCompanyId === company.id
              ? state.selectedRole
              : null,
          selectedRoleTitle:
            company && state.selectedCompanyId === company.id
              ? state.selectedRoleTitle
              : null,
          selectedRoleKey: company && state.selectedCompanyId === company.id ? state.selectedRoleKey : null,
        })),

      selectRole: (role: Role | null) =>
        set({
          selectedRole: role,
          selectedRoleTitle: role ? role.title : null,
          selectedRoleKey: role ? roleKey(role) : null,
        }),

      setResult: (result: AnalysisResult | null) =>
        set({ result }),

      setStep: (step: 1 | 2 | 3) =>
        set((state) => ({ step: Math.min(step, maxAllowedStep(state)) as TalentLensStep })),

      resetToNewResume: () =>
        set({
          resumeText: '',
          resumeFileName: '',
          selectedCompany: null,
          selectedCompanyId: null,
          selectedRole: null,
          selectedRoleTitle: null,
          selectedRoleKey: null,
          result: null,
          step: 1,
        }),

      resetToCompanies: () =>
        set({
          selectedRole: null,
          selectedRoleTitle: null,
          selectedRoleKey: null,
          result: null,
          step: 2,
        }),

      resetToRoles: () =>
        set({
          result: null,
          step: 2,
        }),

      getSelectedCompany: () => {
        const { selectedCompany, selectedCompanyId } = get();
        if (selectedCompany) return selectedCompany;
        if (!selectedCompanyId) return null;
        if (_companiesResolver) {
          return _companiesResolver().find((c) => c.id === selectedCompanyId) || null;
        }
        return null;
      },

      getSelectedRole: () => {
        const { selectedRole, selectedCompany, selectedCompanyId, selectedRoleTitle, selectedRoleKey } = get();
        if (selectedRole) return selectedRole;
        if (!selectedCompanyId || !selectedRoleTitle) return null;
        const company =
          selectedCompany ||
          (_companiesResolver ? _companiesResolver().find((c) => c.id === selectedCompanyId) : null);
        if (!company) return null;
        return company.roles.find((r) => roleKey(r) === selectedRoleKey) || company.roles.find((r) => r.title === selectedRoleTitle) || null;
      },
    }),
    {
      name: 'hireflow_talentlens_session_v1',
      // Session-only (cleared when the tab closes): a refresh keeps your resume, filters, company, role
      // and result. Whole company objects are not stored; they are looked up again by id.
      storage: createJSONStorage(() => {
        try {
          return window.sessionStorage;
        } catch {
          return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
        }
      }),
      partialize: (s) => ({
        resumeText: s.resumeText,
        resumeFileName: s.resumeFileName,
        uploadMode: s.uploadMode,
        companySearch: s.companySearch,
        industryFilter: s.industryFilter,
        tierFilter: s.tierFilter,
        depthFilter: s.depthFilter,
        selectedCompanyId: s.selectedCompanyId,
        selectedRoleTitle: s.selectedRoleTitle,
        selectedRoleKey: s.selectedRoleKey,
        result: s.result,
        step: s.step,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // TalentLens no longer fills in a sample resume. A session still holding the old auto-filled
        // one starts again from step 1 with an empty resume.
        if (isOldAutoSample(state.resumeText)) {
          state.resumeText = '';
          state.resumeFileName = '';
          state.selectedRoleTitle = null;
          state.result = null;
        }
        state.step = Math.min(state.step, maxAllowedStep(state)) as TalentLensStep;
        // A result without its role can't be shown; fall back to choosing the role again.
        if (state.step === 3 && (!state.result || !state.selectedRoleTitle)) state.step = state.selectedCompanyId ? 2 : 1;
      },
    }
  )
);
