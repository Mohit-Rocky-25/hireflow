// ============================================================
// Privacy policy (/privacy) and terms of use (/terms).
// Written to match what the code actually does: rule-based scoring in the browser, AI reading on every ATS Roaster check
// through HireFlow's server, optional account sync, Vercel Analytics and an error log without resume text.
// Drafts for the owner's review; not legal advice.
// ============================================================
import { TOOLS_HELD } from '../../config/heldTools';
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { LEGAL } from '../../config/legal';

function Contact() {
  return LEGAL.contactEmail ? (
    <a href={`mailto:${LEGAL.contactEmail}`} className="text-sky underline underline-offset-2">
      {LEGAL.contactEmail}
    </a>
  ) : (
    <span className="text-silver">the contact email shown here (being added before public launch)</span>
  );
}

function Layout({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-28 sm:px-6">
        <p className="text-[14px] text-sky">Effective {LEGAL.effectiveDate}</p>
        <h1 className="mt-2 text-[40px] leading-tight text-white sm:text-[52px]">{title}</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-silver">{lead}</p>
        <div className="legal-prose mt-12 space-y-10 text-[16px] leading-[1.75] text-foreground">{children}</div>
        <p className="mt-16 border-t border-charcoal pt-6 text-[14px] text-silver">
          See also: <Link to="/privacy" className="text-sky underline underline-offset-2">Privacy policy</Link> ·{' '}
          <Link to="/terms" className="text-sky underline underline-offset-2">Terms of use</Link> ·{' '}
          <Link to="/data" className="text-sky underline underline-offset-2">Your data on this device</Link>
        </p>
      </main>
    </div>
  );
}

