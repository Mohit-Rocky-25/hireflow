# ATS Resume Roaster Score Migration Report (legacy_v4 -> pillar_v5)

Compares `legacy_v4` (7-dimension, `4.0.0-ats7d`) vs `pillar_v5` (canonical 5-pillar, spec `3.0.0`, engine `5.0.0`) across all 64 corpus pairs + `audit_2026_11_30` (65 total) and the 5 ATS golden fixtures.

## Summary
- **Pairs compared:** 65 (64 corpus + 1 audit fixture)
- **Band changes:** 15
- **Delta (v5 - v4):** mean = 1.54, min = -26, max = 22

## Engine Golden Fixtures (ATS subset of 10 golden records)
| Record | v4 Score (Band) | v5 Score (Band) | Delta | Cause |
|---|---:|---:|---:|---|
| ats_single_backend | 60 (Needs work) | 49 (Needs work) | -11 | D3–D7 canonical 5-pillar calibration |
| ats_single_frontend | 47 (Needs work) | 38 (Weak match) | -9 | D3–D7 canonical 5-pillar calibration |
| ats_stuffed_backend | 32 (Weak match) | 39 (Weak match) | 7 | D3–D7 canonical 5-pillar calibration |
| ats_weak_backend | 28 (Weak match) | 20 (Weak match) | -8 | D3–D7 canonical 5-pillar calibration |
| ats_strong_backend | 63 (Needs work) | 43 (Weak match) | -20 | D3–D7 canonical 5-pillar calibration |

