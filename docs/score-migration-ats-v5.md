# ATS Resume Roaster Score Migration Report (legacy_v4 -> pillar_v5)

Machine-derived comparison of `legacy_v4` (4.0.0-ats7d) vs `pillar_v5` (canonical 5-pillar, spec `3.0.0`, engine `5.0.0`, Round 7 D22–D23) across 65 pairs (64 corpus pairs plus 1 audit fixture) and 5 ATS golden fixtures.

## Summary
- **Pairs compared:** 65 (64 corpus pairs + 1 audit fixture)
- **Band changes:** 13
- **Delta (v5 - v4):** mean = 1.63, min = -26, max = 15
- **Wrong-domain max score:** 28
- **v4 Band Histogram:** {"Strong":6,"Competitive":12,"Needs work":17,"Weak match":30}
- **v5 Band Histogram:** {"Strong":8,"Competitive":8,"Needs work":21,"Weak match":28}

## Engine Golden Fixtures (ATS subset)
| Record | v4 Score (Band) | v5 Score (Band) | Delta | Machine Pillar Contributions | Classification |
|---|---|---|---:|---|---|
| ats_single_backend | 60 (Needs work) | 45 (Needs work) | -15 | requirement_coverage=15.6, evidence_quality=10.0, project_readiness=4.8, parser_friendliness=15.0, experience_fit=0.0 | DESIGN-OK |
| ats_single_frontend | 47 (Needs work) | 32 (Weak match) | -15 | requirement_coverage=9.1, evidence_quality=8.6, project_readiness=3.1, parser_friendliness=10.0, experience_fit=1.1 | DESIGN-OK |
| ats_stuffed_backend | 32 (Weak match) | 23 (Weak match) | -9 | requirement_coverage=14.0, evidence_quality=3.3, project_readiness=0.5, parser_friendliness=15.0, experience_fit=0.0 | DESIGN-OK |
| ats_weak_backend | 28 (Weak match) | 18 (Weak match) | -10 | requirement_coverage=3.2, evidence_quality=1.2, project_readiness=0.5, parser_friendliness=12.8, experience_fit=0.0 | DESIGN-OK |
| ats_strong_backend | 63 (Needs work) | 44 (Weak match) | -19 | requirement_coverage=15.2, evidence_quality=9.3, project_readiness=4.2, parser_friendliness=15.0, experience_fit=0.0 | DESIGN-OK |

