import { PGlite } from '@electric-sql/pglite';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
let db: PGlite;
const sql = (f: string) => fs.readFileSync(path.resolve('supabase/migrations', f), 'utf8');

describe('0005_drop_tailoring.sql (PGlite, not applied to any live project)', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to anon, authenticated;
      grant usage on schema public to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      insert into auth.users (id) values ('${USER_A}'), ('${USER_B}');
    `);
    for (const f of ['0001_candidate_os.sql', '0002_cloud_first_schema_and_storage.sql', '0004_tailoring_workspace.sql', '0005_drop_tailoring.sql']) {
      await db.exec(sql(f));
    }
  });

  afterAll(async () => {
    await db?.close();
  });

  it('drops the three tailoring tables and keeps every other table with RLS on', async () => {
    const { rows } = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename`
    );
    const names = rows.map((r) => r.tablename);
    for (const gone of ['tailoring_sessions', 'tailoring_changes', 'export_artifacts']) expect(names).not.toContain(gone);
    expect(names.length).toBe(14);
    expect(rows.every((r) => r.rowsecurity)).toBe(true);
  });

  it('erase_my_data() still erases the caller only', async () => {
    for (const u of [USER_A, USER_B]) {
      await db.exec(`select set_config('request.jwt.claim.sub', '${u}', false); set role authenticated;`);
      await db.query(
        `insert into public.saved_jds (id, title, company, source, text_body, text_hash) values (gen_random_uuid(), 'T', 'Co', 'pasted', 'jd', $1)`,
        [u === USER_A ? 'a'.repeat(64) : 'b'.repeat(64)]
      );
      await db.exec('reset role;');
    }
    await db.exec(`select set_config('request.jwt.claim.sub', '${USER_A}', false); set role authenticated;`);
    await db.query('select public.erase_my_data()');
    expect((await db.query('select * from public.saved_jds')).rows).toHaveLength(0);
    await db.exec('reset role;');
    await db.exec(`select set_config('request.jwt.claim.sub', '${USER_B}', false); set role authenticated;`);
    expect((await db.query('select * from public.saved_jds')).rows).toHaveLength(1);
    await db.exec('reset role;');
  });
});
