import { CORPUS_RESUMES, type CorpusResume } from './resumes';
import { CORPUS_JDS, type CorpusJd } from './jds';

export type PairCategory = 'strong_match' | 'weak_match' | 'wrong_domain' | 'level_mismatch';

export interface CorpusPair {
  id: string;
  resumeId: string;
  jdId: string;
  category: PairCategory;
  resume: CorpusResume;
  jd: CorpusJd;
}

const RESUME_MAP = new Map(CORPUS_RESUMES.map((r) => [r.id, r]));
const JD_MAP = new Map(CORPUS_JDS.map((j) => [j.id, j]));

const PAIR_SPECS: Array<[string, string, PairCategory]> = [
  // Strong matches (domain + level aligned)
  ['r01_fresher_backend_trainee', 'jd03_generic_heading_position', 'strong_match'],
  ['r02_junior_fullstack_present', 'jd07_bullet_only_jd', 'strong_match'],
  ['r03_mid_backend_messaging', 'jd02_generic_heading_job_posting', 'strong_match'],
  ['r03_mid_backend_messaging', 'jd16_async_backend_messaging', 'strong_match'],
  ['r04_senior_backend_title_first', 'jd02_generic_heading_job_posting', 'strong_match'],
  ['r05_lead_platform_sre', 'jd04_seniority_only_in_title', 'strong_match'],
  ['r05_lead_platform_sre', 'jd19_devops_cloud_release', 'strong_match'],
  ['r06_frontend_react_perf', 'jd05_explicit_job_level_line', 'strong_match'],
  ['r06_frontend_react_perf', 'jd14_junior_frontend_fresher', 'strong_match'],
  ['r07_data_engineer_pipelines', 'jd09_data_engineer_etl', 'strong_match'],
  ['r08_ml_engineer_deployment', 'jd10_ml_engineer_serving', 'strong_match'],
  ['r09_mobile_ios_swift', 'jd11_mobile_ios_developer', 'strong_match'],
  ['r10_qa_automation_engineer', 'jd12_qa_automation_engineer', 'strong_match'],
  ['r11_security_appsec_engineer', 'jd13_appsec_engineer', 'strong_match'],
  ['r13_gap_in_employment', 'jd01_generic_heading_job_description', 'strong_match'],
  ['r14_overlapping_dates_parttime', 'jd07_bullet_only_jd', 'strong_match'],
  ['r17_missing_headings_plain', 'jd06_paragraph_style_no_bullets', 'strong_match'],
  ['r20_very_long_senior_resume', 'jd15_staff_distributed_systems', 'strong_match'],
  ['r20_very_long_senior_resume', 'jd16_async_backend_messaging', 'strong_match'],
  ['r20_very_long_senior_resume', 'jd20_or_alternatives_heavy', 'strong_match'],
  ['r22_embedded_firmware', 'jd17_embedded_firmware', 'strong_match'],
  ['r23_title_case_tech_per_entry', 'jd08_nice_to_have_only_skills', 'strong_match'],
  ['r25_positive_control_negation_phrases', 'jd04_seniority_only_in_title', 'strong_match'],
  ['r25_positive_control_negation_phrases', 'jd19_devops_cloud_release', 'strong_match'],
  ['r26_data_analyst_sql_bi', 'jd18_data_analyst_bi', 'strong_match'],

  // Weak matches / negation / stuffing / thin resumes
  ['r12_career_changer_non_cs', 'jd06_paragraph_style_no_bullets', 'weak_match'],
  ['r12_career_changer_non_cs', 'jd01_generic_heading_job_description', 'weak_match'],
  ['r15_negation_and_learning_only', 'jd01_generic_heading_job_description', 'weak_match'],
  ['r15_negation_and_learning_only', 'jd19_devops_cloud_release', 'weak_match'],
  ['r15_negation_and_learning_only', 'jd20_or_alternatives_heavy', 'weak_match'],
  ['r16_keyword_stuffed_variant', 'jd01_generic_heading_job_description', 'weak_match'],
  ['r16_keyword_stuffed_variant', 'jd02_generic_heading_job_posting', 'weak_match'],
  ['r16_keyword_stuffed_variant', 'jd19_devops_cloud_release', 'weak_match'],
  ['r18_projects_mixed_with_jobs', 'jd07_bullet_only_jd', 'weak_match'],
  ['r18_projects_mixed_with_jobs', 'jd16_async_backend_messaging', 'weak_match'],
  ['r19_very_short_resume', 'jd03_generic_heading_position', 'weak_match'],
  ['r19_very_short_resume', 'jd06_paragraph_style_no_bullets', 'weak_match'],
  ['r21_rust_systems_engineer', 'jd20_or_alternatives_heavy', 'weak_match'],
  ['r24_internship_only_candidate', 'jd16_async_backend_messaging', 'weak_match'],
  ['r24_internship_only_candidate', 'jd21_generic_about_the_role_header', 'weak_match'],

  // Level mismatches (fresher vs senior/lead, or senior vs fresher)
  ['r01_fresher_backend_trainee', 'jd02_generic_heading_job_posting', 'level_mismatch'],
  ['r01_fresher_backend_trainee', 'jd15_staff_distributed_systems', 'level_mismatch'],
  ['r02_junior_fullstack_present', 'jd05_explicit_job_level_line', 'level_mismatch'],
  ['r15_negation_and_learning_only', 'jd15_staff_distributed_systems', 'level_mismatch'],
  ['r20_very_long_senior_resume', 'jd03_generic_heading_position', 'level_mismatch'],
  ['r20_very_long_senior_resume', 'jd21_generic_about_the_role_header', 'level_mismatch'],
  ['r24_internship_only_candidate', 'jd02_generic_heading_job_posting', 'level_mismatch'],
  ['r24_internship_only_candidate', 'jd15_staff_distributed_systems', 'level_mismatch'],
  ['r06_frontend_react_perf', 'jd14_junior_frontend_fresher', 'level_mismatch'],
  ['r04_senior_backend_title_first', 'jd21_generic_about_the_role_header', 'level_mismatch'],
  ['r12_career_changer_non_cs', 'jd15_staff_distributed_systems', 'level_mismatch'],
  ['r19_very_short_resume', 'jd02_generic_heading_job_posting', 'level_mismatch'],

  // Wrong-domain pairs
  ['r06_frontend_react_perf', 'jd09_data_engineer_etl', 'wrong_domain'],
  ['r07_data_engineer_pipelines', 'jd14_junior_frontend_fresher', 'wrong_domain'],
  ['r08_ml_engineer_deployment', 'jd11_mobile_ios_developer', 'wrong_domain'],
  ['r09_mobile_ios_swift', 'jd13_appsec_engineer', 'wrong_domain'],
  ['r10_qa_automation_engineer', 'jd17_embedded_firmware', 'wrong_domain'],
  ['r11_security_appsec_engineer', 'jd18_data_analyst_bi', 'wrong_domain'],
  ['r22_embedded_firmware', 'jd05_explicit_job_level_line', 'wrong_domain'],
  ['r26_data_analyst_sql_bi', 'jd04_seniority_only_in_title', 'wrong_domain'],
  ['r01_fresher_backend_trainee', 'jd11_mobile_ios_developer', 'wrong_domain'],
  ['r05_lead_platform_sre', 'jd18_data_analyst_bi', 'wrong_domain'],
  ['r21_rust_systems_engineer', 'jd14_junior_frontend_fresher', 'wrong_domain'],
  ['r23_title_case_tech_per_entry', 'jd17_embedded_firmware', 'wrong_domain'],
];

export const CORPUS_PAIRS: CorpusPair[] = PAIR_SPECS.map(([resumeId, jdId, category], idx) => {
  const resume = RESUME_MAP.get(resumeId);
  const jd = JD_MAP.get(jdId);
  if (!resume) throw new Error(`Missing corpus resume: ${resumeId}`);
  if (!jd) throw new Error(`Missing corpus jd: ${jdId}`);
  return {
    id: `p${String(idx + 1).padStart(2, '0')}_${resumeId}__${jdId}`,
    resumeId,
    jdId,
    category,
    resume,
    jd,
  };
});
