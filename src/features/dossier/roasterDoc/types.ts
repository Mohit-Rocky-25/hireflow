// The Resume Roaster report as a plain document: headings, paragraphs, lists and tables.
// One builder (build.ts) fills it from the same result and the same wording the screen uses; the PDF, Word and
// Markdown downloads only lay it out, so every format carries everything the screen shows.

export type Tone = 'body' | 'muted' | 'accent' | 'good' | 'warn' | 'bad';

export interface Cell {
  t: string;
  tone?: Tone;
  bold?: boolean;
}

export type Block =
  | { k: 'h'; text: string }
  | { k: 'label'; text: string }
  | { k: 'p'; text: string; tone?: Tone; bold?: boolean; italic?: boolean; big?: boolean }
  | { k: 'quote'; text: string }
  | { k: 'list'; items: string[]; ordered?: boolean; tone?: Tone }
  | { k: 'table'; head: string[]; widths: number[]; rows: Cell[][] }
  | { k: 'stats'; items: Array<{ label: string; value: string; sub?: string; tone?: Tone }> }
  | { k: 'rule' };

export interface DocSection {
  id: string;
  title: string;
  intro?: string;
  blocks: Block[];
}

export interface RoasterDocument {
  title: string;
  candidate: string;
  target: string;
  generated: string;
  engine: string;
  sections: DocSection[];
}
