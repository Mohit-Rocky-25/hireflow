// Yearly pay along the roadmap: one point per level reached, drawn as an area line.
// A visually hidden table carries the same numbers for screen readers.
import React, { useId } from 'react';
import { motion } from 'motion/react';
import type { CompDataPoint } from '../../../lib/careerEngine';
import { formatINR } from '../../../lib/careerEngine';
import { EASE } from './ui';

export function PayChart({ points, caption }: { points: CompDataPoint[]; caption: string }) {
  const gid = useId().replace(/:/g, '');
  if (points.length === 0) return null;
  const W = 900;
  const H = 300;
  const PAD = { l: 16, r: 16, t: 56, b: 44 };
  const maxYear = Math.max(1, ...points.map((p) => p.yearNum));
  const maxPay = Math.max(...points.map((p) => p.salary)) * 1.08;
  const x = (yr: number) => PAD.l + (yr / maxYear) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / maxPay) * (H - PAD.t - PAD.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.yearNum).toFixed(1)},${y(p.salary).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points[points.length - 1].yearNum).toFixed(1)},${H - PAD.b} L${x(points[0].yearNum).toFixed(1)},${H - PAD.b} Z`;

  return (
    <figure className="rounded-2xl border border-charcoal bg-near-black p-4 sm:p-6">
      <div className="-mx-1 overflow-x-auto px-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[560px] overflow-visible" role="img" aria-label={caption}>
        <defs>
          <linearGradient id={`fill-${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#7cc8ff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7cc8ff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`line-${gid}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#faff69" />
            <stop offset="100%" stopColor="#7cc8ff" />
          </linearGradient>
        </defs>
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#2a2a24" />
        <motion.path d={area} fill={`url(#fill-${gid})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.5 }} />
        <motion.path
          d={line}
          fill="none"
          stroke={`url(#line-${gid})`}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: EASE }}
        />
        {points.map((p, i) => {
          const cx = x(p.yearNum);
          const cy = y(p.salary);
          const anchor = i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle';
          return (
            <motion.g key={i} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.2 }}>
              <circle cx={cx} cy={cy} r={6} fill="#0b0b09" stroke={i === points.length - 1 ? '#faff69' : '#7cc8ff'} strokeWidth={3} />
              <text x={cx} y={cy - 30} textAnchor={anchor} fill="#ffffff" fontSize="20" fontFamily="'Source Serif 4 Variable', Georgia, serif">
                {formatINR(p.salary)}
              </text>
              <text x={cx} y={cy - 12} textAnchor={anchor} fill="#a8a89c" fontSize="13">
                {p.levelCode}
              </text>
              <text x={cx} y={H - PAD.b + 26} textAnchor={anchor} fill="#a8a89c" fontSize="13">
                {p.calendarYear ?? `Year ${p.yearNum}`}
              </text>
            </motion.g>
          );
        })}
      </svg>
      </div>
      <figcaption className="mt-3 text-[13px] text-silver">{caption}</figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th>When</th>
            <th>Level</th>
            <th>Total yearly pay</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={i}>
              <td>{p.year}</td>
              <td>
                {p.companyName} {p.levelCode}
              </td>
              <td>{formatINR(p.salary)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
