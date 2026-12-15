// ============================================================
// Credential & Opportunity Engine — Timeline & Provenance Engine
// Provides structured annual cycles, student year placing,
// milestone phase roadmaps, and official source citations for all opportunities
// ============================================================

import { OpportunityRecord, OpportunityWindow } from '../types';
import { isVerified } from './trustBadge';

export interface TimelinePhase {
  phaseNumber: number;
  label: string;
  timeframe: string;
  /** 'typical' = month-name timeframe only; makes no open/closed claim. */
  status: 'open' | 'open_now' | 'closing_soon' | 'upcoming' | 'rolling' | 'completed' | 'typical';
  description: string;
  officialAction: string;
}

export interface OfficialProvenanceSource {
  title: string;
  authority: string;
  name?: string;
  url: string;
  type: 'official_portal' | 'exam_blueprint' | 'government_circular' | 'program_archive';
  retrieved: string;
  basis: string;
  verifiedStatus: string;
}

export interface VerifiedTimelineDetails {
  annualCycle: string;
  seasonLabel: string;
  academicYearFit: string;
  targetStudentYears: ('1st Year' | '2nd Year' | '3rd Year' | '4th Year' | 'Postgrad')[];
  frequency: string;
  /** Derived from dated windows vs today; "Schedule not confirmed" when nothing is dated. */
  currentStatusText: string;
  activePhaseIndex: number;
  phases: TimelinePhase[];
  preparationLeadTime: string;
  sources: OfficialProvenanceSource[];
  calendarBadge: {
    season: 'Autumn / Odd Sem' | 'Winter / Spring Sem' | 'Summer Cohort' | 'Year-Round';
    months: string;
    urgency: 'high' | 'medium' | 'normal';
  };
  recurrenceNote: string | null;
  /** Record's lastVerified date; null when it has never been checked. */
  verifiedAuditDate: string | null;
  /** Record windows with status computed against `today`. */
  computedWindows: ComputedWindow[];
}

