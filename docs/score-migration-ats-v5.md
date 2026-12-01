# ATS Resume Roaster Score Migration Report (legacy_v4 -> pillar_v5)

Machine-derived comparison of `legacy_v4` (4.0.0-ats7d) vs `pillar_v5` (canonical 5-pillar, spec `3.0.0`, engine `5.0.0`, Round 4 D12–D19) across 65 corpus pairs and 5 ATS golden fixtures.

## Summary
- **Pairs compared:** 65 (64 corpus + 1 audit fixture)
- **Band changes:** 16
- **Delta (v5 - v4):** mean = 6.20, min = -26, max = 23
- **v4 Band Histogram:** {"Strong":6,"Competitive":12,"Needs work":17,"Weak match":30}
- **v5 Band Histogram:** {"Strong":8,"Competitive":8,"Needs work":24,"Weak match":25}

## Engine Golden Fixtures (ATS subset)
| Record | v4 Score (Band) | v5 Score (Band) | Delta | Machine Pillar Deltas | Classification |
|---|---|---|---:|---|---|
| ats_single_backend | 60 (Needs work) | 53 (Needs work) | -7 | dProj=-7.8, dReq=0.6, dEv=-2.5 | DESIGN-OK |
| ats_single_frontend | 47 (Needs work) | 41 (Weak match) | -6 | dProj=-4.6, dReq=-1.6, dEv=2.2 | DESIGN-OK |
| ats_stuffed_backend | 32 (Weak match) | 29 (Weak match) | -3 | dProj=-11.6, dReq=-1.0, dEv=2.2 | DESIGN-OK |
| ats_weak_backend | 28 (Weak match) | 20 (Weak match) | -8 | dProj=-13.8, dReq=-0.1, dEv=1.7 | DESIGN-OK |
| ats_strong_backend | 63 (Needs work) | 56 (Needs work) | -7 | dProj=-7.2, dReq=0.2, dEv=-2.8 | DESIGN-OK |

