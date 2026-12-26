-- Vendor module additions. Safe to run again.

-- A request that turns out to be for a vendor already on file is closed as "linked", not approved or rejected.
alter table public.intake_requests drop constraint if exists intake_requests_status_check;
alter table public.intake_requests add constraint intake_requests_status_check
  check (status in ('draft','submitted','duplicate_review','screening','in_progress','approved','rejected','linked'));

-- No path may mark a vendor offboarded without both kinds of evidence recorded since offboarding began.
create or replace function private.offboarding_needs_evidence() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(distinct type) from public.evidence_documents
      where vendor_id = new.id and type in ('access_removal','data_return')
        and status = 'valid' and created_at >= old.stage_entered_at) < 2 then
    raise exception 'Offboarding needs evidence of access removal and of data return first' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function private.offboarding_needs_evidence() from public;
drop trigger if exists offboarding_evidence on public.vendors;
create trigger offboarding_evidence before update of status on public.vendors
  for each row when (new.status = 'offboarded' and old.status is distinct from 'offboarded')
  execute function private.offboarding_needs_evidence();

-- "Delete my data": our server may list and remove the files of workspaces the visitor owns, whatever role they act as.
drop policy if exists "documents owner erase read" on storage.objects;
create policy "documents owner erase read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and private.from_app()
    and (storage.foldername(name))[1] in (select w.id::text from public.workspaces w where w.owner_user_id = (select auth.uid())));
drop policy if exists "documents owner erase delete" on storage.objects;
create policy "documents owner erase delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and private.from_app()
    and (storage.foldername(name))[1] in (select w.id::text from public.workspaces w where w.owner_user_id = (select auth.uid())));
