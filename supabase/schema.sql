-- ============================================================================
--  BANORER JHULI  -  database
--  Paste this whole file into Supabase > SQL Editor and press Run.
--  Safe to run again after an update: it never deletes your data.
-- ============================================================================

-- ---------------------------------------------------------------- 1. TABLES ---

create sequence if not exists public.order_no_seq start 1001;

create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.sections (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name_en    text not null,
  name_bn    text not null default '',
  about_en   text not null default '',
  about_bn   text not null default '',
  size_chart jsonb,
  sort       int not null default 0,
  hidden     boolean not null default false,
  is_demo    boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references public.sections(id) on delete restrict,
  code        text not null unique,
  slug        text not null unique,
  name_en     text not null,
  name_bn     text not null default '',
  about_en    text not null default '',
  about_bn    text not null default '',
  price       numeric(12,2) not null check (price >= 0),
  offer_price numeric(12,2) check (offer_price is null or offer_price >= 0),
  offer_until date,
  buy_cost    numeric(12,2) not null default 0 check (buy_cost >= 0),
  colours     jsonb not null default '[]'::jsonb,
  sizes       jsonb not null default '[]'::jsonb,
  status      text not null default 'draft' check (status in ('live','draft','hidden')),
  featured    boolean not null default false,
  low_stock   int,
  sort        int not null default 0,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index if not exists products_section_idx on public.products(section_id);

create table if not exists public.variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  colour     text not null default '',
  size       text not null default '',
  qty        int not null default 0,
  active     boolean not null default true,
  sort       int not null default 0,
  counted_at timestamptz,
  unique (product_id, colour, size)
);

create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  url        text not null default '',
  ext        text not null default 'webp',
  colour     text not null default '',
  w          int not null default 0,
  h          int not null default 0,
  tone       text not null default '',
  sort       int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists photos_product_idx on public.photos(product_id);

create table if not exists public.reviews (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  place      text not null default '',
  words      text not null,
  rating     int check (rating between 1 and 5),
  product_id uuid references public.products(id) on delete set null,
  photo_id   uuid references public.photos(id) on delete set null,
  hidden     boolean not null default false,
  sort       int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text not null default '',
  phone2     text not null default '',
  address    text not null default '',
  area       text not null default 'outside' check (area in ('inside','outside')),
  city       text not null default '',
  profile    text not null default '',
  note       text not null default '',
  flag       text not null default '' check (flag in ('','vip','risky')),
  is_demo    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists customers_phone_key on public.customers(phone) where phone <> '';

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  no              int not null unique default nextval('public.order_no_seq'),
  customer_id     uuid references public.customers(id) on delete set null,
  name            text not null,
  phone           text not null default '',
  address         text not null default '',
  area            text not null default 'outside' check (area in ('inside','outside')),
  status          text not null default 'confirmed' check (status in ('confirmed','packed','shipped','delivered','returned','cancelled')),
  items_total     numeric(12,2) not null default 0,
  cost_total      numeric(12,2) not null default 0,
  delivery_charge numeric(12,2) not null default 0,
  discount        numeric(12,2) not null default 0,
  advance         numeric(12,2) not null default 0,
  courier_cost    numeric(12,2) not null default 0,
  return_cost     numeric(12,2) not null default 0,
  packaging_cost  numeric(12,2) not null default 0,
  stock_out       boolean not null default false,
  courier         text not null default '',
  tracking        text not null default '',
  source          text not null default '',
  campaign        text not null default '',
  note            text not null default '',
  is_demo         boolean not null default false,
  created_by      text not null default '',
  placed_at       timestamptz not null default now(),
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  closed_at       timestamptz,
  updated_at      timestamptz not null default now()
);
create index if not exists orders_placed_idx on public.orders(placed_at desc);
create index if not exists orders_customer_idx on public.orders(customer_id);
create index if not exists orders_status_idx on public.orders(status);

create table if not exists public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.variants(id) on delete set null,
  name       text not null,
  code       text not null default '',
  colour     text not null default '',
  size       text not null default '',
  qty        int not null check (qty > 0),
  price      numeric(12,2) not null default 0,
  cost       numeric(12,2) not null default 0,
  sort       int not null default 0
);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_items_product_idx on public.order_items(product_id);

create table if not exists public.stock_moves (
  id         uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants(id) on delete cascade,
  delta      int not null,
  after_qty  int not null,
  reason     text not null,
  order_id   uuid references public.orders(id) on delete set null,
  order_no   int,
  unit_cost  numeric(12,2),
  note       text not null default '',
  by_name    text not null default '',
  at         timestamptz not null default clock_timestamp()
);
create index if not exists stock_moves_variant_idx on public.stock_moves(variant_id, at desc);

create table if not exists public.money (
  id         uuid primary key default gen_random_uuid(),
  day        date not null,
  dir        text not null check (dir in ('in','out')),
  category   text not null,
  amount     numeric(12,2) not null check (amount > 0),
  note       text not null default '',
  platform   text not null default '',
  campaign   text not null default '',
  order_id   uuid references public.orders(id) on delete cascade,
  is_demo    boolean not null default false,
  by_name    text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists money_day_idx on public.money(day desc);
create index if not exists money_order_idx on public.money(order_id);

create table if not exists public.visitors (
  id         text primary key,
  first_seen timestamptz not null default now(),
  last_seen  timestamptz not null default now(),
  visits     int not null default 1,
  is_demo    boolean not null default false
);

create table if not exists public.visits (
  id           uuid primary key default gen_random_uuid(),
  visitor      text not null,
  started_at   timestamptz not null default now(),
  last_at      timestamptz not null default now(),
  ip           text not null default '',
  country      text not null default '',
  region       text not null default '',
  city         text not null default '',
  device       text not null default '',
  device_type  text not null default '',
  os           text not null default '',
  browser      text not null default '',
  lang         text not null default '',
  screen       text not null default '',
  net          text not null default '',
  source       text not null default '',
  medium       text not null default '',
  campaign     text not null default '',
  referrer     text not null default '',
  landing      text not null default '',
  pages        int not null default 0,
  order_clicks int not null default 0,
  is_new       boolean not null default true,
  is_demo      boolean not null default false
);
create index if not exists visits_started_idx on public.visits(started_at desc);
create index if not exists visits_visitor_idx on public.visits(visitor, last_at desc);
create index if not exists visits_ip_idx on public.visits(ip, last_at desc);

create table if not exists public.events (
  id         bigint generated always as identity primary key,
  visit_id   uuid not null references public.visits(id) on delete cascade,
  at         timestamptz not null default now(),
  kind       text not null,
  path       text not null default '',
  product_id uuid,
  detail     text not null default ''
);
create index if not exists events_visit_idx on public.events(visit_id, at);
create index if not exists events_product_idx on public.events(product_id, at) where product_id is not null;

-- Day totals that stay for good after the raw visits (with IP addresses) are deleted.
create table if not exists public.daily_stats (
  day          date primary key,
  visitors     int not null default 0,
  visits       int not null default 0,
  new_visitors int not null default 0,
  pages        int not null default 0,
  order_clicks int not null default 0,
  sources      jsonb not null default '{}'::jsonb,
  cities       jsonb not null default '{}'::jsonb
);

create table if not exists public.admin_users (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  role       text not null check (role in ('owner','helper')),
  pass_hash  text not null,
  totp       text,
  totp_step  bigint not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id         uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id    uuid not null references public.admin_users(id) on delete cascade,
  device     text not null default '',
  ip         text not null default '',
  place      text not null default '',
  remember   boolean not null default false,
  created_at timestamptz not null default now(),
  last_at    timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.login_attempts (
  id    bigint generated always as identity primary key,
  at    timestamptz not null default now(),
  ip    text not null default '',
  place text not null default '',
  ok    boolean not null default false
);
create index if not exists login_attempts_at_idx on public.login_attempts(at desc);

create table if not exists public.activity (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  by_name text not null default '',
  words   text not null
);
create index if not exists activity_at_idx on public.activity(at desc);


-- ---------------------------------------------------------------- 2. HELPERS --

create or replace function public.bj_version() returns int language sql immutable as $$ select 1 $$;

-- Every "day" in the dashboard is a day in Bangladesh.
create or replace function public.bj__day(t timestamptz) returns date language sql stable as
$$ select (t at time zone 'Asia/Dhaka')::date $$;

create or replace function public.bj__start(d date) returns timestamptz language sql stable as
$$ select d::timestamp at time zone 'Asia/Dhaka' $$;

create or replace function public.bj__move(p_variant uuid, p_delta int, p_reason text, p_order uuid, p_no int, p_cost numeric, p_note text, p_by text, p_at timestamptz default null)
returns int language plpgsql as $$
declare v_after int;
begin
  if p_variant is null or p_delta = 0 then return null; end if;
  update public.variants set qty = qty + p_delta, counted_at = coalesce(counted_at, now()) where id = p_variant returning qty into v_after;
  if not found then return null; end if;
  insert into public.stock_moves(variant_id, delta, after_qty, reason, order_id, order_no, unit_cost, note, by_name, at)
  values (p_variant, p_delta, v_after, p_reason, p_order, p_no, p_cost, coalesce(p_note, ''), coalesce(p_by, ''), coalesce(p_at, clock_timestamp()));
  return v_after;
end $$;


-- --------------------------------------------------------------- 3. SETTINGS --

create or replace function public.bj_settings() returns jsonb language sql stable as
$$ select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from public.settings $$;

create or replace function public.bj_settings_set(p jsonb) returns jsonb language plpgsql as $$
begin
  insert into public.settings(key, value) values (p->>'key', p->'value')
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;


-- -------------------------------------------------------- 4. PUBLIC WEBSITE ---

-- Everything the customer website shows, in one call.
create or replace function public.bj_snapshot(p jsonb default '{}'::jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'version', public.bj_version(),
    'settings', public.bj_settings(),
    'sections', coalesce((select jsonb_agg(to_jsonb(s) - 'created_at' order by s.sort, s.created_at)
        from public.sections s where not s.hidden or coalesce((p->>'drafts')::boolean, false)), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(
        (to_jsonb(x) - 'buy_cost' - 'deleted_at' - 'updated_at') || jsonb_build_object(
          'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'colour', v.colour, 'size', v.size, 'qty', v.qty) order by v.sort, v.colour, v.size)
              from public.variants v where v.product_id = x.id and v.active), '[]'::jsonb),
          'photos', coalesce((select jsonb_agg(to_jsonb(f) - 'product_id' - 'created_at' order by f.sort, f.created_at)
              from public.photos f where f.product_id = x.id), '[]'::jsonb))
        order by x.sort, x.created_at desc)
      from public.products x
      join public.sections s on s.id = x.section_id
      where x.deleted_at is null and ((x.status = 'live' and not s.hidden) or coalesce((p->>'drafts')::boolean, false))), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg((to_jsonb(r) - 'hidden') || jsonb_build_object('photo', (select to_jsonb(f) - 'product_id' - 'created_at' from public.photos f where f.id = r.photo_id)) order by r.sort, r.created_at desc)
        from public.reviews r where not r.hidden), '[]'::jsonb)
  )
