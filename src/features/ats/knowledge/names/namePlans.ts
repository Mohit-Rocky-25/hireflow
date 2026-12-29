// ============================================================
// The learning plan for a name that has no skill card yet: one honest plan for each kind of tool. It says how to learn
// and prove that kind of thing and claims nothing about the product itself. A skill card always comes first.
// ============================================================
import type { CatalogEntry } from '../learningCatalog';
import { WIDE_NAMES, type NameField } from './wideNames';

type Parts = [why: string, topics: string[], build: string, line: string, evidence: string[], effort: CatalogEntry['effort']];

const PLANS: Record<NameField | 'other' | 'insideCode' | 'exchange' | 'packageCode', (n: string) => Parts> = {
  languages: (n) => [
    `Teams that name ${n} have code in it to read and change from the start.`,
    [`Reading and running a small ${n} example`, 'Its everyday building blocks', 'Handling errors and odd input', 'Testing and debugging it'],
    `Write a small tool in ${n} that reads a file, checks it and reports what is wrong. Done when: someone else can run it from your README and wrong input gives a clear message.`,
    `Wrote [tool] in ${n} that [what it does] for [who], tested on [N] inputs`, ['The code with a README', 'The tests or sample inputs'], 'Medium',
  ],
  web: (n) => [
    `The post names ${n}, so expect to be asked what you built with it and why it was the right choice.`,
    [`Setting ${n} up in a small page`, 'Its main ideas, in your own words', 'Loading, empty and error states', 'Speed and phone screens'],
    `Build one real page with ${n}, such as an event list with search. Done when: it works on a phone, on a slow connection and with no results.`,
    `Built [page] with ${n} for [who], working on [phones, slow connections]`, ['The live page', 'The code with a short note on why you used it'], 'Medium',
  ],
  backend: (n) => [
    `${n} sits inside running services, so interviews ask what happens when it fails, not only how to start it.`,
    [`What ${n} does in a service and what it replaces`, 'Setting it up on your own machine', 'Settings that matter', 'What happens when it fails'],
    `Add ${n} to a small service of your own, then break it on purpose. Done when: you can show the service before and after, and say what a user sees while it is down.`,
    `Used ${n} in [service] to [purpose], and tested [failure] by [how]`, ['The repository', 'A note on what you broke and what happened'], 'Medium',
  ],
  data: (n) => [
    `Data work is checked closely, so be ready to show a result from ${n} that someone could trust.`,
    [`What ${n} is used for and where it fits`, 'Loading and cleaning real data', 'Checking that a result is right', 'Finding out why something is slow'],
    `Take a public data set, load it with ${n} and answer three questions with it. Done when: your numbers match a second way of counting.`,
    `Used ${n} on [data, size] to answer [question], checked against [second method]`, ['The queries or files', 'A short note on how you checked the result'], 'Medium',
  ],
  ai: (n) => [
    `Anyone can call a model. The proof is knowing when ${n} is wrong and how you measured it.`,
    [`The idea behind ${n}`, 'A simple baseline to compare with', 'Splitting data and measuring fairly', 'Where it fails and why'],
    `Use ${n} on one small real problem and compare it with the simplest method that works. Done when: a table shows both on data neither has seen.`,
    `Applied ${n} to [problem] and compared it with [baseline] on [N] unseen examples`, ['A notebook that runs from start to end', 'The comparison table with the failures'], 'Medium',
  ],
  cloud: (n) => [
    `The post expects ${n} to be part of daily work, so show something you set up and could set up again.`,
    [`What ${n} does and what it costs`, 'Setting it up from files, not by hand', 'Access and secrets', 'Logs, undoing a change and cleaning up'],
    `Set up ${n} for a small app from files kept in Git. Done when: you delete everything and bring it back with one command.`,
    `Set up ${n} for [app] from version-controlled files, rebuilt from zero by [how]`, ['The files in Git', 'A log or picture of the rebuild'], 'Medium',
  ],
  networks: (n) => [
    `Network jobs test hands-on work, so a lab that uses ${n} says more than its name in a list.`,
    [`What ${n} does and where it sits in a network`, 'Setting it up in a free lab', 'The commands or screens that show its state', 'Finding a fault step by step'],
    `Build a small lab that uses ${n}, in a simulator such as GNS3 or Packet Tracer where it runs there. Done when: you break one thing, find it, and write down the steps.`,
    `Set up ${n} in a lab of [N] devices and traced [fault] by [how]`, ['A network drawing and the settings', 'Your fault-finding notes'], 'Medium',
  ],
  systems: (n) => [
    `Support and system jobs ask what you did when ${n} went wrong, so collect real cases.`,
    [`What ${n} is for and who depends on it`, 'Installing and setting it up', 'Users, access and updates', 'Backing up, restoring and finding faults'],
    `Set up ${n} on a spare or virtual machine, or its closest free version, and look after it. Done when: you have a written fix for three problems you met.`,
    `Set up and looked after ${n} for [who or how many], fixing [problem] by [how]`, ['Your set-up notes', 'Three written fixes'], 'Medium',
  ],
  security: (n) => [
    `Security teams hire people who can explain a finding clearly, so show one you made with ${n}.`,
    [`What ${n} protects or finds`, 'Trying it safely in your own lab', 'Telling a real problem from noise', 'Writing the finding so it gets fixed'],
    `Use ${n} on a practice machine or your own app, never on a system that is not yours. Done when: a one-page report says what was found, how serious it is and how to fix it.`,
    `Used ${n} on [own lab or app], reported [finding] and checked the fix by [how]`, ['The one-page report', 'The check after the fix'], 'Medium',
  ],
  testing: (n) => [
    `The post names ${n}, so show what it caught, not only that you can start it.`,
    [`What ${n} is good at and what it is not`, 'Writing a first useful check', 'Test data and repeat runs', 'Reporting a bug so it gets fixed'],
    `Use ${n} on an app you know, starting with the part that would hurt most if wrong. Done when: it finds one real bug and passes after the fix.`,
    `Tested [part of app] with ${n}, covering [N] cases and finding [bug]`, ['The tests or test cases', 'The bug report'], 'Small',
  ],
  mobile: (n) => [
    `App teams want to see ${n} working on a real phone.`,
    [`What ${n} adds to an app`, 'Using it in one screen', 'Offline, slow and interrupted use', 'Trying it on a real phone'],
    `Add ${n} to a small app of your own. Done when: it works on a real phone, also with no connection.`,
    `Used ${n} in [app] for [feature], tested on [phones]`, ['The repository', 'A short screen recording'], 'Medium',
  ],
  enterprise: (n) => [
    `${n} is learned on the job, so employers look for proof that you know the process around it.`,
    [`What ${n} is used for in a company`, 'Its main screens and records', 'One process from start to end', 'Reports and access'],
    `Follow one process in ${n} from start to end, using a free trial or practice system if the maker offers one. Done when: you can draw the steps and say who does each.`,
    `Worked through [process] in ${n} for [team or course], checked by [who or how]`, ['A drawing of the process', 'Notes or screens from your practice'], 'Medium',
  ],
  // Code written inside a company's package: Apex, LWC, Visualforce, ABAP.
  packageCode: (n) => [
    `${n} is code, so employers want to see something you wrote and tested, not only the screens around it.`,
    [`What ${n} can do that settings cannot`, 'Writing and running a first small piece', 'Limits of the platform and working with many records', 'Tests, and moving the change to live'],
    `Build one small feature with ${n} in a free practice system of the maker, such as a form that checks its input before saving. Done when: your tests pass, also with 200 records at once.`,
    `Wrote [feature] in ${n} for [who], tested with [N] records`, ['The code with its tests', 'A short screen recording'], 'Medium',
  ],
  design: (n) => [
    `Design work is judged by looking at it, so show a piece where ${n} was the right tool.`,
    [`What ${n} is best for`, 'Making one finished piece', 'Getting feedback and changing it', 'Handing it over'],
    `Make one finished piece with ${n} for a real need, such as a screen or poster for a college event. Done when: two people have tried or seen it and you changed something because of them.`,
    `Designed [piece] with ${n} for [who], changed after feedback from [N] people`, ['The finished piece', 'The version before the feedback'], 'Small',
  ],
  practices: (n) => [
    `${n} shows in how you work, so employers ask for an example rather than a definition.`,
    [`What ${n} means in a team`, 'Doing it once on your own project', 'What it costs and what it saves', 'Explaining it with your own example'],
    `Use ${n} on a project of yours and write down what changed because of it. Done when: you can point at one decision it led to.`,
    `Used ${n} on [project], which led to [decision or change]`, ['The project showing it', 'A short note on what changed'], 'Small',
  ],
  // What services speak to each other: JSON is no language to write a tool in, and HTTP needs no network lab.
  exchange: (n) => [
    `Every service that talks to another one uses something like ${n}, so be ready to read it and to say what went wrong in it.`,
    [`Reading a real ${n} exchange between a page and a server`, 'Its parts, and which ones your code sets', 'Wrong or missing values', 'What both sides do when it fails'],
    `Take a small API of your own, or a free public one, and look at the ${n} it sends and receives with curl or Postman. Done when: your code answers three kinds of wrong input with a clear message.`,
    `Handled ${n} in [service or page], with clear answers to [kinds of wrong input]`, ['The code', 'Saved examples of a good and a bad exchange'], 'Small',
  ],
  certificates: (n) => [
    `${n} is an exam. It opens some doors, and what you can do in practice still decides the interview.`,
    [`The topic list the exam publishes`, 'One topic at a time, tried out as well as read', 'Practice questions, and why each wrong answer is wrong', 'Whether this job really needs it'],
    `Before paying for the exam, build one lab or case that covers its largest topic. Done when: you can explain every step to someone who has not seen it.`,
    `Preparing for ${n}: built [lab or case] covering [topic]`, ['The lab or case with notes', 'The certificate, once you have passed'], 'Large',
  ],
  insideCode: (n) => [
    `${n} is used inside other code, so interviews ask for a case where you needed it.`,
    [`What ${n} solves, and when plain code is enough`, 'Its everyday parts, tried one at a time', 'A case where it goes wrong', 'Explaining it in two minutes'],
    `Take a project you already have and use ${n} where it makes one part simpler or faster. Done when: you can show that part before and after, and say what got better.`,
    `Used ${n} in [project] to [what it made simpler or faster], checked by [how]`, ['The part before and after', 'Two lines on why you chose it'], 'Small',
  ],
  other: (n) => [
    `The post names ${n}, and your resume does not show it yet.`,
    [`What ${n} is for, from its official pages`, 'Trying its smallest useful example', 'Using it in something of your own', 'What it does badly'],
    `Use ${n} for one small real task. Done when: someone else can follow your notes and get the same result.`,
    `Used ${n} to [what you did] for [who], checked by [how]`, ['The work itself', 'Your notes on how to repeat it'], 'Medium',
  ],
};