function S({ h, children }: { h: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[26px] leading-snug text-white">{h}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

const ul = 'list-disc space-y-1.5 pl-5 marker:text-sky';

export function PrivacyPage() {
  return (
    <Layout title="Privacy policy" lead="HireFlow is built so that your resume stays with you. This page explains what we handle, where it goes, and how to remove it.">
      <S h="The short version">
        <ul className={ul}>
          {TOOLS_HELD && <li>The resume check is coming soon and is not open yet. What this page says about it applies when it opens, and to checks already saved.</li>}
          <li>Browsing HireFlow needs no account. Checking a resume needs a Google sign-in; the parsing and scoring still run in your browser.</li>
          <li>Signing in uses Google only. Once you sign in, your scans and saved items sync to your private account so you can use them on other devices.</li>
          <li>Every resume check is read by AI, after you sign in. Your resume (with name, email, phone and links removed) and the job text are sent to a free AI service through our server: Google Gemini by default, or Groq, Cerebras, Mistral or OpenRouter when Gemini is busy and the site has them set up. The result names the service that read it.</li>
          <li>We don&apos;t sell your data or use it for advertising.</li>
        </ul>
      </S>

      <S h="What we handle and why">
        <ul className={ul}>
          <li>
            <strong className="text-white">Resume and job text you paste or upload.</strong> Used only to score and explain the match you asked for. The scans you run are saved to your account so you can come back to them.
          </li>
          <li>
            <strong className="text-white">Account details</strong> (only if you sign in): the name and email from your Google account, plus the scans, plans and files you choose to save. Stored with our database provider, Supabase, in your private account; other users can&apos;t see it.
          </li>
          <li>
            <strong className="text-white">Usage counts:</strong> page visits and basic device information through Vercel Web Analytics, which doesn&apos;t use cookies or identify you.
          </li>
          <li>
            <strong className="text-white">Error reports:</strong> when something breaks, the page address, error message and browser type. Error reports never include resume or job text.
          </li>
          {LEGAL.contactEmail && (
            <li>
              <strong className="text-white">Emails you send us:</strong> if you write to us or use &ldquo;Report an error&rdquo;, we get your email address and what you wrote. The report form adds the page address and, for a resume check, the job title and score; never your resume or the job post. We use it only to reply and fix the problem.
            </li>
          )}
          <li>
            <strong className="text-white">AI daily limit:</strong> to keep the free AI fair, our server counts AI readings per account per day using a scrambled code made from your account ID and the date. To count the same resume and job only once, it also keeps a scrambled code of that pair, never the text. The ID itself isn&apos;t stored with the count, and the count is deleted after two days.
          </li>
        </ul>
      </S>

      <S h="Cookies and browser storage">
        <ul className={ul}>
          <li>
            <strong className="text-white">Signing in:</strong> when you sign in with Google, our sign-in provider, Supabase, keeps a sign-in token in your browser&apos;s local storage so you stay signed in. Signing out removes it.
          </li>
          <li>
            <strong className="text-white">Your settings and unsaved work:</strong> theme, design choice and filter choices are kept in your browser&apos;s storage on this device. Clearing your browser data removes them.
          </li>
          <li>
            HireFlow sets no advertising or tracking cookies. The Privacy choices pop-up (also linked in the footer) lets you turn off the anonymous usage counts; the choice is remembered in this browser. Google may set its own cookies on its sign-in page, under Google&apos;s policies.
          </li>
        </ul>
      </S>

      <S h="AI reading">
        <p>
          Every ATS Roaster check is read by AI; in TalentLens the AI reading runs when you ask for it. For each reading, HireFlow removes your name, email, phone number and links, then sends the rest of your resume and the job text to one free AI service: Google&apos;s Gemini API by default, or, when Gemini is busy and this site has them set up, Groq, Cerebras, Mistral or a free model on OpenRouter. Only one service reads each scan, and the AI panel names it. After the reading, the lines that say too little are sent the same way, with the title above each one, to be worded more clearly. Every quote the AI returns is checked word for word against your resume, and a line counts for a skill only when it names that skill; the AI cannot add a skill on its own guess. Our server may keep the answer in memory briefly so the same scan isn&apos;t sent twice; it is not written to a database.
        </p>
        <p>
          Each service processes this text under its own API terms. On free tiers, providers may keep or use submitted content to improve their products (Google says so for the Gemini free tier, and some free models on OpenRouter are run by providers that log prompts). If you don&apos;t want that, don&apos;t run a resume check. When the AI is unavailable (its daily limit is used up, or it is busy or down), the check stops and you can choose to run it on HireFlow&apos;s rule engine alone, in your browser, or try again later.
        </p>
      </S>

      <S h="Job and company information">
        <p>
          Openings in TalentLens come from employers&apos; public job boards. We keep facts (title, level, location, skills, years asked for) and a link to the original posting; the employer&apos;s own wording stays on their site.
        </p>
      </S>

      <S h="How long we keep it">
        <ul className={ul}>
          <li>Settings in your browser: until you clear them on the <Link to="/data" className="text-sky underline underline-offset-2">Your data</Link> page or clear your browser data.</li>
          <li>With an account: until you delete the item or ask us to delete your account.</li>
          <li>Analytics and error reports: kept by Vercel for its standard retention period.</li>
        </ul>
      </S>

      <S h="Your rights">
        <p>
          Under India&apos;s Digital Personal Data Protection Act, 2023, you can ask to see, correct or erase the personal data we hold about you, withdraw consent, and raise a grievance. Write to <Contact />. We aim to reply within 30 days.
        </p>
        <p>If you are under 18, please use HireFlow with a parent&apos;s or guardian&apos;s permission.</p>
      </S>

      <S h="Security">
        <p>
          Connections are encrypted (HTTPS). Account data is protected by row-level security so each account can only read its own records. Our AI key stays on the server and is never sent to your browser.
        </p>
      </S>

      <S h="Changes">
        <p>If we change how we handle data, we&apos;ll update this page and its effective date. Significant changes will be shown in the app.</p>
      </S>
    </Layout>
  );
}

export function TermsPage() {
  return (
    <Layout title="Terms of use" lead="The rules for using HireFlow. Plain language, kept short.">
      <S h="What HireFlow is">
        <p>
          HireFlow offers free career tools: resume checks against a job post, role and company comparisons, project ideas, courses and open jobs for the Indian job market. It is run by {LEGAL.operator} in {LEGAL.country}.{TOOLS_HELD && ' Resume checks and company comparisons (ATS Roaster and TalentLens) are coming soon and are not open yet.'}
        </p>
      </S>
      <S h="Guidance, not a guarantee">
        <ul className={ul}>
          <li>Scores, matches, timelines and pay figures are estimates built from rules and public data. They are not job offers, hiring decisions or professional advice.</li>
          <li>Pay data shows its sources; where a number is an estimate, we say so. Always check important details with the employer.</li>
          <li>HireFlow is not affiliated with the employers it lists. Company names and logos belong to their owners and are used only to identify them.</li>
        </ul>
      </S>
      <S h="Your content">
        <p>
          You keep all rights to the resume and text you add. You give HireFlow permission to process it only to provide the features you use. Only upload content you have the right to use, and don&apos;t upload other people&apos;s personal data without their permission.
        </p>
      </S>
      <S h="Fair use">
        <ul className={ul}>
          <li>Don&apos;t try to break, overload or scrape the service, get around limits on AI readings, or access other users&apos; data.</li>
          <li>Don&apos;t use HireFlow to create false or misleading resumes. Our rewrite tools are built not to invent experience; please don&apos;t either.</li>
        </ul>
      </S>
      <S h="Accounts">
        <p>Keep your sign-in secure. You can stop using HireFlow and ask us to delete your account at any time by writing to <Contact />.</p>
      </S>
      <S h="Availability and liability">
        <p>
          HireFlow is provided free and as is. Features can change or pause, and AI reading can be unavailable when daily limits are reached. To the extent the law allows, we aren&apos;t liable for decisions made on the basis of HireFlow&apos;s estimates or for losses from the service being unavailable.
        </p>
      </S>
      <S h="Law and contact">
        <p>These terms are governed by the laws of India. Questions or complaints: <Contact />.</p>
      </S>
    </Layout>
  );
}