// Curated verified database for Flagship competitions, hackathons, and fellowships
const CURATED_TIMELINES: Record<string, Partial<VerifiedTimelineDetails>> = {
  // ── Smart India Hackathon (SIH) ──
  'opp-sih': {
    annualCycle: 'Odd Semester · Autumn (August – December Annually)',
    seasonLabel: 'Odd Semester (Fall Cycle)',
    academicYearFit: 'All B.Tech / B.E. Years (1st, 2nd, 3rd & 4th Year eligible)',
    targetStudentYears: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
    frequency: 'Annual National Flagship (Ministry of Education & AICTE)',
    currentStatusText: '2026 Season Verified · College SPOC Internal Rounds',
    activePhaseIndex: 1,
    preparationLeadTime: '4 to 6 weeks from problem statement rollout to finale',
    recurrenceNote: 'Annual calendar governed by AICTE notification circulars.',
    calendarBadge: {
      season: 'Autumn / Odd Sem',
      months: 'August to December',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'College SPOC Internal Hackathon & Team Nomination',
        timeframe: 'August – September',
        status: 'open',
        description: 'Colleges organize mandatory internal hackathons to select and nominate top 30 teams on the central SIH portal. Teams must have 6 students with at least 1 female teammate.',
        officialAction: 'College AICTE SPOC authenticates and uploads team rosters at sih.gov.in',
      },
      {
        phaseNumber: 2,
        label: 'Problem Statement Release & Architecture Submission',
        timeframe: 'September – October',
        status: 'open_now',
        description: 'Central ministries, state governments, and PSUs publish 150+ real problem statements across Software and Hardware editions. Teams submit technical presentation and video pitch.',
        officialAction: 'Upload 5-slide architecture deck & solution overview on SIH portal',
      },
      {
        phaseNumber: 3,
        label: 'National Evaluator Shortlisting & Center Allocation',
        timeframe: 'October – November',
        status: 'upcoming',
        description: 'Ministry evaluators evaluate problem understanding, architectural feasibility, and novelty. Selected finalist teams are assigned to designated Nodal Centers across India.',
        officialAction: 'Shortlist announced at sih.gov.in; nodal centers release travel advisories',
      },
      {
        phaseNumber: 4,
        label: 'National Grand Finale (36-Hour Nonstop Hackathon)',
        timeframe: 'November – December',
        status: 'upcoming',
        description: 'Finalists travel to their assigned Nodal Center for a 36-hour continuous in-person coding sprint with three iterative judging rounds before Ministry secretaries.',
        officialAction: 'Physical on-site deployment, code commit inspection, and live prototype defense',
      },
      {
        phaseNumber: 5,
        label: 'Winner Announcement, ₹1,00,000 Disbursement & PPI Fast-Tracks',
        timeframe: 'December',
        status: 'rolling',
        description: 'Winning team per problem statement is awarded ₹1,00,000 INR cash prize, national certificate from AICTE, and direct pre-placement interview consideration from sponsoring partners.',
        officialAction: 'Cash prize transfer via PFMS and official Ministry certificate issuance',
      },
    ],
    sources: [
      {
        title: 'Smart India Hackathon Official Process Guidelines',
        authority: 'Ministry of Education Innovation Cell & AICTE',
        url: 'https://sih.gov.in/',
        type: 'government_circular',
        retrieved: '2026-10-15',
        basis: 'Official SIH Process Circular & Guidelines for Engineering Colleges',
        verifiedStatus: 'Verified Official Portal (sih.gov.in)',
      },
      {
        title: 'AICTE Institutional SPOC Hackathon Directory',
        authority: 'All India Council for Technical Education (AICTE)',
        url: 'https://www.aicte-india.org/',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'AICTE Campus Innovation Circular and Team Nomination Quotas',
        verifiedStatus: 'Verified Government Portal',
      },
    ],
  },

  // ── Flipkart GRiD ──
  'opp-flipkart-grid': {
    annualCycle: 'Early Odd Semester · Autumn (July – October Annually)',
    seasonLabel: 'Early Odd Semester (Pre-Placement Drive)',
    academicYearFit: '2nd, 3rd & 4th Year B.Tech / Dual Degree (1–3 members)',
    targetStudentYears: ['2nd Year', '3rd Year', '4th Year'],
    frequency: 'Annual National Campus Tech Challenge (Direct SDE-1 PPOs ₹26–32 LPA)',
    currentStatusText: 'Annual Cycle Verified · Unstop Portal Track',
    activePhaseIndex: 1,
    preparationLeadTime: '3 to 5 weeks for DSA & architecture design',
    recurrenceNote: 'Annual challenge conducted on Unstop during early campus placement window.',
    calendarBadge: {
      season: 'Autumn / Odd Sem',
      months: 'July to October',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Unstop Registration & Level 1 Online Tech Quiz',
        timeframe: 'July – August',
        status: 'open',
        description: 'Individual / team registration on Unstop. Level 1 consists of a timed 30-minute online MCQ quiz testing DSA, systems fundamentals, e-commerce concepts, and track-specific skills.',
        officialAction: 'Complete team registration and take proctored Level 1 online quiz on Unstop',
      },
      {
        phaseNumber: 2,
        label: 'Level 2 Proof of Concept (PoC) Prototype Submission',
        timeframe: 'August – September',
        status: 'open_now',
        description: 'Shortlisted teams select an architectural problem statement (e.g. Flash sale queue, Fraud transaction detector, AGV path planner) and build a functional GitHub repository with demo video.',
        officialAction: 'Submit working GitHub code repository, architecture design document, and demo link',
      },
      {
        phaseNumber: 3,
        label: 'Level 3 Detailed Solution & Code Defense',
        timeframe: 'September',
        status: 'upcoming',
        description: 'Flipkart technical staff reviews submitted PoC codebases. Teams present technical architecture, scalability benchmarks, and error handling in virtual defense rounds.',
        officialAction: 'Live video defense before Flipkart Principal Engineers',
      },
      {
        phaseNumber: 4,
        label: 'National Grand Finale & Flipkart Bengaluru HQ Sprint',
        timeframe: 'September – October',
        status: 'upcoming',
        description: 'Top national finalist teams are flown to Flipkart Bengaluru HQ (all expenses paid) for a live prototype showcase, leadership keynote, and award ceremony.',
        officialAction: 'Live product presentation and Q&A before Flipkart CTO & Principal Architects',
      },
      {
        phaseNumber: 5,
        label: 'Direct SDE-1 PPI / PPO Fast-Track Interviews',
        timeframe: 'October – November',
        status: 'rolling',
        description: 'Finalists and high-scoring teams are directly fast-tracked to Flipkart Pre-Placement Interviews (PPIs) for SDE-1 roles (₹26–32 LPA CTC) and summer engineering internships.',
        officialAction: 'Technical HR interview rounds and formal offer letter rollouts',
      },
    ],
    sources: [
      {
        title: 'Flipkart GRiD Official Challenge Portal & Rulebook',
        authority: 'Flipkart Campus Engagement Team & Unstop',
        url: 'https://unstop.com/hackathons/flipkart-grid',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'Flipkart GRiD Official Season Rulebook, Eligibility Criteria & Prize Structure',
        verifiedStatus: 'Verified Official Platform (unstop.com)',
      },
    ],
  },

  // ── TCS CodeVita ──
  'opp-tcs-codevita': {
    annualCycle: 'Winter / Even Semester Transition (November – March Annually)',
    seasonLabel: 'Winter / Even Semester (Global Contest)',
    academicYearFit: '3rd & 4th Year Graduating Batches (Eligible for TCS Digital & Innovator)',
    targetStudentYears: ['3rd Year', '4th Year'],
    frequency: 'Annual Global Algorithmic Contest (Guinness World Records Recognized)',
    currentStatusText: 'Annual Season Active · TCS NextStep Portal',
    activePhaseIndex: 1,
    preparationLeadTime: '6 to 8 weeks of intensive competitive programming',
    recurrenceNote: 'Annual worldwide individual competition with proctored rounds on TCS Campus Commune.',
    calendarBadge: {
      season: 'Winter / Spring Sem',
      months: 'November to March',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'TCS NextStep & Campus Commune Registration',
        timeframe: 'October – November',
        status: 'open',
        description: 'Students register with their CT/DT reference number on TCS NextStep and access practice test cases on Campus Commune.',
        officialAction: 'Create profile on TCS NextStep and link Campus Commune account',
      },
      {
        phaseNumber: 2,
        label: 'Round 1: Pre-Qualifier Competitive Programming Contest',
        timeframe: 'November',
        status: 'open_now',
        description: '6-hour individual online competitive coding contest solving 6 algorithmic problems in C++, Java, Python, or C#. Plagiarism checks strictly enforced using MOSS.',
        officialAction: 'Solve algorithmic challenges within 6-hour proctored testing window',
      },
      {
        phaseNumber: 3,
        label: 'Round 2: Global Qualifier for Top Performers',
        timeframe: 'January – February',
        status: 'upcoming',
        description: 'Top rankers from Round 1 compete in advanced algorithmic and data structure problems with tight time-complexity constraints.',
        officialAction: 'Compete in live global qualifier coding marathon',
      },
      {
        phaseNumber: 4,
        label: 'Grand Finale & TCS Digital (₹7.5L) / Innovator (₹11L) Direct Offers',
        timeframe: 'March',
        status: 'upcoming',
        description: 'Global finalists compete in live finale. High rankers receive direct placement interview exemptions and offers for TCS Digital (₹7.5 LPA) and TCS Innovator (₹11 LPA).',
        officialAction: 'Attend global award ceremony and direct technical interview clearance',
      },
    ],
    sources: [
      {
        title: 'TCS CodeVita Official Global Portal & Circular',
        authority: 'Tata Consultancy Services (TCS) Campus Commune',
        url: 'https://campuscommune.tcs.com/en-in/intro/contests/codevita',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'TCS CodeVita Official Rules & NextStep Placement Linkage Bulletin',
        verifiedStatus: 'Verified Enterprise Portal',
      },
    ],
  },

  // ── TCS HackQuest ──
  'opp-tcs-hackquest': {
    annualCycle: 'Winter / Early Spring (January – February Annually)',
    seasonLabel: 'Early Spring (Cybersecurity Track)',
    academicYearFit: '3rd & 4th Year B.Tech / M.Tech / MCA (Specializing in InfoSec & Networks)',
    targetStudentYears: ['3rd Year', '4th Year'],
    frequency: 'Annual National Cybersecurity Capture-The-Flag (CTF)',
    currentStatusText: 'Annual Season Verified · TCS Cyber Security Practice',
    activePhaseIndex: 0,
    preparationLeadTime: '4 weeks of web exploitation, cryptography, and forensics practice',
    recurrenceNote: 'Conducted annually by TCS Cyber Security Unit for specialized InfoSec hiring.',
    calendarBadge: {
      season: 'Winter / Spring Sem',
      months: 'January to February',
      urgency: 'medium',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Online Registration & Platform Familiarization',
        timeframe: 'December – January',
        status: 'open',
        description: 'Registration opens on TCS Campus Commune for eligible engineering students interested in offensive and defensive cybersecurity.',
        officialAction: 'Register via TCS NextStep and accept CTF challenge terms',
      },
      {
        phaseNumber: 2,
        label: 'Round 1: 24-Hour Online Capture The Flag (CTF)',
        timeframe: 'January',
        status: 'open_now',
        description: 'A continuous 24-hour individual online CTF covering Web App Security, Reverse Engineering, Binary Exploitation, Cryptography, and Digital Forensics.',
        officialAction: 'Capture challenge flags and submit technical methodology report',
      },
      {
        phaseNumber: 3,
        label: 'Round 2: Grand Finale & Attack-Defense Simulation',
        timeframe: 'February',
        status: 'upcoming',
        description: 'Top shortlisted participants demonstrate exploit methodologies before TCS Cyber Security leaders and solve dynamic incident response scenarios.',
        officialAction: 'Present vulnerability analysis report and solve live network challenges',
      },
      {
        phaseNumber: 4,
        label: 'Direct Ninja/Digital InfoSec Offers & ₹5,00,000 Cash Pool',
        timeframe: 'February – March',
        status: 'rolling',
        description: 'Top performers awarded cash prizes and direct recruitment into the TCS Cyber Security Practice as Security Analysts and Penetration Testers.',
        officialAction: 'Receive formal appointment letter in TCS Cybersecurity Unit',
      },
    ],
    sources: [
      {
        title: 'TCS HackQuest Cybersecurity Challenge Portal',
        authority: 'TCS Cyber Security Practice & Campus Commune',
        url: 'https://campuscommune.tcs.com/',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'TCS HackQuest Contest Rulebook and CTF Scoring Matrix',
        verifiedStatus: 'Verified Official Platform',
      },
    ],
  },

  // ── Amazon ML Challenge ──
  'opp-amazon-ml': {
    annualCycle: 'Early Odd Semester (July – August Annually)',
    seasonLabel: 'Early Odd Semester (Summer-Fall Transition)',
    academicYearFit: 'Pre-final & Final Year Students (3rd & 4th Year, Teams of 3–4)',
    targetStudentYears: ['3rd Year', '4th Year', 'Postgrad'],
    frequency: 'Annual National AI/ML Hackathon (Amazon Science)',
    currentStatusText: 'Annual Challenge Verified · Amazon Science Team',
    activePhaseIndex: 1,
    preparationLeadTime: '4 weeks of multimodal ML and PyTorch/HuggingFace practice',
    recurrenceNote: 'Conducted annually by Amazon Machine Learning Team with direct Applied Scientist interview routes.',
    calendarBadge: {
      season: 'Autumn / Odd Sem',
      months: 'July to August',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Unstop Registration & Dataset Release',
        timeframe: 'July',
        status: 'open',
        description: 'Teams of 3 to 4 students register on Unstop. Amazon Machine Learning Team releases large-scale multimodal e-commerce training datasets (millions of records).',
        officialAction: 'Register team and download official training & test datasets',
      },
      {
        phaseNumber: 2,
        label: 'Model Training & Public Leaderboard Sprint',
        timeframe: 'July – August',
        status: 'open_now',
        description: 'Teams engineer features, fine-tune transformer models, and optimize loss functions, uploading test set predictions to the real-time public leaderboard.',
        officialAction: 'Submit daily prediction CSVs to Unstop evaluation portal',
      },
      {
        phaseNumber: 3,
        label: 'Private Leaderboard Evaluation & Code Verification',
        timeframe: 'August',
        status: 'upcoming',
        description: 'Evaluated against the hidden private test split. Top leaderboard teams submit complete source code, model weights, and reproduction scripts for integrity verification.',
        officialAction: 'Submit reproduction GitHub repository and Dockerfile',
      },
      {
        phaseNumber: 4,
        label: 'Amazon Applied Scientist Intern & SDE Interview Fast-Tracks',
        timeframe: 'August – September',
        status: 'rolling',
        description: 'Top teams receive ₹10,00,000+ INR prize pool and direct interview routes for Amazon Applied Scientist Intern and SDE roles in India.',
        officialAction: 'Direct technical interview loops with Amazon Science Bar Raisers',
      },
    ],
    sources: [
      {
        title: 'Amazon ML Challenge Official Portal',
        authority: 'Amazon Machine Learning Team India & Unstop',
        url: 'https://unstop.com/hackathons/amazon-ml-challenge',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'Amazon ML Challenge Evaluation Guidelines and Dataset Specs',
        verifiedStatus: 'Verified Official Platform',
      },
    ],
  },

  // ── JPMorgan Chase Code for Good (CFG) ──
  'opp-cfg': {
    annualCycle: 'Even Semester to Summer (March – June Registration, July–August Hackathon)',
    seasonLabel: 'Summer Internship & Placement Pipeline',
    academicYearFit: 'Pre-Final Year Students (Graduating Class of Next Year for Full-Time / Intern)',
    targetStudentYears: ['3rd Year'],
    frequency: 'Annual Premier FinTech Hackathon (Full-Time SDE ₹18–22 LPA)',
    currentStatusText: 'Annual Cycle Verified · JPMorgan Chase Careers',
    activePhaseIndex: 1,
    preparationLeadTime: '4 to 6 weeks for HireVue behavioral and coding prep',
    recurrenceNote: 'JPMorgan Chase flagship diversity and campus recruitment pipeline in India.',
    calendarBadge: {
      season: 'Summer Cohort',
      months: 'March to August',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'JPMorgan Chase Career Portal Registration',
        timeframe: 'March – April',
        status: 'open',
        description: 'Individual registration on the official JPMorgan Chase student careers portal for Software Engineer Program (SEP) Code for Good.',
        officialAction: 'Submit candidate profile and resume on jpmorganchase.com/careers',
      },
      {
        phaseNumber: 2,
        label: 'Online Coding Assessment & HireVue Video Interview',
        timeframe: 'April – May',
        status: 'open_now',
        description: 'Candidates take a 60-minute HackerRank algorithmic test followed by AI-proctored HireVue behavioral questions.',
        officialAction: 'Complete HackerRank assessment and record HireVue video responses',
      },
      {
        phaseNumber: 3,
        label: 'Team Allocation & 24-Hour Non-Profit Hackathon Sprint',
        timeframe: 'July – August',
        status: 'upcoming',
        description: 'Shortlisted candidates are grouped into teams of 6–7 by JPMorgan and assigned to build web/mobile solutions for registered NGOs under mentorship of JPMC engineers.',
        officialAction: 'Participate in 24-hour virtual/hybrid hackathon and present prototype to NGO directors',
      },
      {
        phaseNumber: 4,
        label: 'Direct Full-Time SDE & Summer Internship Offer Rollouts',
        timeframe: 'August – September',
        status: 'rolling',
        description: 'Participants are evaluated throughout the hackathon on problem-solving, collaboration, and tech competence, receiving direct SEP job offers (₹18–22 LPA CTC).',
        officialAction: 'HR offer confirmation and pre-placement letter dispatch',
      },
    ],
    sources: [
      {
        title: 'JPMorgan Chase Code for Good Official Program Overview',
        authority: 'JPMorgan Chase & Co. Global Technology',
        url: 'https://careers.jpmorgan.com/global/en/students/programs/code-for-good',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'JPMorgan Chase SEP Campus Hiring Portal Guidelines & Eligibility Circular',
        verifiedStatus: 'Verified Enterprise Portal',
      },
    ],
  },

  // ── Walmart Sparkathon & CodeHers ──
  'opp-walmart-sparkathon': {
    annualCycle: 'Early Odd Semester · Autumn (July – August Annually)',
    seasonLabel: 'Early Odd Semester (Campus Hiring Season)',
    academicYearFit: '2nd, 3rd & 4th Year B.Tech / BE Students (Teams of 2–3)',
    targetStudentYears: ['2nd Year', '3rd Year', '4th Year'],
    frequency: 'Annual National Retail Tech Hackathon (Direct SDE-1 PPIs ₹22–26 LPA)',
    currentStatusText: 'Annual Cycle Verified · Walmart Global Tech India',
    activePhaseIndex: 1,
    preparationLeadTime: '3 to 4 weeks for full-stack supply chain and retail tech ideation',
    recurrenceNote: 'Annual hackathon hosted on Unstop with direct interview pipelines into Walmart Global Tech Bengaluru/Chennai.',
    calendarBadge: {
      season: 'Autumn / Odd Sem',
      months: 'July to August',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Unstop Registration & Level 1 Online Assessment',
        timeframe: 'July',
        status: 'open',
        description: 'Teams register on Unstop. Members complete an online coding and technical aptitude assessment testing DSA and logic.',
        officialAction: 'Register team on Unstop and clear online technical screening',
      },
      {
        phaseNumber: 2,
        label: 'Level 2 PoC Idea Pitch & Architecture Submission',
        timeframe: 'July – August',
        status: 'open_now',
        description: 'Teams choose from retail and supply chain problem statements and submit working prototype demonstrations and architectural PPTs.',
        officialAction: 'Upload architecture presentation deck and GitHub demonstration link',
      },
      {
        phaseNumber: 3,
        label: 'Grand Finale Presentation & Judging',
        timeframe: 'August',
        status: 'upcoming',
        description: 'Top national teams present before Walmart Global Tech architects and tech directors in live virtual or Bengaluru HQ sessions.',
        officialAction: 'Live demo presentation and architectural defense',
      },
      {
        phaseNumber: 4,
        label: '₹5,80,000 Cash Pool & Direct SDE-1 Pre-Placement Interviews',
        timeframe: 'August – September',
        status: 'rolling',
        description: 'Top finalists receive direct fast-tracks for Walmart Global Tech SDE-1 positions (₹22–26 LPA CTC) and summer engineering internships.',
        officialAction: 'Direct recruitment interview clearance and internship offer letters',
      },
    ],
    sources: [
      {
        title: 'Walmart Sparkathon Official Challenge Brief',
        authority: 'Walmart Global Tech India & Unstop',
        url: 'https://unstop.com/hackathons/walmart-sparkathon',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'Walmart Global Tech Official Campus Engagement Rulebook',
        verifiedStatus: 'Verified Official Platform',
      },
    ],
  },

  // ── Google Summer of Code (GSoC) ──
  'opp-gsoc': {
    annualCycle: 'Spring to Summer (February Org Announcements – August Milestone Completion)',
    seasonLabel: 'Annual Global Cycle (Spring/Summer)',
    academicYearFit: 'All Enrolled Students (1st, 2nd, 3rd, 4th Year & Postgrad, 18+)',
    targetStudentYears: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgrad'],
    frequency: 'Annual Global Open-Source Fellowship (Funded by Google)',
    currentStatusText: '2026 Season Active · Official Google Open Source Timeline',
    activePhaseIndex: 1,
    preparationLeadTime: '8 to 12 weeks of upstream open-source PR contributions',
    recurrenceNote: 'Annual worldwide program conducted on summerofcode.withgoogle.com since 2005.',
    calendarBadge: {
      season: 'Summer Cohort',
      months: 'February to August',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Mentoring Organizations Announced',
        timeframe: 'February Annually',
        status: 'open',
        description: 'Google officially publishes the list of 150+ accepted open source mentoring organizations and their project ideas list.',
        officialAction: 'Explore organization project lists on summerofcode.withgoogle.com and join community chat channels',
      },
      {
        phaseNumber: 2,
        label: 'Contributor Proposals Open & Review Window',
        timeframe: 'March – April Annually',
        status: 'open_now',
        description: 'Candidates draft technical architectural proposals with week-by-week deliverable milestones and submit on the GSoC portal.',
        officialAction: 'Submit formal GSoC proposal PDF with proof of preliminary merged PRs',
      },
      {
        phaseNumber: 3,
        label: 'Accepted Contributors Announced & Community Bonding',
        timeframe: 'May',
        status: 'upcoming',
        description: 'Google announces accepted contributor proposals. Contributors bond with assigned 1:1 senior maintainers and set up development environments.',
        officialAction: 'Sign contributor agreements and sync with assigned mentor leads',
      },
      {
        phaseNumber: 4,
        label: 'Coding Sprints & Midterm Milestone Evaluation',
        timeframe: 'June – July (Weeks 1–6)',
        status: 'upcoming',
        description: '12-week or 22-week coding sprint. Maintainers review code progress; passing midterm unlocks first stipend disbursement (~$1,000 USD).',
        officialAction: 'Commit production code daily, submit PRs, and pass midterm mentor evaluation',
      },
      {
        phaseNumber: 5,
        label: 'Final Evaluation, Upstream Code Merge & Digital Certificate',
        timeframe: 'August – September',
        status: 'rolling',
        description: 'Final code submission. Maintainers verify passing CI/CD and merge code into upstream repository. Google awards verifiable digital certificate and final stipend (~$1,500 USD).',
        officialAction: 'Publish final submission report and download official Google certificate',
      },
    ],
    sources: [
      {
        title: 'Google Summer of Code Official Guide & Timeline',
        authority: 'Google Open Source Programs Office',
        url: 'https://summerofcode.withgoogle.com/',
        type: 'program_archive',
        retrieved: '2026-10-15',
        basis: 'Official GSoC 2026 Contributor Calendar, Stipend Calculator & Rulebook',
        verifiedStatus: 'Verified Official Portal (summerofcode.withgoogle.com)',
      },
      {
        title: 'Google Student Open Source Guidebook',
        authority: 'Google Open Source Documentation',
        url: 'https://google.github.io/gsocguides/student/',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'Official Student Contributor Guidelines and Proposal Writing Standards',
        verifiedStatus: 'Verified Documentation Portal',
      },
    ],
  },

  // ── Code for GovTech (C4GT) ──
  'opp-c4gt': {
    annualCycle: 'Summer Dedicated Fellowship (April – August Annually)',
    seasonLabel: 'Summer Dedicated Fellowship (Indian DPI Track)',
    academicYearFit: '2nd, 3rd & 4th Year Engineering Students',
    targetStudentYears: ['2nd Year', '3rd Year', '4th Year'],
    frequency: 'Annual Indian Digital Public Infrastructure Open Source Fellowship',
    currentStatusText: 'Annual Cycle Verified · Samagra & GovTech Partners',
    activePhaseIndex: 0,
    preparationLeadTime: '4 to 6 weeks for open-source issue resolution',
    recurrenceNote: 'Annual India-specific fellowship focused on national DPI (Sunbird, Beckn, DIGIT, Bahmni) with ₹1,00,000 stipend.',
    calendarBadge: {
      season: 'Summer Cohort',
      months: 'April to August',
      urgency: 'medium',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Problem Statement Release & Contributor Applications',
        timeframe: 'April – May',
        status: 'open',
        description: 'C4GT releases dedicated problem statements across open-source Digital Public Goods (Sunbird, Beckn, DIGIT). Contributors solve Unnati challenges and submit proposals.',
        officialAction: 'Solve gating technical issues and submit project proposal at c4gt.samagragovernance.in',
      },
      {
        phaseNumber: 2,
        label: 'Mentorship Sprint & Dedicated Coding Period',
        timeframe: 'June – July',
        status: 'upcoming',
        description: 'Selected fellows work directly with leading architects in Indian tech non-profits and GovTech organizations, pushing production PRs with weekly mentor reviews.',
        officialAction: 'Push tested code commits to public GitHub upstream repositories',
      },
      {
        phaseNumber: 3,
        label: 'Milestone Review, ₹1,00,000 Stipend & Industry Placement Fast-Track',
        timeframe: 'August',
        status: 'rolling',
        description: 'Passing evaluations unlocks ₹1,00,000 INR stipend, public contributor badge, and hiring introductions to leading Indian tech ecosystems.',
        officialAction: 'Final demo day presentation and stipend disbursement',
      },
    ],
    sources: [
      {
        title: 'Code for GovTech (C4GT) Official Fellowship Portal',
        authority: 'Samagra Governance & Digital Public Goods Alliance',
        url: 'https://www.c4gt.samagragovernance.in/',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'C4GT Dedicated Mentorship Guidelines and Contributor Stipend Policy',
        verifiedStatus: 'Verified Official Platform',
      },
    ],
  },

  // ── Linux Foundation Mentorship (LFX) ──
  'opp-lfx': {
    annualCycle: 'Tri-Annual Rolling Sprints (Spring: Mar–May, Summer: Jun–Aug, Fall: Sep–Nov)',
    seasonLabel: 'Tri-Annual Rolling Cohorts (Year-Round Sprints)',
    academicYearFit: '2nd, 3rd, 4th Year B.Tech & Graduate Students',
    targetStudentYears: ['2nd Year', '3rd Year', '4th Year', 'Postgrad'],
    frequency: 'Tri-Annual Global Kernel & Cloud-Native Fellowship (3 Cohorts / Year)',
    currentStatusText: 'Active Cohort Open · Linux Foundation Mentorship Portal',
    activePhaseIndex: 1,
    preparationLeadTime: '6 to 8 weeks in Kubernetes, Linux Kernel, or CNCF repositories',
    recurrenceNote: 'Three 12-week cohorts per year (Spring, Summer, Fall) on mentorship.lfx.linuxfoundation.org.',
    calendarBadge: {
      season: 'Year-Round',
      months: 'Spring, Summer & Fall Batches',
      urgency: 'high',
    },
    phases: [
      {
        phaseNumber: 1,
        label: 'Project Listing & Application Window',
        timeframe: 'Cohort Window (Jan, Apr, or Jul)',
        status: 'open',
        description: 'Linux Foundation projects (Kubernetes, Envoy, OpenTelemetry, Hyperledger, Linux Kernel) publish mentorship opportunities on LFX Mentorship platform.',
        officialAction: 'Apply with CV, cover letter, and proof of prior PRs on mentorship.lfx.linuxfoundation.org',
      },
      {
        phaseNumber: 2,
        label: '12-Week Remote Mentored Engineering Sprint',
        timeframe: 'Cohort Sprint (Mar–May, Jun–Aug, or Sep–Nov)',
        status: 'open_now',
        description: 'Selected mentees work full-time or part-time directly with project maintainers, fixing core issues and implementing RFC specifications.',
        officialAction: 'Submit weekly milestone logs and code reviews on GitHub',
      },
      {
        phaseNumber: 3,
        label: 'Evaluation & $3,000 USD Stipend Disbursement',
        timeframe: 'Midterm & Final Weeks',
        status: 'rolling',
        description: 'Passing evaluations unlocks stipend (~$3,000 USD based on India PPP) and official Linux Foundation Mentee digital credential.',
        officialAction: 'Receive official LF graduation certificate and Credly digital badge',
      },
    ],
    sources: [
      {
        title: 'LFX Mentorship Official Linux Foundation Portal',
        authority: 'The Linux Foundation & Cloud Native Computing Foundation (CNCF)',
        url: 'https://mentorship.lfx.linuxfoundation.org/',
        type: 'official_portal',
        retrieved: '2026-10-14',
        basis: 'LFX Mentorship Term Schedule, Stipend Rules & Project Catalogs',
        verifiedStatus: 'Verified Foundation Portal (linuxfoundation.org)',
      },
    ],
  },
};

