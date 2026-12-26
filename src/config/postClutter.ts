// What a copied job ad carries besides the job: buttons, recruiters' notes, places, degrees and bits of the page's code.
// None of it asks for a skill, so none of it may count as "a requirement HireFlow could not read".

const DEGREE = String.raw`(?:b\.?\s?tech|m\.?\s?tech|b\.?\s?e|m\.?\s?e|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|bca|mca|bba|mba|pgdm?|ph\.?\s?d|diploma|doctorate|(?:post\s?)?graduat(?:e|es|ion)|degree|any|computers?|computer\s+science|information\s+technology|electronics|it|cs|cse|ece|equivalent|education|or|and|in)`;
const PLACE = String.raw`(?:india|bengaluru|bangalore|hyderabad|secunderabad|pune|mumbai|navi\s+mumbai|thane|(?:new\s+)?delhi|ncr|chennai|gurugram|gurgaon|noida|greater\s+noida|kolkata|ahmedabad|kochi|cochin|trivandrum|thiruvananthapuram|coimbatore|jaipur|indore|nagpur|chandigarh|mohali|vizag|visakhapatnam|vijayawada|mysore|mysuru|mangalore|bhubaneswar|lucknow|vadodara|baroda|remote|onsite)`;
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;

const WHOLE_LINE: readonly RegExp[] = [
  // Buttons and labels of the page.
  /^(?:recruiter|i['’]?m\s+interested|apply(?:\s+now)?|share|save|report\s+(?:this\s+)?job|key\s?skills?\b.{0,30}|job\s+(?:location|code|id|type)\b.*|min(?:imum)?|max(?:imum)?|interested|regards\b.*|thanks\b.*|warm\s+regards\b.*|contact(?:\s+(?:person|details))?|please\s+refer\b.*|note|company|client|position|designation|openings?|vacanc(?:y|ies)|shift|others?)[\s:.\-–]*$/i,
  // Interview days: "Interview in NOIDA", "Technical Second Round", "Walk-in on 5 Dec".
  /^(?:(?:walk[\s-]?in|interview|venue|date|time|timings?)\b.*|.{0,30}\b(?:first|second|third|final|hr|technical|telephonic|face\s+to\s+face)\s+rounds?\b.*)$/i,
  // Days a week, pay and years with nothing else in the line.
  /^\d+\s+days?\s+(?:a\s+)?week\b.*$/i,
  /^(?:inr|rs\.?)\b.*$/i,
  /^(?:(?:total|relevant|overall|minimum|min)\s+)?(?:years?\s+of\s+)?exp(?:erience)?(?:\s+required)?[\s:\-–]*(?:\d[\d\s+\-–to.]*(?:years?|yrs?)?)?[\s:\-–.]*$/i,
  /^relevant\s+experience\s+required\b[\s:]*[\d\s+\-–to.]*(?:years?|yrs?)?[\s.]*$/i,
  // A label with nothing after it: "Primary Skills:", "Responsibilities:-".
  /^[^:]{2,40}:[\s\-–]*$/,
  // Tags of the page: "STRONG> P>", "</li>".
  /^(?:<?\/?(?:strong|b|p|br|ul|ol|li|div|span|h\d|em|i)\s*\/?>\s*)+/i,
  new RegExp(`^(?:${DEGREE}[\\s,./()&\\-–]*)+$`, 'i'),
  new RegExp(`^(?:(?:${PLACE}|${MONTH}|ibm|hcl|tcs|\\d+(?:st|nd|rd|th)?)[\\s,./()&\\-–]*)+$`, 'i'),
];

/** A line of the ad that belongs to the page or the recruiter, not to the job. */
export const isPostClutter = (line: string): boolean => WHOLE_LINE.some((re) => re.test(line.trim()));

/** Words written like a tool's name that are none: degrees with dots, tags of the page, places, months and hiring firms. */
const NEVER_A_TOOL: ReadonlySet<string> = new Set(
  `btech mtech bsc msc bcom mcom phd pgdm pgd pgdca ul ol li br div span strong em nbsp noida chennai pune mumbai hyderabad bangalore bengaluru delhi ncr gurgaon
  kolkata cochin kochi jan feb mar apr jun jul aug sep sept oct nov dec mon tue wed thu fri sat sun am pm f2f ikya hcl csc tcs cts cmm walkin url ref admin apps min max note no yes urgent
  immediate interview venue date time what you need who we our`.split(/\s+/)
);
/** "bit.ly", "priya.menon": an address or a person, not a product. */
const ADDRESS = /^(?:bit\.ly|goo\.gl|t\.co|[a-z]{3,}\.[a-z]{4,})$/;

export const isNoToolName = (token: string): boolean => NEVER_A_TOOL.has(token.toLowerCase().replace(/\./g, '')) || ADDRESS.test(token);
