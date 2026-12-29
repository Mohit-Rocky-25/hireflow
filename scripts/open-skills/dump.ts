// Writes skill names and aliases to a JSON file for the skill import (import.py).
import * as fs from 'node:fs';
import { SKILL_BY_ID } from '../../src/features/ats/knowledge/taxonomy';
const out: Record<string, string[]> = {};
for (const [id, s] of SKILL_BY_ID as Map<string, any>) if (!id.startsWith('onet_')) out[id] = [s.canonical, ...(s.aliases ?? []), ...(s.synonyms ?? [])].filter(Boolean);
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(Object.keys(out).length, 'skills');