## All 65 Pairs (Machine-Derived Pillar Deltas)
| Pair ID | v4 | v5 | Delta | v4 Band | v5 Band | dReq | dEv | dProj | dParse | dExp | dTier | Classification |
|---|---:|---:|---:|---|---|---:|---:|---:|---:|---:|---:|---|
| p01_r01_fresher_backend_trainee__jd03_generic_heading_position | 86 | 60 | -26 | Strong | Needs work | 26.8 | 11.8 | 6.0 | 15.0 | 0.0 | 0.0 | DESIGN-OK |
| p02_r02_junior_fullstack_present__jd07_bullet_only_jd | 73 | 77 | 4 | Competitive | Competitive | 32.2 | 14.0 | 6.9 | 8.5 | 15.0 | 0.0 | DESIGN-OK |
| p03_r03_mid_backend_messaging__jd02_generic_heading_job_posting | 59 | 69 | 10 | Needs work | Competitive | 25.5 | 11.8 | 9.2 | 8.5 | 14.3 | 0.0 | DESIGN-OK |
| p04_r03_mid_backend_messaging__jd16_async_backend_messaging | 74 | 80 | 6 | Competitive | Strong | 35.0 | 11.8 | 9.2 | 8.5 | 15.0 | 0.0 | DESIGN-OK |
| p05_r04_senior_backend_title_first__jd02_generic_heading_job_posting | 59 | 68 | 9 | Needs work | Competitive | 20.0 | 16.0 | 10.0 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p06_r05_lead_platform_sre__jd04_seniority_only_in_title | 73 | 82 | 9 | Competitive | Strong | 33.6 | 17.0 | 9.6 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p07_r05_lead_platform_sre__jd19_devops_cloud_release | 72 | 78 | 6 | Competitive | Competitive | 29.1 | 17.0 | 9.6 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p08_r06_frontend_react_perf__jd05_explicit_job_level_line | 70 | 75 | 5 | Competitive | Competitive | 28.0 | 14.5 | 12.3 | 7.0 | 13.2 | 0.0 | DESIGN-OK |
| p09_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 64 | 4 | Needs work | Needs work | 30.4 | 12.8 | 10.6 | 10.5 | 0.0 | 0.0 | DESIGN-OK |
| p10_r07_data_engineer_pipelines__jd09_data_engineer_etl | 73 | 81 | 8 | Competitive | Strong | 30.1 | 18.5 | 10.0 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p11_r08_ml_engineer_deployment__jd10_ml_engineer_serving | 45 | 60 | 15 | Needs work | Needs work | 19.3 | 14.5 | 4.4 | 7.0 | 14.3 | 0.0 | DESIGN-OK |
| p12_r09_mobile_ios_swift__jd11_mobile_ios_developer | 59 | 58 | -1 | Needs work | Needs work | 19.3 | 14.8 | 2.3 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p13_r10_qa_automation_engineer__jd12_qa_automation_engineer | 53 | 62 | 9 | Needs work | Needs work | 22.4 | 12.3 | 5.0 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p14_r11_security_appsec_engineer__jd13_appsec_engineer | 67 | 66 | -1 | Competitive | Competitive | 33.6 | 8.3 | 2.3 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p15_r13_gap_in_employment__jd01_generic_heading_job_description | 67 | 61 | -6 | Competitive | Needs work | 25.5 | 8.8 | 4.6 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p16_r14_overlapping_dates_parttime__jd07_bullet_only_jd | 50 | 56 | 6 | Needs work | Needs work | 18.2 | 13.8 | 2.3 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p17_r17_missing_headings_plain__jd06_paragraph_style_no_bullets | 29 | 5 | -24 | Weak match | Weak match | 0.0 | 0.0 | 0.0 | 3.3 | 2.0 | 0.0 | DESIGN-OK |
| p18_r20_very_long_senior_resume__jd15_staff_distributed_systems | 97 | 94 | -3 | Strong | Strong | 33.9 | 23.0 | 12.3 | 10.0 | 15.0 | 0.0 | DESIGN-OK |
| p19_r20_very_long_senior_resume__jd16_async_backend_messaging | 87 | 86 | -1 | Strong | Strong | 25.9 | 23.0 | 12.3 | 10.0 | 15.0 | 0.0 | DESIGN-OK |
| p20_r20_very_long_senior_resume__jd20_or_alternatives_heavy | 99 | 95 | -4 | Strong | Strong | 35.0 | 23.0 | 12.3 | 10.0 | 15.0 | 0.0 | DESIGN-OK |
| p21_r22_embedded_firmware__jd17_embedded_firmware | 47 | 52 | 5 | Needs work | Needs work | 27.2 | 10.0 | 0.0 | 15.0 | 0.0 | 0.0 | DESIGN-OK |
| p22_r23_title_case_tech_per_entry__jd08_nice_to_have_only_skills | 66 | 64 | -2 | Competitive | Needs work | 24.2 | 14.0 | 5.0 | 5.5 | 15.0 | 0.0 | DESIGN-OK |
| p23_r25_positive_control_negation_phrases__jd04_seniority_only_in_title | 48 | 62 | 14 | Needs work | Needs work | 23.5 | 11.3 | 7.4 | 7.0 | 12.8 | 0.0 | DESIGN-OK |
| p24_r25_positive_control_negation_phrases__jd19_devops_cloud_release | 49 | 62 | 13 | Needs work | Needs work | 21.7 | 11.3 | 7.4 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p25_r26_data_analyst_sql_bi__jd18_data_analyst_bi | 71 | 72 | 1 | Competitive | Competitive | 31.9 | 18.5 | 0.0 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p26_r12_career_changer_non_cs__jd06_paragraph_style_no_bullets | 66 | 61 | -5 | Competitive | Needs work | 21.0 | 14.0 | 0.9 | 10.0 | 15.0 | 0.0 | DESIGN-OK |
| p27_r12_career_changer_non_cs__jd01_generic_heading_job_description | 35 | 35 | 0 | Weak match | Weak match | 5.6 | 9.0 | 0.6 | 10.0 | 9.6 | 0.0 | DESIGN-OK |
| p28_r15_negation_and_learning_only__jd01_generic_heading_job_description | 59 | 57 | -2 | Needs work | Needs work | 23.5 | 8.8 | 2.3 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p29_r15_negation_and_learning_only__jd19_devops_cloud_release | 16 | 17 | 1 | Weak match | Weak match | 0.0 | 3.5 | 0.0 | 7.0 | 6.0 | 0.0 | DESIGN-OK |
| p30_r15_negation_and_learning_only__jd20_or_alternatives_heavy | 37 | 44 | 7 | Weak match | Weak match | 14.0 | 7.7 | 2.0 | 7.0 | 13.2 | 0.0 | DESIGN-OK |
| p31_r16_keyword_stuffed_variant__jd01_generic_heading_job_description | 18 | 18 | 0 | Weak match | Weak match | 5.9 | 4.0 | 0.4 | 7.0 | 0.6 | 0.0 | DESIGN-OK |
| p32_r16_keyword_stuffed_variant__jd02_generic_heading_job_posting | 26 | 23 | -3 | Weak match | Weak match | 10.5 | 4.0 | 0.4 | 7.0 | 0.6 | 0.0 | DESIGN-OK |
| p33_r16_keyword_stuffed_variant__jd19_devops_cloud_release | 25 | 22 | -3 | Weak match | Weak match | 10.1 | 4.0 | 0.4 | 7.0 | 0.6 | 0.0 | DESIGN-OK |
| p34_r18_projects_mixed_with_jobs__jd07_bullet_only_jd | 46 | 56 | 10 | Needs work | Needs work | 16.1 | 10.0 | 7.4 | 7.0 | 15.0 | 0.0 | DESIGN-OK |
| p35_r18_projects_mixed_with_jobs__jd16_async_backend_messaging | 30 | 32 | 2 | Weak match | Weak match | 7.0 | 6.4 | 1.7 | 7.0 | 9.6 | 0.0 | DESIGN-OK |
| p36_r19_very_short_resume__jd03_generic_heading_position | 24 | 23 | -1 | Weak match | Weak match | 3.2 | 6.0 | 0.7 | 12.8 | 0.0 | 0.0 | DESIGN-OK |
| p37_r19_very_short_resume__jd06_paragraph_style_no_bullets | 45 | 33 | -12 | Needs work | Weak match | 12.3 | 10.0 | 0.9 | 8.5 | 1.5 | 0.0 | DESIGN-OK |
| p38_r21_rust_systems_engineer__jd20_or_alternatives_heavy | 16 | 20 | 4 | Weak match | Weak match | 0.0 | 6.5 | 0.0 | 7.0 | 6.0 | 0.0 | DESIGN-OK |
| p39_r24_internship_only_candidate__jd16_async_backend_messaging | 54 | 60 | 6 | Needs work | Needs work | 23.5 | 17.0 | 7.7 | 10.0 | 2.0 | 0.0 | DESIGN-OK |
| p40_r24_internship_only_candidate__jd21_generic_about_the_role_header | 35 | 46 | 11 | Weak match | Needs work | 14.0 | 14.0 | 6.3 | 11.8 | 0.0 | 0.0 | DESIGN-OK |
| p41_r01_fresher_backend_trainee__jd02_generic_heading_job_posting | 44 | 32 | -12 | Weak match | Weak match | 9.1 | 8.7 | 3.3 | 10.0 | 1.1 | 0.0 | DESIGN-OK |
| p42_r01_fresher_backend_trainee__jd15_staff_distributed_systems | 42 | 31 | -11 | Weak match | Weak match | 8.0 | 8.2 | 3.2 | 10.0 | 1.1 | 0.0 | DESIGN-OK |
| p43_r02_junior_fullstack_present__jd05_explicit_job_level_line | 45 | 51 | 6 | Needs work | Needs work | 14.0 | 14.0 | 4.6 | 8.5 | 10.2 | 0.0 | DESIGN-OK |
| p44_r15_negation_and_learning_only__jd15_staff_distributed_systems | 24 | 29 | 5 | Weak match | Weak match | 8.8 | 6.1 | 1.6 | 7.0 | 5.0 | 0.0 | DESIGN-OK |
| p45_r20_very_long_senior_resume__jd03_generic_heading_position | 95 | 90 | -5 | Strong | Strong | 35.6 | 23.0 | 16.4 | 15.0 | 0.0 | 0.0 | DESIGN-OK |
| p46_r20_very_long_senior_resume__jd21_generic_about_the_role_header | 91 | 90 | -1 | Strong | Strong | 29.4 | 23.0 | 12.3 | 10.0 | 15.0 | 0.0 | DESIGN-OK |
| p47_r24_internship_only_candidate__jd02_generic_heading_job_posting | 48 | 56 | 8 | Needs work | Needs work | 20.0 | 17.0 | 7.7 | 10.0 | 1.5 | 0.0 | DESIGN-OK |
| p48_r24_internship_only_candidate__jd15_staff_distributed_systems | 44 | 54 | 10 | Weak match | Needs work | 17.5 | 17.0 | 7.7 | 10.0 | 1.5 | 0.0 | DESIGN-OK |
| p49_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 64 | 4 | Needs work | Needs work | 30.4 | 12.8 | 10.6 | 10.5 | 0.0 | 0.0 | DESIGN-OK |
| p50_r04_senior_backend_title_first__jd21_generic_about_the_role_header | 42 | 45 | 3 | Weak match | Needs work | 8.8 | 11.2 | 7.0 | 7.0 | 10.5 | 0.0 | DESIGN-OK |
| p51_r12_career_changer_non_cs__jd15_staff_distributed_systems | 16 | 20 | 4 | Weak match | Weak match | 0.0 | 5.6 | 0.4 | 10.0 | 3.5 | 0.0 | DESIGN-OK |
| p52_r19_very_short_resume__jd02_generic_heading_job_posting | 12 | 14 | 2 | Weak match | Weak match | 0.0 | 4.0 | 0.4 | 8.5 | 0.6 | 0.0 | DESIGN-OK |
| p53_r06_frontend_react_perf__jd09_data_engineer_etl | 21 | 19 | -2 | Weak match | Weak match | 0.0 | 5.8 | 0.0 | 7.0 | 6.0 | 0.0 | DESIGN-OK |
| p54_r07_data_engineer_pipelines__jd14_junior_frontend_fresher | 15 | 19 | 4 | Weak match | Weak match | 2.4 | 6.3 | 0.0 | 10.5 | 0.0 | 0.0 | DESIGN-OK |
| p55_r08_ml_engineer_deployment__jd11_mobile_ios_developer | 20 | 21 | 1 | Weak match | Weak match | 2.1 | 5.8 | 0.0 | 7.0 | 6.0 | 0.0 | DESIGN-OK |
| p56_r09_mobile_ios_swift__jd13_appsec_engineer | 15 | 18 | 3 | Weak match | Weak match | 0.0 | 5.5 | 0.0 | 7.0 | 5.0 | 0.0 | DESIGN-OK |
| p57_r10_qa_automation_engineer__jd17_embedded_firmware | 14 | 21 | 7 | Weak match | Weak match | 3.6 | 5.0 | 1.6 | 10.5 | 0.0 | 0.0 | DESIGN-OK |
| p58_r11_security_appsec_engineer__jd18_data_analyst_bi | 22 | 21 | -1 | Weak match | Weak match | 3.5 | 3.3 | 0.9 | 7.0 | 6.0 | 0.0 | DESIGN-OK |
| p59_r22_embedded_firmware__jd05_explicit_job_level_line | 7 | 15 | 8 | Weak match | Weak match | 0.0 | 4.0 | 0.0 | 10.0 | 0.6 | 0.0 | DESIGN-OK |
| p60_r26_data_analyst_sql_bi__jd04_seniority_only_in_title | 9 | 17 | 8 | Weak match | Weak match | 0.0 | 6.8 | 0.0 | 7.0 | 3.4 | 0.0 | DESIGN-OK |
| p61_r01_fresher_backend_trainee__jd11_mobile_ios_developer | 36 | 28 | -8 | Weak match | Weak match | 5.3 | 7.5 | 2.8 | 10.0 | 2.4 | 0.0 | DESIGN-OK |
| p62_r05_lead_platform_sre__jd18_data_analyst_bi | 31 | 27 | -4 | Weak match | Weak match | 3.5 | 6.4 | 3.8 | 7.0 | 6.0 | 0.0 | DESIGN-OK |
| p63_r21_rust_systems_engineer__jd14_junior_frontend_fresher | 12 | 19 | 7 | Weak match | Weak match | 2.4 | 6.5 | 0.0 | 10.5 | 0.0 | 0.0 | DESIGN-OK |
| p64_r23_title_case_tech_per_entry__jd17_embedded_firmware | 13 | 14 | 1 | Weak match | Weak match | 0.0 | 5.1 | 0.8 | 8.3 | 0.0 | 0.0 | DESIGN-OK |
| audit_2026_11_30 | 76 | 74 | -2 | Competitive | Competitive | 20.7 | 16.9 | 11.8 | 10.0 | 14.7 | 0.0 | DESIGN-OK |