## All 65 Pairs (v4 vs v5)
| Pair ID | v4 | v5 | Delta | v4 Band | v5 Band | ReqCov | EvQual | ProjReady | Parse | ExpFit | Cause (for |delta|>=8 or band change) |
|---|---:|---:|---:|---|---|---:|---:|---:|---:|---:|---|
| p01_r01_fresher_backend_trainee__jd03_generic_heading_position | 86 | 60 | -26 | Strong | Needs work | 26.8 | 11.8 | 6 | 15 | 0 | project_readiness=6/20 (D7 project-only metrics/links); requirement_coverage=26.8/40 (D5/D6 includes preferred & context weights); evidence_quality=11.8/25 (D3/D7 experience-only metrics) |
| p02_r02_junior_fullstack_present__jd07_bullet_only_jd | 73 | 70 | -3 | Competitive | Competitive | 32.2 | 14 | 0 | 8.5 | 15 | within +/-7 pts |
| p03_r03_mid_backend_messaging__jd02_generic_heading_job_posting | 59 | 63 | 4 | Needs work | Needs work | 25.5 | 11.8 | 2.4 | 8.5 | 14.3 | within +/-7 pts |
| p04_r03_mid_backend_messaging__jd16_async_backend_messaging | 74 | 73 | -1 | Competitive | Competitive | 35 | 11.8 | 2.4 | 8.5 | 15 | within +/-7 pts |
| p05_r04_senior_backend_title_first__jd02_generic_heading_job_posting | 59 | 58 | -1 | Needs work | Needs work | 20 | 16 | 0 | 7 | 15 | within +/-7 pts |
| p06_r05_lead_platform_sre__jd04_seniority_only_in_title | 73 | 64 | -9 | Competitive | Needs work | 34.4 | 17 | 2 | 10.5 | 0 | project_readiness=2/20 (D7 project-only metrics/links); evidence_quality=17/25 (D3/D7 experience-only metrics) |
| p07_r05_lead_platform_sre__jd19_devops_cloud_release | 72 | 70 | -2 | Competitive | Competitive | 29.1 | 17 | 1.5 | 7 | 15 | within +/-7 pts |
| p08_r06_frontend_react_perf__jd05_explicit_job_level_line | 70 | 63 | -7 | Competitive | Needs work | 28 | 14.5 | 0 | 7 | 13.2 | project_readiness=0/15 (D7 project-only metrics/links); requirement_coverage=28/35 (D5/D6 includes preferred & context weights); evidence_quality=14.5/25 (D3/D7 experience-only metrics) |
| p09_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 54 | -6 | Needs work | Needs work | 30.4 | 12.8 | 0 | 10.5 | 0 | within +/-7 pts |
| p10_r07_data_engineer_pipelines__jd09_data_engineer_etl | 73 | 71 | -2 | Competitive | Competitive | 30.1 | 18.5 | 0 | 7 | 15 | within +/-7 pts |
| p11_r08_ml_engineer_deployment__jd10_ml_engineer_serving | 45 | 55 | 10 | Needs work | Needs work | 17.2 | 15.3 | 0 | 7 | 15 | evidence_quality=15.3/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p12_r09_mobile_ios_swift__jd11_mobile_ios_developer | 59 | 56 | -3 | Needs work | Needs work | 19.3 | 14.8 | 0 | 7 | 15 | within +/-7 pts |
| p13_r10_qa_automation_engineer__jd12_qa_automation_engineer | 53 | 58 | 5 | Needs work | Needs work | 22.4 | 12.3 | 1.5 | 7 | 15 | within +/-7 pts |
| p14_r11_security_appsec_engineer__jd13_appsec_engineer | 67 | 64 | -3 | Competitive | Needs work | 33.6 | 8.3 | 0 | 7 | 15 | project_readiness=0/15 (D7 project-only metrics/links); evidence_quality=8.3/25 (D3/D7 experience-only metrics) |
| p15_r13_gap_in_employment__jd01_generic_heading_job_description | 67 | 56 | -11 | Competitive | Needs work | 25.5 | 8.8 | 0 | 7 | 15 | project_readiness=0/15 (D7 project-only metrics/links); requirement_coverage=25.5/35 (D5/D6 includes preferred & context weights); evidence_quality=8.8/25 (D3/D7 experience-only metrics) |
| p16_r14_overlapping_dates_parttime__jd07_bullet_only_jd | 50 | 54 | 4 | Needs work | Needs work | 18.2 | 13.8 | 0 | 7 | 15 | within +/-7 pts |
| p17_r17_missing_headings_plain__jd06_paragraph_style_no_bullets | 29 | 5 | -24 | Weak match | Weak match | 0 | 0 | 0 | 3.3 | 2 | project_readiness=0/20 (D7 project-only metrics/links); requirement_coverage=0/47 (D5/D6 includes preferred & context weights); evidence_quality=0/0 (D3/D7 experience-only metrics) |
| p18_r20_very_long_senior_resume__jd15_staff_distributed_systems | 97 | 86 | -11 | Strong | Strong | 33.9 | 23 | 4.1 | 10 | 15 | project_readiness=4.1/15 (D7 project-only metrics/links) |
| p19_r20_very_long_senior_resume__jd16_async_backend_messaging | 87 | 78 | -9 | Strong | Competitive | 25.9 | 23 | 4.1 | 10 | 15 | project_readiness=4.1/15 (D7 project-only metrics/links); requirement_coverage=25.9/35 (D5/D6 includes preferred & context weights) |
| p20_r20_very_long_senior_resume__jd20_or_alternatives_heavy | 99 | 87 | -12 | Strong | Strong | 35 | 23 | 4.1 | 10 | 15 | project_readiness=4.1/15 (D7 project-only metrics/links) |
| p21_r22_embedded_firmware__jd17_embedded_firmware | 47 | 52 | 5 | Needs work | Needs work | 27.2 | 10 | 0 | 15 | 0 | within +/-7 pts |
| p22_r23_title_case_tech_per_entry__jd08_nice_to_have_only_skills | 66 | 59 | -7 | Competitive | Needs work | 24.2 | 14 | 0 | 5.5 | 15 | project_readiness=0/15 (D7 project-only metrics/links); requirement_coverage=24.2/35 (D5/D6 includes preferred & context weights); evidence_quality=14/25 (D3/D7 experience-only metrics) |
| p23_r25_positive_control_negation_phrases__jd04_seniority_only_in_title | 48 | 49 | 1 | Needs work | Needs work | 26.8 | 11.3 | 0 | 10.5 | 0 | within +/-7 pts |
| p24_r25_positive_control_negation_phrases__jd19_devops_cloud_release | 49 | 55 | 6 | Needs work | Needs work | 21.7 | 11.3 | 0 | 7 | 15 | within +/-7 pts |
| p25_r26_data_analyst_sql_bi__jd18_data_analyst_bi | 71 | 72 | 1 | Competitive | Competitive | 31.9 | 18.5 | 0 | 7 | 15 | within +/-7 pts |
| p26_r12_career_changer_non_cs__jd06_paragraph_style_no_bullets | 66 | 61 | -5 | Competitive | Needs work | 21 | 14 | 0.9 | 10 | 15 | project_readiness=0.9/15 (D7 project-only metrics/links); requirement_coverage=21/35 (D5/D6 includes preferred & context weights); evidence_quality=14/25 (D3/D7 experience-only metrics) |
| p27_r12_career_changer_non_cs__jd01_generic_heading_job_description | 35 | 46 | 11 | Weak match | Needs work | 5.6 | 14 | 0.9 | 10 | 15 | evidence_quality=14/25 (D3/D7); parser_friendliness=10/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p28_r15_negation_and_learning_only__jd01_generic_heading_job_description | 59 | 54 | -5 | Needs work | Needs work | 23.5 | 8.8 | 0 | 7 | 15 | within +/-7 pts |
| p29_r15_negation_and_learning_only__jd19_devops_cloud_release | 16 | 31 | 15 | Weak match | Weak match | 0 | 8.8 | 0 | 7 | 15 | parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p30_r15_negation_and_learning_only__jd20_or_alternatives_heavy | 37 | 45 | 8 | Weak match | Needs work | 14 | 8.8 | 0 | 7 | 15 | parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7); requirement_coverage=14 (D5/D6) |
| p31_r16_keyword_stuffed_variant__jd01_generic_heading_job_description | 18 | 15 | -3 | Weak match | Weak match | 5.9 | 10 | 0.9 | 7 | 1.5 | within +/-7 pts |
| p32_r16_keyword_stuffed_variant__jd02_generic_heading_job_posting | 26 | 20 | -6 | Weak match | Weak match | 10.5 | 10 | 0.9 | 7 | 1.5 | within +/-7 pts |
| p33_r16_keyword_stuffed_variant__jd19_devops_cloud_release | 25 | 20 | -5 | Weak match | Weak match | 10.1 | 10 | 0.9 | 7 | 1.5 | within +/-7 pts |
| p34_r18_projects_mixed_with_jobs__jd07_bullet_only_jd | 46 | 48 | 2 | Needs work | Needs work | 16.1 | 10 | 0 | 7 | 15 | within +/-7 pts |
| p35_r18_projects_mixed_with_jobs__jd16_async_backend_messaging | 30 | 39 | 9 | Weak match | Weak match | 7 | 10 | 0 | 7 | 15 | parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7); requirement_coverage=7 (D5/D6) |
| p36_r19_very_short_resume__jd03_generic_heading_position | 24 | 29 | 5 | Weak match | Weak match | 3.2 | 10 | 3.2 | 12.8 | 0 | within +/-7 pts |
| p37_r19_very_short_resume__jd06_paragraph_style_no_bullets | 45 | 35 | -10 | Needs work | Weak match | 12.3 | 10 | 2.4 | 8.5 | 1.5 | project_readiness=2.4/15 (D7 project-only metrics/links); requirement_coverage=12.3/35 (D5/D6 includes preferred & context weights); evidence_quality=10/25 (D3/D7 experience-only metrics) |
| p38_r21_rust_systems_engineer__jd20_or_alternatives_heavy | 16 | 38 | 22 | Weak match | Weak match | 0 | 16.3 | 0 | 7 | 15 | evidence_quality=16.3/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p39_r24_internship_only_candidate__jd16_async_backend_messaging | 54 | 52 | -2 | Needs work | Needs work | 23.5 | 17 | 0 | 10 | 1.5 | within +/-7 pts |
| p40_r24_internship_only_candidate__jd21_generic_about_the_role_header | 35 | 46 | 11 | Weak match | Needs work | 14 | 20 | 0 | 11.8 | 0 | evidence_quality=20/29 (D3/D7); parser_friendliness=11.8/12 (D3/D7 no -3/-4 penalties); requirement_coverage=14 (D5/D6) |
| p41_r01_fresher_backend_trainee__jd02_generic_heading_job_posting | 44 | 37 | -7 | Weak match | Weak match | 9.1 | 11.8 | 4.5 | 10 | 1.5 | within +/-7 pts |
| p42_r01_fresher_backend_trainee__jd15_staff_distributed_systems | 42 | 36 | -6 | Weak match | Weak match | 8 | 11.8 | 4.5 | 10 | 1.5 | within +/-7 pts |
| p43_r02_junior_fullstack_present__jd05_explicit_job_level_line | 45 | 47 | 2 | Needs work | Needs work | 14 | 14 | 0 | 8.5 | 10.2 | within +/-7 pts |
| p44_r15_negation_and_learning_only__jd15_staff_distributed_systems | 24 | 32 | 8 | Weak match | Weak match | 8.8 | 8.8 | 0 | 7 | 7.2 | parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); requirement_coverage=8.8 (D5/D6) |
| p45_r20_very_long_senior_resume__jd03_generic_heading_position | 95 | 77 | -18 | Strong | Competitive | 33.6 | 23 | 5.4 | 15 | 0 | project_readiness=5.4/20 (D7 project-only metrics/links); requirement_coverage=33.6/40 (D5/D6 includes preferred & context weights) |
| p46_r20_very_long_senior_resume__jd21_generic_about_the_role_header | 91 | 82 | -9 | Strong | Strong | 29.4 | 23 | 4.1 | 10 | 15 | project_readiness=4.1/15 (D7 project-only metrics/links); requirement_coverage=29.4/35 (D5/D6 includes preferred & context weights) |
| p47_r24_internship_only_candidate__jd02_generic_heading_job_posting | 48 | 49 | 1 | Needs work | Needs work | 20 | 17 | 0 | 10 | 1.5 | within +/-7 pts |
| p48_r24_internship_only_candidate__jd15_staff_distributed_systems | 44 | 46 | 2 | Weak match | Needs work | 17.5 | 17 | 0 | 10 | 1.5 | evidence_quality=17/25 (D3/D7); parser_friendliness=10/10 (D3/D7 no -3/-4 penalties); requirement_coverage=17.5 (D5/D6) |
| p49_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 54 | -6 | Needs work | Needs work | 30.4 | 12.8 | 0 | 10.5 | 0 | within +/-7 pts |
| p50_r04_senior_backend_title_first__jd21_generic_about_the_role_header | 42 | 47 | 5 | Weak match | Needs work | 8.8 | 16 | 0 | 7 | 15 | evidence_quality=16/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7); requirement_coverage=8.8 (D5/D6) |
| p51_r12_career_changer_non_cs__jd15_staff_distributed_systems | 16 | 34 | 18 | Weak match | Weak match | 0 | 14 | 0.9 | 10 | 8.7 | evidence_quality=14/25 (D3/D7); parser_friendliness=10/10 (D3/D7 no -3/-4 penalties) |
| p52_r19_very_short_resume__jd02_generic_heading_job_posting | 12 | 22 | 10 | Weak match | Weak match | 0 | 10 | 2.4 | 8.5 | 1.5 | parser_friendliness=8.5/10 (D3/D7 no -3/-4 penalties) |
| p53_r06_frontend_react_perf__jd09_data_engineer_etl | 21 | 37 | 16 | Weak match | Weak match | 0 | 14.5 | 0 | 7 | 15 | evidence_quality=14.5/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p54_r07_data_engineer_pipelines__jd14_junior_frontend_fresher | 15 | 29 | 14 | Weak match | Weak match | 2.4 | 15.8 | 0 | 10.5 | 0 | evidence_quality=15.8/25 (D3/D7); parser_friendliness=10.5/15 (D3/D7 no -3/-4 penalties) |
| p55_r08_ml_engineer_deployment__jd11_mobile_ios_developer | 20 | 39 | 19 | Weak match | Weak match | 2.1 | 14.5 | 0 | 7 | 15 | evidence_quality=14.5/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p56_r09_mobile_ios_swift__jd13_appsec_engineer | 15 | 33 | 18 | Weak match | Weak match | 0 | 13.8 | 0 | 7 | 12.6 | evidence_quality=13.8/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=12.6/15 (D2/D7) |
| p57_r10_qa_automation_engineer__jd17_embedded_firmware | 14 | 29 | 15 | Weak match | Weak match | 3.6 | 12.5 | 2 | 10.5 | 0 | evidence_quality=12.5/25 (D3/D7); parser_friendliness=10.5/15 (D3/D7 no -3/-4 penalties) |
| p58_r11_security_appsec_engineer__jd18_data_analyst_bi | 22 | 34 | 12 | Weak match | Weak match | 3.5 | 8.3 | 0 | 7 | 15 | parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p59_r22_embedded_firmware__jd05_explicit_job_level_line | 7 | 22 | 15 | Weak match | Weak match | 0 | 10 | 0 | 10 | 1.5 | parser_friendliness=10/10 (D3/D7 no -3/-4 penalties) |
| p60_r26_data_analyst_sql_bi__jd04_seniority_only_in_title | 9 | 28 | 19 | Weak match | Weak match | 0 | 17 | 0 | 10.5 | 0 | evidence_quality=17/25 (D3/D7); parser_friendliness=10.5/15 (D3/D7 no -3/-4 penalties) |
| p61_r01_fresher_backend_trainee__jd11_mobile_ios_developer | 36 | 33 | -3 | Weak match | Weak match | 5.3 | 11.8 | 4.1 | 10 | 1.5 | within +/-7 pts |
| p62_r05_lead_platform_sre__jd18_data_analyst_bi | 31 | 43 | 12 | Weak match | Weak match | 3.5 | 16 | 1.5 | 7 | 15 | evidence_quality=16/25 (D3/D7); parser_friendliness=7/10 (D3/D7 no -3/-4 penalties); experience_fit=15/15 (D2/D7) |
| p63_r21_rust_systems_engineer__jd14_junior_frontend_fresher | 12 | 29 | 17 | Weak match | Weak match | 2.4 | 16.3 | 0 | 10.5 | 0 | evidence_quality=16.3/25 (D3/D7); parser_friendliness=10.5/15 (D3/D7 no -3/-4 penalties) |
| p64_r23_title_case_tech_per_entry__jd17_embedded_firmware | 13 | 21 | 8 | Weak match | Weak match | 0 | 12.8 | 0 | 8.3 | 0 | evidence_quality=12.8/25 (D3/D7) |
| audit_2026_11_30 | 76 | 68 | -8 | Competitive | Competitive | 20.3 | 17.3 | 5.3 | 10 | 15 | project_readiness=5.3/15 (D7 project-only metrics/links); requirement_coverage=20.3/35 (D5/D6 includes preferred & context weights); evidence_quality=17.3/25 (D3/D7 experience-only metrics) |