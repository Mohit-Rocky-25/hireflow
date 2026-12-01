# ATS Resume Roaster Score Migration Report (legacy_v4 -> pillar_v5)

Machine-derived comparison of legacy_v4 (4.0.0-ats7d) vs pillar_v5 (canonical 5-pillar, spec 3.0.0, engine 5.0.0) across 65 corpus pairs and 5 ATS golden fixtures.

## Summary
- **Pairs compared:** 65 (64 corpus + 1 audit fixture)
- **Band changes:** 15
- **Delta (v5 - v4):** mean = 2.00, min = -26, max = 22

## Engine Golden Fixtures (ATS subset)
| Record | v4 Score (Band) | v5 Score (Band) | Delta | Machine Pillar Deltas | Classification |
|---|---|---|---:|---|---|
| ats_single_backend | 60 (Needs work) | 49 (Needs work) | -11 | dProj=-11.8, dReq=0.6, dEv=-2.5 | DESIGN-QUESTION |
| ats_single_frontend | 47 (Needs work) | 38 (Weak match) | -9 | dProj=-7.6, dReq=-1.6, dEv=2.2 | DESIGN-OK |
| ats_stuffed_backend | 32 (Weak match) | 29 (Weak match) | -3 | dProj=-11.6, dReq=-1.0, dEv=2.2 | DESIGN-QUESTION |
| ats_weak_backend | 28 (Weak match) | 20 (Weak match) | -8 | dProj=-13.8, dReq=-0.1, dEv=1.7 | DESIGN-QUESTION |
| ats_strong_backend | 63 (Needs work) | 53 (Needs work) | -10 | dProj=-9.6, dReq=0.2, dEv=-2.8 | DESIGN-QUESTION |