$$;

-- One visitor action. Writes the visit (with IP, place and device) and the event.
create or replace function public.bj_track(p jsonb) returns jsonb language plpgsql as $$
declare
  v public.visits; v_kind text := left(coalesce(p->>'kind', 'page'), 20); v_new boolean; v_n int; v_clean boolean := false;
  v_visitor text := left(p->>'visitor', 64); v_product uuid := nullif(p->>'product_id', '')::uuid;
begin
  if coalesce(v_visitor, '') = '' then return jsonb_build_object('ok', false); end if;
  -- flood guard: one address can write at most 120 events in a minute and 3000 in a day (phone companies share one address between many people)
  select count(*) into v_n from public.events e join public.visits x on x.id = e.visit_id
    where x.ip = coalesce(p->>'ip', '') and x.last_at > now() - interval '30 minutes' and e.at > now() - interval '1 minute';
  if v_n >= 120 then return jsonb_build_object('ok', false, 'busy', true); end if;
  select coalesce(sum(x.pages + x.order_clicks), 0) into v_n from public.visits x where x.ip = coalesce(p->>'ip', '') and x.last_at > now() - interval '1 day';
  if v_n >= 3000 then return jsonb_build_object('ok', false, 'busy', true); end if;

  perform pg_advisory_xact_lock(hashtext(v_visitor));
  select * into v from public.visits where visitor = v_visitor and last_at > now() - interval '30 minutes' order by last_at desc limit 1;

  if v_kind = 'leave' then
    if v.id is not null then update public.visits set last_at = now() where id = v.id; end if;
    return jsonb_build_object('ok', true);
  end if;

  if v.id is null then
    insert into public.visitors(id) values (v_visitor)
      on conflict (id) do update set last_seen = now(), visits = public.visitors.visits + 1
      returning visits = 1 into v_new;
    insert into public.visits(visitor, ip, country, region, city, device, device_type, os, browser, lang, screen, net, source, medium, campaign, referrer, landing, is_new)
    values (v_visitor, left(coalesce(p->>'ip',''),64), left(coalesce(p->>'country',''),60), left(coalesce(p->>'region',''),60), left(coalesce(p->>'city',''),80),
      left(coalesce(p->>'device',''),80), left(coalesce(p->>'device_type',''),20), left(coalesce(p->>'os',''),40), left(coalesce(p->>'browser',''),40),
      left(coalesce(p->>'lang',''),20), left(coalesce(p->>'screen',''),20), left(coalesce(p->>'net',''),20), left(coalesce(p->>'source',''),40),
      left(coalesce(p->>'medium',''),40), left(coalesce(p->>'campaign',''),120), left(coalesce(p->>'referrer',''),200), left(coalesce(p->>'path',''),200), v_new)
    returning * into v;
  elsif v.campaign = '' and coalesce(p->>'campaign', '') <> '' then
    update public.visits set campaign = left(p->>'campaign', 120), source = left(coalesce(p->>'source',''), 40), medium = left(coalesce(p->>'medium',''), 40) where id = v.id;
  end if;

  if v.pages + v.order_clicks > 400 then return jsonb_build_object('ok', false); end if;
  update public.visits set last_at = now(),
      pages = pages + (v_kind = 'page')::int,
      order_clicks = order_clicks + (v_kind = 'order')::int
    where id = v.id;
  insert into public.events(visit_id, kind, path, product_id, detail)
    values (v.id, v_kind, left(coalesce(p->>'path',''), 200), v_product, left(coalesce(p->>'detail',''), 200));

  -- the first visit of each day also triggers the daily clean-up
  update public.settings set value = jsonb_build_object('day', public.bj__day(now())), updated_at = now()
    where key = 'cleanup' and value->>'day' is distinct from public.bj__day(now())::text returning true into v_clean;
  if v_clean is null and not exists (select 1 from public.settings where key = 'cleanup') then
    insert into public.settings(key, value) values ('cleanup', jsonb_build_object('day', public.bj__day(now()))) on conflict do nothing;
    v_clean := true;
  end if;
  return jsonb_build_object('ok', true, 'cleanup', coalesce(v_clean, false));
end $$;


-- ------------------------------------------------------ 5. LOGIN AND DEVICES --

create or replace function public.bj_auth_state() returns jsonb language sql stable as
$$ select jsonb_build_object('version', public.bj_version(), 'has_owner', exists (select 1 from public.admin_users where role = 'owner')) $$;

-- Counts every try before the password is even looked at, so tries sent at the same moment cannot slip through.
create or replace function public.bj_auth_attempt(p jsonb) returns jsonb language plpgsql as $$
declare v_id bigint; v_ip int; v_all int; v_last timestamptz;
begin
  perform pg_advisory_xact_lock(770001);
  select count(*), max(at) into v_ip, v_last from public.login_attempts where ip = coalesce(p->>'ip','') and not ok and at > now() - interval '15 minutes';
  if v_ip >= 5 then
    return jsonb_build_object('locked', true, 'wait', greatest(1, ceil(extract(epoch from (v_last + interval '15 minutes' - now())) / 60))::int);
  end if;
  select count(*) into v_all from public.login_attempts where not ok and at > now() - interval '1 hour';
  if v_all >= 60 then return jsonb_build_object('locked', true, 'wait', 60, 'attack', true); end if;
  insert into public.login_attempts(ip, place) values (coalesce(p->>'ip',''), coalesce(p->>'place','')) returning id into v_id;
  return jsonb_build_object('locked', false, 'attempt', v_id, 'left', 4 - v_ip,
    'users', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role, 'hash', pass_hash, 'totp', totp, 'totp_step', totp_step)) from public.admin_users where active), '[]'::jsonb));
end $$;

-- The password was right and only the phone code is missing: that is not a failed try.
create or replace function public.bj_auth_forgive(p jsonb) returns jsonb language plpgsql as $$
begin delete from public.login_attempts where id = (p->>'attempt')::bigint and not ok; return jsonb_build_object('ok', true); end $$;

create or replace function public.bj_auth_setup(p jsonb) returns jsonb language plpgsql as $$
declare u public.admin_users;
begin
  perform pg_advisory_xact_lock(770002);
  if exists (select 1 from public.admin_users where role = 'owner') then raise exception 'OWNER_EXISTS'; end if;
  insert into public.admin_users(name, role, pass_hash) values (p->>'name', 'owner', p->>'hash') returning * into u;
  return jsonb_build_object('id', u.id, 'name', u.name, 'role', u.role);
end $$;

create or replace function public.bj_auth_login(p jsonb) returns jsonb language plpgsql as $$
declare s public.sessions; v_days int := case when (p->>'remember')::boolean then 30 else 0 end; v_known boolean;
begin
  if nullif(p->>'step', '') is not null then
    -- one authenticator code works only once
    update public.admin_users set totp_step = (p->>'step')::bigint where id = (p->>'user_id')::uuid and totp_step < (p->>'step')::bigint;
    if not found then raise exception 'CODE_USED'; end if;
  end if;
  if nullif(p->>'attempt', '') is not null then
    update public.login_attempts set ok = true where id = (p->>'attempt')::bigint;
    delete from public.login_attempts where ip = p->>'ip' and not ok;
  end if;
  select exists (select 1 from public.sessions where user_id = (p->>'user_id')::uuid and device = coalesce(p->>'device','')) into v_known;
  insert into public.sessions(token_hash, user_id, device, ip, place, remember, expires_at)
  values (p->>'token_hash', (p->>'user_id')::uuid, coalesce(p->>'device',''), coalesce(p->>'ip',''), coalesce(p->>'place',''), (p->>'remember')::boolean,
    now() + case when v_days > 0 then make_interval(days => v_days) else interval '12 hours' end) returning * into s;
  return jsonb_build_object('id', s.id, 'expires_at', s.expires_at, 'known', v_known);
end $$;

create or replace function public.bj_auth_check(p jsonb) returns jsonb language plpgsql as $$
declare r record;
begin
  select s.id as sid, s.last_at, s.expires_at, u.id, u.name, u.role, u.totp is not null as has_totp into r
    from public.sessions s join public.admin_users u on u.id = s.user_id
    where s.token_hash = p->>'token_hash' and s.expires_at > now() and u.active;
  if not found then return null; end if;
  if r.last_at < now() - interval '5 minutes' then
    update public.sessions set last_at = now(), ip = coalesce(nullif(p->>'ip',''), ip), place = coalesce(nullif(p->>'place',''), place) where id = r.sid;
  end if;
  return jsonb_build_object('session', r.sid, 'id', r.id, 'name', r.name, 'role', r.role, 'has_totp', r.has_totp, 'expires_at', r.expires_at);
end $$;

create or replace function public.bj_auth_logout(p jsonb) returns jsonb language plpgsql as $$
begin
  if p ? 'token_hash' then delete from public.sessions where token_hash = p->>'token_hash';
  elsif p ? 'id' then delete from public.sessions where id = (p->>'id')::uuid;
  elsif p ? 'others_of' then delete from public.sessions where id <> (p->>'others_of')::uuid;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.bj_security() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'devices', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'device', s.device, 'ip', s.ip, 'place', s.place, 'remember', s.remember,
        'created_at', s.created_at, 'last_at', s.last_at, 'expires_at', s.expires_at, 'user', u.name, 'role', u.role) order by s.last_at desc)
      from public.sessions s join public.admin_users u on u.id = s.user_id where s.expires_at > now()), '[]'::jsonb),
    'users', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role, 'active', active, 'has_totp', totp is not null, 'created_at', created_at) order by role desc, created_at)
      from public.admin_users), '[]'::jsonb),
    'failed', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'ip', ip, 'place', place) order by at desc) from
      (select * from public.login_attempts where not ok order by at desc limit 10) f), '[]'::jsonb))
$$;

create or replace function public.bj_user_hashes() returns jsonb language sql stable as
$$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'role', role, 'hash', pass_hash, 'totp', totp)), '[]'::jsonb) from public.admin_users $$;

