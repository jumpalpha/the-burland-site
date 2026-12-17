-- Backup copies of website forms that couldn't reach the Google Apps Script (Dec 2026 outage:
-- the script's deployment stopped allowing "Anyone", and every form failed for 1+ week unseen).
-- The site saves the visitor's details here when the script fails, and the owner reads them at
-- theburland.com/owner/form-backups with the owner passcode (burland_tools.owner_ok).

create table if not exists burland_tools.form_backups (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  form text not null,
  reason text not null,
  payload jsonb not null,
  handled boolean not null default false
);
alter table burland_tools.form_backups enable row level security;

-- Public: save one failed form. Small, rate-limited, and only for real form kinds.
create or replace function public.form_backup_save(p_form text, p_reason text, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_form not in ('inquiry', 'rental', 'guide') then raise exception 'Unknown form.'; end if;
  if p_reason not in ('timeout', 'network', 'blocked', 'server') then raise exception 'Unknown reason.'; end if;
  if jsonb_typeof(p_payload) <> 'object' or pg_column_size(p_payload) > 20000 then raise exception 'Too large.'; end if;
  if (select count(*) from burland_tools.form_backups where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many backups right now.'; end if;
  insert into burland_tools.form_backups(form, reason, payload) values (p_form, p_reason, p_payload);
  return true;
end $$;

-- Owner: list the newest backups.
create or replace function public.form_backup_list(p_passcode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not burland_tools.owner_ok(p_passcode) then raise exception 'That passcode didn''t match.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc)
    from (select * from burland_tools.form_backups order by created_at desc limit 200) b), '[]'::jsonb);
end $$;

-- Owner: mark one handled (or not).
create or replace function public.form_backup_mark(p_passcode text, p_id bigint, p_handled boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not burland_tools.owner_ok(p_passcode) then raise exception 'That passcode didn''t match.'; end if;
  update burland_tools.form_backups set handled = p_handled where id = p_id;
  return found;
end $$;

revoke all on function public.form_backup_save(text, text, jsonb) from public;
revoke all on function public.form_backup_list(text) from public;
revoke all on function public.form_backup_mark(text, bigint, boolean) from public;
grant execute on function public.form_backup_save(text, text, jsonb) to anon, authenticated;
grant execute on function public.form_backup_list(text) to anon, authenticated;
grant execute on function public.form_backup_mark(text, bigint, boolean) to anon, authenticated;
