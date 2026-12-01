import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';

type EngineChoice = 'legacy_v4' | 'pillar_v5';

function parseArgs(): { engine: EngineChoice; out: string } {
  const args = process.argv.slice(2);
  let engine: EngineChoice = 'legacy_v4';
  let out = '';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--engine' && args[i + 1]) {
      const val = args[i + 1];
      if (val === 'legacy_v4' || val === 'pillar_v5') {
        engine = val;
      } else {
        throw new Error(`Invalid --engine value: ${val}. Expected legacy_v4 | pillar_v5`);
      }
      i++;
    } else if (args[i] === '--out' && args[i + 1]) {
      out = args[i + 1];
      i++;
    }
  }

  if (!out) {
    out =
      engine === 'legacy_v4'
        ? 'tests/ats/baselines/legacy-v4.json'
        : 'tests/ats/baselines/post-v5.json';
  }

  return { engine, out };
}

function snapshotPair(
  runAtsEngine: any,
  pairId: string,
  resumeId: string,
  jdId: string,
  category: string,
  resumeText: string,
  jdText: string,
  engine: EngineChoice
) {
  const res = runAtsEngine(resumeText, jdText, { scoringEngine: engine });
  if (!res.success) {
    throw new Error(`Engine failed on ${pairId}: ${res.error} - ${res.message}`);
  }
  const r = res.result;

  return {
    pairId,
    resumeId,
    jdId,
    category,
    engine,
    detectedTitle: r.jobAnalysis?.detectedTitle ?? null,
    detectedLevel: r.jobAnalysis?.detectedLevel ?? null,
    employerName: r.jobAnalysis?.employerName ?? null,
    sections: (r.sections || []).map((s: any) => ({
      type: s.type,
      sectionId: s.sectionId,
      rawTitle: s.rawTitle,
    })),
    entryIds: (r.provenance?.entries || []).map((e: any) => e.entryId),
    skillInventory: (r.skillResults || []).map((s: any) => ({
      skillId: s.skillId,
      canonical: s.canonical,
      required: s.required,
      status: s.status,
      engineStatus: s.matchResult?.status ?? null,
      matchMethod: s.matchResult?.matchMethod ?? null,
      evidenceQuotes: s.evidenceQuotes || [],
    })),
    compositeInferences: (r.skillResults || [])
      .filter((s: any) => s.status === 'inferred')
      .map((s: any) => ({
        skillId: s.skillId,
        canonical: s.canonical,
        evidenceQuotes: s.evidenceQuotes || [],
      })),
    roleDefaultSkills: (r.inferredRecommendations || []).map((s: any) => ({
      skillId: s.skillId,
      canonical: s.canonical,
    })),
    formatMetrics: {
      wordCount: r.formatAudit?.wordCount ?? 0,
      bulletsCount: r.formatAudit?.bulletsCount ?? 0,
      weakBulletsCount: r.formatAudit?.weakBulletsCount ?? 0,
      metricsRatio: r.formatAudit?.metricsRatio ?? 0,
      sectionsFound: r.formatAudit?.sectionsFound ?? [],
      missingStandardSections: r.formatAudit?.missingStandardSections ?? [],
    },
    dimensions: r.subscores ?? {},
    activeWeights: r.activeWeights ?? null,
    tracePillars:
      r.trace?.pillars?.map((p: any) => ({
        pillarId: p.id,
        label: p.label,
        applicable: p.applicable,
        rawScore: p.rawScore,
        nominalWeight: p.nominalWeight,
        effectiveWeight: p.effectiveWeight,
        weightedContribution: p.contribution,
      })) ?? null,
    finalScore: r.score ?? 0,
    band: r.band ?? null,
    actionPlanItems: (r.fixFirst || []).map((a: any) => ({
      title: a.title,
      type: a.type,
      reason: a.reason,
      skillId: a.skillId,
    })),
  };
}

async function main() {
  const { engine, out } = parseArgs();
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });

  try {
    const { runAtsEngine } = await vite.ssrLoadModule('/src/features/ats/engine/index.ts');
    const { CORPUS_PAIRS } = await vite.ssrLoadModule('/tests/ats/corpus/pairs.ts');
    const { CORPUS_RESUMES } = await vite.ssrLoadModule('/tests/ats/corpus/resumes.ts');
    const { CORPUS_JDS } = await vite.ssrLoadModule('/tests/ats/corpus/jds.ts');

    const pairsRecord: Record<string, any> = {};
    for (const pair of CORPUS_PAIRS) {
      pairsRecord[pair.id] = snapshotPair(
        runAtsEngine,
        pair.id,
        pair.resumeId,
        pair.jdId,
        pair.category,
        pair.resume.text,
        pair.jd.text,
        engine
      );
    }

    let auditIncluded = false;
    const auditResumePath = path.resolve('fixtures/ats/audit-2026-11-30/resume.md');
    const auditJdPath = path.resolve('fixtures/ats/audit-2026-11-30/jd.md');
    if (fs.existsSync(auditResumePath) && fs.existsSync(auditJdPath)) {
      const auditResume = fs.readFileSync(auditResumePath, 'utf-8');
      const auditJd = fs.readFileSync(auditJdPath, 'utf-8');
      pairsRecord['audit_2026_11_30'] = snapshotPair(
        runAtsEngine,
        'audit_2026_11_30',
        'audit_resume',
        'audit_jd',
        'audit_fixture',
        auditResume,
        auditJd,
        engine
      );
      auditIncluded = true;
    }

    const output = {
      generatedAt: new Date().toISOString(),
      engine,
      counts: {
        resumes: CORPUS_RESUMES.length,
        jds: CORPUS_JDS.length,
        pairs: Object.keys(pairsRecord).length,
        auditIncluded,
      },
      pairs: pairsRecord,
    };

    const outPath = path.resolve(out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(
      `Corpus snapshot written (${engine}): resumes=${CORPUS_RESUMES.length}, jds=${CORPUS_JDS.length}, pairs=${Object.keys(pairsRecord).length}, auditIncluded=${auditIncluded} -> ${out}`
    );
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
