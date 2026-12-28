-- Private review of social posts by outside professionals, for theburland.com/review.
-- Same pattern as the floor plan: tables in burland_tools (no direct access), reached only through
-- SECURITY DEFINER RPCs. The owner uses the owner passcode (burland_tools.owner_ok).
-- Each reviewer has a private link with a random key. Only the key's hash is stored.
-- This repo is public: never commit unapproved posts, reviewer names, or keys.

create table if not exists burland_tools.review_people (
  id bigint generated always as identity primary key,
  name text not null,
  role text not null default '',
  sees text not null default 'both' check (sees in ('brides', 'families', 'both')),
  key_hash text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table if not exists burland_tools.review_posts (
  id bigint generated always as identity primary key,
  caption text not null,
  audience text not null check (audience in ('brides', 'families')),
  photos jsonb not null default '[]'::jsonb,
  networks text not null default 'Facebook and Instagram',
  post_at timestamptz,
  planner_url text not null default '',
  version int not null default 1,
  decision text not null default 'waiting' check (decision in ('waiting', 'approved', 'held')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists burland_tools.review_assign (
  post_id bigint not null references burland_tools.review_posts(id) on delete cascade,
  person_id bigint not null references burland_tools.review_people(id) on delete cascade,
  primary key (post_id, person_id)
);
create table if not exists burland_tools.review_answers (
  post_id bigint not null references burland_tools.review_posts(id) on delete cascade,
  person_id bigint not null references burland_tools.review_people(id) on delete cascade,
  version int not null,
  answer text not null check (answer in ('approve', 'change', 'reject')),
  comment text not null default '',
  at timestamptz not null default now(),
  primary key (post_id, person_id, version)
);
alter table burland_tools.review_people enable row level security;
alter table burland_tools.review_posts enable row level security;
alter table burland_tools.review_assign enable row level security;
alter table burland_tools.review_answers enable row level security;

create or replace function burland_tools.review_hash(p_key text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(btrim(coalesce(p_key, '')), 'sha256'), 'hex')
$$;

create or replace function burland_tools.review_person(p_key text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  update burland_tools.review_people set last_seen = now()
    where key_hash = burland_tools.review_hash(p_key) and active returning id into v;
  if v is null then raise exception 'This link isn''t active. Ask The Burland for a new one.'; end if;
  return v;
end $$;

-- Reviewer: only the posts assigned to them, and only their own answers.
create or replace function public.review_get(p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v bigint := burland_tools.review_person(p_key);
begin
  return jsonb_build_object(
    'name', (select name from burland_tools.review_people where id = v),
    'posts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'caption', p.caption, 'audience', p.audience, 'photos', p.photos, 'networks', p.networks,
        'post_at', p.post_at, 'version', p.version, 'open', p.decision = 'waiting',
        'answer', a.answer, 'comment', a.comment) order by p.post_at nulls last, p.id)
      from burland_tools.review_posts p
      join burland_tools.review_assign s on s.post_id = p.id and s.person_id = v
      left join burland_tools.review_answers a on a.post_id = p.id and a.person_id = v and a.version = p.version
      where p.decision = 'waiting' or p.decided_at > now() - interval '30 days'), '[]'::jsonb));
end $$;

create or replace function public.review_answer(p_key text, p_post bigint, p_version int, p_answer text, p_comment text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v bigint := burland_tools.review_person(p_key); p burland_tools.review_posts;
begin
  select r.* into p from burland_tools.review_posts r
    join burland_tools.review_assign s on s.post_id = r.id and s.person_id = v where r.id = p_post for update of r;
  if p.id is null then raise exception 'That post isn''t on your list.'; end if;
  if p.decision <> 'waiting' then raise exception 'This post has already been decided.'; end if;
  if p.version <> p_version then raise exception 'This post was just updated. Reload the page to see the new version.'; end if;
  if p_answer is null or p_answer not in ('approve', 'change', 'reject') then raise exception 'Unknown answer.'; end if;
  if length(coalesce(p_comment, '')) > 2000 then raise exception 'That comment is too long.'; end if;
  if p_answer = 'change' and btrim(coalesce(p_comment, '')) = '' then raise exception 'Please say what you''d change.'; end if;
  insert into burland_tools.review_answers(post_id, person_id, version, answer, comment)
    values (p_post, v, p_version, p_answer, btrim(coalesce(p_comment, '')))
    on conflict (post_id, person_id, version) do update set answer = excluded.answer, comment = excluded.comment, at = now();
  return true;
end $$;

create or replace function burland_tools.review_owner(p_passcode text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not burland_tools.owner_ok(p_passcode) then raise exception 'That passcode didn''t match.'; end if;
end $$;

-- Owner: everything except the links themselves.
create or replace function public.review_owner_list(p_passcode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform burland_tools.review_owner(p_passcode);
  return jsonb_build_object(
    'people', coalesce((select jsonb_agg(to_jsonb(r) - 'key_hash' order by r.name) from burland_tools.review_people r), '[]'::jsonb),
    'posts', coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object(
        'people', coalesce((select jsonb_agg(s.person_id) from burland_tools.review_assign s where s.post_id = p.id), '[]'::jsonb),
        'answers', coalesce((select jsonb_agg(to_jsonb(a) - 'post_id' order by a.at desc) from burland_tools.review_answers a where a.post_id = p.id), '[]'::jsonb)
      ) order by p.post_at nulls last, p.id) from burland_tools.review_posts p), '[]'::jsonb));
end $$;

-- Owner: add a reviewer. Returns the key once. Waiting posts that fit are assigned to them.
create or replace function public.review_person_add(p_passcode text, p_name text, p_role text, p_sees text)
returns text language plpgsql security definer set search_path = '' as $$
declare k text := encode(extensions.gen_random_bytes(24), 'hex'); v bigint;
begin
  perform burland_tools.review_owner(p_passcode);
  if btrim(coalesce(p_name, '')) = '' or length(p_name) > 100 or length(coalesce(p_role, '')) > 100 then raise exception 'Add a name.'; end if;
  insert into burland_tools.review_people(name, role, sees, key_hash)
    values (btrim(p_name), btrim(coalesce(p_role, '')), p_sees, burland_tools.review_hash(k)) returning id into v;
  insert into burland_tools.review_assign(post_id, person_id)
    select id, v from burland_tools.review_posts where decision = 'waiting' and (p_sees = 'both' or audience = p_sees);
  return k;
end $$;

-- Owner: a new link for a reviewer. The old one stops working.
create or replace function public.review_person_relink(p_passcode text, p_id bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare k text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  perform burland_tools.review_owner(p_passcode);
  update burland_tools.review_people set key_hash = burland_tools.review_hash(k), active = true where id = p_id;
  if not found then raise exception 'No such reviewer.'; end if;
  return k;
end $$;

create or replace function public.review_person_active(p_passcode text, p_id bigint, p_active boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform burland_tools.review_owner(p_passcode);
  update burland_tools.review_people set active = p_active where id = p_id;
  return found;
end $$;

-- Owner: add (p_id null) or edit a post. Changing the words, photos, or audience starts review over.
create or replace function public.review_post_save(p_passcode text, p_id bigint, p_post jsonb, p_people bigint[])
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v bigint := p_id; o burland_tools.review_posts; changed boolean;
  c text := btrim(coalesce(p_post->>'caption', '')); a text := p_post->>'audience';
  ph jsonb := coalesce(p_post->'photos', '[]'::jsonb); n text := coalesce(nullif(btrim(p_post->>'networks'), ''), 'Facebook and Instagram');
  t timestamptz := nullif(p_post->>'post_at', '')::timestamptz; u text := coalesce(p_post->>'planner_url', '');
begin
  perform burland_tools.review_owner(p_passcode);
  if c = '' or length(c) > 5000 then raise exception 'Add a caption.'; end if;
  if jsonb_typeof(ph) <> 'array' or jsonb_array_length(ph) > 10 then raise exception 'Use up to 10 photos.'; end if;
  if exists (select 1 from jsonb_array_elements_text(ph) x where x is null or x !~ '^https://') then raise exception 'Photo links must start with https://'; end if;
  if u <> '' and u !~ '^https://app\.metricool\.com/' then raise exception 'That isn''t a Metricool link.'; end if;
  if v is null then
    insert into burland_tools.review_posts(caption, audience, photos, networks, post_at, planner_url)
      values (c, a, ph, n, t, u) returning id into v;
  else
    select * into o from burland_tools.review_posts where id = v for update;
    if o.id is null then raise exception 'No such post.'; end if;
    changed := o.caption <> c or o.audience <> a or o.photos <> ph;
    update burland_tools.review_posts set caption = c, audience = a, photos = ph, networks = n, post_at = t, planner_url = u, updated_at = now(),
      version = version + changed::int,
      decision = case when changed then 'waiting' else decision end,
      decided_at = case when changed then null else decided_at end where id = v;
  end if;
  delete from burland_tools.review_assign where post_id = v and not (person_id = any(coalesce(p_people, '{}')));
  insert into burland_tools.review_assign(post_id, person_id)
    select v, id from burland_tools.review_people where id = any(coalesce(p_people, '{}')) on conflict do nothing;
  return v;
end $$;

create or replace function public.review_post_decide(p_passcode text, p_id bigint, p_version int, p_decision text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform burland_tools.review_owner(p_passcode);
  update burland_tools.review_posts set decision = p_decision,
    decided_at = case when p_decision = 'waiting' then null else now() end where id = p_id and version = p_version;
  if not found then raise exception 'This post changed. Reload and look again.'; end if;
  return true;
end $$;

revoke all on function burland_tools.review_hash(text), burland_tools.review_person(text), burland_tools.review_owner(text) from public;
revoke all on function public.review_get(text), public.review_answer(text, bigint, int, text, text), public.review_owner_list(text),
  public.review_person_add(text, text, text, text), public.review_person_relink(text, bigint), public.review_person_active(text, bigint, boolean),
  public.review_post_save(text, bigint, jsonb, bigint[]), public.review_post_decide(text, bigint, int, text) from public;
grant execute on function public.review_get(text), public.review_answer(text, bigint, int, text, text), public.review_owner_list(text),
  public.review_person_add(text, text, text, text), public.review_person_relink(text, bigint), public.review_person_active(text, bigint, boolean),
  public.review_post_save(text, bigint, jsonb, bigint[]), public.review_post_decide(text, bigint, int, text) to anon, authenticated;