const FIELD_OF = new Map(WIDE_NAMES.flatMap((w) => w.spellings.map((s) => [s.text.toLowerCase(), w.field] as const)));
/** The part of IT a skill of the skill list belongs to, by any of its names: BGP is networks, not "shipping code". */
export function fieldOfSkill(names: readonly string[]): NameField | undefined {
  for (const n of names) {
    const f = FIELD_OF.get(n.toLowerCase());
    if (f) return f;
  }
  return undefined;
}

/** Formats and protocols of web services, whatever part of the list they stand in. */
const EXCHANGED = /^(?:JSON(?:-LD)?|XML|XSD|YAML|Protobuf|Avro|HTTPS?(?:\/HTTPS?)?|REST(?:ful)?(?: APIs?)?|SOAP(?: .*)?|WSDL|WebSockets?|AJAX)$/i;

/** Written inside another language, or a way of working: nobody writes "a small tool in Regular Expressions". */
const NOT_A_LANGUAGE = /^(?:regular\s+expressions?|regex\w*|xpath|xquery|xslt?|dtd|data\s+structures?.*|algorithms?|oops?.*|object[\s-]oriented.*|design\s+patterns?|multi[\s-]?threading|concurrency|batch\s+files?|markdown|uml|swig|cython|jni)$/i;

const PACKAGE_CODE = /^(?:Apex(?: .*)?|LWCs?|Lightning Web Components?(?: .*)?|Visualforce(?: Pages)?|Visual Force(?: Pages)?|Aura(?: Components)?|SOQL|ABAP(?: .*)?|SAP ABAP|SAP UI5|SAPUI5|X\+\+|Salesforce Development(?: .*)?)$/i;

export function planForName(field: NameField | undefined, name: string): CatalogEntry {
  const kind = EXCHANGED.test(name.trim()) ? 'exchange' : PACKAGE_CODE.test(name.trim()) ? 'packageCode' : NOT_A_LANGUAGE.test(name.trim()) ? 'insideCode' : (field ?? 'other');
  const [whyItMatters, topics, proofProject, resumeAction, evidence, effort] = PLANS[kind](name);
  return { whyItMatters, concepts: `Learn ${name}: ${topics.join('; ')}.`, topics, proofProject, resumeAction, evidence, effort };
}
