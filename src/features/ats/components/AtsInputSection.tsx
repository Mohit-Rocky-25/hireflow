// ============================================================
// HireFlow ATS Resume Roaster — Input Screen Component (Stage 1)
// Token-driven, dark, flat high-contrast input system
// ============================================================

import { Link } from 'react-router-dom';
import React, { useMemo } from 'react';
import { AiPauseCard, AiReadingNotice, type AiReadingProps } from './AiReadingToggle';
import { FileText, Search, ScanLine, AlertCircle, Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import { SegmentedSelectors, TargetTier, ExperienceLevel } from './SegmentedSelectors';
import { FileDropzone, ExtractionMetaInfo } from './FileDropzone';
import { useTalentLensStore } from '../../../pages/demo/useTalentLensStore';
import { validateAtsInputs, WordLimitSource } from '../../../lib/config/limits';

import { useIsPhone } from '../../mobile/useIsPhone';
import { CheckForm } from '../../mobile/screens/CheckForm';

export type { TargetTier, ExperienceLevel, ExtractionMetaInfo };

// Verified sample presets for instant 1-click testing
const SAMPLE_RESUME_TEXT = `Aman Gupta
Email: aman.gupta@example.com | Phone: +91-9876543210
GitHub: github.com/amangupta | LinkedIn: linkedin.com/in/amangupta

SUMMARY
High-agency Computer Science graduate from NIT Kurukshetra with strong fundamentals in Data Structures, Algorithms, and Full-Stack Development. Solved 450+ problems on LeetCode (Rating: 1890). Built and deployed 3 production web apps serving over 2,500 active users.

EDUCATION
National Institute of Technology, Kurukshetra
B.Tech in Computer Science and Engineering (2020 - 2024) | CGPA: 8.7/10

TECHNICAL SKILLS
- Languages: JavaScript, TypeScript, Python, C++, SQL, HTML5, CSS3
- Frontend: React, Next.js, Tailwind CSS, Redux Toolkit
- Backend: Node.js, Express.js, PostgreSQL, MongoDB, REST APIs
- Tools & DevOps: Git, Docker, GitHub Actions, Postman, Linux

EXPERIENCE
Software Engineering Intern | DevScale Technologies
May 2023 - August 2023 | Bangalore, India
- Architected and deployed a real-time analytics dashboard using React, TypeScript, and Node.js, reducing query response times by 35%.
- Implemented automated REST API tests using Jest and Supertest, achieving 88% code coverage across 14 core endpoints.
- Integrated PostgreSQL indexing on heavy reporting tables, decreasing database load from 82% to 45% during peak traffic.
- Collaborated in a 6-person Agile sprint team using Jira, participating in daily standups and weekly PR code reviews.

PROJECTS
1. CollabSpace — Real-Time Document Collaboration Engine
- Built a concurrent markdown collaboration editor supporting up to 100 simultaneous users using WebSockets and React.
- Designed database schema in PostgreSQL with Prisma ORM, implementing optimistic concurrency control to prevent edit conflicts.
- Dockerized the frontend and backend services and configured a GitHub Actions CI/CD pipeline for automated testing and deployment on AWS EC2.

2. Algomate — Interactive Data Structures Visualizer
- Developed an interactive visualization tool for graph and tree algorithms using React and Canvas API with 15k+ monthly page views.
- Accelerated state updates by 40% using memoized React hooks and Web Workers for complex graph pathfinding calculations.`;

const SAMPLE_JD_FULLSTACK = `Role: Associate Full-Stack Software Engineer
Company: CloudScale Systems
Experience: 0-1 Years (Freshers welcome)
Location: Remote / Bangalore

About the Role:
We are looking for a motivated Associate Full-Stack Engineer with strong fundamentals in modern web technologies and computer science. You will work alongside senior engineers to design and implement user-facing features and scalable backend services.

Must-Have Requirements:
- Strong proficiency in JavaScript, TypeScript, and React.
- Solid understanding of Node.js and building REST APIs.
- Hands-on experience with SQL databases such as PostgreSQL or MySQL.
- Good knowledge of Data Structures & Algorithms and Computer Science Fundamentals.
- Familiarity with version control using Git and basic Linux environments.

Nice-to-Have / Bonus Skills:
- Experience with Docker and containerization.
- Familiarity with Next.js or Tailwind CSS.
- Basic knowledge of automated testing (Jest) or CI/CD pipelines (GitHub Actions).

Responsibilities:
- Build reusable UI components in React and TypeScript.
- Design and integrate RESTful APIs with PostgreSQL database backends.
- Write unit tests and participate in code reviews to maintain high quality standards.`;

const SAMPLE_JD_SENIOR_BACKEND = `Job Title: Senior Backend Distributed Systems Engineer
Company: GlobalFintech Tier-1
Experience Required: 5+ Years
Location: Bangalore / Hybrid

Role Summary:
We are seeking an exceptional Senior Backend Engineer to design and scale core banking and transaction infrastructure capable of handling tens of thousands of requests per second.

Required Qualifications & Must-Haves:
- 5+ years of software engineering experience in Java, Go, or C++.
- Extensive production experience with Spring Boot or modern microservice frameworks.
- Deep expertise in relational databases (PostgreSQL or MySQL) including query tuning, sharding, and index optimization.
- Proven experience with distributed event streaming platforms like Apache Kafka or RabbitMQ.
- Strong hands-on background in System Design, Distributed Systems, caching strategies (Redis), and high availability.
- Production experience containerizing with Docker and deploying to Kubernetes on AWS.

Nice-to-Have Skills:
- Experience with Infrastructure as Code (Terraform).
- Observability and distributed tracing with Prometheus and Grafana.
- Background in fintech, payment gateways, or low-latency systems.`;

interface Props {
  resumeText: string;
  jobText: string;
  resumeFileName: string | null;
  jobFileName: string | null;
  resumePageCount?: number;
  jobPageCount?: number;
  targetTier: TargetTier;
  experienceLevel: ExperienceLevel;
  isScanning: boolean;
  isFileExtracting: boolean;
  stagedStageIndex: number;
  stagedMessages: string[];
  fileError: string | null;
  resumeSource?: WordLimitSource;
  jobSource?: WordLimitSource;
  resumeExtractionMeta?: ExtractionMetaInfo;
  jobExtractionMeta?: ExtractionMetaInfo;
  onResumeTextChange: (text: string) => void;
  onJobTextChange: (text: string) => void;
  onTargetTierChange: (tier: TargetTier) => void;
  onExperienceLevelChange: (level: ExperienceLevel) => void;
  onFileUpload: (file: File, type: 'resume' | 'job') => void;
  onClearResume: () => void;
  onClearJob: () => void;
  onAnalyze: () => void;
  /** AI reading consent toggle, shown above the analyze button when provided. */
  /** AI reads every scan; pause is set when the AI could not answer, with the two ways on. */
  aiReading?: AiReadingProps;
  onImportTalentLensResume?: (text: string, fileName: string) => void;
}

export const AtsInputSection: React.FC<Props> = ({
  resumeText,
  jobText,
  resumeFileName,
  jobFileName,
  resumePageCount,
  jobPageCount,
  targetTier,
  experienceLevel,
  isScanning,
  isFileExtracting,
  stagedStageIndex,
  stagedMessages,
  fileError,
  resumeSource,
  jobSource,
  resumeExtractionMeta,
  jobExtractionMeta,
  onResumeTextChange,
  onJobTextChange,
  onTargetTierChange,
  onExperienceLevelChange,
  onFileUpload,
  onClearResume,
  onClearJob,
  onAnalyze,
  aiReading,
  onImportTalentLensResume,
}) => {
  const phone = useIsPhone();
  const tlResumeText = useTalentLensStore((state) => state.resumeText);
  const tlResumeFileName = useTalentLensStore((state) => state.resumeFileName);
  const talentLensResume = useMemo(() => {
    return tlResumeText ? { text: tlResumeText, fileName: tlResumeFileName } : null;
  }, [tlResumeText, tlResumeFileName]);

  const effectiveResumeSource =
    resumeSource ||
    (resumeFileName?.toLowerCase().includes('talentlens') ||
    resumeFileName?.toLowerCase().includes('resume-final')
      ? 'talentlens'
      : undefined);

  const validation = validateAtsInputs(resumeText, jobText, {
    resumeSource: effectiveResumeSource,
    jobSource,
    isFileExtracting,
    isScanning,
  });

  const {
    canAnalyze,
    resumeOk,
    jdOk,
    resumeWords,
    jdWords,
    resumeMin,
    jdMin,
    resumeMax,
    jdMax,
    disabledReason,
  } = validation;

  const handleLoadSampleResume = () => {
    if (resumeFileName) {
      onClearResume();
    }
    onResumeTextChange(SAMPLE_RESUME_TEXT);
  };

  const handleLoadSampleJd = (presetKey: string) => {
    if (jobFileName) {
      onClearJob();
    }
    if (presetKey === 'senior-backend') {
      onJobTextChange(SAMPLE_JD_SENIOR_BACKEND);
      onExperienceLevelChange('3-6 yrs');
      onTargetTierChange('Top Product');
    } else {
      onJobTextChange(SAMPLE_JD_FULLSTACK);
      onExperienceLevelChange('Fresher');
      onTargetTierChange('Top Product');
    }
  };

  if (phone) {
    return (
      <CheckForm
        resume={{ text: resumeText, fileName: resumeFileName, ready: resumeOk, minWords: resumeMin }}
        job={{ text: jobText, fileName: jobFileName, ready: jdOk, minWords: jdMin }}
        fileError={fileError}
        onResumeText={onResumeTextChange}
        onJobText={onJobTextChange}
        onFile={onFileUpload}
        onClearResume={onClearResume}
        onClearJob={onClearJob}
        onSampleResume={handleLoadSampleResume}
        onSampleJob={handleLoadSampleJd}
        onUseCompaniesResume={
          talentLensResume
            ? () =>
                onImportTalentLensResume
                  ? onImportTalentLensResume(talentLensResume.text, talentLensResume.fileName)
                  : onResumeTextChange(talentLensResume.text)
            : undefined
        }
        tier={targetTier}
        level={experienceLevel}
        onTier={onTargetTierChange}
        onLevel={onExperienceLevelChange}
        ai={aiReading}
        canAnalyze={canAnalyze}
        disabledReason={disabledReason}
        onAnalyze={() => {
          // One resume for the whole app: Companies uses it too, unless it already has its own.
          if (!talentLensResume && resumeText.trim() !== SAMPLE_RESUME_TEXT.trim()) {
            useTalentLensStore.getState().setResume(resumeText, resumeFileName ?? '');
          }
          onAnalyze();
        }}
        scanning={isScanning}
        extracting={isFileExtracting}
        stage={stagedStageIndex}
        stages={stagedMessages}
      />
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {fileError && (
        <div className="max-w-4xl mx-auto p-4 rounded-lg bg-near-black border border-danger/60 flex items-start gap-3 text-danger text-sm">
                    <div className="flex-1">
            <span className="font-semibold">Couldn't read the file fully: </span>
            <span>{fileError}</span>
          </div>
        </div>
      )}

      {/* Target Tier & Experience Level Segmented Selectors */}
      <SegmentedSelectors
        targetTier={targetTier}
        experienceLevel={experienceLevel}
        onTargetTierChange={onTargetTierChange}
        onExperienceLevelChange={onExperienceLevelChange}
      />

      {/* Two Main Input Panels: Resume & Job Description */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-6xl mx-auto">
        <FileDropzone
          type="resume"
          title="Your resume"
          icon={<FileText className="w-5 h-5 stroke-[1.5px]" />}
          text={resumeText}
          fileName={resumeFileName}
          pageCount={resumePageCount}
          wordCount={resumeWords}
          isReady={resumeOk}
          minWords={resumeMin}
          maxWords={resumeMax}
          placeholder="Paste your full resume here, or switch to Upload file for a PDF or DOCX."
          extractionMeta={resumeExtractionMeta}
          onFileUpload={(file) => onFileUpload(file, 'resume')}
          onClear={onClearResume}
          onTextChange={onResumeTextChange}
          talentLensResume={talentLensResume}
          onImportTalentLens={() => {
            if (talentLensResume) {
              if (onImportTalentLensResume) {
                onImportTalentLensResume(talentLensResume.text, talentLensResume.fileName);
              } else {
                onResumeTextChange(talentLensResume.text);
              }
            }
          }}
          onLoadSample={handleLoadSampleResume}
        />

        <FileDropzone
          type="job"
          title="Job description"
          icon={<Search className="w-5 h-5 stroke-[1.5px]" />}
          text={jobText}
          fileName={jobFileName}
          pageCount={jobPageCount}
          wordCount={jdWords}
          isReady={jdOk}
          minWords={jdMin}
          maxWords={jdMax}
          placeholder="Paste the job description here, or try a sample above."
          extractionMeta={jobExtractionMeta}
          onFileUpload={(file) => onFileUpload(file, 'job')}
          onClear={onClearJob}
          onTextChange={onJobTextChange}
          onLoadSample={handleLoadSampleJd}
        />
      </div>

      {/* Main Action CTA Section / Live Scanning State */}
      <div className="flex flex-col items-center justify-center pt-4 pb-6 space-y-4 max-w-xl mx-auto">
        {isScanning ? (
          <div className="p-6 bg-near-black rounded-lg border border-charcoal w-full text-center space-y-4">
            <div className="flex items-center justify-center gap-2.5 text-white font-semibold text-[16px]">
              <span className="h-2 w-2 rounded-full bg-sky animate-pulse" aria-hidden="true" />
              <span>Reading your resume against the job</span>
            </div>
            
            {/* Thin 2px Neon Progress Bar */}
            <div className="w-full bg-black rounded-full h-[2px] overflow-hidden border border-charcoal">
              <div
                className="bg-volt h-full transition-all duration-300"
                style={{
                  width: `${((stagedStageIndex + 1) / stagedMessages.length) * 100}%`,
                }}
              />
            </div>
            
            <p className="text-[13.5px] text-silver">
              {stagedMessages[stagedStageIndex] || 'Checking your resume against the job description...'}
            </p>
          </div>
        ) : (
          <>
            {aiReading?.pause ? (
              <div className="w-full max-w-xl mb-3">
                <AiPauseCard pause={aiReading.pause} onRulesOnly={aiReading.onRulesOnly} onRetry={aiReading.onRetry} />
              </div>
            ) : (
              aiReading && (
                <div className="w-full max-w-xl mb-3">
                  <AiReadingNotice />
                </div>
              )
            )}
            <button
              type="button"
              onClick={onAnalyze}
              disabled={!canAnalyze}
              className={`inline-flex items-center justify-center gap-2.5 px-8 h-12 rounded-xl text-[15px] font-bold transition-colors duration-150 cursor-pointer ${
 !canAnalyze
 ? 'bg-near-black border-charcoal text-silver/40 cursor-not-allowed shadow-none'
 : 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 hover:bg-hover-gray shadow-level-1'
 }`}
            >
              <span>Check my resume</span>
            </button>

            {!canAnalyze && disabledReason && (
              <div
                aria-live="polite"
                className="text-xs text-pale-yellow text-center font-semibold bg-black px-4 py-2 rounded border border-charcoal flex items-center gap-2"
              >
                <span>{disabledReason}</span>
              </div>
            )}

            {canAnalyze && (
              <p className="text-[13.5px] text-silver text-center">
                Every verdict quotes your resume. Nothing is invented.
              </p>
            )}
            <p className="text-[12.5px] text-silver/80 text-center">
              By checking you agree to the <Link to="/terms" className="text-sky hover:underline">terms</Link>. How your resume is handled:{' '}
              <Link to="/privacy" className="text-sky hover:underline">privacy policy</Link>.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
