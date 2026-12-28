// The You tab: who is signed in, their saved work, and everything about the app itself.
import { TOOLS_HELD } from '../../../config/heldTools';
import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BookOpen, Bookmark, Database, Download, FileText, FolderOpen, LayoutGrid, ListChecks, LogOut, ScanLine, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';
import { UserAvatar } from '../../../components/common/UserAvatar';
import { HireFlowMark } from '../../../components/brand/HireFlowLogo';
import { toast } from '../../../components/ui/Toast';
import { useAuthStore } from '../../auth/useAuthStore';
import { useSignOutConfirm } from '../../auth/SignOutConfirm';
import { useAuditStore } from '../../journal/useAuditStore';
import { useMySpaceStore } from '../../my-space/useMySpaceStore';
import { useResumeStore } from '../../resumes/useResumeStore';
import { openPrivacyChoices } from '../../privacy/privacyChoices';
import { useInstallPrompt } from '../installPrompt';
import { useIsPhone } from '../useIsPhone';
import { Row } from '../ui';

const some = (n: number) => (n > 0 ? n : undefined);

export function YouScreen() {
  const phone = useIsPhone();
  const navigate = useNavigate();
  const { status, displayName, email, isDemo, openSignIn, signOut } = useAuthStore();
  const scans = useAuditStore((s) => Object.keys(s.entries).length);
  const plan = useMySpaceStore((s) => Object.values(s.planItems).filter((p) => p.status !== 'done').length);
  const resumes = useResumeStore((s) => Object.values(s.workspaces).filter((w) => !w.archivedAt).length);
  const { event: canInstall, install } = useInstallPrompt();

  // Larger screens keep My Space and the navbar menu for all of this.
  if (!phone) return <Navigate to={status === 'authenticated' ? '/my-space' : '/tools'} replace />;

  const signedIn = status === 'authenticated';
  const leave = async () => {
    await signOut();
    navigate('/', { replace: true });
    toast('info', 'Signed out.');
  };

  return (
    <main id="main-content" className="hm-screen hm-in">
      {signedIn ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '8px 0 24px' }}>
          <UserAvatar name={displayName} email={email} size={64} />
          <div style={{ minWidth: 0 }}>
            <h1 className="hm-h1" style={{ overflowWrap: 'anywhere' }}>{displayName || 'You'}</h1>
            <p className="hm-note" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{isDemo ? 'Demo session, kept in this tab only' : email}</p>
          </div>
        </div>
      ) : (
        <div className="hm-card" style={{ padding: 24, marginBottom: 24 }}>
          <HireFlowMark size={44} />
          <h1 className="hm-h1" style={{ marginTop: 16 }}>Keep your work</h1>
          <p className="hm-lead">{TOOLS_HELD ? 'Sign in to keep your plan and saved work, on your phone and your laptop.' : 'Sign in to save scans, resumes and your plan, on your phone and your laptop.'}</p>
          <button type="button" className="hm-btn hm-btn--main" style={{ marginTop: 20 }} disabled={status === 'loading'} onClick={() => openSignIn()}>
            Sign in with Google
          </button>
        </div>
      )}

      {signedIn && (
        <section aria-labelledby="you-space">
          <h2 id="you-space" className="hm-h2" style={{ marginBottom: 12 }}>My Space</h2>
          <div className="hm-list">
            <Row to="/my-space" icon={LayoutGrid} title="Overview" sub="Your next step and progress" />
            <Row to="/my-space/scans" icon={ScanLine} title="Scans" sub="Every resume check you have run" end={some(scans)} />
            <Row to="/my-space/library" icon={FolderOpen} title="Library" sub="Resumes, jobs and target companies" end={some(resumes)} />
            <Row to="/my-space/plan" icon={ListChecks} title="Plan" sub="Skills and projects to finish" end={some(plan)} />
            <Row to="/my-space/account" icon={UserRound} title="Account" sub="Profile and your data" />
          </div>
        </section>
      )}

      <section className={signedIn ? 'hm-section' : ''} aria-labelledby="you-app">
        <h2 id="you-app" className="hm-h2" style={{ marginBottom: 12 }}>HireFlow</h2>
        <div className="hm-list">
          {canInstall && <Row onClick={() => void install()} icon={Download} title="Install the app" sub="Opens full screen from your home screen" />}
          <Row to="/jd-library" icon={Bookmark} title="Saved jobs" sub="Job posts you kept" />
          <Row to="/methodology" icon={BookOpen} title="How scoring works" sub="The rules behind every score" />
          <Row onClick={openPrivacyChoices} icon={SlidersHorizontal} title="Privacy choices" sub="What we store, and usage counts" />
          <Row to="/data" icon={Database} title="Your data" sub="Export it or delete it" />
          <Row to="/privacy" icon={ShieldCheck} title="Privacy policy" />
          <Row to="/terms" icon={FileText} title="Terms of use" />
        </div>
      </section>

      {signedIn && (
        <button type="button" className="hm-btn" style={{ width: '100%', marginTop: 24 }} onClick={() => useSignOutConfirm.getState().ask(leave)}>
          <LogOut aria-hidden="true" strokeWidth={1.9} /> Sign out
        </button>
      )}
      <p className="hm-note" style={{ marginTop: 24, textAlign: 'center' }}>Free career tools for candidates</p>
    </main>
  );
}
