// Turns a job post into the short skill words it uses. Only these words are kept, in alphabetical order:
// the post itself is never stored.
import { classifyJdHeader } from '../../src/features/ats/engine/jdSpecification';

export type Tag = 'required' | 'preferred' | 'duty' | 'other';

const STOP = new Set(
  `a about above across additional after all along also an and any applicable apply are area areas around as at based be been being best between both but by can candidate candidates clear
  company complete comply current daily deliver delivery demonstrated department desirable desired detail detailed develop developing different directly do does during each effective effectively
  efficient eg either end ensure ensuring environment equal equivalent etc every excellent exp experience experienced expert expertise exposure extensive familiar familiarity field first following for from full
  fundamental fundamentals further global good great group had hands hands-on has have having he help her high highly his how i ideal ie if ii iii important in include includes including industry into is it its
  job join key know knowledge large latest lead leading least less level like looking maintain maintaining make making manage managing may meet member members minimum more most multiple must necessary need needed needs
  new nice no not of off on one only open opportunity or other others our out over own part perform performing person plus position possess practical practice practices preferably preferred prior problems proficiency
  proficient proven provide providing qualification qualifications qualified ready related relevant required requirement requirements requires responsibilities responsible role roles same should similar skill skilled skills
  so solid some sound strong such support supporting take team teams than that the their them then there these they this those through time to together under understand understanding up us use used user using
  various very via we well what when where which while who will willing with within without work working world would year years yes yet you your yrs months month plus bonus able ability abilities
  degree bachelor bachelors master masters b.tech btech b.e be m.tech mtech phd diploma graduate graduates graduation university college specialization discipline engineering-degree
  assist assisting collaborate collaborating coordinate coordinating participate participating contribute contributing drive driving identify identifying create creating conduct conducting prepare preparing review reviewing
  ensure execute executing implement implementing improve improving define defining build building own owning act carry follow write writing read reading learn learning monitor guide mentor
  communication verbal written interpersonal english attitude motivated self-motivated passion passionate detail-oriented stakeholders stakeholder customers customer clients client business people colleagues`.split(/\s+/),
);

const BREAK = /[,;•|·()\[\]{}:!?"“”<>=]|\.(?=\s|$)|\s[-–—]\s|\s\/\s|\t/g;

/** Words and short names between ordinary words: "Experience with ANSYS Workbench and GD&T" -> ANSYS Workbench, GD&T. */
export function phrasesIn(line: string): string[] {
  const out: string[] = [];
  for (const chunk of line.replace(BREAK, '\n').split('\n')) {
    let run: string[] = [];
    const flush = () => {
      if (run.length > 0 && run.length <= 4) {
        const t = run.join(' ').replace(/^[^A-Za-z0-9.#]+|[^A-Za-z0-9+#)]+$/g, '');
        if (t.length >= 2 && t.length <= 45 && /[A-Za-z]/.test(t) && !/^https?/i.test(t) && !/@/.test(t)) out.push(t);
      }
      run = [];
    };
    for (const w of chunk.trim().split(/\s+/)) {
      const bare = w.toLowerCase().replace(/^[^a-z0-9.#]+|[^a-z0-9+#]+$/g, '');
      if (!bare || (STOP.has(bare) && !/^[A-Z]{2,}$/.test(w)) || /^\d+(?:[-–]\d+)?\+?$/.test(bare)) flush();
      else run.push(w);
    }
    flush();
  }
  return out;
}

const SECTION: Record<string, Tag> = { requirements: 'required', nice: 'preferred', responsibilities: 'duty' };

/** Equal-opportunity, benefits and company-news lines say nothing about the work. */
const NOT_THE_WORK =
  /\b(equal (?:employment )?opportunit|gender|race|religio|veteran|sexual orientation|national origin|marital|pregnan|disabilit|accommodation|applicants?|privacy|recruitment (?:agency|fraud)|insurance|perks|paid (?:time|leave)|parental|gratuity|provident|hiring process|please contact|background check|fortune \d|nyse|nasdaq|billion|headquarter|follow us|linkedin|instagram|#li)\b/i;
const NOISE = new Set(
  `design engineering development technical technology application applications product products data quality impact day management analytical analysis collaboration engineers engineer deep scale india partner information performance operations
  processes process documentation ownership architecture focus cross-functional results internal problem-solving designing tools future testing implementation execution reliability projects code leadership infrastructure age systems system color
  opportunities location interview solutions operate secure innovation mission reporting production employment life adjustment employees standards come hybrid seeking services computer science background career careers contact codes components offices
  bachelor's bachelor’s master's master’s e.g closely adherence active although background budgets benefits broad range changes commercial concept dedicated drawings effects environments health plan plans report reports timely timelines
  accuracy accountability align aligning functions function industry leading professional strategic strategy strategies success successful value values vision culture diverse inclusive inclusion integrity feedback issues issue complex decisions priorities requirement
  bangalore bengaluru pune hyderabad chennai mumbai delhi gurgaon gurugram noida onsite on-site remote`.split(/\s+/),
);

export function termsOf(text: string): Record<Tag, string[]> {
  text = text.replace(/&?#x?[0-9a-f]{2,4};?/gi, ' ').replace(/&(?:nbsp|amp);?/gi, ' ');
  const got: Record<Tag, Map<string, string>> = { required: new Map(), preferred: new Map(), duty: new Map(), other: new Map() };
  let kind = 'unknown';
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/^[\s\-*•▪●◦]+/, '').trim();
    if (!line) continue;
    const head = classifyJdHeader(line);
    if (head) {
      kind = head.kind;
      line = head.inline;
      if (!line) continue;
    }
    if (kind === 'skip' || kind === 'context' || NOT_THE_WORK.test(line)) continue;
    const tag = SECTION[kind] ?? 'other';
    for (const p of phrasesIn(line)) if (!NOISE.has(p.toLowerCase()) && !got[tag].has(p.toLowerCase())) got[tag].set(p.toLowerCase(), p);
  }
  const list = (m: Map<string, string>) => [...m.values()].sort((a, b) => a.localeCompare(b)).slice(0, 90);
  return { required: list(got.required), preferred: list(got.preferred), duty: list(got.duty), other: list(got.other) };
}
