// ============================================================
// HireFlow v3 — Candidate Career Decision Suite (Client-Side)
// ============================================================
import { PrivacyChoicesGate, useAnalyticsAllowed } from './features/privacy/PrivacyChoicesGate';
import { SignOutConfirmDialog } from './features/auth/SignOutConfirm';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { reportError } from './lib/monitoring/errorReporter';
// Loaded only on Vercel production builds, so dev servers and other hosts never request it.
const VercelAnalytics = React.lazy(() => import('@vercel/analytics/react').then((m) => ({ default: m.Analytics })));
import React, { useEffect, useState, useCallback, Suspense } from 'react';
import { useStore } from './store/useStore';
import { CinematicLoader } from './components/Loader/CinematicLoader';
import { HireFlowMark } from './components/brand/HireFlowLogo';
import { useTheme } from './lib/theme/useTheme';
import { MobileShell } from './features/mobile/MobileShell';
import { BackClosesDialogs } from './features/mobile/BackClosesDialogs';
import './features/mobile/installPrompt';
import { ScrollMemory } from './lib/nav/ScrollMemory';
import { SignInSheet } from './features/auth/SignInSheet';
import { CloudSyncBanner } from './components/common/CloudSyncBanner';

// Lazy-loaded Pages & Tools (C13: Code-splitting)
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const LandingPage = React.lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const MatchingDemo = React.lazy(() => import('./pages/demo/MatchingDemo').then((m) => ({ default: m.MatchingDemo })));
const CompanyRolesPage = React.lazy(() => import('./pages/demo/CompanyRolesPage').then((m) => ({ default: m.CompanyRolesPage })));

const ResumeChecker = React.lazy(() => import('./pages/tools/ResumeChecker').then((m) => ({ default: m.ResumeChecker })));
const CareerHome = React.lazy(() => import('./pages/tools/careers/CareerHome').then((m) => ({ default: m.CareerHome })));
const JobsPage = React.lazy(() => import('./pages/tools/careers/JobsPage').then((m) => ({ default: m.JobsPage })));
const CompaniesPage = React.lazy(() => import('./pages/tools/careers/CompaniesPage').then((m) => ({ default: m.CompaniesPage })));
const CompanyPage = React.lazy(() => import('./pages/tools/careers/CompanyPage').then((m) => ({ default: m.CompanyPage })));
const RolesPage = React.lazy(() => import('./pages/tools/careers/RolesPage').then((m) => ({ default: m.RolesPage })));
const RolePage = React.lazy(() => import('./pages/tools/careers/RolesPage').then((m) => ({ default: m.RolePage })));
const FreshersPage = React.lazy(() => import('./pages/tools/careers/FreshersPage').then((m) => ({ default: m.FreshersPage })));
const ToolsHubPage = React.lazy(() => import('./pages/tools/ToolsHubPage').then((m) => ({ default: m.ToolsHubPage })));
const BuildBriefsPage = React.lazy(() => import('./features/suite/briefs/BuildBriefsPage').then((m) => ({ default: m.BuildBriefsPage })));
const BriefMethodPage = React.lazy(() => import('./features/suite/briefs/BriefMethodPage').then((m) => ({ default: m.BriefMethodPage })));
const CredentialOpportunityEnginePage = React.lazy(() => import('./features/suite/credentials/CredentialOpportunityEnginePage').then((m) => ({ default: m.CredentialOpportunityEnginePage })));
const CareersDataExplorer = React.lazy(() => import('./careers-core/dev/CareersDataExplorer').then((m) => ({ default: m.CareersDataExplorer })));
const PrivacyPage = React.lazy(() => import('./pages/legal/LegalPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = React.lazy(() => import('./pages/legal/LegalPages').then((m) => ({ default: m.TermsPage })));
const YourDataPage = React.lazy(() => import('./pages/data/YourDataPage').then((m) => ({ default: m.YourDataPage })));
const ScanHistoryPage = React.lazy(() => import('./pages/history/ScanHistoryPage').then((m) => ({ default: m.ScanHistoryPage })));
const SavedJdLibraryPage = React.lazy(() => import('./pages/jd-library/SavedJdLibraryPage').then((m) => ({ default: m.SavedJdLibraryPage })));
const MethodologyPage = React.lazy(() => import('./pages/methodology/MethodologyPage'));
const YouScreen = React.lazy(() => import('./features/mobile/screens/YouScreen').then((m) => ({ default: m.YouScreen })));
const LoginPage = React.lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));

