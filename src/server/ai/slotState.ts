// ============================================================
// HireFlow — which AI slots may be called right now.
// Local state (per server instance): cooldowns after a 429 or a bad key, a per-minute window
// and a per-day count for each slot, and a round-robin cursor so load spreads over the keys.
// Shared state (optional, Upstash Redis free tier): cooldowns and day counts seen by every
// instance, so one instance's 429 rests that key everywhere. Redis failures never block a call.
// Keys are never stored: slots are named by provider, model and key fingerprint.
// ============================================================

import type { AiSlot } from './config.js';

export type SlotBlock = 'cooldown' | 'rpm' | 'rpd';

interface LocalSlotState {
  cooldownUntil: number;
  minute: number[];
  day: string;
  dayCount: number;
}

const local = new Map<string, LocalSlotState>();
const cursors = new Map<string, number>();

function stateFor(slotId: string): LocalSlotState {
  let s = local.get(slotId);
  if (!s) {
    s = { cooldownUntil: 0, minute: [], day: '', dayCount: 0 };
    local.set(slotId, s);
  }
  return s;
}

/** Test hook and redeploy reset. */
export function resetSlotState(): void {
  local.clear();
  cursors.clear();
}

/** Calendar day ("YYYY-MM-DD") in the provider's reset time zone. */
export function dayIn(timeZone: string, now: number): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

/** Milliseconds until the next midnight in a time zone (when daily free quotas reset). */
export function msUntilMidnight(timeZone: string, now: number): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(now));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
    const elapsed = ((get('hour') * 60 + get('minute')) * 60 + get('second')) * 1000 + (now % 1000);
    return Math.max(60_000, 86_400_000 - elapsed);
  } catch {
    return 3_600_000;
  }
}

/** Why a slot cannot be called now, or null when it can (local view only). */
export function localBlock(slot: AiSlot, now: number): SlotBlock | null {
  const s = stateFor(slot.id);
  if (s.cooldownUntil > now) return 'cooldown';
  while (s.minute.length && now - s.minute[0] >= 60_000) s.minute.shift();
  if (slot.rpm > 0 && s.minute.length >= slot.rpm) return 'rpm';
  const day = dayIn(slot.provider.dailyResetTimeZone, now);
  if (s.day !== day) {
    s.day = day;
    s.dayCount = 0;
  }
  if (slot.rpd > 0 && s.dayCount >= slot.rpd) return 'rpd';
  return null;
}

export function recordLocalAttempt(slot: AiSlot, now: number): void {
  const s = stateFor(slot.id);
  s.minute.push(now);
  const day = dayIn(slot.provider.dailyResetTimeZone, now);
  if (s.day !== day) {
    s.day = day;
    s.dayCount = 0;
  }
  s.dayCount += 1;
}

export function setLocalCooldown(slot: AiSlot, ms: number, now: number): void {
  const s = stateFor(slot.id);
  s.cooldownUntil = Math.max(s.cooldownUntil, now + Math.max(0, ms));
}

/** Seen-from-outside view of a slot's rest, for tests and the key check script. */
export function localCooldownLeftMs(slotId: string, now: number): number {
  const s = local.get(slotId);
  return s ? Math.max(0, s.cooldownUntil - now) : 0;
}

/**
 * Slots in the order to try them: providers and models keep their configured order, and within one
 * provider + model the starting key rotates on every request, so free quota is used evenly.
 */
export function rotatedSlots(slots: AiSlot[]): AiSlot[] {
  const groups = new Map<string, AiSlot[]>();
  for (const s of slots) {
    const g = `${s.provider.id}:${s.model}`;
    const list = groups.get(g) ?? [];
    list.push(s);
    groups.set(g, list);
  }
  const out: AiSlot[] = [];
  for (const [g, list] of groups) {
    const start = (cursors.get(g) ?? 0) % list.length;
    cursors.set(g, start + 1);
    out.push(...list.slice(start), ...list.slice(0, start));
  }
  return out;
}

// ---- Shared store (Upstash Redis REST) -------------------------------------------------------

export interface SharedSlotView {
  cooling: Set<string>;
  dayCounts: Map<string, number>;
}

export interface SharedSlotStore {
  read(slots: AiSlot[], now: number): Promise<SharedSlotView | null>;
  cool(slot: AiSlot, ms: number, reason: string): Promise<void>;
  count(slot: AiSlot, now: number): Promise<void>;
}

const coolKey = (slot: AiSlot) => `hireflow:ai:slot:${slot.id}:cool`;
const dayKey = (slot: AiSlot, now: number) => `hireflow:ai:slot:${slot.id}:${dayIn(slot.provider.dailyResetTimeZone, now)}`;

export function upstashSlotStore(cfg: { url: string; token: string } | null, fetchImpl: typeof fetch): SharedSlotStore | null {
  if (!cfg) return null;
  const send = async (commands: (string | number)[][]): Promise<unknown[] | null> => {
    try {
      const res = await fetchImpl(`${cfg.url}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) return null;
      const out = (await res.json()) as Array<{ result?: unknown }>;
      return Array.isArray(out) ? out.map((x) => x?.result) : null;
    } catch {
      return null;
    }
  };
  return {
    async read(slots, now) {
      if (slots.length === 0) return { cooling: new Set(), dayCounts: new Map() };
      const keys = [...slots.map(coolKey), ...slots.map((s) => dayKey(s, now))];
      const out = await send([['MGET', ...keys]]);
      const values = out && Array.isArray(out[0]) ? (out[0] as unknown[]) : null;
      if (!values) return null;
      const cooling = new Set<string>();
      const dayCounts = new Map<string, number>();
      slots.forEach((s, i) => {
        if (values[i] !== null && values[i] !== undefined) cooling.add(s.id);
        const n = Number(values[slots.length + i]);
        if (Number.isFinite(n) && n > 0) dayCounts.set(s.id, n);
      });
      return { cooling, dayCounts };
    },
    async cool(slot, ms, reason) {
      if (ms < 1000) return;
      await send([['SET', coolKey(slot), reason, 'PX', Math.floor(ms)]]);
    },
    async count(slot, now) {
      const k = dayKey(slot, now);
      await send([['INCR', k], ['EXPIRE', k, 172800]]);
    },
  };
}