create or replace function public.bj_user_save(p jsonb) returns jsonb language plpgsql as $$
declare u public.admin_users;
begin
  if nullif(p->>'id','') is null then
    insert into public.admin_users(name, role, pass_hash) values (p->>'name', 'helper', p->>'hash') returning * into u;
  else
    update public.admin_users set
      name = coalesce(nullif(p->>'name',''), name),
      pass_hash = coalesce(nullif(p->>'hash',''), pass_hash),
      active = case when role = 'owner' then true else coalesce((p->>'active')::boolean, active) end,
      totp = case when p ? 'totp' then nullif(p->>'totp','') else totp end,
      totp_step = case when p ? 'totp' then 0 else totp_step end
    where id = (p->>'id')::uuid returning * into u;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- a new password or a switched-off helper logs that person out everywhere else
    if nullif(p->>'hash','') is not null or not u.active then
      delete from public.sessions where user_id = u.id and id is distinct from nullif(p->>'keep','')::uuid;
    end if;
  end if;
  return jsonb_build_object('id', u.id, 'name', u.name, 'role', u.role);
end $$;

create or replace function public.bj_user_delete(p jsonb) returns jsonb language plpgsql as $$
begin
  delete from public.admin_users where id = (p->>'id')::uuid and role = 'helper';
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.bj_log(p jsonb) returns jsonb language plpgsql as $$
begin
  insert into public.activity(by_name, words) values (left(coalesce(p->>'by',''), 60), left(p->>'words', 300));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.bj_activity(p jsonb) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', at, 'by', by_name, 'words', words) order by id desc), '[]'::jsonb)
  from (select * from public.activity order by id desc limit least(coalesce((p->>'limit')::int, 100), 500)) a
$$;


-- -------------------------------------------------------- 6. WEBSITE EDITOR ---

create or replace function public.bj_editor() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'sections', coalesce((select jsonb_agg(to_jsonb(s) || jsonb_build_object('items', (select count(*) from public.products x where x.section_id = s.id and x.deleted_at is null)) order by s.sort, s.created_at) from public.sections s), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object(
        'variants', coalesce((select jsonb_agg(to_jsonb(v) order by v.sort, v.colour, v.size) from public.variants v where v.product_id = x.id and v.active), '[]'::jsonb),
        'photos', coalesce((select jsonb_agg(to_jsonb(f) order by f.sort, f.created_at) from public.photos f where f.product_id = x.id), '[]'::jsonb)) order by x.sort, x.created_at desc)
      from public.products x where x.deleted_at is null), '[]'::jsonb),
    'trash', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'name_en', x.name_en, 'deleted_at', x.deleted_at) order by x.deleted_at desc) from public.products x where x.deleted_at is not null), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object('photo', (select to_jsonb(f) from public.photos f where f.id = r.photo_id)) order by r.sort, r.created_at desc) from public.reviews r), '[]'::jsonb))
$$;

create or replace function public.bj_section_save(p jsonb) returns jsonb language plpgsql as $$
declare s public.sections;
begin
  if nullif(p->>'id','') is null then
    insert into public.sections(slug, name_en, name_bn, about_en, about_bn, size_chart, hidden, is_demo, sort)
    values (p->>'slug', p->>'name_en', coalesce(p->>'name_bn',''), coalesce(p->>'about_en',''), coalesce(p->>'about_bn',''), nullif(p->'size_chart','null'::jsonb),
      coalesce((p->>'hidden')::boolean, false), coalesce((p->>'is_demo')::boolean, false), coalesce((p->>'sort')::int, (select coalesce(max(sort), 0) + 1 from public.sections)))
    returning * into s;
  else
    update public.sections set slug = p->>'slug', name_en = p->>'name_en', name_bn = coalesce(p->>'name_bn',''), about_en = coalesce(p->>'about_en',''),
      about_bn = coalesce(p->>'about_bn',''), size_chart = nullif(p->'size_chart','null'::jsonb), hidden = coalesce((p->>'hidden')::boolean, hidden),
      is_demo = is_demo and coalesce((p->>'is_demo')::boolean, false)
    where id = (p->>'id')::uuid returning * into s;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  return to_jsonb(s);
exception when unique_violation then raise exception 'SLUG_TAKEN';
end $$;

create or replace function public.bj_section_delete(p jsonb) returns jsonb language plpgsql as $$
begin
  if exists (select 1 from public.products where section_id = (p->>'id')::uuid and deleted_at is null) then raise exception 'SECTION_NOT_EMPTY'; end if;
  delete from public.products where section_id = (p->>'id')::uuid and deleted_at is not null;
  delete from public.sections where id = (p->>'id')::uuid;
  return jsonb_build_object('ok', true);
end $$;

-- Saves a new order of sections, products or reviews: {"what":"products","ids":[...]}
create or replace function public.bj_sort(p jsonb) returns jsonb language plpgsql as $$
begin
  if p->>'what' = 'sections' then
    update public.sections t set sort = x.n from (select value::uuid id, ordinality n from jsonb_array_elements_text(p->'ids') with ordinality) x where t.id = x.id;
  elsif p->>'what' = 'products' then
    update public.products t set sort = x.n from (select value::uuid id, ordinality n from jsonb_array_elements_text(p->'ids') with ordinality) x where t.id = x.id;
  elsif p->>'what' = 'reviews' then
    update public.reviews t set sort = x.n from (select value::uuid id, ordinality n from jsonb_array_elements_text(p->'ids') with ordinality) x where t.id = x.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.bj_photo_add(p jsonb) returns jsonb language plpgsql as $$
declare f public.photos;
begin
  insert into public.photos(id, product_id, url, ext, colour, w, h, tone, sort)
  values (coalesce(nullif(p->>'id','')::uuid, gen_random_uuid()), nullif(p->>'product_id','')::uuid, coalesce(p->>'url',''), coalesce(p->>'ext','webp'), coalesce(p->>'colour',''),
    coalesce((p->>'w')::int, 0), coalesce((p->>'h')::int, 0), coalesce(p->>'tone',''), coalesce((p->>'sort')::int, 999)) returning * into f;
  return to_jsonb(f);
end $$;

-- Adds or changes a product. New colours and sizes appear in Stock by themselves.
create or replace function public.bj_product_save(p jsonb) returns jsonb language plpgsql as $$
declare x public.products; v jsonb; v_row public.variants; v_n int := 0; v_gone jsonb; v_qty int;
begin
  if nullif(p->>'id','') is null then
    insert into public.products(section_id, code, slug, name_en, name_bn, about_en, about_bn, price, offer_price, offer_until, buy_cost, colours, sizes, status, featured, low_stock, is_demo, sort)
    values ((p->>'section_id')::uuid, p->>'code', p->>'slug', p->>'name_en', coalesce(p->>'name_bn',''), coalesce(p->>'about_en',''), coalesce(p->>'about_bn',''),
      (p->>'price')::numeric, nullif(p->>'offer_price','')::numeric, nullif(p->>'offer_until','')::date, coalesce(nullif(p->>'buy_cost','')::numeric, 0),
      coalesce(p->'colours','[]'::jsonb), coalesce(p->'sizes','[]'::jsonb), coalesce(p->>'status','draft'), coalesce((p->>'featured')::boolean, false),
      nullif(p->>'low_stock','')::int, coalesce((p->>'is_demo')::boolean, false), coalesce((p->>'sort')::int, (select coalesce(min(sort), 1) - 1 from public.products)))
    returning * into x;
  else
    update public.products set section_id = (p->>'section_id')::uuid, code = p->>'code', slug = p->>'slug', name_en = p->>'name_en', name_bn = coalesce(p->>'name_bn',''),
      about_en = coalesce(p->>'about_en',''), about_bn = coalesce(p->>'about_bn',''), price = (p->>'price')::numeric, offer_price = nullif(p->>'offer_price','')::numeric,
      offer_until = nullif(p->>'offer_until','')::date, buy_cost = coalesce(nullif(p->>'buy_cost','')::numeric, buy_cost), colours = coalesce(p->'colours','[]'::jsonb), sizes = coalesce(p->'sizes','[]'::jsonb),
      status = coalesce(p->>'status', status), featured = coalesce((p->>'featured')::boolean, featured), low_stock = nullif(p->>'low_stock','')::int,
      is_demo = is_demo and coalesce((p->>'is_demo')::boolean, false), updated_at = now()
    where id = (p->>'id')::uuid returning * into x;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;

  -- a colour got a new name: its stock and history move with it
  for v in select value from jsonb_array_elements(coalesce(p->'renames','[]'::jsonb)) loop
    update public.variants t set colour = v->>'to' where t.product_id = x.id and t.colour = v->>'from'
      and not exists (select 1 from public.variants o where o.product_id = x.id and o.colour = v->>'to' and o.size = t.size);
  end loop;
  update public.variants set active = false where product_id = x.id;
  for v in select value from jsonb_array_elements(coalesce(p->'variants','[]'::jsonb)) loop
    v_n := v_n + 1;
    insert into public.variants(product_id, colour, size, sort) values (x.id, coalesce(v->>'colour',''), coalesce(v->>'size',''), v_n)
      on conflict (product_id, colour, size) do update set active = true, sort = excluded.sort returning * into v_row;
    if nullif(v->>'qty','') is not null then
      v_qty := (v->>'qty')::int;
      if v_qty <> v_row.qty then perform public.bj__move(v_row.id, v_qty - v_row.qty, 'count', null, null, null, 'Set in the website editor', p->>'by', nullif(p->>'at','')::timestamptz);
      else update public.variants set counted_at = coalesce(counted_at, now()) where id = v_row.id; end if;
    end if;
  end loop;
  delete from public.variants t where t.product_id = x.id and not t.active and t.qty = 0
    and not exists (select 1 from public.order_items i where i.variant_id = t.id) and not exists (select 1 from public.stock_moves m where m.variant_id = t.id);

  -- photos: keep the ones in the list, in this order; the rest are removed
  if p ? 'photos' then
    update public.photos f set product_id = x.id, sort = o.n, colour = coalesce(o.j->>'colour','')
      from (select value j, ordinality n from jsonb_array_elements(p->'photos') with ordinality) o
      where f.id = (o.j->>'id')::uuid and (f.product_id is null or f.product_id = x.id);
    with d as (delete from public.photos f where f.product_id = x.id
        and not exists (select 1 from jsonb_array_elements(p->'photos') j where (j->>'id')::uuid = f.id) returning f.id, f.ext, f.url)
      select jsonb_agg(jsonb_build_object('id', id, 'ext', ext, 'url', url)) into v_gone from d;
  end if;
  return jsonb_build_object('id', x.id, 'slug', x.slug, 'code', x.code, 'removed', coalesce(v_gone, '[]'::jsonb));
exception when unique_violation then
  if sqlerrm like '%code%' then raise exception 'CODE_TAKEN'; else raise exception 'SLUG_TAKEN'; end if;