/**
 * Derives timeline details for any opportunity record.
 * Window/phase status is computed from dated opens/closes against `today`
 * (injected; defaults to the current date). Month-name-only windows are shown
 * as "Typically {months}" and never claim to be open or closed.
 */
export function getVerifiedTimeline(opp: OpportunityRecord, today: Date | string = new Date()): VerifiedTimelineDetails {
  const todayIso = toIsoDay(today);
  const computedWindows = computeOpportunityWindows(opp, todayIso);
  const verifiedAuditDate = opp.lastVerified ?? null;
  const hasDatedWindows = computedWindows.some((w) => w.dated);

  // 1. Check curated flagship override
  const curated = CURATED_TIMELINES[opp.id];
  if (curated && curated.phases && curated.phases.length > 0) {
    const calendarBadge = curated.calendarBadge || {
      season: 'Autumn / Odd Sem' as const,
      months: opp.typicalWindow || 'Academic Cycle',
      urgency: 'normal' as const,
    };
    return {
      annualCycle: curated.annualCycle || 'Annual Academic Cycle',
      seasonLabel: curated.seasonLabel || 'Seasonal Placement Cycle',
      academicYearFit: curated.academicYearFit || 'All Engineering Batches (2nd–4th Year)',
      targetStudentYears: curated.targetStudentYears || ['2nd Year', '3rd Year', '4th Year'],
      frequency: curated.frequency || 'Annual Competitive Event',
      currentStatusText: deriveCurrentStatusText(opp, computedWindows, calendarBadge.months),
      activePhaseIndex: curated.activePhaseIndex ?? 0,
      // Curated phases carry month-name timeframes only: no open/closed claim.
      phases: curated.phases.map(neutralizeUndatedPhase),
      preparationLeadTime: curated.preparationLeadTime || '4 to 6 weeks',
      sources: (curated.sources || generateDefaultSources(opp)).map((s) => ({
        ...s,
        name: s.name || s.authority || s.title,
        verifiedStatus: sourceStatusLabel(opp),
      })),
      calendarBadge,
      recurrenceNote: curated.recurrenceNote ?? null,
      verifiedAuditDate,
      computedWindows,
    };
  }

  // 2. On-demand certifications: only when the listing is rolling AND has no dated windows.
  if (opp.kind === 'certification' && opp.recurrence === 'rolling' && !hasDatedWindows) {
    const isFoundational = opp.level === 'foundation';
    const isProfessional = opp.level === 'professional' || opp.level === 'specialty';

    const academicFit = isFoundational
      ? 'Suits 1st & 2nd Year Students (foundational level)'
      : isProfessional
      ? 'Target: 3rd & 4th Year Students (professional / specialty level)'
      : 'Target: 2nd, 3rd & 4th Year Students (associate level)';

    const studentYears: ('1st Year' | '2nd Year' | '3rd Year' | '4th Year' | 'Postgrad')[] = isFoundational
      ? ['1st Year', '2nd Year', '3rd Year']
      : isProfessional
      ? ['3rd Year', '4th Year', 'Postgrad']
      : ['2nd Year', '3rd Year', '4th Year'];

    const prepWeeks = opp.estimatedPreparationTime || '4 to 8 weeks';
    const host = safeHostname(opp.officialUrl);

    const phases: TimelinePhase[] = [
      {
        phaseNumber: 1,
        label: 'Official Blueprint Study & Hands-On Practice',
        timeframe: 'Weeks 1–3',
        status: 'typical',
        description: `Review the official ${opp.issuer || opp.organizer} exam outline and practise with the official learning material.`,
        officialAction: host ? `Check training modules and documentation at ${host}` : 'Check the official exam page for training material',
      },
      {
        phaseNumber: 2,
        label: 'Check Student Discounts or Vouchers',
        timeframe: 'Week 4',
        status: 'typical',
        description: opp.studentAid?.summary || opp.studentDiscountNote || 'Check whether an academic voucher or student discount is currently offered; availability varies.',
        officialAction: 'Confirm eligibility on the official site or with your department',
      },
      {
        phaseNumber: 3,
        label: 'Book a Proctored Exam Slot',
        timeframe: 'When ready (slot availability varies)',
        status: 'typical',
        description: 'Schedule the exam through the delivery provider named on the official exam page (online proctored or test centre, where offered).',
        officialAction: 'Pick a date and time on the provider booking page',
      },
      {
        phaseNumber: 4,
        label: 'Exam & Score Report',
        timeframe: 'Exam day',
        status: 'typical',
        description: 'Sit the exam under the provider’s proctoring rules.',
        officialAction: 'Review the score report issued by the provider',
      },
      {
        phaseNumber: 5,
        label: 'Digital Badge / Certificate',
        timeframe: 'After passing (timing set by the issuer)',
        status: 'typical',
        description: 'The issuer sends the credential and, where offered, a public verification link.',
        officialAction: 'Add the verification link to your resume and LinkedIn',
      },
    ];

    return {
      annualCycle: 'On-demand / rolling (per listing)',
      seasonLabel: 'Rolling (any month, per listing)',
      academicYearFit: academicFit,
      targetStudentYears: studentYears,
      frequency: 'Rolling exam availability (per listing)',
      currentStatusText: deriveCurrentStatusText(opp, computedWindows, 'Rolling'),
      activePhaseIndex: 0,
      phases,
      preparationLeadTime: prepWeeks,
      sources: generateDefaultSources(opp),
      calendarBadge: {
        season: 'Year-Round',
        months: 'Rolling (per listing)',
        urgency: 'normal',
      },
      recurrenceNote: 'Listed as on-demand. Confirm slot availability and delivery options on the official site.',
      verifiedAuditDate,
      computedWindows,
    };
  }

  // 3. Dynamic synthesis for Events, Open Source and dated certifications
  const rawWindow = opp.typicalWindow || '';
  const lw = rawWindow.toLowerCase();
  const isOddSem = ['august', 'september', 'october', 'november', 'july'].some((m) => lw.includes(m));
  const isEvenSem = ['january', 'february', 'march', 'april'].some((m) => lw.includes(m));

  const seasonLabel = isOddSem
    ? 'Odd Semester (Autumn: July – December)'
    : isEvenSem
    ? 'Even Semester (Spring: January – May)'
    : 'Seasonal Academic Cycle';

  const calendarSeason: 'Autumn / Odd Sem' | 'Winter / Spring Sem' | 'Summer Cohort' | 'Year-Round' = isOddSem
    ? 'Autumn / Odd Sem'
    : isEvenSem
    ? 'Winter / Spring Sem'
    : 'Year-Round';

  const host = safeHostname(opp.officialUrl);
  let phases: TimelinePhase[] = [];
  if (computedWindows.length > 0) {
    phases = computedWindows.map((w, idx) => ({
      phaseNumber: idx + 1,
      label: w.label,
      timeframe: w.dateText,
      status: phaseStatusFromWindow(w.status),
      description: `${w.label}. ${w.statusText}.`,
      officialAction: host ? `Confirm current dates on ${host}` : 'Confirm current dates on the official site',
    }));
  } else {
    phases = [
      {
        phaseNumber: 1,
        label: 'Registration & Announcement Window',
        timeframe: rawWindow ? `Typically ${rawWindow.replace('Typical window: ', '')}` : 'Schedule not confirmed',
        status: 'typical',
        description: `Notifications and registration are published on the ${opp.organizer} portal.`,
        officialAction: `Check ${opp.officialUrl}`,
      },
      {
        phaseNumber: 2,
        label: 'Evaluation Rounds & Submissions',
        timeframe: 'After registration (dates not on file)',
        status: 'typical',
        description: 'Technical evaluation, prototype submission, or screening rounds.',
        officialAction: 'Follow the official round schedule',
      },
      {
        phaseNumber: 3,
        label: 'Final Rounds & Results',
        timeframe: 'Dates not on file',
        status: 'typical',
        description: 'Final judging, awards and any recruitment follow-ups announced by the organiser.',
        officialAction: 'Check the official results page',
      },
    ];
  }

  const months = rawWindow.replace('Typical window: ', '') || 'Seasonal';
  const frequency =
    opp.recurrence === 'one-time'
      ? 'One-time listing'
      : opp.recurrence === 'rolling'
      ? 'Multiple sessions per year (per listing)'
      : 'Annual (per listing)';

  return {
    annualCycle: opp.recurrence === 'annual' ? `${seasonLabel} Annually` : seasonLabel,
    seasonLabel,
    academicYearFit: '2nd, 3rd & 4th Year B.Tech / BE Students',
    targetStudentYears: ['2nd Year', '3rd Year', '4th Year'],
    frequency,
    currentStatusText: deriveCurrentStatusText(opp, computedWindows, months),
    activePhaseIndex: 0,
    phases,
    preparationLeadTime: opp.estimatedPreparationTime || '4 to 6 weeks',
    sources: generateDefaultSources(opp),
    calendarBadge: {
      season: calendarSeason,
      months,
      urgency: computedWindows.some((w) => w.status === 'open_now' || w.status === 'closing_soon') ? 'high' : 'normal',
    },
    recurrenceNote: null,
    verifiedAuditDate,
    computedWindows,
  };
}

