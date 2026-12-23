// The average a student needs in the semesters that are left to reach a target CGPA, when every
// semester counts the same: needed = (target x total - current x done) / left.
export type CgpaGap =
  | { kind: 'done' }
  | { kind: 'reached'; keep: number }
  | { kind: 'possible'; needed: number; left: number }
  | { kind: 'impossible'; needed: number; best: number };

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function cgpaGap(current: number, done: number, total: number, target: number, scale = 10): CgpaGap {
  const left = total - done;
  if (left <= 0) return current >= target ? { kind: 'reached', keep: current } : { kind: 'done' };
  const needed = round2((target * total - current * done) / left);
  if (current >= target) return { kind: 'reached', keep: Math.max(0, needed) };
  // The best final CGPA, with full marks in every semester left.
  if (needed > scale) return { kind: 'impossible', needed, best: Math.floor(((current * done + scale * left) / total) * 100) / 100 };
  return { kind: 'possible', needed, left };
}