end $$;

create or replace function public.bj_product_quick(p jsonb) returns jsonb language plpgsql as $$
declare x public.products;
begin
  update public.products set status = coalesce(p->>'status', status), featured = coalesce((p->>'featured')::boolean, featured),
    deleted_at = case when p->>'trash' = 'true' then now() when p->>'trash' = 'false' then null else deleted_at end, updated_at = now()
  where id = (p->>'id')::uuid returning * into x;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('id', x.id, 'name', x.name_en, 'code', x.code, 'status', x.status, 'featured', x.featured);
end $$;

create or replace function public.bj_review_save(p jsonb) returns jsonb language plpgsql as $$
declare r public.reviews;
begin
  if nullif(p->>'id','') is null then
    insert into public.reviews(name, place, words, rating, product_id, photo_id, hidden, sort)
    values (p->>'name', coalesce(p->>'place',''), p->>'words', nullif(p->>'rating','')::int, nullif(p->>'product_id','')::uuid, nullif(p->>'photo_id','')::uuid, coalesce((p->>'hidden')::boolean, false),
      (select coalesce(min(sort), 1) - 1 from public.reviews)) returning * into r;
  else
    update public.reviews set name = p->>'name', place = coalesce(p->>'place',''), words = p->>'words', rating = nullif(p->>'rating','')::int,
      product_id = nullif(p->>'product_id','')::uuid, photo_id = nullif(p->>'photo_id','')::uuid, hidden = coalesce((p->>'hidden')::boolean, hidden)
    where id = (p->>'id')::uuid returning * into r;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  return to_jsonb(r);
end $$;

create or replace function public.bj_review_delete(p jsonb) returns jsonb language plpgsql as $$
begin delete from public.reviews where id = (p->>'id')::uuid; return jsonb_build_object('ok', true); end $$;


-- ----------------------------------------------------------------- 7. STOCK ---

create or replace function public.bj_stock() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'name', x.name_en, 'status', x.status, 'section', s.name_en, 'section_id', s.id, 'low_stock', x.low_stock, 'buy_cost', x.buy_cost,
      'price', x.price, 'offer_price', x.offer_price, 'offer_until', x.offer_until, 'colours', x.colours, 'is_demo', x.is_demo,
      'photo', (select to_jsonb(f) from public.photos f where f.product_id = x.id order by f.sort, f.created_at limit 1),
      'photo_of', coalesce((select jsonb_object_agg(c.colour, to_jsonb(c)) from (select distinct on (f.colour) f.* from public.photos f where f.product_id = x.id and f.colour <> '' order by f.colour, f.sort, f.created_at) c), '{}'::jsonb),
      'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'colour', v.colour, 'size', v.size, 'qty', v.qty, 'counted', v.counted_at is not null, 'active', v.active,
            'sold30', coalesce((select sum(i.qty) from public.order_items i join public.orders o on o.id = i.order_id where i.variant_id = v.id and o.status not in ('cancelled','returned') and o.placed_at > now() - interval '30 days'), 0)) order by v.sort, v.colour, v.size)
          from public.variants v where v.product_id = x.id and (v.active or v.qty <> 0)), '[]'::jsonb)) order by s.sort, x.sort, x.created_at desc), '[]'::jsonb)
  from public.products x join public.sections s on s.id = x.section_id where x.deleted_at is null
$$;

-- mode: add (new stock bought), remove (damaged, lost, gift) or set (you counted the shelf)
create or replace function public.bj_stock_change(p jsonb) returns jsonb language plpgsql as $$
declare v public.variants; x public.products; v_qty int := (p->>'qty')::int; v_delta int; v_cost numeric := nullif(p->>'unit_cost','')::numeric; v_have int; v_after int;
begin
  select * into v from public.variants where id = (p->>'variant_id')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into x from public.products where id = v.product_id for update;
  if v_qty is null or v_qty < 0 then raise exception 'BAD_QTY'; end if;
  if p->>'mode' = 'remove' and v_qty > greatest(v.qty, 0) then raise exception 'NO_STOCK'; end if;
  v_delta := case p->>'mode' when 'add' then v_qty when 'remove' then -v_qty else v_qty - v.qty end;
  if p->>'mode' = 'add' and v_cost is not null and v_qty > 0 then
    -- average buying cost, so profit stays right when the price you pay changes
    select greatest(coalesce(sum(qty), 0), 0) into v_have from public.variants where product_id = x.id;
    update public.products set buy_cost = case when buy_cost = 0 then v_cost else round((v_have * buy_cost + v_qty * v_cost) / (v_have + v_qty), 2) end where id = x.id;
    if (p->>'paid')::boolean and v_qty * v_cost > 0 then
      insert into public.money(day, dir, category, amount, note, by_name, is_demo)
      values (coalesce(nullif(p->>'day','')::date, public.bj__day(now())), 'out', 'stock', v_qty * v_cost, trim(v_qty || ' x ' || x.name_en || ' ' || v.colour || ' ' || v.size), coalesce(p->>'by',''), x.is_demo);
    end if;
  end if;
  if v_delta = 0 then
    update public.variants set counted_at = now() where id = v.id; v_after := v.qty;
  else
    v_after := public.bj__move(v.id, v_delta, coalesce(nullif(p->>'reason',''), case p->>'mode' when 'add' then 'restock' when 'remove' then 'damaged' else 'count' end), null, null, v_cost, p->>'note', p->>'by');
  end if;
  return jsonb_build_object('variant_id', v.id, 'qty', v_after, 'name', x.name_en, 'code', x.code, 'colour', v.colour, 'size', v.size, 'before', v.qty);
end $$;

create or replace function public.bj_stock_history(p jsonb) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by m.at desc), '[]'::jsonb) from (
    select m.at, m.delta, m.after_qty, m.reason, m.order_no, m.unit_cost, m.note, m.by_name, v.colour, v.size, x.name_en as name, x.code
    from public.stock_moves m join public.variants v on v.id = m.variant_id join public.products x on x.id = v.product_id
    where (nullif(p->>'product_id','') is null or x.id = (p->>'product_id')::uuid)
    order by m.at desc limit least(coalesce((p->>'limit')::int, 60), 300)) m
$$;


-- ------------------------------------------------------------- 8. CUSTOMERS ---

create or replace view public.bj_customer_totals with (security_invoker = true) as
  select c.id, count(o.id) filter (where o.status <> 'cancelled') as orders,
    count(o.id) filter (where o.status = 'delivered') as delivered,
    count(o.id) filter (where o.status = 'returned') as returned,
    coalesce(sum(o.items_total - o.discount + o.delivery_charge) filter (where o.status = 'delivered'), 0) as spent,
    max(o.placed_at) as last_order
  from public.customers c left join public.orders o on o.customer_id = c.id group by c.id;

create or replace function public.bj_customers(p jsonb) returns jsonb language plpgsql stable as $$
declare v_q text := '%' || replace(replace(replace(coalesce(p->>'q',''), '\', '\\'), '%', '\%'), '_', '\_') || '%'; v_f text := coalesce(p->>'filter','all'); v_sort text := coalesce(p->>'sort','recent'); r jsonb;
begin
  with a as (
    select c.*, t.orders, t.delivered, t.returned, t.spent, t.last_order from public.customers c join public.bj_customer_totals t on t.id = c.id
    where (case when v_f = 'trash' then c.deleted_at is not null else c.deleted_at is null end)
      and (coalesce(p->>'q','') = '' or c.name ilike v_q or c.phone ilike v_q or c.phone2 ilike v_q or c.address ilike v_q or c.city ilike v_q)
      and (v_f not in ('inside','outside') or c.area = v_f)
      and (v_f <> 'repeat' or t.orders >= 2) and (v_f <> 'vip' or c.flag = 'vip') and (v_f <> 'risky' or c.flag = 'risky' or t.returned >= 2)
  ), b as (
    select * from a order by
      case when v_sort = 'spent' then spent end desc nulls last, case when v_sort = 'orders' then orders end desc nulls last, case when v_sort = 'name' then lower(name) end asc nulls last,
      coalesce(last_order, created_at) desc
    limit least(coalesce((p->>'limit')::int, 50), 200) offset coalesce((p->>'offset')::int, 0))
  select jsonb_build_object('total', (select count(*) from a), 'rows', coalesce((select jsonb_agg(to_jsonb(b)) from b), '[]'::jsonb)) into r;
  return r;
end $$;

create or replace function public.bj_customer(p jsonb) returns jsonb language sql stable as $$
  select to_jsonb(c) || to_jsonb(t) || jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'no', o.no, 'status', o.status, 'placed_at', o.placed_at,
      'total', o.items_total - o.discount + o.delivery_charge, 'items', (select string_agg(i.qty || ' x ' || i.name || case when i.colour <> '' then ', ' || i.colour else '' end || case when i.size <> '' then ', ' || i.size else '' end, '; ' order by i.sort) from public.order_items i where i.order_id = o.id)) order by o.placed_at desc)
    from public.orders o where o.customer_id = c.id), '[]'::jsonb))
  from public.customers c join public.bj_customer_totals t on t.id = c.id where c.id = nullif(p->>'id','')::uuid or (nullif(p->>'phone','') is not null and (c.phone = p->>'phone' or c.phone2 = p->>'phone')) limit 1
$$;

create or replace function public.bj_customer_save(p jsonb) returns jsonb language plpgsql as $$
declare c public.customers; v_other public.customers;
begin
  if coalesce(p->>'phone','') <> '' then
    select * into v_other from public.customers where phone = p->>'phone' and id is distinct from nullif(p->>'id','')::uuid;
    if found and v_other.deleted_at is null then raise exception 'PHONE_EXISTS' using detail = jsonb_build_object('id', v_other.id, 'name', v_other.name)::text; end if;
    -- the same number in the trash: bring that customer back instead of making a second one
    if found and nullif(p->>'id','') is null then p := p || jsonb_build_object('id', v_other.id); elsif found then update public.customers set phone = '' where id = v_other.id; end if;
  end if;
  if nullif(p->>'id','') is null then
    insert into public.customers(name, phone, phone2, address, area, city, profile, note, flag)
    values (p->>'name', coalesce(p->>'phone',''), coalesce(p->>'phone2',''), coalesce(p->>'address',''), coalesce(nullif(p->>'area',''),'outside'), coalesce(p->>'city',''), coalesce(p->>'profile',''), coalesce(p->>'note',''), coalesce(p->>'flag',''))
    returning * into c;
  else
    update public.customers set name = p->>'name', phone = coalesce(p->>'phone',''), phone2 = coalesce(p->>'phone2',''), address = coalesce(p->>'address',''), area = coalesce(nullif(p->>'area',''), area),
      city = coalesce(p->>'city',''), profile = coalesce(p->>'profile',''), note = coalesce(p->>'note',''), flag = coalesce(p->>'flag',''), deleted_at = null, updated_at = now(), is_demo = false
    where id = (p->>'id')::uuid returning * into c;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  return to_jsonb(c);