// Candidate Career Operating System (v5)
import { AuthProvider } from './features/auth/AuthProvider';
import { RequireAuth } from './features/auth/RequireAuth';
import { PortalRedirect } from './features/my-space/portalRedirectMap';
import { MySpaceSheet } from './features/my-space/MySpaceSheet';
import { SignInDialog } from './features/auth/SignInDialog';
import { useAuthStore } from './features/auth/useAuthStore';
const DemoRegisterPage = React.lazy(() => import('./pages/auth/DemoRegisterPage').then((m) => ({ default: m.DemoRegisterPage })));
import { demoModeAvailable } from './features/auth/demoAvailability';
const MySpaceWorkspacePage = React.lazy(() => import('./features/my-space/MySpaceWorkspacePage').then((m) => ({ default: m.MySpaceWorkspacePage })));
const AuthCallbackPage = React.lazy(() => import('./features/auth/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage })));
const ResumeMatrixPage = React.lazy(() => import('./features/resumes/ResumeMatrixPage').then((m) => ({ default: m.ResumeMatrixPage })));
const HistoricalResumeInspector = React.lazy(() => import('./features/inspector/HistoricalResumeInspector').then((m) => ({ default: m.HistoricalResumeInspector })));

// Calculators
const CgpaCalculatorPage = React.lazy(() => import('./pages/tools/CgpaCalculatorPage').then((m) => ({ default: m.CgpaCalculatorPage })));
const OfferEvaluatorPage = React.lazy(() => import('./pathways/pages/OfferEvaluatorPage').then((m) => ({ default: m.OfferEvaluatorPage })));
const AboutDataPage = React.lazy(() => import('./pathways/pages/AboutDataPage').then((m) => ({ default: m.AboutDataPage })));

// Overlays & Providers
import { TOOLS_HELD } from './config/heldTools';
import { ComingSoonPage } from './features/held/ComingSoonPage';
import { ToastContainer } from './components/ui/Toast';
import { ProfileProvider } from './features/suite/profile/ProfileContext';
import { ProfileDrawer } from './features/suite/profile/components/ProfileDrawer';
import { PwaUpdateToast } from './components/common/PwaUpdateToast';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { ErrorState } from './components/ui/Components';

const ROUTE_TITLES: Record<string, string> = {
  '/': TOOLS_HELD ? 'HireFlow: free projects and career tools for Indian engineers' : 'HireFlow: free resume checker and career tools for Indian engineers',
  '/demo': TOOLS_HELD ? 'TalentLens: coming soon | HireFlow' : 'TalentLens: see where your resume fits | HireFlow',
  '/tools': 'All tools | HireFlow',
  '/you': 'You | HireFlow',
  '/privacy': 'Privacy Policy | HireFlow',
  '/terms': 'Terms of Use | HireFlow',
  '/tools/resume-checker': TOOLS_HELD ? 'ATS Roaster: coming soon | HireFlow' : 'Resume checker: your resume against a job post | HireFlow',
  '/tools/build-briefs': 'Project ideas with steps | HireFlow',
  '/tools/build-briefs/method': 'How project briefs are made | HireFlow',
  '/tools/career-path': 'Careers: who is hiring in India | HireFlow',
  '/tools/career-path/jobs': 'Open tech jobs in India | HireFlow',
  '/tools/career-path/companies': 'Companies | HireFlow',
  '/tools/career-path/roles': 'Roles and the skills they ask for | HireFlow',
  '/tools/career-path/freshers': 'Freshers and internships | HireFlow',
  '/tools/offer-calculator': 'Offer Calculator: Take-Home Pay | HireFlow',
  '/tools/offer-calculator/rules': 'Tax and Pay Rules Used | HireFlow',
  '/tools/cgpa-calculator': 'CGPA Calculator | HireFlow',
  '/tools/credential-engine': 'Certificates and programs | HireFlow',
  '/data': 'Your data | HireFlow',
  '/history': 'Your scans | HireFlow',
  '/jd-library': 'Saved job posts | HireFlow',
  '/methodology': 'How scoring works | HireFlow',
  '/login': 'Sign in | HireFlow',
  '/register': 'Try the demo | HireFlow',
};

function RouteChangeHandler() {
  const location = useLocation();
  useEffect(() => {
    const exact = ROUTE_TITLES[location.pathname];
    if (exact) {
      document.title = exact;
    } else if (location.pathname.startsWith('/demo/company/')) {
      document.title = TOOLS_HELD ? ROUTE_TITLES['/demo'] : 'Company roles | HireFlow';
    } else if (location.pathname.startsWith('/my-space')) {
      document.title = 'My Space | HireFlow';
    } else {
      // Career pages name their own company or role; an unknown address names itself too.
      document.title = 'HireFlow';
    }

    const targetHeading = document.querySelector('h1') as HTMLElement | null;
    if (targetHeading) {
      if (!targetHeading.hasAttribute('tabIndex')) {
        targetHeading.setAttribute('tabIndex', '-1');
      }
      targetHeading.focus({ preventScroll: true });
    }
  }, [location.pathname]);

  return null;
}

function SkipToContent() {
  return (
    <a
      href="#main-content"
      // Most pages mark their content with <main> or a heading rather than this id.
      onClick={(e) => {
        const target = document.querySelector<HTMLElement>('#main-content, main, h1');
        if (!target) return;
        e.preventDefault();
        target.setAttribute('tabindex', '-1');
        target.focus();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[999999] focus:px-4 focus:py-2 focus:bg-volt focus:text-black focus:rounded-md focus:font-bold focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-volt"
    >
      Skip to content
    </a>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ToolErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('HireFlow Error Boundary caught an exception:', error, errorInfo);
    reportError(error, 'react');
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-6" id="main-content">
          <ErrorState
            title="Something went wrong"
            message={this.state.error?.message || 'An unexpected error occurred in this view.'}
            actionLabel="Return to Tools Hub"
            onAction={() => {
              this.setState({ hasError: false, error: null });
              window.location.href = '/tools';
            }}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteFallback() {
  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6 gap-4" role="status" aria-label="Loading page">
      <div className="hf-route-mark"><HireFlowMark size={44} /></div>
      <span className="text-[13px] text-silver">Loading…</span>
    </div>
  );
}

function RedirectWithSearch({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
}

export default function App() {
  const { initDemoData, _initialized } = useStore();
  const design = useTheme((s) => s.design);
  const isSignInOpen = useAuthStore((s) => s.openDialog);
  const closeSignIn = useAuthStore((s) => s.closeSignIn);
  const analyticsAllowed = useAnalyticsAllowed();
  const [appReady, setAppReady] = useState(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        return window.sessionStorage.getItem('hf_seen_cinematic') === 'true';
      } catch {
        return false;
      }
    }
    return false;
  });

  useEffect(() => {
    if (!_initialized) {
      initDemoData();
    }
  }, [_initialized, initDemoData]);

  // Cloud session restoration & listener handled inside AuthProvider.

  const handleLoadingFinish = useCallback(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem('hf_seen_cinematic', 'true');
      } catch {}
    }
    setAppReady(true);
  }, []);

  return (
    <ToolErrorBoundary>
      <SkipToContent />
      {/* One opening screen for both designs: the HireFlow mark building itself. */}
      {!appReady && <CinematicLoader onFinish={handleLoadingFinish} isAppReady={_initialized} />}
      <AuthProvider>
      <ProfileProvider>
        <BrowserRouter>
          {/* Cookieless page counts (Vercel Web Analytics). Query strings are dropped before sending. */}
          <PrivacyChoicesGate />
          {import.meta.env.PROD && import.meta.env.VITE_ON_VERCEL && analyticsAllowed && (
            <Suspense fallback={null}>
              <VercelAnalytics beforeSend={(e) => ({ ...e, url: e.url.split('?')[0].split('#')[0] })} />
            </Suspense>
          )}
          <CloudSyncBanner />
          <RouteChangeHandler />
          <ScrollMemory />
          <BackClosesDialogs />
          <MobileShell />
          <SignInSheet />
          <SignOutConfirmDialog />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Candidate Career Operating System (v5) */}
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route
                path="/my-space"
                element={
                  <RequireAuth returnTo="/my-space">
                    <MySpaceWorkspacePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/my-space/:section"
                element={
                  <RequireAuth returnTo="/my-space">
                    <MySpaceWorkspacePage />
                  </RequireAuth>
                }
              />
              <Route path="/portal" element={<PortalRedirect />} />
              <Route path="/portal/resumes" element={<PortalRedirect />} />
              <Route path="/portal/audits/:auditId" element={<PortalRedirect />} />
              <Route path="/portal/*" element={<PortalRedirect />} />

              {/* Public Landing & Interactive Company Demo */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/you" element={<YouScreen />} />
              <Route path="/demo" element={TOOLS_HELD ? <ComingSoonPage tool="talentlens" /> : <MatchingDemo />} />
              <Route path="/demo/company/:companySlug" element={TOOLS_HELD ? <ComingSoonPage tool="talentlens" /> : <CompanyRolesPage />} />

              {/* Free ATS & Career Decision Suite Tools */}
              <Route path="/tools" element={<ToolsHubPage />} />
              <Route path="/tools/resume-checker" element={TOOLS_HELD ? <ComingSoonPage tool="roaster" /> : <ResumeChecker />} />
              <Route path="/tools/jd-compare" element={<RedirectWithSearch to="/tools/resume-checker" />} />
              <Route path="/tools/build-briefs" element={<BuildBriefsPage />} />
              <Route path="/tools/build-briefs/method" element={<BriefMethodPage />} />
              <Route path="/tools/career-path" element={<CareerHome />} />
              <Route path="/tools/career-path/jobs" element={<JobsPage />} />
              <Route path="/tools/career-path/companies" element={<CompaniesPage />} />
              <Route path="/tools/career-path/companies/:companyId" element={<CompanyPage />} />
              <Route path="/tools/career-path/roles" element={<RolesPage />} />
              <Route path="/tools/career-path/roles/:roleId" element={<RolePage />} />
              <Route path="/tools/career-path/freshers" element={<FreshersPage />} />
              {/* The estimated ladders, pay bands and roadmaps were removed on 29 Dec 2026: their figures had no source. */}
              <Route path="/tools/career-path/dream-job-roadmap" element={<Navigate to="/tools/career-path/freshers" replace />} />
              <Route path="/tools/career-path/company-levels" element={<Navigate to="/tools/career-path/companies" replace />} />
              <Route path="/tools/career-path/role-ladders" element={<Navigate to="/tools/career-path/roles" replace />} />
              <Route path="/tools/career-path/company-ladders" element={<Navigate to="/tools/career-path/companies" replace />} />
              <Route path="/tools/career-path/my-trajectory" element={<Navigate to="/tools/career-path/roles" replace />} />
              <Route path="/tools/career-path/switch-paths" element={<Navigate to="/tools/career-path/roles" replace />} />
              <Route path="/tools/career-path/promotion-simulator" element={<Navigate to="/tools/career-path/roles" replace />} />
              <Route path="/tools/career-path/company-ladder" element={<Navigate to="/tools/career-path/companies" replace />} />
              <Route path="/tools/career-path/simulator" element={<Navigate to="/tools/career-path/roles" replace />} />
              <Route path="/tools/career-path/explorer" element={<Navigate to="/tools/career-path/companies" replace />} />
            <Route path="/talentlens" element={<Navigate to="/demo" replace />} />
            <Route path="/talent-lens" element={<Navigate to="/demo" replace />} />
            <Route path="/demo/talentlens" element={<Navigate to="/demo" replace />} />
            <Route path="/roaster" element={<RedirectWithSearch to="/tools/resume-checker" />} />
            <Route path="/briefs" element={<RedirectWithSearch to="/tools/build-briefs" />} />
            <Route path="/compare" element={<RedirectWithSearch to="/tools/resume-checker" />} />
            <Route path="/credentials" element={<RedirectWithSearch to="/tools/credential-engine" />} />
            <Route path="/pathways" element={<Navigate to="/tools/career-path" replace />} />
            <Route path="/tools/talent-lens" element={<Navigate to="/demo" replace />} />
            <Route path="/tools/credential-engine" element={<CredentialOpportunityEnginePage />} />
            <Route path="/tools/credentials" element={<RedirectWithSearch to="/tools/credential-engine" />} />
            <Route path="/tools/opportunity-engine" element={<RedirectWithSearch to="/tools/credential-engine" />} />
            <Route path="/tools/project-briefs" element={<RedirectWithSearch to="/tools/build-briefs" />} />
            <Route path="/tools/briefs" element={<RedirectWithSearch to="/tools/build-briefs" />} />
            <Route path="/tools/tracker" element={<RedirectWithSearch to="/history" />} />
            <Route path="/tools/company-compare" element={<RedirectWithSearch to="/tools/resume-checker" />} />
            <Route path="/tools/offer-decoder" element={<Navigate to="/tools/offer-calculator" replace />} />
            <Route path="/tools/resume-roaster" element={<RedirectWithSearch to="/tools/resume-checker" />} />
            <Route path="/tools/roaster" element={<RedirectWithSearch to="/tools/resume-checker" />} />
            <Route path="/tools/checker" element={<RedirectWithSearch to="/tools/resume-checker" />} />
            {import.meta.env.DEV && <Route path="/dev/careers-data" element={<CareersDataExplorer />} />}
            <Route path="/data" element={<YourDataPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/settings" element={<RedirectWithSearch to="/data" />} />
            <Route path="/history" element={<ScanHistoryPage />} />
            <Route path="/jd-library" element={<SavedJdLibraryPage />} />
            <Route path="/tools/jd-library" element={<RedirectWithSearch to="/jd-library" />} />
            <Route path="/methodology" element={<MethodologyPage />} />
            <Route path="/tools/methodology" element={<RedirectWithSearch to="/methodology" />} />

            <Route path="/tools/offer-calculator" element={<OfferEvaluatorPage />} />
            <Route path="/tools/offer-calculator/rules" element={<AboutDataPage />} />
            <Route path="/tools/cgpa-calculator" element={<CgpaCalculatorPage />} />
            {/* The campus programs and action plan were removed on 23 Dec 2026: their figures were never confirmed. */}
            <Route path="/tools/pathways/offers" element={<RedirectWithSearch to="/tools/offer-calculator" />} />
            <Route path="/tools/pathways/about-data" element={<Navigate to="/tools/offer-calculator/rules" replace />} />
            <Route path="/tools/pathways/*" element={<Navigate to="/tools/career-path" replace />} />

            {/* Legacy Fallbacks (graceful redirects for old bookmarks) */}
            <Route path="/company/*" element={<Navigate to="/tools" replace />} />
            <Route path="/company" element={<Navigate to="/tools" replace />} />
            <Route path="/interviewer/*" element={<Navigate to="/tools" replace />} />
            <Route path="/interviewer" element={<Navigate to="/tools" replace />} />
            <Route path="/admin/*" element={<Navigate to="/tools" replace />} />
            <Route path="/admin" element={<Navigate to="/tools" replace />} />
            <Route path="/candidate/*" element={<Navigate to="/tools" replace />} />
            <Route path="/candidate" element={<Navigate to="/tools" replace />} />
            <Route path="/login" element={<LoginPage initialMode="signin" />} />
            <Route path="/register" element={demoModeAvailable() ? <DemoRegisterPage /> : <Navigate to="/login" replace />} />

            {/* Any other address */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <ProfileDrawer />
        <MySpaceSheet />
        <SignInDialog isOpen={isSignInOpen} onClose={closeSignIn} />
        <ToastContainer />
        <PwaUpdateToast />
        <OfflineIndicator />
        </BrowserRouter>
      </ProfileProvider>
      </AuthProvider>
    </ToolErrorBoundary>
  );
}

