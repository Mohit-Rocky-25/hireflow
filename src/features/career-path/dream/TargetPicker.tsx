// Pick a company and a level: type to search ("Google L5", "TCS Digital"), tap a popular company,
// or choose from the full list. Then pick the level from chips that show title and typical pay.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dropdown } from '../../../components/career-path/Dropdown';
import {
  getAllCompanies,
  getCompanyLadder,
  getFuzzySuggestion,
  getLevelsForCompanyAndTrack,
  searchLevels,
  getEquivalenceHumanLabel,
} from '../../../data/careerLadders';
import type { CareerTrack } from '../../../data/careerLadders/types';
import { formatINR } from '../../../lib/careerEngine';
import { payDisplay } from '../sourceQuality';

const POPULAR = ['google', 'microsoft', 'amazon', 'flipkart', 'atlassian', 'uber', 'razorpay', 'tcs', 'infosys'];

export interface TargetValue {
  companyId: string;
  levelCode: string;
  track: CareerTrack;
}

export function TargetPicker({
  value,
  onChange,
  searchPlaceholder,
  label,
}: {
  value: TargetValue;
  onChange: (v: TargetValue) => void;
  searchPlaceholder: string;
  label: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => (query.trim() ? searchLevels(query).slice(0, 8) : []), [query]);
  const fuzzy = useMemo(() => (query.trim() && matches.length === 0 ? getFuzzySuggestion(query) : null), [query, matches.length]);
  const companies = useMemo(() => getAllCompanies(), []);
  const popular = useMemo(() => POPULAR.map((id) => getCompanyLadder(id)).filter(Boolean), []);
  const company = getCompanyLadder(value.companyId);
  const levels = useMemo(() => getLevelsForCompanyAndTrack(value.companyId, value.track), [value.companyId, value.track]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pickCompany = (id: string) => {
    const lv = getLevelsForCompanyAndTrack(id, value.track);
    const keep = lv.find((l) => l.levelCode === value.levelCode);
    onChange({ companyId: id, track: value.track, levelCode: keep?.levelCode ?? lv[Math.min(1, lv.length - 1)]?.levelCode ?? '' });
  };
  const pick = (companyId: string, levelCode: string, track: CareerTrack) => {
    onChange({ companyId, levelCode, track });
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="space-y-5">
      <div ref={boxRef} className="relative">
        <input
          type="search"
          value={query}
          aria-label={`${label}: search a company and level`}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={searchPlaceholder}
          className="h-12 w-full rounded-xl border border-charcoal bg-black px-4 text-[15px] text-white placeholder:text-silver/60 focus:border-sky/60 focus:outline-none"
        />
        {open && query.trim() && (
          <ul className="absolute left-0 right-0 top-14 z-30 max-h-72 overflow-y-auto rounded-xl border border-charcoal bg-[#0f0f0c] p-1.5 shadow-2xl">
            {matches.map((m) => (
              <li key={`${m.company.id}-${m.level.levelCode}-${m.level.track}`}>
                <button
                  type="button"
                  onClick={() => pick(m.company.id, m.level.levelCode, m.level.track)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#1a1a14] cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] text-white">{m.company.name}</span>
                    <span className="block truncate text-[12.5px] text-silver">{m.level.title}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[13px] text-volt">{m.level.levelCode}</span>
                </button>
              </li>
            ))}
            {matches.length === 0 && (
              <li className="px-3 py-2.5 text-[14px] text-silver">
                No level matches "{query}".
                {fuzzy && (
                  <button
                    type="button"
                    onClick={() => pick(fuzzy.company.id, fuzzy.level.levelCode, fuzzy.level.track)}
                    className="ml-1 font-semibold text-sky hover:underline cursor-pointer"
                  >
                    Did you mean {fuzzy.label}?
                  </button>
                )}
              </li>
            )}
          </ul>
        )}
      </div>

      <div>
        <p className="text-[13px] text-silver">Popular</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {popular.map((c) => (
            <button
              key={c!.id}
              type="button"
              aria-pressed={c!.id === value.companyId}
              onClick={() => pickCompany(c!.id)}
              className={`rounded-full border px-3.5 py-1.5 text-[13.5px] transition-colors cursor-pointer ${
                c!.id === value.companyId ? 'border-sky/60 bg-sky/10 text-sky' : 'border-charcoal text-silver hover:border-sky/40 hover:text-white'
              }`}
            >
              {c!.name.replace(/ India$/, '')}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-sm">
        <p className="mb-1.5 text-[13px] text-silver">Or any of {companies.length} companies</p>
        <Dropdown
          searchable
          value={value.companyId}
          onChange={(v) => pickCompany(String(v))}
          options={companies.map((c) => ({ value: c.id, label: c.name, sublabel: c.marketSegment, category: c.marketSegment }))}
          placeholder="Choose a company"
        />
      </div>

      {company && levels.length > 0 && (
        <div>
          <p className="text-[13px] text-silver">Level at {company.name}</p>
          <div role="radiogroup" aria-label={`${label}: level`} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {levels.map((l) => {
              const on = l.levelCode === value.levelCode;
              return (
                <button
                  key={l.levelCode}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange({ ...value, levelCode: l.levelCode })}
                  className={`flex max-md:flex-col max-md:items-start max-md:gap-1 items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                    on ? 'border-volt/60 bg-volt/[0.07]' : 'border-charcoal bg-black hover:border-volt/30'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-[14.5px] text-white">
                      <span className={`font-mono ${on ? 'text-volt' : 'text-silver'}`}>{l.levelCode}</span> · {l.title}
                    </span>
                    <span className="block text-[12.5px] text-silver">
                      {getEquivalenceHumanLabel(l.equivalenceGroup)} · {l.yoeTypicalMin}–{l.yoeTypicalMax} yrs
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] text-silver">{payDisplay(l).text}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