end $$;

create or replace function public.bj_customer_trash(p jsonb) returns jsonb language plpgsql as $$
declare v_n int; v_ids uuid[] := array(select value::uuid from jsonb_array_elements_text(p->'ids'));
begin
  if p->>'do' = 'restore' then update public.customers set deleted_at = null where id = any(v_ids);
  elsif p->>'do' = 'forever' then delete from public.customers where id = any(v_ids) and deleted_at is not null;
  else update public.customers set deleted_at = now() where id = any(v_ids) and deleted_at is null; end if;
  get diagnostics v_n = row_count;
  return jsonb_build_object('count', v_n);
end $$;

create or replace function public.bj_customer_insight() returns jsonb language sql stable as $$
  with a as (select c.*, t.orders, t.delivered, t.returned, t.spent, t.last_order from public.customers c join public.bj_customer_totals t on t.id = c.id where c.deleted_at is null)
  select jsonb_build_object(
    'total', (select count(*) from a), 'buyers', (select count(*) from a where orders > 0), 'repeat', (select count(*) from a where orders >= 2),
    'new_this_month', (select count(*) from a where public.bj__day(created_at) >= date_trunc('month', public.bj__day(now()))::date),
    'inside', (select count(*) from a where area = 'inside'), 'outside', (select count(*) from a where area = 'outside'),
    'delivered', (select coalesce(sum(delivered), 0) from a), 'returned', (select coalesce(sum(returned), 0) from a),
    'average', (select coalesce(round(sum(spent) / nullif(sum(delivered), 0)), 0) from a),
    'sleeping', (select count(*) from a where delivered > 0 and last_order < now() - interval '60 days'),
    'best', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'phone', phone, 'orders', orders, 'spent', spent)) from (select * from a where spent > 0 order by spent desc limit 5) b), '[]'::jsonb),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('name', n, 'count', k)) from (select case when city <> '' then city when area = 'inside' then 'Dhaka' else 'Not written' end n, count(*) k from a group by 1 order by 2 desc limit 8) b), '[]'::jsonb))
$$;


-- ---------------------------------------------------------------- 9. ORDERS ---

create or replace function public.bj__order_json(p_id uuid) returns jsonb language sql stable as $$
  select to_jsonb(o) || jsonb_build_object('total', o.items_total - o.discount + o.delivery_charge, 'due', o.items_total - o.discount + o.delivery_charge - o.advance,
    'items', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('photo', (select to_jsonb(f) from public.photos f where f.product_id = i.product_id order by (f.colour = i.colour) desc, f.sort limit 1)) order by i.sort) from public.order_items i where i.order_id = o.id), '[]'::jsonb),
    'customer', (select jsonb_build_object('id', c.id, 'flag', c.flag, 'orders', t.orders, 'returned', t.returned) from public.customers c join public.bj_customer_totals t on t.id = c.id where c.id = o.customer_id))
  from public.orders o where o.id = p_id
$$;

-- Money rows that belong to an order are always rebuilt from its status, so they can never drift.
create or replace function public.bj__order_money(p_id uuid) returns void language plpgsql as $$
declare o public.orders; v_total numeric;
begin
  select * into o from public.orders where id = p_id;
  delete from public.money where order_id = p_id;
  v_total := o.items_total - o.discount + o.delivery_charge;
  if o.advance > 0 and o.status <> 'cancelled' then
    insert into public.money(day, dir, category, amount, note, order_id, is_demo) values (public.bj__day(o.placed_at), 'in', 'advance', o.advance, 'Advance for order #' || o.no, o.id, o.is_demo);
  end if;
  if o.status = 'delivered' then
    if v_total - o.advance > 0 then insert into public.money(day, dir, category, amount, note, order_id, is_demo) values (public.bj__day(o.delivered_at), 'in', 'sale', v_total - o.advance, 'Order #' || o.no || ', ' || o.name, o.id, o.is_demo); end if;
    if o.courier_cost > 0 then insert into public.money(day, dir, category, amount, note, order_id, is_demo) values (public.bj__day(o.delivered_at), 'out', 'courier', o.courier_cost, 'Courier for order #' || o.no, o.id, o.is_demo); end if;
  elsif o.status = 'returned' and o.courier_cost + o.return_cost > 0 then
    insert into public.money(day, dir, category, amount, note, order_id, is_demo) values (public.bj__day(o.closed_at), 'out', 'courier', o.courier_cost + o.return_cost, 'Returned order #' || o.no, o.id, o.is_demo);
  end if;
end $$;

create or replace function public.bj__order_stock(p_id uuid, p_sign int, p_reason text, p_by text, p_at timestamptz default null) returns void language plpgsql as $$
declare i record; o public.orders;
begin
  select * into o from public.orders where id = p_id;
  for i in select * from public.order_items where order_id = p_id and variant_id is not null order by variant_id loop
    perform public.bj__move(i.variant_id, p_sign * i.qty, p_reason, p_id, o.no, null, '', p_by, p_at);
  end loop;
end $$;

-- One entry does it all: saves the customer, takes the items out of stock and prepares the money.
create or replace function public.bj_order_save(p jsonb) returns jsonb language plpgsql as $$
declare
  o public.orders; c public.customers; v public.variants; x public.products; it jsonb; v_n int := 0; v_items numeric := 0; v_cost numeric := 0; v_short jsonb := '[]'::jsonb;
  v_by text := coalesce(p->>'by',''); v_at timestamptz := coalesce(nullif(p->>'placed_at','')::timestamptz, now()); v_demo boolean := coalesce((p->>'is_demo')::boolean, false); v_id uuid := nullif(p->>'id','')::uuid; v_qty int; v_same boolean := false;
begin
  if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'NO_ITEMS'; end if;
  if v_id is not null then
    select * into o from public.orders where id = v_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if o.status not in ('confirmed','packed') then raise exception 'ORDER_LOCKED'; end if;
    -- only touch the shelf when the items really changed
    v_same := (select string_agg(coalesce(variant_id::text, name) || 'x' || qty || '@' || price, ',' order by coalesce(variant_id::text, name), qty, price) from public.order_items where order_id = o.id)
      is not distinct from (select string_agg(coalesce(nullif(j->>'variant_id',''), j->>'name') || 'x' || (j->>'qty') || '@' || (j->>'price')::numeric(12,2), ',' order by coalesce(nullif(j->>'variant_id',''), j->>'name'), (j->>'qty')::int, (j->>'price')::numeric(12,2)) from jsonb_array_elements(p->'items') j);
    if not v_same then
      if o.stock_out then perform public.bj__order_stock(o.id, 1, 'edit', v_by); end if;
      delete from public.order_items where order_id = o.id;
    end if;
  end if;

  -- customer: found by phone number, or created
  if nullif(p->>'customer_id','') is not null then select * into c from public.customers where id = (p->>'customer_id')::uuid; end if;
  if c.id is null and coalesce(p->>'phone','') <> '' then select * into c from public.customers where phone = p->>'phone'; end if;
  if c.id is null then
    insert into public.customers(name, phone, address, area, city, profile, is_demo, created_at) values (p->>'name', coalesce(p->>'phone',''), coalesce(p->>'address',''), coalesce(nullif(p->>'area',''),'outside'), coalesce(p->>'city',''), coalesce(p->>'profile',''), v_demo, least(v_at, now())) returning * into c;
  else
    update public.customers set name = coalesce(nullif(p->>'name',''), name), address = coalesce(nullif(p->>'address',''), address), area = coalesce(nullif(p->>'area',''), area), city = coalesce(nullif(p->>'city',''), city),
      phone = case when phone = '' then coalesce(p->>'phone','') else phone end, deleted_at = null, updated_at = now() where id = c.id returning * into c;
  end if;

  if v_id is null then
    insert into public.orders(customer_id, name, placed_at, is_demo, created_by) values (c.id, p->>'name', v_at, v_demo, v_by) returning * into o;
  end if;

  for it in select value from jsonb_array_elements(case when v_same then '[]'::jsonb else p->'items' end) loop
    v_n := v_n + 1; v_qty := greatest(1, coalesce((it->>'qty')::int, 1)); v := null; x := null;
    if nullif(it->>'variant_id','') is not null then
      select * into v from public.variants where id = (it->>'variant_id')::uuid for update;
      if not found then raise exception 'NOT_FOUND'; end if;
      select * into x from public.products where id = v.product_id;
      if v.qty < v_qty then v_short := v_short || jsonb_build_object('name', x.name_en, 'colour', v.colour, 'size', v.size, 'have', v.qty, 'want', v_qty); end if;
      insert into public.order_items(order_id, product_id, variant_id, name, code, colour, size, qty, price, cost, sort)
        values (o.id, x.id, v.id, x.name_en, x.code, v.colour, v.size, v_qty, coalesce(nullif(it->>'price','')::numeric, x.offer_price, x.price), coalesce(nullif(it->>'cost','')::numeric, x.buy_cost), v_n);
      perform public.bj__move(v.id, -v_qty, 'order', o.id, o.no, null, '', v_by, case when v_demo then v_at end);
    else
      insert into public.order_items(order_id, name, qty, price, cost, sort) values (o.id, coalesce(nullif(it->>'name',''),'Other item'), v_qty, coalesce(nullif(it->>'price','')::numeric, 0), coalesce(nullif(it->>'cost','')::numeric, 0), v_n);
    end if;
  end loop;
  if jsonb_array_length(v_short) > 0 and not coalesce((p->>'allow_short')::boolean, false) then raise exception 'NO_STOCK' using detail = v_short::text; end if;

  select coalesce(sum(qty * price), 0), coalesce(sum(qty * cost), 0) into v_items, v_cost from public.order_items where order_id = o.id;
  update public.orders set customer_id = c.id, name = p->>'name', phone = coalesce(p->>'phone',''), address = coalesce(p->>'address',''), area = coalesce(nullif(p->>'area',''),'outside'),
    items_total = v_items, cost_total = v_cost, delivery_charge = coalesce(nullif(p->>'delivery_charge','')::numeric, 0), discount = least(coalesce(nullif(p->>'discount','')::numeric, 0), v_items),
    advance = coalesce(nullif(p->>'advance','')::numeric, 0), courier_cost = coalesce(nullif(p->>'courier_cost','')::numeric, 0), packaging_cost = coalesce(nullif(p->>'packaging_cost','')::numeric, 0),
    source = coalesce(p->>'source',''), campaign = coalesce(p->>'campaign',''), note = coalesce(p->>'note',''), courier = coalesce(p->>'courier', courier), tracking = coalesce(p->>'tracking', tracking),
    placed_at = case when p ? 'placed_at' and nullif(p->>'placed_at','') is not null then v_at else placed_at end, stock_out = true, updated_at = now()
  where id = o.id;
  perform public.bj__order_money(o.id);
  return public.bj__order_json(o.id);