## All 65 Pairs (Machine-Derived Pillar Deltas)
| Pair ID | v4 | v5 | Delta | v4 Band | v5 Band | dReq | dEv | dProj | dParse | dExp | dTier | Classification |
|---|---:|---:|---:|---|---|---:|---:|---:|---:|---:|---:|---|
| p01_r01_fresher_backend_trainee__jd03_generic_heading_position | 86 | 60 | -26 | Strong | Needs work | -0.7 | -18.4 | -9.0 | 5.0 | 0.0 | -3.5 | DESIGN-OK |
| p02_r02_junior_fullstack_present__jd07_bullet_only_jd | 73 | 77 | 4 | Competitive | Competitive | 2.2 | -9.3 | 1.9 | -1.5 | 5.0 | -3.5 | DESIGN-OK |
| p03_r03_mid_backend_messaging__jd02_generic_heading_job_posting | 59 | 69 | 10 | Needs work | Competitive | 4.1 | -3.3 | 2.2 | -1.5 | 4.8 | -2.5 | DESIGN-OK |
| p04_r03_mid_backend_messaging__jd16_async_backend_messaging | 74 | 80 | 6 | Competitive | Strong | 5.0 | -8.9 | 2.2 | -1.5 | 5.0 | -3.5 | DESIGN-OK |
| p05_r04_senior_backend_title_first__jd02_generic_heading_job_posting | 59 | 68 | 9 | Needs work | Competitive | 2.9 | -6.4 | 1.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p06_r05_lead_platform_sre__jd04_seniority_only_in_title | 73 | 82 | 9 | Competitive | Strong | 7.9 | -14.8 | -3.9 | -3.0 | 15.0 | -3.5 | DESIGN-OK |
| p07_r05_lead_platform_sre__jd19_devops_cloud_release | 72 | 78 | 6 | Competitive | Competitive | 4.1 | -9.3 | 0.6 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p08_r06_frontend_react_perf__jd05_explicit_job_level_line | 70 | 75 | 5 | Competitive | Competitive | -2.0 | -10.5 | 7.3 | -3.0 | 4.4 | -3.5 | DESIGN-OK |
| p09_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 64 | 4 | Needs work | Needs work | 6.4 | -14.2 | 3.1 | 0.5 | 0.0 | -3.5 | DESIGN-OK |
| p10_r07_data_engineer_pipelines__jd09_data_engineer_etl | 73 | 81 | 8 | Competitive | Strong | 2.6 | -8.8 | 5.0 | -3.0 | 5.0 | -5.0 | DESIGN-OK |
| p11_r08_ml_engineer_deployment__jd10_ml_engineer_serving | 45 | 61 | 16 | Needs work | Needs work | 1.8 | 3.3 | -0.4 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p12_r09_mobile_ios_swift__jd11_mobile_ios_developer | 59 | 58 | -1 | Needs work | Needs work | -4.7 | -3.7 | -2.7 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p13_r10_qa_automation_engineer__jd12_qa_automation_engineer | 53 | 62 | 9 | Needs work | Needs work | 1.4 | -3.6 | 0.0 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p14_r11_security_appsec_engineer__jd13_appsec_engineer | 67 | 66 | -1 | Competitive | Competitive | 3.6 | -11.7 | -2.7 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p15_r13_gap_in_employment__jd01_generic_heading_job_description | 67 | 61 | -6 | Competitive | Needs work | -1.5 | -10.4 | -4.4 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p16_r14_overlapping_dates_parttime__jd07_bullet_only_jd | 50 | 56 | 6 | Needs work | Needs work | 0.7 | 0.4 | -6.7 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p17_r17_missing_headings_plain__jd06_paragraph_style_no_bullets | 29 | 5 | -24 | Weak match | Weak match | -30.0 | -3.0 | 0.0 | 2.3 | 1.0 | -3.5 | DESIGN-OK |
| p18_r20_very_long_senior_resume__jd15_staff_distributed_systems | 97 | 94 | -3 | Strong | Strong | 5.8 | -12.0 | 3.8 | 0.0 | 5.0 | -5.0 | DESIGN-OK |
| p19_r20_very_long_senior_resume__jd16_async_backend_messaging | 87 | 86 | -1 | Strong | Strong | 1.9 | -7.8 | 3.8 | 0.0 | 5.0 | -3.5 | DESIGN-OK |
| p20_r20_very_long_senior_resume__jd20_or_alternatives_heavy | 99 | 95 | -4 | Strong | Strong | 5.0 | -12.0 | 3.8 | 0.0 | 5.0 | -5.0 | DESIGN-OK |
| p21_r22_embedded_firmware__jd17_embedded_firmware | 47 | 52 | 5 | Needs work | Needs work | 4.7 | -6.9 | -7.5 | 5.0 | 0.0 | -2.5 | DESIGN-OK |
| p22_r23_title_case_tech_per_entry__jd08_nice_to_have_only_skills | 66 | 64 | -2 | Competitive | Needs work | 0.2 | -10.2 | -4.0 | -4.5 | 5.0 | -3.5 | DESIGN-OK |
| p23_r25_positive_control_negation_phrases__jd04_seniority_only_in_title | 48 | 62 | 14 | Needs work | Needs work | 2.1 | -7.3 | -0.1 | -3.0 | 12.8 | -2.5 | DESIGN-OK |
| p24_r25_positive_control_negation_phrases__jd19_devops_cloud_release | 49 | 62 | 13 | Needs work | Needs work | 1.7 | -1.9 | 2.4 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p25_r26_data_analyst_sql_bi__jd18_data_analyst_bi | 71 | 72 | 1 | Competitive | Competitive | 1.9 | -5.5 | -5.0 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p26_r12_career_changer_non_cs__jd06_paragraph_style_no_bullets | 66 | 61 | -5 | Competitive | Needs work | -9.0 | -0.5 | -6.1 | 0.0 | 5.0 | -3.5 | DESIGN-OK |
| p27_r12_career_changer_non_cs__jd01_generic_heading_job_description | 35 | 46 | 11 | Weak match | Needs work | -3.4 | 8.5 | -6.1 | 0.0 | 5.0 | -2.5 | DESIGN-OK |
| p28_r15_negation_and_learning_only__jd01_generic_heading_job_description | 59 | 57 | -2 | Needs work | Needs work | -0.5 | -9.5 | -2.7 | -3.0 | 5.0 | -3.5 | DESIGN-OK |
| p29_r15_negation_and_learning_only__jd19_devops_cloud_release | 16 | 31 | 15 | Weak match | Weak match | 0.0 | 8.8 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p30_r15_negation_and_learning_only__jd20_or_alternatives_heavy | 37 | 47 | 10 | Weak match | Needs work | 2.0 | -0.3 | -2.7 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p31_r16_keyword_stuffed_variant__jd01_generic_heading_job_description | 18 | 25 | 7 | Weak match | Weak match | -0.1 | 6.2 | -6.1 | -3.0 | 0.5 | -2.5 | DESIGN-OK |
| p32_r16_keyword_stuffed_variant__jd02_generic_heading_job_posting | 26 | 30 | 4 | Weak match | Weak match | -2.4 | 5.8 | -6.1 | -3.0 | 0.5 | -2.5 | DESIGN-OK |
| p33_r16_keyword_stuffed_variant__jd19_devops_cloud_release | 25 | 30 | 5 | Weak match | Weak match | -2.4 | 6.0 | -6.1 | -3.0 | 0.5 | -2.5 | DESIGN-OK |
| p34_r18_projects_mixed_with_jobs__jd07_bullet_only_jd | 46 | 56 | 10 | Needs work | Needs work | 1.1 | -1.6 | -1.6 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p35_r18_projects_mixed_with_jobs__jd16_async_backend_messaging | 30 | 42 | 12 | Weak match | Weak match | 1.0 | 5.4 | -6.3 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p36_r19_very_short_resume__jd03_generic_heading_position | 24 | 27 | 3 | Weak match | Weak match | -1.8 | 5.2 | -9.3 | 2.8 | 0.0 | -2.5 | DESIGN-QUESTION |
| p37_r19_very_short_resume__jd06_paragraph_style_no_bullets | 45 | 33 | -12 | Needs work | Weak match | -17.7 | 7.4 | -6.1 | -1.5 | 0.5 | -3.5 | DESIGN-OK |
| p38_r21_rust_systems_engineer__jd20_or_alternatives_heavy | 16 | 38 | 22 | Weak match | Weak match | 0.0 | 16.3 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p39_r24_internship_only_candidate__jd16_async_backend_messaging | 54 | 60 | 6 | Needs work | Needs work | 2.5 | -4.5 | -1.3 | 0.0 | 0.5 | -3.5 | DESIGN-OK |
| p40_r24_internship_only_candidate__jd21_generic_about_the_role_header | 35 | 55 | 20 | Weak match | Needs work | 2.7 | 6.5 | 0.0 | 1.8 | -1.0 | -2.5 | DESIGN-OK |
| p41_r01_fresher_backend_trainee__jd02_generic_heading_job_posting | 44 | 37 | -7 | Weak match | Weak match | 0.5 | -0.1 | -5.5 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p42_r01_fresher_backend_trainee__jd15_staff_distributed_systems | 42 | 36 | -6 | Weak match | Weak match | 0.5 | 0.7 | -5.5 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p43_r02_junior_fullstack_present__jd05_explicit_job_level_line | 45 | 51 | 6 | Needs work | Needs work | -1.0 | -0.4 | -0.4 | -1.5 | 3.4 | -2.5 | DESIGN-OK |
| p44_r15_negation_and_learning_only__jd15_staff_distributed_systems | 24 | 34 | 10 | Weak match | Weak match | 1.3 | 2.9 | -2.7 | -3.0 | 2.4 | -2.5 | DESIGN-OK |
| p45_r20_very_long_senior_resume__jd03_generic_heading_position | 95 | 90 | -5 | Strong | Strong | 8.1 | -17.0 | 3.6 | 5.0 | 0.0 | -5.0 | DESIGN-OK |
| p46_r20_very_long_senior_resume__jd21_generic_about_the_role_header | 91 | 90 | -1 | Strong | Strong | 3.1 | -10.1 | 3.8 | 0.0 | 5.0 | -3.5 | DESIGN-OK |
| p47_r24_internship_only_candidate__jd02_generic_heading_job_posting | 48 | 56 | 8 | Needs work | Needs work | 2.9 | -3.3 | -1.3 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p48_r24_internship_only_candidate__jd15_staff_distributed_systems | 44 | 54 | 10 | Weak match | Needs work | 2.5 | -1.7 | -1.3 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p49_r06_frontend_react_perf__jd14_junior_frontend_fresher | 60 | 64 | 4 | Needs work | Needs work | 6.4 | -14.2 | 3.1 | 0.5 | 0.0 | -3.5 | DESIGN-OK |
| p50_r04_senior_backend_title_first__jd21_generic_about_the_role_header | 42 | 57 | 15 | Weak match | Needs work | 1.3 | 1.5 | 1.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p51_r12_career_changer_non_cs__jd15_staff_distributed_systems | 16 | 34 | 18 | Weak match | Weak match | 0.0 | 14.0 | -6.1 | 0.0 | 2.9 | -2.5 | DESIGN-OK |
| p52_r19_very_short_resume__jd02_generic_heading_job_posting | 12 | 21 | 9 | Weak match | Weak match | 0.0 | 10.0 | -6.1 | -1.5 | 0.5 | -2.5 | DESIGN-OK |
| p53_r06_frontend_react_perf__jd09_data_engineer_etl | 21 | 37 | 16 | Weak match | Weak match | 0.0 | 9.5 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p54_r07_data_engineer_pipelines__jd14_junior_frontend_fresher | 15 | 29 | 14 | Weak match | Weak match | -0.6 | 12.0 | -7.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p55_r08_ml_engineer_deployment__jd11_mobile_ios_developer | 20 | 39 | 19 | Weak match | Weak match | -0.9 | 13.0 | -5.0 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p56_r09_mobile_ios_swift__jd13_appsec_engineer | 15 | 33 | 18 | Weak match | Weak match | 0.0 | 12.8 | -5.0 | -3.0 | 4.2 | -2.5 | DESIGN-OK |
| p57_r10_qa_automation_engineer__jd17_embedded_firmware | 14 | 31 | 17 | Weak match | Weak match | -0.2 | 10.4 | -3.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p58_r11_security_appsec_engineer__jd18_data_analyst_bi | 22 | 36 | 14 | Weak match | Weak match | -1.5 | 6.9 | -2.7 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p59_r22_embedded_firmware__jd05_explicit_job_level_line | 7 | 22 | 15 | Weak match | Weak match | 0.0 | 10.0 | -5.0 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p60_r26_data_analyst_sql_bi__jd04_seniority_only_in_title | 9 | 32 | 23 | Weak match | Weak match | 0.0 | 15.6 | -7.5 | -3.0 | 8.4 | -2.5 | DESIGN-OK |
| p61_r01_fresher_backend_trainee__jd11_mobile_ios_developer | 36 | 33 | -3 | Weak match | Weak match | -0.7 | 5.3 | -5.6 | 0.0 | 0.5 | -2.5 | DESIGN-OK |
| p62_r05_lead_platform_sre__jd18_data_analyst_bi | 31 | 51 | 20 | Weak match | Needs work | -1.5 | 9.6 | 0.6 | -3.0 | 5.0 | -2.5 | DESIGN-OK |
| p63_r21_rust_systems_engineer__jd14_junior_frontend_fresher | 12 | 29 | 17 | Weak match | Weak match | -0.6 | 15.1 | -7.5 | 0.5 | 0.0 | -2.5 | DESIGN-OK |
| p64_r23_title_case_tech_per_entry__jd17_embedded_firmware | 13 | 23 | 10 | Weak match | Weak match | 0.0 | 10.4 | -11.5 | -1.7 | 0.0 | -2.5 | DESIGN-QUESTION |
| audit_2026_11_30 | 76 | 75 | -1 | Competitive | Competitive | 3.4 | -9.2 | 2.0 | 0.0 | 5.0 | -2.5 | DESIGN-OK |
