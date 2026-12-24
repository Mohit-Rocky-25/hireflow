/**
 * Work described without its name. People write "Hired 40 engineers", not "Recruitment", and
 * "Ran t-tests", not "Statistics". Each phrase here is specific enough that a reader would name the
 * practice at once; anything looser is left to the AI reading, where it is checked and marked unsure.
 */
export const PRACTICE_PHRASES: ReadonlyArray<{ id: string; re: RegExp }> = [
  { id: 'recruitment', re: /\b(?:hired|recruited|onboarded\s+and\s+hired)\s+(?:over\s+|more\s+than\s+|about\s+)?\d+|\bscreen(?:ed|ing)\s+(?:\d+\+?\s+|\w+\s+){0,2}(?:cvs?|resumes?|candidates|applicants|profiles)\b|\bsourc(?:ed|ing)\s+(?:\w+\s+){0,2}(?:candidates|profiles|talent)\b|\b(?:closed|filled)\s+\d+\+?\s+(?:\w+\s+){0,4}(?:positions|vacancies|roles|openings)\b|\btime[\s-]to[\s-](?:hire|fill)\b/gi },
  { id: 'employee_relations', re: /\b(?:resolv|handl|address)\w*\s+(?:\w+\s+){0,2}(?:employee|staff|worker)s?\s+(?:grievances?|issues|complaints|conflicts)\b/gi },
  { id: 'performance_management', re: /\b(?:performance\s+(?:appraisals?|reviews?)|annual\s+appraisals?)\b/gi },
  { id: 'customer_service', re: /\b(?:handl|answer|resolv|attend|manag)\w*\s+(?:\w+\s+|\d+\+?\s+){0,4}(?:customer|client|guest|walk[\s-]?in)s?\s*(?:calls?|quer(?:y|ies)|complaints?|tickets?|escalations?|issues|customers)\b/gi },
  { id: 'people_management', re: /\b(?:led|lead|leading|manag(?:ed|ing)|supervis(?:ed|ing)|handl(?:ed|ing))\s+(?:a\s+|the\s+)?(?:\w+\s+)?(?:team|crew|staff|group)\s+of\s+(?:\d+|\w+)/gi },
  { id: 'statistical_analysis', re: /\b(?:t-?tests?|chi-?squared?(?:\s+tests?)?|p-?values?|hypothes[ie]s|confidence\s+intervals?|linear\s+regression|logistic\s+regression)\b/gi },
  { id: 'requirements_analysis', re: /\brequirements?\s+(?:gathering|elicitation|analysis|workshops?)\b|\b(?:gather|elicit|captur|document)(?:ed|ing|s)?\s+(?:\w+\s+){0,2}requirements\b|\b(?:brd|frd|srs)s?\b(?=.*\b(?:document|prepar|wrote|written|creat))/gi },
  { id: 'procurement', re: /\b(?:prepar|rais|issu|process)\w*\s+(?:\w+\s+)?purchase\s+orders?\b|\bsourc(?:ed|ing)\s+(?:out\s+)?(?:new\s+)?(?:vendors?|suppliers?)\b/gi },
  { id: 'inventory_management', re: /\b(?:stock[\s-]?(?:taking|counts?|audits?)|cycle\s+counts?|go(?:es|ing)?\s+through\s+stock|manag\w*\s+stock)\b/gi },
  { id: 'cash_handling', re: /\b(?:daily\s+cash|petty\s+cash|cash\s+(?:transactions|register|counter)|pos\s+(?:terminal|billing))\b/gi },
  { id: 'teaching', re: /\b(?:taught|teach(?:ing)?)\s+(?:\w+\s+){0,3}(?:students|classes|class|pupils|grades?|children|learners)\b/gi },
  { id: 'sales', re: /\b(?:exceed|met|achiev|surpass)\w*\s+(?:\w+\s+|\d+%?\s+){0,4}(?:sales\s+)?(?:targets?|quotas?)\b(?=.*\b(?:sales|revenue|quota|clients?|accounts?|customers?)\b)/gi },
  { id: 'patient_care', re: /\b(?:car(?:ed|ing)\s+for|treat(?:ed|ing)|attend(?:ed|ing)(?:\s+to)?)\s+(?:\w+\s+|\d+\+?\s+){0,4}patients\b/gi },
  // Hospitals, labs, schools, hotels, help desks: the work in plain words.
  { id: 'medication_administration', re: /\b(?:gave|giving|give|administer(?:ed|ing)?)\s+(?:\w+\s+){0,3}(?:medicines?|medications?|injections?|iv\s+fluids?)\b/gi },
  { id: 'vital_signs', re: /\b(?:check|record|monitor|took|taking|chart)\w*\s+(?:\w+\s+){0,3}(?:vitals|blood\s+pressure|bp)\b/gi },
  { id: 'wound_care', re: /\bdress(?:ed|ing)\s+(?:\w+\s+){0,3}wounds?\b|\bwound\s+dressings?\b/gi },
  { id: 'phlebotomy', re: /\b(?:drew|draw|drawing|collect(?:ed|ing)?|took|taking)\s+(?:\w+\s+|\d+\s+){0,3}blood(?:\s+samples?)?\b/gi },
  { id: 'pharmacy_dispensing', re: /\bdispens(?:ed|ing)\s+(?:\w+\s+|\d+\s+){0,4}(?:medicines?|prescriptions?|tablets|drugs|medications?)\b/gi },
  { id: 'clinical_laboratory', re: /\b(?:ran|did|do|tested|processed|reported)\s+(?:\w+\s+|\d+\s+){0,3}(?:blood\s+counts?|cbcs?|blood\s+sugar|lipid\s+profiles?|liver\s+function|urine\s+tests?)\b/gi },
  { id: 'student_assessment', re: /\b(?:correct|mark|check|grad|evaluat)(?:ed|ing)\s+(?:\w+\s+|\d+\s+){0,3}(?:answer\s+(?:sheets?|scripts?)|exam\s+papers?|notebooks|assignments\s+of\s+\w+)\b/gi },
  { id: 'front_office_ops', re: /\bcheck(?:ed|ing)?[\s-]in\s+(?:\w+\s+|\d+\s+){0,3}guests?\b|\bfront\s+desk\b/gi },
  { id: 'culinary', re: /\b(?:cooked|cooking|prepared|plated)\s+(?:\w+\s+|\d+\s+){0,4}(?:dishes|meals|curries|breakfasts?|lunch(?:es)?|dinners?)\b/gi },
  { id: 'direct_tax', re: /\b(?:filed|filing|prepared)\s+(?:\w+\s+|\d+\s+){0,3}(?:itrs?|income\s+tax\s+returns?|tax\s+returns?)\b/gi },
  { id: 'insurance_ops', re: /\b(?:settled|processed|checked)\s+(?:\w+\s+|\d+\s+){0,3}(?:insurance|health|motor|mediclaim)\s+claims?\b/gi },
  { id: 'tele_calling', re: /\b(?:made|took|handled|attended)\s+(?:about\s+|over\s+)?\d+\+?\s+(?:\w+\s+)?calls\s+(?:a|per|each|every)\s+day\b/gi },
  { id: 'it_service_desk', re: /\b(?:troubleshoot(?:ing)?|troubleshot|fixed|repaired|set\s+up|imaged)\s+(?:\w+\s+|\d+\s+){0,4}(?:laptops|desktops|printers|pcs|user\s+machines)\b/gi },
  { id: 'tcp_ip', re: /\b(?:fix|solv|resolv|trac|troubleshoot|diagnos)(?:ed|ing|s)?\s+(?:\w+\s+){0,3}network(?:ing)?\s+(?:faults?|issues?|problems?|drops?|outages?)\b/gi },
  { id: 'social_work', re: /\b(?:survey|visit|counsell?|mobili[sz])ed\s+(?:\w+\s+)?\d+\s+(?:\w+\s+)?(?:households|families|villages|women|beneficiaries)\b/gi },
  { id: 'agronomy', re: /\b(?:advis|train|visit|guid)ed\s+(?:\w+\s+|\d+\s+){0,3}farmers\s+(?:on|about|in|with)\b/gi },
  { id: 'cloud_cost_optimization', re: /\bcost\s+(?:optimi[sz]ation|reduction|control)\s+(?:on|in|of|for)\s+(?:aws|azure|gcp|cloud)\b|\b(?:aws|azure|gcp|cloud)\s+(?:bills?|costs?|spend(?:ing)?)\b/gi },
  // "Next" and "Spring" alone are the frameworks only beside their own ecosystem or when something is made with them.
  { id: 'next_js', re: /(?<=\b(?:built|made|developed|created|coded|wrote)\b[^.;]{0,80}\b(?:in|using|with)\s)Next(?=\s+(?:to|for|and|with)\b|\s*[,.;)]|\s*$)|(?<=\b(?:React(?:\.?js)?|TypeScript|Node(?:\.?js)?|Tailwind(?:\s+CSS)?)\s*(?:,|\/|&|\band)\s*)Next(?=\s*(?:[,/&)]|$|and\b))/g },
  { id: 'spring_framework', re: /(?<=\b(?:used|using)\s|\b(?:built|made|developed|created|coded|wrote)\b[^.;]{0,80}\b(?:in|with)\s|\b(?:experience|knowledge|proficien\w*|expertise|familiarity|exposure)\s(?:in|with|of|to)\s)Spring(?=\s+(?:to|for|and|with)\b|\s*[,.;)]|\s*$)|(?<=\b(?:Java(?:\s\d+)?|Hibernate|JPA|J2EE|Core\sJava)\s*(?:,|\/|&|\band)\s*)Spring(?=\s*(?:[,/&).]|$|and\b))|(?<=^[\s\-*•]*)Spring(?=\s*(?:$|,\s*(?:Java|Hibernate|JPA|Maven|JUnit)|\/\s*Hibernate|(?:and|&)\s*Hibernate))/g },
  { id: 'r', re: /(?<=\b(?:little|basic|some|in|using|with)\s)R(?=\s*(?:[.,;]|$|programming|scripts?|studio))/g },
];
