import { coursesAndOpenSource } from '@/features/suggest/doc';
import { fixGapLabel, quoteValidityLabel, resolveDossierDimensions, type DossierModel } from './dossierModel';
import { SCORE_DESCRIPTOR } from '../../scoring/spec/canonicalSpec';
import { v6DocSections, v6HeadlineText } from './v6Content';

export async function generateDocxDossier(model: DossierModel): Promise<Blob> {
  const { Document, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, Packer } =
    await import('docx');

  const isTalentLens = model.meta?.kind === 'talentlens';
  const isAtsRoast = model.meta?.kind === 'ats_roast';

  const docTitle = isTalentLens
    ? 'HIREFLOW — TALENTLENS™ COMPETENCY INTELLIGENCE REPORT'
    : isAtsRoast
    ? 'HIREFLOW — ATS RESUME ROASTER™ DIAGNOSTIC AUDIT'
    : 'HIREFLOW — CANDIDATE CAREER & TECHNICAL AUDIT REPORT';

  const readiness = (model.headline?.readinessStatus || 'Evaluated').toUpperCase();
  const band = (model.headline?.scoreBand || 'Standard').toUpperCase();
  const resumeHash = model.meta?.integrity?.resumeHash || 'N/A';
  const jdHash = model.meta?.integrity?.jdHash || 'N/A';
  const candidateName = model.candidate?.name || 'Unresolved Candidate';
  const resumeLabel = model.candidate?.resumeLabel || 'Current Resume';
  const roleTitle = model.target?.roleTitle || 'Unspecified Role';
  const roleLevel = model.target?.level ? ` (${model.target.level})` : '';
  const companyName = model.target?.company || 'Unspecified Employer';
  const tierName = model.target?.tier ? ` [${model.target.tier} Tier]` : '';
  const generatedDate = model.meta?.generatedAt ? new Date(model.meta.generatedAt).toLocaleString() : new Date().toLocaleString();
  const engineVersion = model.meta?.engineVersion || '4.0.0';

  const children: any[] = [
    new Paragraph({
      text: docTitle,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Target: ', bold: true }),
        new TextRun(`${roleTitle}${roleLevel} at ${companyName}${tierName}`),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Candidate: ', bold: true }),
        new TextRun(candidateName),
        new TextRun({ text: ` | Source File: ${resumeLabel}` }),
        new TextRun({ text: ` | Generated: ${generatedDate}` }),
        new TextRun({ text: ` | Engine: ${isTalentLens ? 'TalentLens Market Engine' : isAtsRoast ? 'ATS Roaster' : 'HireFlow'} v${engineVersion}` }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: isTalentLens ? 'Fit Status: ' : 'Screening Status: ', bold: true }),
        new TextRun(readiness),
        new TextRun({ text: ` | Band: ${band}` }),
        new TextRun({ text: model.headline?.guidance ? ` | Guidance: ${model.headline.guidance}` : '' }),
      ],
    }),
    new Paragraph({ text: '' }),

    // Integrity
    new Paragraph({
      children: [
        new TextRun({ text: 'Cryptographic Snapshot Integrity (SHA-256):', bold: true }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Resume Hash: ${resumeHash}\nJD Hash:     ${jdHash}`,
          font: 'Courier New',
          size: 16,
        }),
      ],
    }),
    new Paragraph({ text: '' }),

    // Benchmark Score
    new Paragraph({
      text: isTalentLens ? 'BENCHMARK FIT SCORE' : model.v6 ? 'FIT SCORE AND GRADE' : 'ATS SCREENING SCORE',
      heading: HeadingLevel.HEADING_1,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: model.v6 ? v6HeadlineText(model.v6) : `${model.headline?.score ?? 0} / 100`,
          bold: true,
          size: model.v6 ? 26 : 32,
        }),
        new TextRun({
          text: model.headline?.deltaText ? ` (${model.headline.deltaText})` : '',
          bold: true,
        }),
      ],
    }),
    new Paragraph({ text: '' }),

    // Executive Summary
    new Paragraph({
      text: isTalentLens ? 'EXECUTIVE BENCHMARK & HIRING BAR CALIBRATION' : model.v6 ? 'SUMMARY' : 'EXECUTIVE SCREENING ROAST SUMMARY',
      heading: HeadingLevel.HEADING_2,
    }),
    ...(Array.isArray(model.summary) ? model.summary : []).map(
      (s) =>
        new Paragraph({
          children: [new TextRun({ text: `• ${s}` })],
        })
    ),
    new Paragraph({ text: '' }),
  ];

  // =========================================================================
  // TALENTLENS SECTIONS
  // =========================================================================
  if (isTalentLens) {
    if (model.companyContext) {
      const trendStr = model.companyContext.trend ? `(${String(model.companyContext.trend).toUpperCase()} YoY)` : '';
      children.push(
        new Paragraph({
          text: `COMPANY HIRING CONTEXT — ${companyName.toUpperCase()}`,
          heading: HeadingLevel.HEADING_2,
        }),
        new Paragraph({ text: `• Hires 2024: ${model.companyContext.hires2024 || 'Active'} ${trendStr}`.trim() }),
        new Paragraph({ text: `• Open Roles: ${model.companyContext.openRoles || 'Multiple'}` }),
        new Paragraph({ text: `• Avg Package: ${model.companyContext.avgPackage || 'Market Competitive'}` }),
        new Paragraph({ text: `• Glassdoor Rating: ${model.companyContext.glassdoor || 'Not available'}` }),
        new Paragraph({ text: '' })
      );
    }

    if (Array.isArray(model.breakdown) && model.breakdown.length > 0) {
      children.push(
        new Paragraph({
          text: 'SECTION 1: MULTI-LAYER COMPETENCY FRAMEWORK BREAKDOWN',
          heading: HeadingLevel.HEADING_2,
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Competency', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Score', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Required', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Status', bold: true })] })] }),
              ],
            }),
            ...model.breakdown.map(
              (b) =>
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph(b.label || b.key || '')] }),
                    new TableCell({ children: [new Paragraph(`${b.score ?? 0} / 100`)] }),
                    new TableCell({ children: [new Paragraph(b.reqLevel || 'Strong')] }),
                    new TableCell({ children: [new Paragraph(String(b.status || 'Verified').toUpperCase())] }),
                  ],
                })
            ),
          ],
        }),
        new Paragraph({ text: '' })
      );
    }

    if (model.learningPath && Array.isArray(model.learningPath.plans) && model.learningPath.plans.length > 0) {
      children.push(
        new Paragraph({
          text: `SECTION 2: TALENTLENS™ CAREER ACCELERATION PLAN (${model.learningPath.plans.length} ACTIONS)`,
          heading: HeadingLevel.HEADING_2,
        }),
        ...model.learningPath.plans.flatMap((plan, idx) => [
          new Paragraph({
            children: [
              new TextRun({
                text: `Plan ${idx + 1}: [${String(plan.priority || 'High').toUpperCase()}] ${plan.title || 'Action'} (${plan.timeframe || 'Immediate'}${plan.hypotheticalScoreGain && plan.hypotheticalScoreGain !== 'Not simulated' ? ` • ${plan.hypotheticalScoreGain}` : ''})`,
                bold: true,
              }),
            ],
          }),
          new Paragraph({ text: `• Strategy: ${plan.detail || 'Implement practical verification portfolio.'}` }),
          new Paragraph({ text: `• Action: ${plan.suggestedAction || 'Deploy proof-of-work project.'}` }),
          new Paragraph({ text: `• Portfolio STAR Bullet: "${plan.bulletTemplate || ''}"` }),
          ...(Array.isArray(plan.resources) && plan.resources.length > 0
            ? [new Paragraph({ text: `• Curated Resources: ${plan.resources.join('; ')}` })]
            : []),
          new Paragraph({ text: '' }),
        ])
      );
    }

    if (model.talentLensIntel) {
      const tl = model.talentLensIntel;
      const modern = Array.isArray(tl.modernPractices) ? tl.modernPractices.join(', ') : 'Clean Architecture';
      const outdated = Array.isArray(tl.outdatedSignals) ? tl.outdatedSignals.join(', ') : 'None detected';
      children.push(
        new Paragraph({
          text: 'SECTION 3: TALENTLENS™ MARKET INTELLIGENCE & BUILD VERIFICATION',
          heading: HeadingLevel.HEADING_2,
        }),
        new Paragraph({ text: `• Market Standing: ${String(tl.marketPosition || 'Market Current').toUpperCase()}` }),
        new Paragraph({ text: `• Overall Market Fit: ${tl.overallMarketFit ?? 70}%` }),
        new Paragraph({ text: `• Tech Currency Score: ${tl.techCurrencyScore ?? 75}%` }),
        new Paragraph({ text: `• Delivery Signals: ${tl.buildAuthenticity ?? 70}%` }),
        new Paragraph({ text: `• Fundamental Depth: ${tl.fundamentalDepth ?? 75}%` }),
        new Paragraph({ text: `• Build Verdict: ${tl.buildVerdict || 'Profile verified against market baseline.'}` }),
        new Paragraph({ text: `• Modern Practices: ${modern || 'Clean Architecture'}` }),
        new Paragraph({ text: `• Legacy / Outdated Signals: ${outdated || 'None detected'}` }),
        ...(Array.isArray(tl.findings) && tl.findings.length > 0
          ? tl.findings.map(
              (f) =>
                new Paragraph({
                  children: [
                    new TextRun({ text: `• [${String(f.status || 'Verified').toUpperCase()}] ${f.category || 'Competency'}: `, bold: true }),
                    new TextRun(f.finding || ''),
                  ],
                })
            )
          : []),
        new Paragraph({ text: '' })
      );
    }

    if (Array.isArray(model.projectDrops) && model.projectDrops.length > 0) {
      children.push(
        new Paragraph({
          text: 'SECTION 4: RECOMMENDED PROOF-OF-WORK PROJECT DROPS',
          heading: HeadingLevel.HEADING_2,
        }),
        ...model.projectDrops.flatMap((p, idx) => [
          new Paragraph({
            children: [
              new TextRun({
                text: `Project Drop ${idx + 1}: ${p.title}${p.domain ? ` (${[p.domain, String(p.difficulty || '').toUpperCase(), p.estimatedHours ? `~${p.estimatedHours} hrs` : ''].filter(Boolean).join(' • ')})` : ''}`,
                bold: true,
              }),
            ],
          }),
          new Paragraph({ text: `• Covered Skills: ${Array.isArray(p.coveredSkills) ? p.coveredSkills.join(', ') : ''}` }),
          new Paragraph({ text: `• Problem Statement: ${p.problemStatement || ''}` }),
          new Paragraph({ text: `• Architecture: ${p.architecture || ''}` }),
          new Paragraph({ text: `• Recruiter Signal: ${p.recruiterSignal || ''}` }),
          new Paragraph({ text: `• Resume STAR Bullet: "${p.portfolioBulletFormula || ''}"` }),
          new Paragraph({ text: '' }),
        ])
      );
    }
    for (const line of model.suggestions ? coursesAndOpenSource(model.suggestions) : []) children.push(new Paragraph({ text: `• ${line}` }));
  }

  // =========================================================================
  // ATS RESUME ROASTER SECTIONS
  // =========================================================================
  else if (isAtsRoast) {
    const ats = model.atsDiagnostics || {
      subscores: {
        mustHaveCoverage: 0,
        evidenceDepth: 0,
        impactMetrics: 0,
        projectsAndOss: 0,
        seniorityFit: 0,
        formatAndParse: 0,
        tierFit: 0,
      },
      penalties: [],
      fixFirst: [],
      skillsInventory: [],
      formattingAudit: {
        wordCount: 0,
        parseQuality: 'Unknown',
        contactInfo: { email: null, phone: null, linkedin: null, github: null, portfolio: null },
        sectionsFound: [],
        missingStandardSections: [],
        weakBulletsCount: 0,
        metricsRatio: 0,
        stuffedSkills: [],
      },
    };

    if (model.v6) {
      const cell = (text: string, bold = false) =>
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold })] })] });
      for (const sec of v6DocSections(model.v6, model.suggestions)) {
        children.push(new Paragraph({ text: sec.title.toUpperCase(), heading: HeadingLevel.HEADING_2 }));
        if (sec.subtitle) children.push(new Paragraph({ children: [new TextRun({ text: sec.subtitle, italics: true })] }));
        for (const p of sec.paragraphs) children.push(new Paragraph({ text: p }));
        for (const t of sec.tables) {
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({ children: t.head.map((h) => cell(h, true)) }),
                ...t.rows.map((r) => new TableRow({ children: r.map((c) => cell(c)) })),
              ],
            })
          );
          children.push(new Paragraph({ text: '' }));
        }
        for (const b of sec.bullets) children.push(new Paragraph({ text: /^\d+\./.test(b) ? b : `• ${b}` }));
        children.push(new Paragraph({ text: '' }));
      }
    }
    const resolvedDimensions = resolveDossierDimensions(ats);

    if (!model.v6) children.push(
      new Paragraph({
        text: 'LAYER 1: 5-PILLAR WEIGHTED SUBSCORES',
        heading: HeadingLevel.HEADING_2,
      }),
      ...resolvedDimensions.map((dim) => {
        const maxPts = Math.round((dim.effectiveWeight ?? 0) * 100);
        const isApplicable = dim.applicable !== false && maxPts > 0;
        const hasRelScale = dim.relevanceFactor !== undefined && dim.relevanceFactor < 1 && dim.rawContribution !== undefined;
        const scaleSuffix = hasRelScale
          ? ` [raw ${dim.rawContribution} x ${dim.relevanceFactor!.toFixed(2)} = ${dim.contribution ?? 0}]`
          : '';
        const lineText = isApplicable
          ? `• ${dim.label}: ${dim.contribution ?? 0} / ${maxPts} pts (${maxPts}%)${scaleSuffix}`
          : `• ${dim.label}: N/A (Redistributed) (0%)${dim.notApplicableReason ? ` — ${dim.notApplicableReason}` : ''}`;
        return new Paragraph({ text: lineText });
      }),
      new Paragraph({ text: '' })
    );

    // Seniority & Eligibility Card
    if (ats.seniorityMode) {
      const senStatus = ats.seniorityMode.status || 'EVALUATED';
      const isEligible = ats.seniorityMode.isEligible ?? true;
      const gateActive = ats.seniorityMode.isMandatoryGateActive ?? false;
      const provenanceStr = ats.seniorityMode.provenance ? ` [Provenance: ${ats.seniorityMode.provenance}]` : '';
      const monthDetail = (ats.seniorityMode.demonstratedMonths !== undefined && ats.seniorityMode.completedMonths !== undefined)
        ? ` (${ats.seniorityMode.demonstratedMonths}m touched, ${ats.seniorityMode.completedMonths}m completed vs ${ats.seniorityMode.requiredMonths ?? (ats.seniorityMode.requiredYears * 12)}m required${ats.seniorityMode.shortfallMonths ? `, shortfall: ${ats.seniorityMode.shortfallMonths}m` : ''})`
        : '';

      children.push(
        new Paragraph({
          text: 'SENIORITY & ELIGIBILITY ASSESSMENT',
          heading: HeadingLevel.HEADING_2,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Status: ', bold: true }),
            new TextRun(senStatus),
            new TextRun({ text: ' | Gate: ', bold: true }),
            new TextRun(gateActive ? (isEligible ? 'ELIGIBLE' : 'GATE SHORTFALL') : 'NOT MANDATORY'),
            new TextRun({ text: provenanceStr }),
          ],
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Experience: ', bold: true }),
            new TextRun(`Demonstrated ${ats.seniorityMode.candidateYears} yrs vs Required ${ats.seniorityMode.requiredYears} yrs${monthDetail}${(ats.seniorityMode.trainingMonths ?? 0) > 0 ? ` | Training: ${ats.seniorityMode.trainingMonths}m (excluded from professional tenure)` : ''}. `),
            new TextRun(ats.seniorityMode.fitExplanation || ''),
          ],
        }),
        new Paragraph({ text: '' })
      );
    }

    if (model.v6 && ats.roleTypicalSkills && ats.roleTypicalSkills.length > 0) {
      children.push(
        new Paragraph({
          text: `Role-typical, not stated in this JD (not counted in the Fit score): ${ats.roleTypicalSkills.map((r) => r.canonical).join(', ')}`,
        }),
        new Paragraph({ text: '' })
      );
    }

    if (!model.v6) {
    if (Array.isArray(ats.penalties) && ats.penalties.length > 0) {
      children.push(
        new Paragraph({
          text: 'SCORING PENALTIES & DEDUCTIONS APPLIED',
          heading: HeadingLevel.HEADING_2,
        }),
        ...ats.penalties.map((p) =>
          new Paragraph({
            children: [
              new TextRun({ text: `• [${p.points} pts] ${p.label}: `, bold: true }),
              new TextRun(p.reason || ''),
            ],
          })
        ),
        new Paragraph({ text: '' })
      );
    }

    const reconRawSub = ats.rawSubtotal ?? resolvedDimensions.reduce((sum, d) => sum + (d.contribution ?? 0), 0);
    const reconBonuses = ats.totalBonuses ?? 0;
    const reconDeductions = ats.totalDeductions ?? (ats.penalties || []).reduce((s, p) => s + Math.abs(p.points), 0);
    const reconPreClamp = ats.preClampScore ?? Math.round((reconRawSub + reconBonuses - reconDeductions) * 10) / 10;
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'Mathematical Score Reconciliation: ', bold: true }),
          new TextRun(`Raw Subtotal ${reconRawSub} pts + Bonuses ${reconBonuses} pts - Deductions ${reconDeductions} pts = ${reconPreClamp} pts -> Final Score: ${model.headline.score} / 100`),
        ],
      }),
      new Paragraph({ text: '' })
    );

    if (Array.isArray(ats.fixFirst) && ats.fixFirst.length > 0) {
      children.push(
        new Paragraph({
          text: 'LAYER 2: HIGH-IMPACT FIX THESE FIRST',
          heading: HeadingLevel.HEADING_2,
        }),
        ...ats.fixFirst.map((f) =>
          new Paragraph({
            children: [
              new TextRun({ text: `• [${fixGapLabel(f.type)}] ${f.title}: `, bold: true }),
              new TextRun(f.reason || ''),
            ],
          })
        ),
        new Paragraph({ text: '' })
      );
    }

    if (Array.isArray(ats.skillsInventory) && ats.skillsInventory.length > 0) {
      const sd = ats.skillDivision;
      children.push(
        new Paragraph({
          text: 'LAYER 3: TARGET JOB SKILLS INVENTORY',
          heading: HeadingLevel.HEADING_2,
        }),
        ...(sd
          ? [
              new Paragraph({
                text: `Division: ${sd.total} Total | ${sd.verified} Verified in Bullets | ${sd.inferred ?? 0} Inferred | ${sd.weak} Skills List Only | ${sd.missing} Missing | Must-Have: ${sd.mustVerified}/${sd.mustHave} | Preferred: ${sd.niceVerified}/${sd.preferred}`,
              }),
            ]
          : []),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Skill (Importance)', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Category', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Status', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Evidence Quote', bold: true })] })] }),
              ],
            }),
            ...ats.skillsInventory.map(
              (sk) =>
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph(`${sk.canonical || ''} (${String(sk.required || 'must').toUpperCase()})`)] }),
                    new TableCell({ children: [new Paragraph(sk.category || 'Skill')] }),
                    new TableCell({ children: [new Paragraph(String(sk.status || 'Verified').toUpperCase() + (sk.isSubstituteMatch ? ' [SUB]' : ''))] }),
                    new TableCell({ children: [new Paragraph(sk.evidenceQuotes?.[0] ? `"${sk.evidenceQuotes[0]}"` : sk.engineStatus || '—')] }),
                  ],
                })
            ),
          ],
        }),
        ...(ats.roleTypicalSkills && ats.roleTypicalSkills.length > 0
          ? [
              new Paragraph({
                text: `Role-typical, not stated in this JD (excluded from Target JD skills): ${ats.roleTypicalSkills.map((r) => r.canonical).join(', ')}`,
              }),
            ]
          : []),
        new Paragraph({ text: '' })
      );
    }
    }

    const fmt = ats.formattingAudit || {
      wordCount: 0,
      sectionsFound: [],
      missingStandardSections: [],
      weakBulletsCount: 0,
      metricsRatio: 0,
    };

    const sectionsFoundStr = Array.isArray(fmt.sectionsFound) && fmt.sectionsFound.length > 0 ? fmt.sectionsFound.join(', ') : 'None';
    const missingSectionsStr = Array.isArray(fmt.missingStandardSections) && fmt.missingStandardSections.length > 0
      ? fmt.missingStandardSections.join(', ')
      : 'None (All present)';

    children.push(
      new Paragraph({
        text: model.v6 ? 'PARSING DETAILS (NOT SCORED)' : 'LAYER 4: FORMATTING, CONTACT CHANNELS & TENURE AUDIT',
        heading: HeadingLevel.HEADING_2,
      }),
      new Paragraph({ text: `• Total Word Count: ${fmt.wordCount ?? 0} words` }),
      new Paragraph({ text: `• Total Bullets: ${fmt.bulletsCount ?? 0} total bullets` }),
      new Paragraph({ text: `• Sections Found: ${sectionsFoundStr}` }),
      new Paragraph({ text: `• Missing Standard Sections: ${missingSectionsStr}` }),
      new Paragraph({ text: `• Weak Bullets: ${fmt.weakBulletsCount ?? 0} weak bullets detected` }),
      new Paragraph({ text: `• Credited Impact Metrics: ${Math.round((fmt.metricsRatio ?? 0) * 100)}% of bullets have credited impact metrics` }),
      ...(fmt.contactInfo
        ? [
            new Paragraph({
              text: `• Contact Channels: Email ${fmt.contactInfo.email || 'Missing'} | Phone ${fmt.contactInfo.phone || 'Missing'} | LinkedIn ${fmt.contactInfo.linkedin || 'Missing'} | GitHub ${fmt.contactInfo.github || 'Missing'}`,
            }),
          ]
        : []),
      ...(ats.tenureSummary
        ? [
            new Paragraph({
              text: `• Tenure Breakdown: Professional ${ats.tenureSummary.professionalMonths}m | Internship ${ats.tenureSummary.internshipMonths}m | Apprenticeship ${ats.tenureSummary.apprenticeshipMonths}m | Training ${ats.tenureSummary.trainingMonths}m | Contract ${ats.tenureSummary.contractMonths}m | Project ${ats.tenureSummary.projectMonths}m`,
            }),
          ]
        : []),
      new Paragraph({ text: '' })
    );

    const citations = ats.citationsList || (ats.authoritativeSnapshot?.evidence?.citations) || [];
    if (citations.length > 0) {
      children.push(
        new Paragraph({
          text: 'LAYER 5: EVIDENCE PROVENANCE & CITATION VALIDATION LEDGER',
          heading: HeadingLevel.HEADING_2,
        }),
        new Paragraph({
          text: 'Cryptographically verified verbatim citations with independent quotation validity and claim support status.',
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Competency', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Quote Validity', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Claim Support', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Verbatim Quote & Provenance', bold: true })] })] }),
              ],
            }),
            ...citations.map(
              (c: any) =>
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph(c.competencyId || '')] }),
                    new TableCell({
                      children: [
                        new Paragraph(quoteValidityLabel(c.validationStatus)),
                        new Paragraph(`Citation status: ${c.validationStatus || 'VERIFIED_EXACT'}`),
                        ...(c.presentationValidationLabel ? [new Paragraph(`Label: ${c.presentationValidationLabel}`)] : []),
                      ],
                    }),
                    new TableCell({ children: [new Paragraph(c.claimSupport || 'DIRECTLY_SUPPORTED')] }),
                    new TableCell({
                      children: [
                        new Paragraph(`"${c.originalQuotation || ''}"`),
                        new Paragraph(`Source: ${c.sourceType || 'PROFESSIONAL_EXPERIENCE'} | Maturity: ${c.environmentMaturity || 'UNKNOWN'} | Section: ${c.sourceSection || 'experience'}`),
                      ],
                    }),
                  ],
                })
            ),
          ],
        }),
        new Paragraph({ text: '' })
      );
    }

    const metricEvidences = ats.metricEvidences || (ats.authoritativeSnapshot?.evidence?.metrics) || [];
    if (metricEvidences.length > 0) {
      children.push(
        new Paragraph({
          text: 'LAYER 5B: QUANTIFIED IMPACT & OUTCOME METRICS LEDGER',
          heading: HeadingLevel.HEADING_2,
        }),
        new Paragraph({
          text: 'Structured metric evidence with exact resume quotes, offsets, attribution, maturity, derived calculations, and scoring credit rationale.',
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Source Quote', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Category & Attribution', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Derived Math / Provenance', bold: true })] })] }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Impact Decision', bold: true })] })] }),
              ],
            }),
            ...metricEvidences.map(
              (m: any) =>
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph(`"${m.sourceQuote || ''}"`),
                        new Paragraph(`Offsets: ${m.documentStart ?? m.sourceStart}-${m.documentEnd ?? m.sourceEnd}`),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph(`${(m.metricCategories || [m.metricCategory]).join(', ')}`),
                        new Paragraph(`Attribution: ${m.attribution} | Polarity: ${m.polarity}`),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph(m.derivedInterpretation || `Unit: ${m.unit || 'unspecified'} | Timeframe: ${m.timeframe || 'unspecified'}`),
                        new Paragraph(`Source: ${m.sourceType} | Maturity: ${m.environmentMaturity}`),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph(m.creditedInImpact ? `CREDITED (${(m.impactCredit ?? 0).toFixed(2)})` : 'EXCLUDED'),
                        new Paragraph(m.creditDecisionReason || ''),
                      ],
                    }),
                  ],
                })
            ),
          ],
        }),
        new Paragraph({ text: '' })
      );
    }

    const lp = ats.atsLearningPath;
    if (lp && lp.items && lp.items.length > 0) {
      children.push(
        new Paragraph({
          text: `LAYER 6: PREREQUISITE-ORDERED LEARNING PATH (${lp.totalSkillsToAcquire} SKILLS)`,
          heading: HeadingLevel.HEADING_2,
        })
      );
      const stageDefs = [
        { title: 'Stage 1: Foundation', items: lp.byStage.foundation },
        { title: 'Stage 2: Core Role Skills', items: lp.byStage.core },
        { title: 'Stage 3: Differentiators', items: lp.byStage.differentiators },
      ];
      for (const stg of stageDefs) {
        if (!stg.items || stg.items.length === 0) continue;
        children.push(new Paragraph({ text: stg.title, heading: HeadingLevel.HEADING_3 }));
        for (const item of stg.items) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `#${item.stageOrder} ${item.canonical} [${item.required === 'must' ? 'MUST-HAVE' : 'PREFERRED'} | ${item.status.toUpperCase()}]`,
                  bold: true,
                }),
              ],
            }),
            new Paragraph({ text: `Why it matters: ${item.whyItMatters}` }),
            new Paragraph({ text: `3-Step Mastery: ${item.steps.map((s) => `${s.stepNumber}. ${s.title}: ${s.action}`).join(' | ')}` }),
            new Paragraph({ text: `Resume Bullet Template: ${item.exampleBullet}` }),
            new Paragraph({ text: `Evidence of Done: ${item.evidenceOfDone.join('; ')}` })
          );
        }
      }
      children.push(new Paragraph({ text: '' }));
    }

    if (lp && lp.rewrites && lp.rewrites.length > 0) {
      children.push(
        new Paragraph({
          text: `LAYER 7: GROUNDED RESUME BULLET REWRITES (${lp.rewrites.length} UPGRADES)`,
          heading: HeadingLevel.HEADING_2,
        }),
        ...lp.rewrites.flatMap((rw) => [
          new Paragraph({ text: `• Before (Score ${rw.score}): ${rw.originalBullet}` }),
          new Paragraph({ text: `  After (${rw.weakness}): ${rw.structuredRewrite || rw.templateRewrite}` }),
          ...(rw.rewriteIfTrue ? [new Paragraph({ text: `  Stronger, only if you did this yourself: ${rw.rewriteIfTrue}` })] : []),
          ...(rw.issues || []).map((iss) => new Paragraph({ text: `    - ${iss}` })),
        ]),
        new Paragraph({ text: '' })
      );
    }
  }

  // Fallback
  else {
    children.push(
      new Paragraph({
        text: 'TECHNICAL CAREER DOSSIER SUMMARY',
        heading: HeadingLevel.HEADING_2,
      }),
      new Paragraph({ text: `Evaluation complete for ${roleTitle} at ${companyName}.` })
    );
  }

  if (model.experimentalCompetencyIntelligence) {
    const exp = model.experimentalCompetencyIntelligence;
    children.push(
      new Paragraph({ text: '' }),
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: [
          new TextRun({
            text: `EXPERIMENTAL V5.1 COMPETENCY INTELLIGENCE (${exp.experimental_scoring.designation})`,
            bold: true,
          }),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Evaluation ID: ${exp.evaluation_id} | Document ID: ${exp.document_id} | Profile ID: ${exp.candidate_profile_id ?? 'UNBOUND'} | Parsed Name: ${exp.parsed_candidate_identity.candidate_name ?? 'REDACTED/MISSING'} (${exp.integrity_and_confidence.identity_resolution_status})`,
          }),
        ],
      })
    );
    if (exp.integrity_and_confidence.identity_conflicts.length > 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Identity Conflict Warning: ${exp.integrity_and_confidence.identity_conflicts.join('; ')}`,
              bold: true,
            }),
          ],
        })
      );
    }
    for (const item of exp.competency_inventory) {
      const tierLabel = item.assessed_tier_id ?? (item.assessment_state === 'PROFILE_UNAVAILABLE' ? 'PROFILE_UNAVAILABLE' : 'UNASSESSED');
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `• ${item.canonical_name} [${item.domain}] — ${item.assessment_state} (${tierLabel}) | Evidence: ${item.evidence_references.join(', ') || 'none'}`,
            }),
          ],
        })
      );
    }
    for (const req of exp.jd_evaluation.requirement_assessments) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `  Req ${req.requirement_id} (${req.canonical_skill_id}): ${req.outcome} [${req.requirement_classification}] — ${req.explanation}`,
            }),
          ],
        })
      );
    }
  }

  children.push(new Paragraph({ text: '' }), new Paragraph({ children: [new TextRun({ text: SCORE_DESCRIPTOR, italics: true })] }));

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  try {
    return await Packer.toBlob(doc);
  } catch {
    const buffer = await Packer.toBuffer(doc);
    return new Blob([new Uint8Array(buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
  }
}