end $$;

create or replace function public.bj_order_status(p jsonb) returns jsonb language plpgsql as $$
declare o public.orders; v_to text := p->>'status'; v_out boolean; v_at timestamptz := coalesce(nullif(p->>'at','')::timestamptz, now()); v_by text := coalesce(p->>'by',''); v_short jsonb;
begin
  select * into o from public.orders where id = (p->>'id')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_to not in ('confirmed','packed','shipped','delivered','returned','cancelled') then raise exception 'BAD_STATUS'; end if;
  -- do the items leave the shelf for good, or come back?
  v_out := case v_to when 'cancelled' then false when 'returned' then not coalesce((p->>'restock')::boolean, true) else true end;
  if o.stock_out and not v_out then perform public.bj__order_stock(o.id, 1, case v_to when 'returned' then 'return' else 'cancel' end, v_by, nullif(p->>'at','')::timestamptz);
  elsif v_out and not o.stock_out then
    select jsonb_agg(jsonb_build_object('name', i.name, 'colour', i.colour, 'size', i.size, 'have', v.qty, 'want', i.qty)) into v_short from public.order_items i join public.variants v on v.id = i.variant_id where i.order_id = o.id and v.qty < i.qty;
    if v_short is not null and not coalesce((p->>'allow_short')::boolean, false) then raise exception 'NO_STOCK' using detail = v_short::text; end if;
    perform public.bj__order_stock(o.id, -1, 'order', v_by);
  end if;
  update public.orders set status = v_to, stock_out = v_out, updated_at = now(),
    courier = coalesce(nullif(p->>'courier',''), courier), tracking = coalesce(nullif(p->>'tracking',''), tracking),
    courier_cost = coalesce(nullif(p->>'courier_cost','')::numeric, courier_cost),
    return_cost = case when v_to = 'returned' then coalesce(nullif(p->>'return_cost','')::numeric, 0) else 0 end,
    advance = case when v_to = 'returned' and (p->>'keep_advance')::boolean is false then 0 else advance end,
    shipped_at = case when v_to = 'shipped' then v_at when v_to in ('confirmed','packed') then null else shipped_at end,
    delivered_at = case when v_to = 'delivered' then v_at else null end,
    closed_at = case when v_to in ('returned','cancelled') then v_at else null end
  where id = o.id;
  perform public.bj__order_money(o.id);
  return public.bj__order_json(o.id);
end $$;

create or replace function public.bj_order_note(p jsonb) returns jsonb language plpgsql as $$
begin
  update public.orders set note = coalesce(p->>'note', note), courier = coalesce(p->>'courier', courier), tracking = coalesce(p->>'tracking', tracking), updated_at = now() where id = (p->>'id')::uuid;
  if not found then raise exception 'NOT_FOUND'; end if;
  return public.bj__order_json((p->>'id')::uuid);
end $$;

create or replace function public.bj_order_delete(p jsonb) returns jsonb language plpgsql as $$
declare o public.orders;
begin
  select * into o from public.orders where id = (p->>'id')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.stock_out and coalesce((p->>'restock')::boolean, o.status <> 'delivered') then perform public.bj__order_stock(o.id, 1, 'cancel', p->>'by'); end if;
  delete from public.orders where id = o.id;
  return jsonb_build_object('no', o.no);
end $$;

create or replace function public.bj_order(p jsonb) returns jsonb language sql stable as $$ select public.bj__order_json((p->>'id')::uuid) $$;

create or replace function public.bj_orders(p jsonb) returns jsonb language plpgsql stable as $$
declare v_q text := '%' || replace(replace(replace(coalesce(p->>'q',''), '\', '\\'), '%', '\%'), '_', '\_') || '%'; v_s text := coalesce(p->>'status','all'); r jsonb;
begin
  with a as (
    select o.* from public.orders o where (coalesce(p->>'q','') = '' or o.name ilike v_q or o.phone ilike v_q or o.address ilike v_q or o.tracking ilike v_q or ('#' || o.no) ilike v_q
        or exists (select 1 from public.order_items i where i.order_id = o.id and (i.name ilike v_q or i.code ilike v_q)))
      and (nullif(p->>'from','') is null or o.placed_at >= public.bj__start((p->>'from')::date)) and (nullif(p->>'to','') is null or o.placed_at < public.bj__start((p->>'to')::date + 1))
  ), b as (select * from a where v_s = 'all' or status = v_s or (v_s = 'open' and status in ('confirmed','packed','shipped')) order by placed_at desc, no desc limit least(coalesce((p->>'limit')::int, 40), 200) offset coalesce((p->>'offset')::int, 0))
  select jsonb_build_object('counts', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from a group by status) k),
    'total', (select count(*) from a where v_s = 'all' or status = v_s or (v_s = 'open' and status in ('confirmed','packed','shipped'))),
    'rows', coalesce((select jsonb_agg(public.bj__order_json(b.id) order by b.placed_at desc, b.no desc) from b), '[]'::jsonb)) into r;
  return r;
end $$;


-- ---------------------------------------------------------- 10. MONEY AND ADS --

-- Profit counts goods when they are SOLD. Buying stock or packaging only changes "money left".
create or replace function public.bj__profit(d1 date, d2 date) returns jsonb language sql stable as $$
  with d as (select * from public.orders where status = 'delivered' and delivered_at >= public.bj__start(d1) and delivered_at < public.bj__start(d2 + 1)),
       r as (select * from public.orders where status = 'returned' and closed_at >= public.bj__start(d1) and closed_at < public.bj__start(d2 + 1)),
       m as (select * from public.money where day between d1 and d2 and order_id is null),
       n as (select
         (select count(*) from d) delivered, (select count(*) from r) returned,
         coalesce((select sum(items_total - discount) from d), 0) sales,
         coalesce((select sum(delivery_charge) from d), 0) + coalesce((select sum(advance) from r), 0) delivery_in,
         coalesce((select sum(cost_total) from d), 0) + coalesce((select sum(cost_total) from r where stock_out), 0) goods,
         coalesce((select sum(courier_cost) from d), 0) + coalesce((select sum(courier_cost + return_cost) from r), 0) + coalesce((select sum(amount) from m where dir = 'out' and category = 'courier'), 0) courier,
         coalesce((select sum(packaging_cost) from d), 0) + coalesce((select sum(packaging_cost) from r), 0) packaging,
         coalesce((select sum(amount) from m where dir = 'out' and category = 'ads'), 0) ads,
         coalesce((select sum(amount) from m where dir = 'out' and category not in ('ads','courier','stock','packaging','owner')), 0) other,
         coalesce((select sum(amount) from m where dir = 'in' and category not in ('owner','opening')), 0) other_in)
  select to_jsonb(n) || jsonb_build_object('earned', sales + delivery_in + other_in, 'spent', goods + courier + packaging + ads + other,
    'profit', sales + delivery_in + other_in - goods - courier - packaging - ads - other) from n
$$;

create or replace function public.bj__balance() returns numeric language sql stable as
$$ select coalesce(sum(case dir when 'in' then amount else -amount end), 0) from public.money $$;

create or replace function public.bj_money_report(p jsonb) returns jsonb language plpgsql stable as $$
declare d1 date := (p->>'from')::date; d2 date := (p->>'to')::date; v_len int := d2 - d1 + 1; v_first date;
begin
  select least((select min(day) from public.money), (select public.bj__day(min(placed_at)) from public.orders)) into v_first;
  return jsonb_build_object(
    'now', public.bj__profit(d1, d2), 'before', public.bj__profit(d1 - v_len, d1 - 1), 'balance', public.bj__balance(),
    'cash_in', coalesce((select sum(amount) from public.money where dir = 'in' and day between d1 and d2), 0),
    'cash_out', coalesce((select sum(amount) from public.money where dir = 'out' and day between d1 and d2), 0),
    'stock_value', coalesce((select sum(greatest(v.qty, 0) * x.buy_cost) from public.variants v join public.products x on x.id = v.product_id where x.deleted_at is null), 0),
    'on_the_way', coalesce((select sum(items_total - discount + delivery_charge - advance) from public.orders where status in ('confirmed','packed','shipped')), 0),
    'spending', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'amount', s) order by s desc) from (select category, sum(amount) s from public.money where dir = 'out' and day between d1 and d2 group by 1) k), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(public.bj__profit(m::date, (m + interval '1 month - 1 day')::date) || jsonb_build_object('month', to_char(m, 'YYYY-MM')) order by m)
        from generate_series(greatest(date_trunc('month', coalesce(v_first, public.bj__day(now()))), date_trunc('month', public.bj__day(now())) - interval '11 months'), date_trunc('month', public.bj__day(now())), interval '1 month') m), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(to_jsonb(k) order by k.profit desc) from (
        select i.product_id, max(i.name) as name, max(i.code) as code, sum(i.qty) as qty, sum(i.qty * i.price) as sales, sum(i.qty * (i.price - i.cost)) as profit
        from public.order_items i join public.orders o on o.id = i.order_id where o.status = 'delivered' and o.delivered_at >= public.bj__start(d1) and o.delivered_at < public.bj__start(d2 + 1)
        group by i.product_id, case when i.product_id is null then i.name end order by profit desc limit 30) k), '[]'::jsonb));
end $$;

create or replace function public.bj_money_list(p jsonb) returns jsonb language sql stable as $$
  with a as (select m.*, o.no as order_no from public.money m left join public.orders o on o.id = m.order_id
    where (nullif(p->>'from','') is null or m.day >= (p->>'from')::date) and (nullif(p->>'to','') is null or m.day <= (p->>'to')::date)
      and (coalesce(p->>'category','') = '' or m.category = p->>'category') and (coalesce(p->>'dir','') = '' or m.dir = p->>'dir'))
  select jsonb_build_object('total', (select count(*) from a), 'rows', coalesce((select jsonb_agg(to_jsonb(b) order by b.day desc, b.created_at desc) from (select * from a order by day desc, created_at desc limit least(coalesce((p->>'limit')::int, 50), 1000) offset coalesce((p->>'offset')::int, 0)) b), '[]'::jsonb))
$$;

