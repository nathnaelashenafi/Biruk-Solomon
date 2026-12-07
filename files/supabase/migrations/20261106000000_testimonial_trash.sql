-- Trash for testimonials. "Delete" in the bot moves a testimonial to the trash instead of erasing it.
-- A trashed testimonial is private (it is not 'approved', so the public view never shows it), keeps its
-- original photos in the private bucket, and remembers what it was so it can be restored exactly.
-- Only a testimonial that is already in the trash can be deleted permanently.
alter table public.testimonials drop constraint testimonials_status_check;
alter table public.testimonials
  add constraint testimonials_status_check check (status in ('pending', 'approved', 'rejected', 'trashed'));

alter table public.testimonials
  add column previous_status text check (previous_status is null or previous_status in ('pending', 'approved', 'rejected')),
  add column deleted_at timestamptz,
  add column deleted_by bigint;

-- A row is trashed exactly when it knows what it was before and when it was deleted.
alter table public.testimonials
  add constraint testimonials_trash_consistency
  check ((status = 'trashed') = (previous_status is not null and deleted_at is not null));

create index testimonials_trash_idx on public.testimonials (deleted_at desc) where status = 'trashed';

create function public.trash_testimonial(p_id uuid, p_admin bigint)
returns text language plpgsql as $$
begin
  update public.testimonials
     set previous_status = status, status = 'trashed', deleted_at = now(), deleted_by = p_admin
   where id = p_id and status in ('pending', 'approved', 'rejected');
  if not found then return 'not_trashable'; end if;
  insert into public.audit_log (actor_telegram_user_id, action, subject_id) values (p_admin, 'testimonial_trashed', p_id);
  return 'ok';
end $$;

-- Puts a testimonial back to the status it had before. Public photo copies are only set when it was published.
create function public.restore_testimonial(p_id uuid, p_admin bigint, p_profile_public text, p_logo_public text)
returns text language plpgsql as $$
begin
  update public.testimonials
     set status = previous_status,
         profile_image_public_path = case when previous_status = 'approved' then p_profile_public end,
         company_logo_public_path = case when previous_status = 'approved' then p_logo_public end,
         previous_status = null, deleted_at = null, deleted_by = null
   where id = p_id and status = 'trashed';
  if not found then return 'not_trashed'; end if;
  insert into public.audit_log (actor_telegram_user_id, action, subject_id) values (p_admin, 'testimonial_restored', p_id);
  return 'ok';
end $$;

-- Permanent delete. Refuses anything that is not in the trash.
create function public.purge_testimonial(p_id uuid, p_admin bigint)
returns text language plpgsql as $$
begin
  delete from public.testimonials where id = p_id and status = 'trashed';
  if not found then return 'not_trashed'; end if;
  insert into public.audit_log (actor_telegram_user_id, action, subject_id) values (p_admin, 'testimonial_purged', p_id);
  return 'ok';
end $$;

revoke all on function public.trash_testimonial(uuid, bigint) from public, anon, authenticated;
revoke all on function public.restore_testimonial(uuid, bigint, text, text) from public, anon, authenticated;
revoke all on function public.purge_testimonial(uuid, bigint) from public, anon, authenticated;
grant execute on function public.trash_testimonial(uuid, bigint) to service_role;
grant execute on function public.restore_testimonial(uuid, bigint, text, text) to service_role;
grant execute on function public.purge_testimonial(uuid, bigint) to service_role;
