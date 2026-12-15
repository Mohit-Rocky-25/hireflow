-- 0005: drop the unused Resume Tailor tables (D9, owner decision 14 Dec 2026).
-- Resume Tailor was removed from the app; nothing reads or writes these tables.
-- NOT applied to any live project by this PR: the owner applies it after checking the tables are empty.

-- 1. Erasure RPC no longer touches the dropped tables (14 user-owned tables remain).
create or replace function public.erase_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated'; end if;
  delete from public.user_documents where user_id = uid;
  delete from public.feedback_items where user_id = uid;
  delete from public.legacy_import_receipts where user_id = uid;
  delete from public.audit_entries where user_id = uid;
  delete from public.journal_events where user_id = uid;
  delete from public.gap_status where user_id = uid;
  delete from public.plan_items where user_id = uid;
  delete from public.outreach_drafts where user_id = uid;
  delete from public.watchlist_targets where user_id = uid;
  delete from public.saved_jds where user_id = uid;
  delete from public.resume_versions where user_id = uid;
  delete from public.resume_workspaces where user_id = uid;
  delete from public.text_snapshots where user_id = uid;
  delete from public.user_profiles where user_id = uid;
end $$;
revoke all on function public.erase_my_data() from public, anon;
grant execute on function public.erase_my_data() to authenticated;

-- 2. Drop the tables (children first).
drop table if exists public.export_artifacts;
drop table if exists public.tailoring_changes;
drop table if exists public.tailoring_sessions;