create or replace function public.bj_money_save(p jsonb) returns jsonb language plpgsql as $$
declare m public.money;
begin
  if nullif(p->>'id','') is null then
    insert into public.money(day, dir, category, amount, note, platform, campaign, by_name, is_demo)
    values ((p->>'day')::date, p->>'dir', p->>'category', (p->>'amount')::numeric, coalesce(p->>'note',''), coalesce(p->>'platform',''), coalesce(p->>'campaign',''), coalesce(p->>'by',''), coalesce((p->>'is_demo')::boolean, false)) returning * into m;
  else
    update public.money set day = (p->>'day')::date, dir = p->>'dir', category = p->>'category', amount = (p->>'amount')::numeric, note = coalesce(p->>'note',''), platform = coalesce(p->>'platform',''), campaign = coalesce(p->>'campaign','')
    where id = (p->>'id')::uuid and order_id is null returning * into m;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  return to_jsonb(m);
end $$;

create or replace function public.bj_money_delete(p jsonb) returns jsonb language plpgsql as $$
declare m public.money;
begin
  delete from public.money where id = (p->>'id')::uuid and order_id is null returning * into m;
  if not found then raise exception 'NOT_FOUND'; end if;
  return to_jsonb(m);
end $$;

create or replace function public.bj_ads_report(p jsonb) returns jsonb language plpgsql stable as $$
declare d1 date := (p->>'from')::date; d2 date := (p->>'to')::date; r jsonb;
begin
  with s as (select campaign c, max(platform) platform, sum(amount) spend from public.money where category = 'ads' and dir = 'out' and day between d1 and d2 group by 1),
  v as (select campaign c, count(distinct visitor) visitors, count(distinct visitor) filter (where order_clicks > 0) clicks from public.visits where campaign <> '' and started_at >= public.bj__start(d1) and started_at < public.bj__start(d2 + 1) group by 1),
  o as (select campaign c, count(*) orders, count(*) filter (where status = 'delivered') delivered, coalesce(sum(items_total - discount + delivery_charge - cost_total - courier_cost - packaging_cost) filter (where status = 'delivered'), 0) margin
        from public.orders where status <> 'cancelled' and placed_at >= public.bj__start(d1) and placed_at < public.bj__start(d2 + 1) group by 1),
  k as (select c from s union select c from v union select c from o where c <> '')
  select jsonb_build_object(
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('campaign', k.c, 'platform', coalesce(s.platform,''), 'spend', coalesce(s.spend, 0), 'visitors', coalesce(v.visitors, 0), 'clicks', coalesce(v.clicks, 0), 'orders', coalesce(o.orders, 0), 'delivered', coalesce(o.delivered, 0), 'margin', coalesce(o.margin, 0)) order by coalesce(s.spend, 0) desc, coalesce(v.visitors, 0) desc)
        from k left join s on s.c = k.c left join v on v.c = k.c left join o on o.c = k.c and k.c <> ''), '[]'::jsonb),
    'spend', coalesce((select sum(spend) from s), 0), 'orders', coalesce((select sum(orders) from o), 0), 'margin', coalesce((select sum(margin) from o), 0),
    'days', (select jsonb_agg(jsonb_build_object('day', g::date, 'spend', coalesce((select sum(amount) from public.money where category = 'ads' and dir = 'out' and day = g::date), 0),
        'orders', (select count(*) from public.orders where status <> 'cancelled' and placed_at >= public.bj__start(g::date) and placed_at < public.bj__start(g::date + 1))) order by g) from generate_series(d1, d2, interval '1 day') g),
    'names', coalesce((select jsonb_agg(distinct campaign) from (select campaign from public.money where campaign <> '' union select campaign from public.visits where campaign <> '' union select campaign from public.orders where campaign <> '') z), '[]'::jsonb)) into r;
  return r;
end $$;


-- ------------------------------------------------------------- 11. VISITORS ---

create or replace function public.bj_visitors_report(p jsonb) returns jsonb language plpgsql stable as $$
declare d1 date := (p->>'from')::date; d2 date := (p->>'to')::date; v_len int := d2 - d1 + 1; r jsonb; v_prev jsonb;
begin
  select jsonb_build_object('visitors', count(distinct visitor), 'visits', count(*), 'pages', coalesce(sum(pages), 0), 'clickers', count(distinct visitor) filter (where order_clicks > 0)) into v_prev
    from public.visits where started_at >= public.bj__start(d1 - v_len) and started_at < public.bj__start(d1);
  with a as (select *, public.bj__day(started_at) d from public.visits where started_at >= public.bj__start(d1) and started_at < public.bj__start(d2 + 1)),
  days as (select g::date d from generate_series(d1, d2, interval '1 day') g),
  live as (select d, count(distinct visitor) visitors, count(*) visits, count(distinct visitor) filter (where order_clicks > 0) clicks from a group by d),
  old as (select * from public.daily_stats where day between d1 and d2 and not exists (select 1 from live where live.d = daily_stats.day))
  select jsonb_build_object(
    'visitors', (select count(distinct visitor) from a) + coalesce((select sum(visitors) from old), 0),
    'visits', (select count(*) from a) + coalesce((select sum(visits) from old), 0),
    'pages', (select coalesce(sum(pages), 0) from a) + coalesce((select sum(pages) from old), 0),
    'new', (select count(distinct visitor) from a where is_new) + coalesce((select sum(new_visitors) from old), 0),
    'clickers', (select count(distinct visitor) from a where order_clicks > 0) + coalesce((select sum(order_clicks) from old), 0),
    'before', v_prev, 'all_time', (select count(*) from public.visitors), 'online', (select count(distinct visitor) from public.visits where last_at > now() - interval '5 minutes'),
    'days', (select jsonb_agg(jsonb_build_object('day', days.d, 'visitors', coalesce(live.visitors, old.visitors, 0), 'clicks', coalesce(live.clicks, old.order_clicks, 0)) order by days.d) from days left join live on live.d = days.d left join old on old.day = days.d),
    'hours', case when d1 = d2 then (select jsonb_agg(jsonb_build_object('hour', h, 'visitors', (select count(distinct visitor) from a where extract(hour from started_at at time zone 'Asia/Dhaka') = h)) order by h) from generate_series(0, 23) h) end,
    'sources', coalesce((select jsonb_agg(jsonb_build_object('name', n, 'count', k) order by k desc) from (select coalesce(nullif(source,''),'Direct') n, count(distinct visitor) k from a group by 1 order by 2 desc limit 8) z), '[]'::jsonb),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('name', n, 'count', k) order by k desc) from (select case when city <> '' then city || case when country not in ('','Bangladesh') then ', ' || country else '' end when country <> '' then country else 'Unknown' end n, count(distinct visitor) k from a group by 1 order by 2 desc limit 8) z), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('name', n, 'count', k) order by k desc) from (select coalesce(nullif(device,''),'Unknown') n, count(distinct visitor) k from a group by 1 order by 2 desc limit 8) z), '[]'::jsonb),
    'browsers', coalesce((select jsonb_agg(jsonb_build_object('name', n, 'count', k) order by k desc) from (select coalesce(nullif(browser,''),'Unknown') n, count(distinct visitor) k from a group by 1 order by 2 desc limit 6) z), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name_en, 'code', x.code, 'views', z.views, 'clicks', z.clicks) order by z.views desc) from (
        select e.product_id, count(distinct a.visitor) filter (where e.kind = 'page') views, count(distinct a.visitor) filter (where e.kind = 'order') clicks from public.events e join a on a.id = e.visit_id where e.product_id is not null group by 1 order by 2 desc limit 10) z join public.products x on x.id = z.product_id), '[]'::jsonb),
    'orders', (select count(*) from public.orders where status <> 'cancelled' and placed_at >= public.bj__start(d1) and placed_at < public.bj__start(d2 + 1))) into r;
  return r;
end $$;

create or replace function public.bj_visits(p jsonb) returns jsonb language sql stable as $$
  with a as (select * from public.visits where started_at >= public.bj__start((p->>'from')::date) and started_at < public.bj__start((p->>'to')::date + 1)
      and (coalesce(p->>'q','') = '' or ip like (p->>'q') || '%' or city ilike '%' || (p->>'q') || '%' or device ilike '%' || (p->>'q') || '%' or campaign ilike '%' || (p->>'q') || '%' or source ilike '%' || (p->>'q') || '%')
      and (coalesce(p->>'only','') <> 'orders' or order_clicks > 0) and (coalesce(p->>'visitor','') = '' or visitor = p->>'visitor'))
  select jsonb_build_object('total', (select count(*) from a), 'rows', coalesce((select jsonb_agg(to_jsonb(b) order by b.started_at desc) from (select * from a order by started_at desc limit least(coalesce((p->>'limit')::int, 40), 200) offset coalesce((p->>'offset')::int, 0)) b), '[]'::jsonb))
$$;

create or replace function public.bj_visit(p jsonb) returns jsonb language sql stable as $$
  select to_jsonb(v) || jsonb_build_object(
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'kind', e.kind, 'path', e.path, 'detail', e.detail, 'product', x.name_en) order by e.id) from public.events e left join public.products x on x.id = e.product_id where e.visit_id = v.id), '[]'::jsonb),
    'visits_total', (select visits from public.visitors where id = v.visitor), 'first_seen', (select first_seen from public.visitors where id = v.visitor),
    'same_ip', (select count(distinct visitor) from public.visits x where x.ip = v.ip and x.ip <> ''))
  from public.visits v where v.id = (p->>'id')::uuid
$$;


-- ------------------------------------------------------------- 12. OVERVIEW ---