## All 65 Pairs (Machine-Derived Pillar Deltas)
| Pair ID | v4 | v5 | Delta | v4 Band | v5 Band | dReq | dEv | dProj | dParse | dExp | dTier | Classification |
|---|---:|---:|---:|---|---|---:|---:|---:|---:|---:|---:|---|
| p01_r01_fresher_backend_trainee__jd03_generic_heading_position | 86 | 60 | -26 | Strong | Needs work | -0.7 | -18.4 | -9.0 | 5.0 | 0.0 | -3.5 | DESIGN-QUESTION |
| p02_r02_junior_fullstack_present__jd07_bullet_only_jd | 73 | 70 | -3 | Competitive | Competitive | 2.2 | -9.3 | -5.0 | -1.5 | 5.0 | -3.5 | DESIGN-OK |
| p03_r03_mid_backend_messaging__jd02_generic_heading_job_posting | 59 | 63 | 4 | Needs work | Needs work | 4.1 | -3.3 | -4.6 | -1.5 | 4.8 | -2.5 | DESIGN-OK |
| p04_r03_mid_backend_messaging__jd16_async_backend_messaging | 74 | 73 | -1 | Competitive | Competitive | 5.0 | -8.9 | -4.6 | -1.5 | 5.0 | -3.5 | DESIGN-OK |
| p05_r04_senior_backend_title_first__jd02_generic_heading_job_posting | 59 | 58 | -1 | Needs work | Needs work | 2.9 | -6.4 | -9.0 | -3.0 | 5.0 | -2.5 | DESIGN-QUESTION |
| p06_r05_lead_platform_sre__jd04_seniority_only_in_title | 73 | 64 | -9 | Competitive | Needs work | 8.7 | -14.8 | -11.5 | 0.5 | 0.0 | -3.5 | DESIGN-QUESTION |
| p07_r05_lead_platform_sre__jd19_devops_cloud_release | 72 | 70 | -2 | Competitive | Competitive | 4.1 | -9.3 | -7.5 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p08_r06_frontend_react_perf__jd05_explicit_job_level_line | 70 | 63 | -7 | Competitive | Needs work | -2.0 | -10.5 | -5.0 | -3.0 | 4.4 | -3.5 | DESIGN-OK |
| p09_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 54 | -6 | Needs work | Needs work | 6.4 | -14.2 | -7.5 | 0.5 | 0.0 | -3.5 | DESIGN-OK |
| p10_r07_data_engineer_pipelines__jd09_data_engineer_etl | 73 | 71 | -2 | Competitive | Competitive | 2.6 | -8.8 | -5.0 | -3.0 | 5.0 | -5.0 | DESIGN-OK |
| p11_r08_ml_engineer_deployment__jd10_ml_engineer_serving | 45 | 55 | 10 | Needs work | Needs work | -0.3 | 3.3 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p12_r09_mobile_ios_swift__jd11_mobile_ios_developer | 59 | 56 | -3 | Needs work | Needs work | -4.7 | -3.7 | -5.0 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p13_r10_qa_automation_engineer__jd12_qa_automation_engineer | 53 | 58 | 5 | Needs work | Needs work | 1.4 | -3.6 | -3.5 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p14_r11_security_appsec_engineer__jd13_appsec_engineer | 67 | 64 | -3 | Competitive | Needs work | 3.6 | -11.7 | -5.0 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p15_r13_gap_in_employment__jd01_generic_heading_job_description | 67 | 56 | -11 | Competitive | Needs work | -1.5 | -10.4 | -9.0 | -3.0 | 5.0 | -3.5 | DESIGN-QUESTION |
| p16_r14_overlapping_dates_parttime__jd07_bullet_only_jd | 50 | 54 | 4 | Needs work | Needs work | 0.7 | 0.4 | -9.0 | -3.0 | 5.0 | -2.5 | DESIGN-QUESTION |
| p17_r17_missing_headings_plain__jd06_paragraph_style_no_bullets | 29 | 5 | -24 | Weak match | Weak match | -30.0 | -3.0 | 0.0 | 2.3 | 1.0 | -3.5 | DESIGN-OK |
| p18_r20_very_long_senior_resume__jd15_staff_distributed_systems | 97 | 86 | -11 | Strong | Strong | 5.8 | -12.0 | -4.4 | 0.0 | 5.0 | -5.0 | DESIGN-OK |
| p19_r20_very_long_senior_resume__jd16_async_backend_messaging | 87 | 78 | -9 | Strong | Competitive | 1.9 | -7.8 | -4.4 | 0.0 | 5.0 | -3.5 | DESIGN-OK |
| p20_r20_very_long_senior_resume__jd20_or_alternatives_heavy | 99 | 87 | -12 | Strong | Strong | 5.0 | -12.0 | -4.4 | 0.0 | 5.0 | -5.0 | DESIGN-OK |
| p21_r22_embedded_firmware__jd17_embedded_firmware | 47 | 52 | 5 | Needs work | Needs work | 4.7 | -6.9 | -7.5 | 5.0 | 0.0 | -2.5 | DESIGN-OK |
| p22_r23_title_case_tech_per_entry__jd08_nice_to_have_only_skills | 66 | 59 | -7 | Competitive | Needs work | 0.2 | -10.2 | -9.0 | -4.5 | 5.0 | -3.5 | DESIGN-QUESTION |
| p23_r25_positive_control_negation_phrases__jd04_seniority_only_in_title | 48 | 49 | 1 | Needs work | Needs work | 5.4 | -7.3 | -7.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p24_r25_positive_control_negation_phrases__jd19_devops_cloud_release | 49 | 55 | 6 | Needs work | Needs work | 1.7 | -1.9 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p25_r26_data_analyst_sql_bi__jd18_data_analyst_bi | 71 | 72 | 1 | Competitive | Competitive | 1.9 | -5.5 | -5.0 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p26_r12_career_changer_non_cs__jd06_paragraph_style_no_bullets | 66 | 61 | -5 | Competitive | Needs work | -9.0 | -0.5 | -6.1 | 0.0 | 5.0 | -3.5 | DESIGN-OK |
| p27_r12_career_changer_non_cs__jd01_generic_heading_job_description | 35 | 46 | 11 | Weak match | Needs work | -3.4 | 8.5 | -6.1 | 0.0 | 5.0 | -2.5 | DESIGN-OK |
| p28_r15_negation_and_learning_only__jd01_generic_heading_job_description | 59 | 54 | -5 | Needs work | Needs work | -0.5 | -9.5 | -5.0 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p29_r15_negation_and_learning_only__jd19_devops_cloud_release | 16 | 31 | 15 | Weak match | Weak match | 0.0 | 8.8 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p30_r15_negation_and_learning_only__jd20_or_alternatives_heavy | 37 | 45 | 8 | Weak match | Needs work | 2.0 | -0.3 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p31_r16_keyword_stuffed_variant__jd01_generic_heading_job_description | 18 | 25 | 7 | Weak match | Weak match | -0.1 | 6.2 | -6.1 | -3.0 | 0.5 | -2.5 | DESIGN-OK |
| p32_r16_keyword_stuffed_variant__jd02_generic_heading_job_posting | 26 | 30 | 4 | Weak match | Weak match | -2.4 | 5.8 | -6.1 | -3.0 | 0.5 | -2.5 | DESIGN-OK |
| p33_r16_keyword_stuffed_variant__jd19_devops_cloud_release | 25 | 30 | 5 | Weak match | Weak match | -2.4 | 6.0 | -6.1 | -3.0 | 0.5 | -2.5 | DESIGN-OK |
| p34_r18_projects_mixed_with_jobs__jd07_bullet_only_jd | 46 | 48 | 2 | Needs work | Needs work | 1.1 | -1.6 | -9.0 | -3.0 | 5.0 | -2.5 | DESIGN-QUESTION |
| p35_r18_projects_mixed_with_jobs__jd16_async_backend_messaging | 30 | 39 | 9 | Weak match | Weak match | 1.0 | 5.4 | -9.0 | -3.0 | 5.0 | -2.5 | DESIGN-QUESTION |
| p36_r19_very_short_resume__jd03_generic_heading_position | 24 | 29 | 5 | Weak match | Weak match | -1.8 | 5.2 | -7.3 | 2.8 | 0.0 | -2.5 | DESIGN-OK |
| p37_r19_very_short_resume__jd06_paragraph_style_no_bullets | 45 | 35 | -10 | Needs work | Weak match | -17.7 | 7.4 | -4.6 | -1.5 | 0.5 | -3.5 | DESIGN-OK |
| p38_r21_rust_systems_engineer__jd20_or_alternatives_heavy | 16 | 38 | 22 | Weak match | Weak match | 0.0 | 16.3 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p39_r24_internship_only_candidate__jd16_async_backend_messaging | 54 | 52 | -2 | Needs work | Needs work | 2.5 | -4.5 | -9.0 | 0.0 | 0.5 | -3.5 | DESIGN-QUESTION |
| p40_r24_internship_only_candidate__jd21_generic_about_the_role_header | 35 | 46 | 11 | Weak match | Needs work | 2.7 | 6.5 | -9.0 | 1.8 | -1.0 | -2.5 | DESIGN-QUESTION |
| p41_r01_fresher_backend_trainee__jd02_generic_heading_job_posting | 44 | 37 | -7 | Weak match | Weak match | 0.5 | -0.1 | -5.5 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p42_r01_fresher_backend_trainee__jd15_staff_distributed_systems | 42 | 36 | -6 | Weak match | Weak match | 0.5 | 0.7 | -5.5 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p43_r02_junior_fullstack_present__jd05_explicit_job_level_line | 45 | 47 | 2 | Needs work | Needs work | -1.0 | -0.4 | -5.0 | -1.5 | 3.4 | -2.5 | DESIGN-OK |
| p44_r15_negation_and_learning_only__jd15_staff_distributed_systems | 24 | 32 | 8 | Weak match | Weak match | 1.3 | 2.9 | -5.0 | -3.0 | 2.4 | -2.5 | DESIGN-OK |
| p45_r20_very_long_senior_resume__jd03_generic_heading_position | 95 | 77 | -18 | Strong | Competitive | 6.1 | -17.0 | -7.4 | 5.0 | 0.0 | -5.0 | DESIGN-OK |
| p46_r20_very_long_senior_resume__jd21_generic_about_the_role_header | 91 | 82 | -9 | Strong | Strong | 3.1 | -10.1 | -4.4 | 0.0 | 5.0 | -3.5 | DESIGN-OK |
| p47_r24_internship_only_candidate__jd02_generic_heading_job_posting | 48 | 49 | 1 | Needs work | Needs work | 2.9 | -3.3 | -9.0 | 0.0 | 0.5 | -2.5 | DESIGN-QUESTION |
| p48_r24_internship_only_candidate__jd15_staff_distributed_systems | 44 | 46 | 2 | Weak match | Needs work | 2.5 | -1.7 | -9.0 | 0.0 | 0.5 | -2.5 | DESIGN-QUESTION |
| p49_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 54 | -6 | Needs work | Needs work | 6.4 | -14.2 | -7.5 | 0.5 | 0.0 | -3.5 | DESIGN-OK |
| p50_r04_senior_backend_title_first__jd21_generic_about_the_role_header | 42 | 47 | 5 | Weak match | Needs work | 1.3 | 1.5 | -9.0 | -3.0 | 5.0 | -2.5 | DESIGN-QUESTION |
| p51_r12_career_changer_non_cs__jd15_staff_distributed_systems | 16 | 34 | 18 | Weak match | Weak match | 0.0 | 14.0 | -6.1 | 0.0 | 2.9 | -2.5 | DESIGN-OK |
| p52_r19_very_short_resume__jd02_generic_heading_job_posting | 12 | 22 | 10 | Weak match | Weak match | 0.0 | 10.0 | -4.6 | -1.5 | 0.5 | -2.5 | DESIGN-OK |
| p53_r06_frontend_react_perf__jd09_data_engineer_etl | 21 | 37 | 16 | Weak match | Weak match | 0.0 | 9.5 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p54_r07_data_engineer_pipelines__jd14_junior_frontend_fresher | 15 | 29 | 14 | Weak match | Weak match | -0.6 | 12.0 | -7.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p55_r08_ml_engineer_deployment__jd11_mobile_ios_developer | 20 | 39 | 19 | Weak match | Weak match | -0.9 | 13.0 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p56_r09_mobile_ios_swift__jd13_appsec_engineer | 15 | 33 | 18 | Weak match | Weak match | 0.0 | 12.8 | -5.0 | -3.0 | 4.2 | -2.5 | DESIGN-OK |
| p57_r10_qa_automation_engineer__jd17_embedded_firmware | 14 | 29 | 15 | Weak match | Weak match | -0.2 | 10.4 | -5.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p58_r11_security_appsec_engineer__jd18_data_analyst_bi | 22 | 34 | 12 | Weak match | Weak match | -1.5 | 6.9 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p59_r22_embedded_firmware__jd05_explicit_job_level_line | 7 | 22 | 15 | Weak match | Weak match | 0.0 | 10.0 | -5.0 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p60_r26_data_analyst_sql_bi__jd04_seniority_only_in_title | 9 | 28 | 19 | Weak match | Weak match | 0.0 | 15.6 | -7.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p61_r01_fresher_backend_trainee__jd11_mobile_ios_developer | 36 | 33 | -3 | Weak match | Weak match | -0.7 | 5.3 | -5.9 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p62_r05_lead_platform_sre__jd18_data_analyst_bi | 31 | 43 | 12 | Weak match | Weak match | -1.5 | 9.6 | -7.5 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p63_r21_rust_systems_engineer__jd14_junior_frontend_fresher | 12 | 29 | 17 | Weak match | Weak match | -0.6 | 15.1 | -7.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p64_r23_title_case_tech_per_entry__jd17_embedded_firmware | 13 | 21 | 8 | Weak match | Weak match | 0.0 | 10.4 | -13.5 | -1.7 | 0.0 | -2.5 | DESIGN-QUESTION |
| audit_2026_11_30 | 76 | 68 | -8 | Competitive | Competitive | 3.0 | -9.2 | -4.7 | 0.0 | 5.0 | -2.5 | DESIGN-OK |
