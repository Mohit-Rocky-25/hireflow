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
  { id: 'cloud_cost_optimization', re: /\bcost\s+(?:optimi[sz]ation|reduction|control)\s+(?:on|in|of|for)\s+(?:aws|azure|gcp|cloud)\b|\b(?:aws|azure|gcp|cloud)\s+(?:bills?|costs?|spend(?:ing)?)\b/gi },
  // "Next" and "Spring" alone are the frameworks only beside their own ecosystem or when something is made with them.
  { id: 'next_js', re: /(?<=\b(?:built|made|developed|created|coded|wrote)\b[^.;]{0,80}\b(?:in|using|with)\s)Next(?=\s+(?:to|for|and|with)\b|\s*[,.;)]|\s*$)|(?<=\b(?:React(?:\.?js)?|TypeScript|Node(?:\.?js)?|Tailwind(?:\s+CSS)?)\s*(?:,|\/|&|\band)\s*)Next(?=\s*(?:[,/&)]|$|and\b))/g },
  { id: 'spring_framework', re: /(?<=\b(?:used|using)\s|\b(?:built|made|developed|created|coded|wrote)\b[^.;]{0,80}\b(?:in|with)\s|\b(?:experience|knowledge|proficien\w*|expertise|familiarity|exposure)\s(?:in|with|of|to)\s)Spring(?=\s+(?:to|for|and|with)\b|\s*[,.;)]|\s*$)|(?<=\b(?:Java(?:\s\d+)?|Hibernate|JPA|J2EE|Core\sJava)\s*(?:,|\/|&|\band)\s*)Spring(?=\s*(?:[,/&).]|$|and\b))|(?<=^[\s\-*•]*)Spring(?=\s*(?:$|,\s*(?:Java|Hibernate|JPA|Maven|JUnit)|\/\s*Hibernate|(?:and|&)\s*Hibernate))/g },
  { id: 'r', re: /(?<=\b(?:little|basic|some|in|using|with)\s)R(?=\s*(?:[.,;]|$|programming|scripts?|studio))/g },
];