create or replace function public.bj_overview(p jsonb default '{}'::jsonb) returns jsonb language plpgsql stable as $$
declare d date := public.bj__day(now()); v_low int := coalesce((p->>'low')::int, 3); r jsonb;
begin
  select jsonb_build_object(
    'day', d,
    'today', jsonb_build_object('visitors', (select count(distinct visitor) from public.visits where started_at >= public.bj__start(d)),
      'clicks', (select count(distinct visitor) from public.visits where started_at >= public.bj__start(d) and order_clicks > 0),
      'orders', (select count(*) from public.orders where placed_at >= public.bj__start(d) and status <> 'cancelled'),
      'sales', (select coalesce(sum(items_total - discount + delivery_charge), 0) from public.orders where placed_at >= public.bj__start(d) and status <> 'cancelled')),
    'yesterday', jsonb_build_object('visitors', (select count(distinct visitor) from public.visits where started_at >= public.bj__start(d - 1) and started_at < public.bj__start(d)),
      'clicks', (select count(distinct visitor) from public.visits where started_at >= public.bj__start(d - 1) and started_at < public.bj__start(d) and order_clicks > 0),
      'orders', (select count(*) from public.orders where placed_at >= public.bj__start(d - 1) and placed_at < public.bj__start(d) and status <> 'cancelled'),
      'sales', (select coalesce(sum(items_total - discount + delivery_charge), 0) from public.orders where placed_at >= public.bj__start(d - 1) and placed_at < public.bj__start(d) and status <> 'cancelled')),
    'month', public.bj__profit(date_trunc('month', d)::date, d), 'balance', public.bj__balance(),
    'online', (select count(distinct visitor) from public.visits where last_at > now() - interval '5 minutes'),
    'days', (select jsonb_agg(jsonb_build_object('day', g::date,
        'visitors', coalesce((select count(distinct visitor) from public.visits where started_at >= public.bj__start(g::date) and started_at < public.bj__start(g::date + 1)), 0),
        'orders', (select count(*) from public.orders where placed_at >= public.bj__start(g::date) and placed_at < public.bj__start(g::date + 1) and status <> 'cancelled')) order by g) from generate_series(d - 13, d, interval '1 day') g),
    'waiting', (select jsonb_build_object('confirmed', count(*) filter (where status = 'confirmed'), 'packed', count(*) filter (where status = 'packed'), 'shipped', count(*) filter (where status = 'shipped'),
        'late', count(*) filter (where status = 'shipped' and shipped_at < now() - interval '6 days')) from public.orders),
    'low', coalesce((select jsonb_agg(jsonb_build_object('product_id', x.id, 'name', x.name_en, 'code', x.code, 'colour', v.colour, 'size', v.size, 'qty', v.qty) order by v.qty, x.name_en) from public.variants v join public.products x on x.id = v.product_id
        where v.active and x.deleted_at is null and x.status = 'live' and v.counted_at is not null and v.qty <= coalesce(x.low_stock, v_low)), '[]'::jsonb),
    'uncounted', (select count(distinct x.id) from public.variants v join public.products x on x.id = v.product_id where v.active and x.deleted_at is null and v.counted_at is null),
    'live', (select count(*) from public.products where status = 'live' and deleted_at is null), 'drafts', (select count(*) from public.products where status = 'draft' and deleted_at is null),
    'demo_items', (select count(*) from public.products where is_demo and deleted_at is null),
    'demo_records', (select count(*) from public.orders where is_demo) + (select count(*) from public.money where is_demo) + (select count(*) from public.visits where is_demo),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'no', o.no, 'name', o.name, 'status', o.status, 'total', o.items_total - o.discount + o.delivery_charge, 'placed_at', o.placed_at) order by o.placed_at desc) from (select * from public.orders order by placed_at desc limit 6) o), '[]'::jsonb),
    'size', pg_database_size(current_database())) into r;
  return r;
end $$;


-- ------------------------------------- 13. CLEAN-UP, BACKUP, RESTORE, DEMO ----

-- Runs once a day by itself: keeps day totals, deletes old raw visits (IP addresses) and old trash.
create or replace function public.bj_cleanup(p jsonb default '{}'::jsonb) returns jsonb language plpgsql as $$
declare v_keep int := greatest(7, coalesce((p->>'keep_days')::int, 90)); v_cut date := public.bj__day(now()) - v_keep; v_photos jsonb; v_visits int;
begin
  insert into public.daily_stats(day, visitors, visits, new_visitors, pages, order_clicks, sources, cities)
    select k.d, k.a, k.b, k.c, k.e, k.f,
      (select coalesce(jsonb_object_agg(n, c), '{}'::jsonb) from (select coalesce(nullif(source,''),'Direct') n, count(distinct visitor) c from public.visits where started_at >= public.bj__start(k.d) and started_at < public.bj__start(k.d + 1) group by 1) s),
      (select coalesce(jsonb_object_agg(n, c), '{}'::jsonb) from (select coalesce(nullif(city,''),'Unknown') n, count(distinct visitor) c from public.visits where started_at >= public.bj__start(k.d) and started_at < public.bj__start(k.d + 1) group by 1 order by 2 desc limit 20) s)
    from (select public.bj__day(started_at) d, count(distinct visitor) a, count(*) b, count(distinct visitor) filter (where is_new) c, coalesce(sum(pages), 0) e, count(distinct visitor) filter (where order_clicks > 0) f
          from public.visits where started_at < public.bj__start(v_cut) and not is_demo group by 1) k
    on conflict (day) do nothing;
  delete from public.visits where started_at < public.bj__start(v_cut); get diagnostics v_visits = row_count;
  delete from public.login_attempts where at < now() - interval '7 days';
  delete from public.sessions where expires_at < now();
  delete from public.activity where at < now() - interval '365 days';
  delete from public.customers where deleted_at < now() - interval '30 days';
  with x as (select f.id, f.ext, f.url from public.photos f left join public.products x on x.id = f.product_id
      where x.deleted_at < now() - interval '30 days' or (f.product_id is null and f.created_at < now() - interval '2 days' and not exists (select 1 from public.reviews r where r.photo_id = f.id)))
    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_photos from x where url = '';
  delete from public.photos where product_id is null and created_at < now() - interval '2 days' and not exists (select 1 from public.reviews r where r.photo_id = photos.id);
  delete from public.products where deleted_at < now() - interval '30 days';
  return jsonb_build_object('visits', v_visits, 'photos', v_photos);
end $$;

create or replace function public.bj_backup() returns jsonb language sql stable as $$
  select jsonb_build_object('app', 'banorer-jhuli', 'version', public.bj_version(), 'made_at', now(),
    'tables', jsonb_build_object(
      'settings', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.settings t where t.key <> 'backup_key'),
      'sections', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.sections t),
      'products', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.products t),
      'variants', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.variants t),
      'photos', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.photos t),
      'reviews', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.reviews t),
      'customers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.customers t),
      'orders', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.orders t),
      'order_items', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.order_items t),
      'stock_moves', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.stock_moves t),
      'money', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.money t),
      'daily_stats', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.daily_stats t)))
$$;

-- Used by "npm run restore". Existing rows are never overwritten.
create or replace function public.bj_restore(p jsonb) returns jsonb language plpgsql as $$
declare v_t text := p->>'table'; v_n int;
begin
  if v_t not in ('settings','sections','products','variants','photos','reviews','customers','orders','order_items','stock_moves','money','daily_stats') then raise exception 'BAD_TABLE'; end if;
  execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1) on conflict do nothing', v_t, v_t) using p->'rows';
  get diagnostics v_n = row_count;
  if v_t = 'orders' then perform setval('public.order_no_seq', greatest((select coalesce(max(no), 1000) from public.orders), 1000)); end if;
  return jsonb_build_object('added', v_n);
end $$;

create or replace function public.bj_demo_visits(p jsonb) returns jsonb language plpgsql as $$
declare v_n int;
begin
  insert into public.visitors(id, first_seen, last_seen, visits, is_demo) select distinct on (visitor) visitor, started_at, started_at, 1, true
    from jsonb_populate_recordset(null::public.visits, p->'visits') order by visitor, started_at on conflict do nothing;
  insert into public.visits(id, visitor, started_at, last_at, ip, country, region, city, device, device_type, os, browser, lang, screen, net, source, medium, campaign, referrer, landing, pages, order_clicks, is_new, is_demo)
    select id, visitor, started_at, last_at, ip, country, region, city, device, device_type, os, browser, lang, screen, net, source, medium, campaign, referrer, landing, pages, order_clicks, is_new, true from jsonb_populate_recordset(null::public.visits, p->'visits');
  get diagnostics v_n = row_count;
  insert into public.events(visit_id, at, kind, path, product_id, detail) select visit_id, at, kind, path, product_id, coalesce(detail, '') from jsonb_to_recordset(p->'events') as e(visit_id uuid, at timestamptz, kind text, path text, product_id uuid, detail text);
  return jsonb_build_object('visits', v_n);
end $$;

-- Removes demo items, demo orders, demo customers, demo money and demo visits. Your own entries stay.
create or replace function public.bj_demo_clear(p jsonb default '{}'::jsonb) returns jsonb language plpgsql as $$
begin
  delete from public.visits where is_demo; delete from public.visitors where is_demo;
  -- put what the demo orders took back on the shelf
  update public.variants v set qty = v.qty + t.q from (select i.variant_id, sum(i.qty) q from public.order_items i join public.orders o on o.id = i.order_id where o.is_demo and o.stock_out and i.variant_id is not null group by 1) t where t.variant_id = v.id;
  delete from public.stock_moves m using public.orders o where o.id = m.order_id and o.is_demo;
  delete from public.orders where is_demo; delete from public.money where is_demo;
  delete from public.customers c where c.is_demo and not exists (select 1 from public.orders o where o.customer_id = c.id);
  if coalesce(p->>'only','') <> 'records' then
    delete from public.products where is_demo;
    delete from public.sections s where s.is_demo and not exists (select 1 from public.products x where x.section_id = s.id) and coalesce(p->>'sections','') = 'true';
    update public.sections set is_demo = false where is_demo;
  end if;
  return jsonb_build_object('ok', true);
end $$;


-- ------------------------------------------------------------- 14. SECURITY ---
-- Nobody can read or change anything with the public key. Only your server, with the secret key, can.

do $$
declare t record; f record; r text; v_roles text[] := array(select rolname::text from pg_roles where rolname in ('anon','authenticated')); v_server boolean := exists (select 1 from pg_roles where rolname = 'service_role');
begin
  for t in select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','v')
      and c.relname in ('settings','sections','products','variants','photos','reviews','customers','orders','order_items','stock_moves','money','visitors','visits','events','daily_stats','admin_users','sessions','login_attempts','activity','bj_customer_totals') loop
    if t.relkind = 'r' then execute format('alter table public.%I enable row level security', t.relname); end if;
    execute format('revoke all on public.%I from public', t.relname);
    foreach r in array v_roles loop execute format('revoke all on public.%I from %I', t.relname, r); end loop;
    if v_server then execute format('grant select, insert, update, delete on public.%I to service_role', t.relname); end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'bj\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    foreach r in array v_roles loop execute format('revoke all on function %s from %I', f.sig, r); end loop;
    if v_server then execute format('grant execute on function %s to service_role', f.sig); end if;
    execute format('alter function %s set search_path = pg_catalog, public, pg_temp', f.sig);
  end loop;
  if v_server then
    grant usage on schema public to service_role;
    grant usage, select, update on all sequences in schema public to service_role;
  end if;
  foreach r in array v_roles loop execute format('revoke all on sequence public.order_no_seq from %I', r); end loop;
end $$;

notify pgrst, 'reload schema';

select 'Banorer Jhuli database is ready' as result;
