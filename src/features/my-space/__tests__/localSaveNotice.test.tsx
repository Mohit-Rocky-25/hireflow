import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { LocalSaveNotice, ackLocalSave, hasAckedLocalSave, LOCAL_SAVE_ACK_KEY, LOCAL_SAVE_NOTICE_TEXT } from '../components/LocalSaveNotice';

const store = new Map<string, string>();
(globalThis as any).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  },
};

describe('LocalSaveNotice', () => {
  beforeEach(() => store.clear());

  it('tells a guest that saves stay in this browser until acknowledged', () => {
    expect(renderToString(<LocalSaveNotice isGuest />)).toContain(LOCAL_SAVE_NOTICE_TEXT);
    ackLocalSave();
    expect(store.get(LOCAL_SAVE_ACK_KEY)).toBe('1');
    expect(hasAckedLocalSave()).toBe(true);
    expect(renderToString(<LocalSaveNotice isGuest />)).not.toContain(LOCAL_SAVE_NOTICE_TEXT);
  });

  it('is not shown to a signed-in user', () => {
    expect(renderToString(<LocalSaveNotice isGuest={false} />)).not.toContain(LOCAL_SAVE_NOTICE_TEXT);
  });
});