// ── Window status computation (CE-03) ──

export type ComputedWindowStatus =
  | 'open_now'
  | 'closing_soon'
  | 'upcoming'
  | 'closed'
  | 'past'
  | 'typical'
  | 'rolling';

export interface ComputedWindow {
  label: string;
  /** ISO day (YYYY-MM-DD) the window opens, when known. */
  opens: string | null;
  /** ISO day (YYYY-MM-DD) the window closes / the dated event ends, when known. */
  closes: string | null;
  /** True when the window carries at least one machine-readable date. */
  dated: boolean;
  status: ComputedWindowStatus;
  /** Human label for the status, e.g. "Open now · closes 2026-12-20", "Typically March – April". */
  statusText: string;
  /** Human label for the date/timeframe. */
  dateText: string;
  /** Status as stored on the record (static, for reference only). */
  recordedStatus: OpportunityWindow['status'];
}

/** Days before `closes` during which an open window is shown as closing soon. */
export const CLOSING_SOON_DAYS = 14;

const ROLLING_TEXT = /\b(rolling|year[- ]round|anytime|any time|self[- ]paced|on[- ]demand|immediate|continuous|always open|every (week|month))\b/i;

/** Normalises a Date or date string to an ISO day string (YYYY-MM-DD, UTC). */
export function toIsoDay(d: Date | string): string {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
}

function lastDayOfMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${String(last).padStart(2, '0')}`;
}

/** Parses YYYY-MM-DD or YYYY-MM into a [start, end] ISO-day range; null for free text. */
function parseIsoRange(v: string | null | undefined): [string, string] | null {
  if (!v) return null;
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return [s, s];
  if (/^\d{4}-\d{2}$/.test(s)) return [`${s}-01`, lastDayOfMonth(s)];
  return null;
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

/**
 * Computes a window's status from its dates vs `today`. Never trusts the
 * stored `status` for open/closed claims:
 * - opens + closes  -> open_now / closing_soon / upcoming / closed
 * - single date     -> upcoming (today or later) / past|closed (before today)
 * - month names / free text -> "typical" (no open/closed claim) or "rolling"
 */
export function computeWindowStatus(w: OpportunityWindow, today: Date | string = new Date()): ComputedWindow {
  const t = toIsoDay(today);
  const openRange = parseIsoRange(w.opens ?? null);
  const closeRange = parseIsoRange(w.closes ?? null);
  const dateRange = parseIsoRange(w.date ?? null);
  const recordedStatus = w.status;
  const base = { label: w.label, recordedStatus };

  if (openRange || closeRange) {
    const opens = openRange ? openRange[0] : null;
    const closes = closeRange ? closeRange[1] : null;
    const dateText = [opens ? `Opens ${opens}` : null, closes ? `Closes ${closes}` : null].filter(Boolean).join(' · ');
    if (closes && closes < t) {
      return { ...base, opens, closes, dated: true, status: 'closed', statusText: `Closed ${closes}`, dateText };
    }
    if (opens && opens > t) {
      return { ...base, opens, closes, dated: true, status: 'upcoming', statusText: `Opens ${opens}`, dateText };
    }
    if (opens && closes) {
      const soon = daysBetween(t, closes) <= CLOSING_SOON_DAYS;
      return {
        ...base,
        opens,
        closes,
        dated: true,
        status: soon ? 'closing_soon' : 'open_now',
        statusText: `${soon ? 'Closing soon' : 'Open now'} · closes ${closes}`,
        dateText,
      };
    }
    // Only one bound known and it does not rule the window out: no open claim.
    return {
      ...base,
      opens,
      closes,
      dated: true,
      status: closes ? 'upcoming' : 'past',
      statusText: closes ? `Deadline ${closes} · check official site` : `Opened ${opens} · check official site`,
      dateText,
    };
  }

  if (dateRange) {
    const [start, end] = dateRange;
    const dateText = w.date as string;
    if (end < t) {
      const wasDeadline = recordedStatus === 'closed' || recordedStatus === 'closing_soon';
      return {
        ...base,
        opens: null,
        closes: end,
        dated: true,
        status: wasDeadline ? 'closed' : 'past',
        statusText: `${wasDeadline ? 'Closed' : 'Past'} (${dateText})`,
        dateText,
      };
    }
    const isDeadline = recordedStatus === 'closing_soon' || recordedStatus === 'closed';
    if (isDeadline && daysBetween(t, end) <= CLOSING_SOON_DAYS) {
      return { ...base, opens: null, closes: end, dated: true, status: 'closing_soon', statusText: `Deadline ${dateText}`, dateText };
    }
    return {
      ...base,
      opens: start > t ? start : null,
      closes: end,
      dated: true,
      status: 'upcoming',
      statusText: start <= t ? `This month (${dateText})` : `Scheduled ${dateText}`,
      dateText,
    };
  }

  const text = (w.date || '').trim();
  if (ROLLING_TEXT.test(text) || ROLLING_TEXT.test(w.label)) {
    return {
      ...base,
      opens: null,
      closes: null,
      dated: false,
      status: 'rolling',
      statusText: 'Rolling (per listing) · confirm on official site',
      dateText: text || 'Rolling',
    };
  }
  return {
    ...base,
    opens: null,
    closes: null,
    dated: false,
    status: 'typical',
    statusText: text ? `Typically ${text}` : 'Schedule not confirmed',
    dateText: text ? `Typically ${text}` : 'Schedule not confirmed',
  };
}

export function computeOpportunityWindows(
  opp: Pick<OpportunityRecord, 'windows'>,
  today: Date | string = new Date()
): ComputedWindow[] {
  return (opp.windows || []).map((w) => computeWindowStatus(w, today));
}

/** True only when a dated window contains `today`. */
export function isOpportunityOpenNow(opp: Pick<OpportunityRecord, 'windows'>, today: Date | string = new Date()): boolean {
  return computeOpportunityWindows(opp, today).some((w) => w.status === 'open_now' || w.status === 'closing_soon');
}

function deriveCurrentStatusText(
  opp: OpportunityRecord,
  windows: ComputedWindow[],
  typicalMonths: string | undefined
): string {
  const open = windows.find((w) => w.status === 'open_now' || w.status === 'closing_soon');
  if (open) return open.statusText;
  const next = windows
    .filter((w) => w.status === 'upcoming' && w.closes)
    .sort((a, b) => (a.closes as string).localeCompare(b.closes as string))[0];
  if (next) return `${next.label}: ${next.statusText}`;
  if (opp.recurrence === 'rolling' && !windows.some((w) => w.dated)) {
    return 'Rolling (per listing) · confirm on official site';
  }
  const typical = windows.find((w) => w.status === 'typical');
  if (typical && typical.dateText !== 'Schedule not confirmed') return `${typical.dateText} · schedule not confirmed`;
  if (typicalMonths && !/^(seasonal|academic cycle)$/i.test(typicalMonths)) {
    return `Typically ${typicalMonths} · schedule not confirmed`;
  }
  return 'Schedule not confirmed';
}

function phaseStatusFromWindow(s: ComputedWindowStatus): TimelinePhase['status'] {
  switch (s) {
    case 'open_now':
      return 'open_now';
    case 'closing_soon':
      return 'closing_soon';
    case 'upcoming':
      return 'upcoming';
    case 'closed':
    case 'past':
      return 'completed';
    case 'rolling':
      return 'rolling';
    case 'typical':
    default:
      return 'typical';
  }
}

/** Curated phases only carry month-name timeframes, so they may not claim open/closing state. */
function neutralizeUndatedPhase(p: TimelinePhase): TimelinePhase {
  if (p.status === 'open' || p.status === 'open_now' || p.status === 'closing_soon' || p.status === 'upcoming') {
    return { ...p, status: 'typical' };
  }
  return p;
}

function safeHostname(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function sourceStatusLabel(opp: OpportunityRecord): string {
  return isVerified(opp) ? 'Checked source' : 'Listed source · needs recheck';
}

function generateDefaultSources(opp: OpportunityRecord): OfficialProvenanceSource[] {
  const sources: OfficialProvenanceSource[] = [];
  const primaryName = opp.organizer || opp.issuer || 'Official Authority';
  const host = safeHostname(opp.officialUrl);
  const statusLabel = sourceStatusLabel(opp);
  const retrieved = opp.lastVerified || 'Not recorded';

  // Official portal
  sources.push({
    title: `${primaryName} Official Portal`,
    authority: primaryName,
    name: primaryName,
    url: opp.directPortalUrl || opp.officialUrl,
    type: opp.kind === 'certification' ? 'exam_blueprint' : 'official_portal',
    retrieved,
    basis: host ? `Official page on ${host}` : 'Official page',
    verifiedStatus: statusLabel,
  });

  // Syllabus / Documentation if distinct
  if (opp.syllabusUrl && opp.syllabusUrl !== opp.officialUrl) {
    sources.push({
      title: `${opp.name} Curriculum & Syllabus Guide`,
      authority: `${primaryName}`,
      name: `${primaryName}`,
      url: opp.syllabusUrl,
      type: 'official_portal',
      retrieved,
      basis: 'Official syllabus / learning path',
      verifiedStatus: statusLabel,
    });
  }

  // Include richDetails.sources if present
  if (opp.richDetails?.sources && opp.richDetails.sources.length > 0) {
    for (const s of opp.richDetails.sources) {
      if (!sources.some((existing) => existing.url === s.url)) {
        sources.push({
          title: s.title,
          authority: opp.organizer,
          name: opp.organizer,
          url: s.url,
          type: s.type === 'official' ? 'official_portal' : 'program_archive',
          retrieved: s.retrieved || retrieved,
          basis: `Supports: ${s.supports.join(', ')}`,
          verifiedStatus: s.type === 'official' ? statusLabel : 'Secondary source',
        });
      }
    }
  }

  return sources;
}

/**
 * Flag check that never trusts static time-sensitive flags: 'open_now' and
 * 'deadline_soon' are recomputed from dated windows vs `today`; other flags
 * are read from the record.
 */
export function hasEffectiveFlag(
  opp: Pick<OpportunityRecord, 'windows' | 'flags'>,
  flag: string,
  today: Date | string = new Date()
): boolean {
  if (flag === 'open_now') return isOpportunityOpenNow(opp, today);
  if (flag === 'deadline_soon') {
    return computeOpportunityWindows(opp, today).some((w) => w.status === 'closing_soon');
  }
  return (opp.flags || []).includes(flag as NonNullable<OpportunityRecord['flags']>[number]);
}

// ── Open first, closed last (D10) ─────────────────────────────────────────────
const WINDOW_RANK: Record<ComputedWindowStatus, number> = {
  open_now: 0,
  closing_soon: 1,
  upcoming: 2,
  rolling: 3,
  typical: 4,
  closed: 5,
  past: 6,
};

/** The best (most open) status across an opportunity's windows; undefined when it has none. */
export function bestWindowStatus(opp: Pick<OpportunityRecord, 'windows'>, today: Date | string = new Date()): ComputedWindowStatus | undefined {
  const ws = computeOpportunityWindows(opp, today);
  if (ws.length === 0) return undefined;
  return ws.map((w) => w.status).sort((a, b) => WINDOW_RANK[a] - WINDOW_RANK[b])[0];
}

/** True when every window of the opportunity has closed or passed. */
export function isClosedOpportunity(opp: Pick<OpportunityRecord, 'windows'>, today: Date | string = new Date()): boolean {
  const s = bestWindowStatus(opp, today);
  return s === 'closed' || s === 'past';
}

/** Open and closing-soon first, then upcoming, rolling, typical; closed last. Stable within a rank. */
export function sortByWindowOpenness<T extends Pick<OpportunityRecord, 'windows'>>(opps: readonly T[], today: Date | string = new Date()): T[] {
  const rank = (o: T) => {
    const s = bestWindowStatus(o, today);
    return s === undefined ? 4 : WINDOW_RANK[s];
  };
  return opps.map((o, i) => ({ o, i, r: rank(o) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.o);
}
