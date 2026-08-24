-- Na Régua: esquema completo (estado atual do projeto).
-- Postgres 17 + Supabase (auth, RLS, realtime).

create extension if not exists btree_gist with schema extensions;

create type booking_status as enum ('pendente','confirmado','concluido','cancelado','faltou');
create type waitlist_status as enum ('aguardando','avisado','encaixado','expirado');

/* ------------------------------- tabelas ------------------------------- */

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  tagline text,
  about text,
  phone text,
  whatsapp text,
  instagram text,
  address text,
  city text,
  timezone text not null default 'America/Sao_Paulo',
  accent text not null default '#E8B65A',
  slot_step_min int not null default 15 check (slot_step_min in (5,10,15,20,30)),
  min_notice_min int not null default 60,
  max_advance_days int not null default 45,
  auto_confirm boolean not null default false,
  cancel_window_min int not null default 120,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index shops_owner_idx on public.shops(owner_id);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  nickname text,
  headline text,
  photo_url text,
  color text not null default '#E8B65A',
  commission_pct numeric(5,2) not null default 50 check (commission_pct between 0 and 100),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index professionals_shop_idx on public.professionals(shop_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  description text,
  price_cents int not null check (price_cents >= 0),
  duration_min int not null check (duration_min between 5 and 480),
  buffer_min int not null default 0 check (buffer_min >= 0 and buffer_min <= 120),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index services_shop_idx on public.services(shop_id);

-- quem faz o quê: o cliente só vê o barbeiro nos serviços marcados aqui
create table public.professional_services (
  professional_id uuid not null references public.professionals(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  primary key (professional_id, service_id)
);

-- expediente em minutos desde a meia-noite; dois blocos no mesmo dia = almoço no meio
create table public.work_shifts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  starts_min int not null check (starts_min between 0 and 1440),
  ends_min int not null check (ends_min between 0 and 1440),
  check (ends_min > starts_min)
);
create index work_shifts_pro_idx on public.work_shifts(professional_id, weekday);

-- bloqueio pontual: férias, curso, feriado (professional_id nulo = a loja toda)
create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  professional_id uuid references public.professionals(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index time_off_shop_idx on public.time_off(shop_id, starts_at);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  phone text not null,
  notes text,
  tags text[] not null default '{}',
  visits int not null default 0,
  no_shows int not null default 0,
  spent_cents int not null default 0,
  last_visit_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, phone)
);
create index clients_shop_idx on public.clients(shop_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  client_id uuid not null references public.clients(id) on delete cascade,
  code text not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price_cents int not null,
  status booking_status not null default 'pendente',
  notes text,
  source text not null default 'online',
  canceled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- a trava contra horário duplicado é regra de dados, não validação de tela
  constraint bookings_no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('pendente','confirmado','concluido'))
);
create index bookings_shop_day_idx on public.bookings(shop_id, starts_at);
create index bookings_client_idx on public.bookings(client_id);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  professional_id uuid references public.professionals(id) on delete set null,
  window_from date not null,
  window_to date not null,
  note text,
  status waitlist_status not null default 'aguardando',
  created_at timestamptz not null default now()
);
create index waitlist_shop_idx on public.waitlist(shop_id, status);

/* --------------------------------- RLS --------------------------------- */

alter table public.shops enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.professional_services enable row level security;
alter table public.work_shifts enable row level security;
alter table public.time_off enable row level security;
alter table public.clients enable row level security;
alter table public.bookings enable row level security;
alter table public.waitlist enable row level security;

-- INVOKER de propósito: as políticas avaliam esta função com os privilégios de
-- quem consulta, e assim ela respeita a própria política de shops sem recursão.
create or replace function public.owns_shop(p_shop uuid)
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from public.shops s
    where s.id = p_shop and s.owner_id = (select auth.uid())
  );
$$;
revoke execute on function public.owns_shop(uuid) from public, anon;
grant execute on function public.owns_shop(uuid) to authenticated;

create policy shops_owner_all on public.shops
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy professionals_owner_all on public.professionals
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy services_owner_all on public.services
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy work_shifts_owner_all on public.work_shifts
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy time_off_owner_all on public.time_off
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy clients_owner_all on public.clients
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy bookings_owner_all on public.bookings
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy waitlist_owner_all on public.waitlist
  for all to authenticated using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));

create policy prof_services_owner_all on public.professional_services
  for all to authenticated
  using (exists (select 1 from public.professionals p where p.id = professional_id and public.owns_shop(p.shop_id)))
  with check (exists (select 1 from public.professionals p where p.id = professional_id and public.owns_shop(p.shop_id)));

/* ----------------------------- utilitários ----------------------------- */

create or replace function public.digits(p text)
returns text language sql immutable set search_path = public as $$
  select regexp_replace(coalesce(p,''), '\D', '', 'g');
$$;

create or replace function public.new_code()
returns text language sql volatile set search_path = public as $$
  select 'NR' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
$$;

create or replace function public.tg_touch_updated()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

create trigger bookings_touch before update on public.bookings
for each row execute function public.tg_touch_updated();

-- visitas, gasto e faltas do cliente saem do próprio ciclo do agendamento
create or replace function public.tg_client_stats()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'concluido' then
      update public.clients set visits = visits + 1,
             spent_cents = spent_cents + new.price_cents,
             last_visit_at = greatest(coalesce(last_visit_at, new.starts_at), new.starts_at)
       where id = new.client_id;
    elsif old.status = 'concluido' then
      update public.clients set visits = greatest(visits - 1, 0),
             spent_cents = greatest(spent_cents - new.price_cents, 0)
       where id = new.client_id;
    end if;
    if new.status = 'faltou' then
      update public.clients set no_shows = no_shows + 1 where id = new.client_id;
    elsif old.status = 'faltou' then
      update public.clients set no_shows = greatest(no_shows - 1, 0) where id = new.client_id;
    end if;
  end if;
  return null;
end $$;

create trigger bookings_client_stats after update on public.bookings
for each row execute function public.tg_client_stats();

/* --------------------- o motor de disponibilidade --------------------- */

create or replace function public.slots_range(
  p_shop_id uuid, p_service_id uuid, p_professional_id uuid,
  p_from date, p_to date, p_ignore_notice boolean default false
) returns table (slot_at timestamptz, pro_id uuid)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_shop public.shops%rowtype;
  v_service public.services%rowtype;
  v_dur int;
begin
  select * into v_shop from public.shops where id = p_shop_id;
  if not found then return; end if;
  select * into v_service from public.services
    where id = p_service_id and shop_id = v_shop.id and active;
  if not found then return; end if;
  v_dur := v_service.duration_min + v_service.buffer_min;

  return query
  with days as (
    select d::date as day
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
  ),
  pros as (
    select p.id from public.professionals p
    join public.professional_services ps
      on ps.professional_id = p.id and ps.service_id = v_service.id
    where p.shop_id = v_shop.id and p.active
      and (p_professional_id is null or p.id = p_professional_id)
  ),
  candidates as (
    select distinct
      w.professional_id as pro,
      ((days.day + make_interval(mins => g.m)) at time zone v_shop.timezone) as s_at,
      ((days.day + make_interval(mins => g.m + v_dur)) at time zone v_shop.timezone) as e_at
    from days
    join public.work_shifts w
      on w.shop_id = v_shop.id and w.weekday = extract(dow from days.day)::int
    join pros on pros.id = w.professional_id
    cross join lateral generate_series(w.starts_min, w.ends_min - v_dur, v_shop.slot_step_min) as g(m)
  )
  select c.s_at, c.pro
  from candidates c
  where (p_ignore_notice or c.s_at >= now() + make_interval(mins => v_shop.min_notice_min))
    and c.s_at <= now() + make_interval(days => v_shop.max_advance_days)
    and not exists (
      select 1 from public.bookings b
      where b.professional_id = c.pro
        and b.status in ('pendente','confirmado','concluido')
        and tstzrange(b.starts_at, b.ends_at) && tstzrange(c.s_at, c.e_at)
    )
    and not exists (
      select 1 from public.time_off t
      where t.shop_id = v_shop.id
        and (t.professional_id is null or t.professional_id = c.pro)
        and tstzrange(t.starts_at, t.ends_at) && tstzrange(c.s_at, c.e_at)
    )
  order by c.s_at, c.pro;
end;
$$;

create or replace function public.public_shop(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'shop', json_build_object(
      'id', s.id, 'name', s.name, 'slug', s.slug, 'tagline', s.tagline, 'about', s.about,
      'phone', s.phone, 'whatsapp', s.whatsapp, 'instagram', s.instagram,
      'address', s.address, 'city', s.city, 'timezone', s.timezone, 'accent', s.accent,
      'cancel_window_min', s.cancel_window_min, 'max_advance_days', s.max_advance_days,
      'auto_confirm', s.auto_confirm
    ),
    'services', coalesce((
      select json_agg(json_build_object(
        'id', sv.id, 'name', sv.name, 'description', sv.description,
        'price_cents', sv.price_cents, 'duration_min', sv.duration_min
      ) order by sv.sort_order, sv.name)
      from public.services sv where sv.shop_id = s.id and sv.active
    ), '[]'::json),
    'professionals', coalesce((
      select json_agg(json_build_object(
        'id', p.id, 'name', p.name, 'nickname', p.nickname, 'headline', p.headline,
        'photo_url', p.photo_url, 'color', p.color,
        'service_ids', coalesce((
          select json_agg(ps.service_id) from public.professional_services ps
          where ps.professional_id = p.id), '[]'::json)
      ) order by p.sort_order, p.name)
      from public.professionals p where p.shop_id = s.id and p.active
    ), '[]'::json),
    'hours', coalesce((
      select json_agg(h order by h.weekday) from (
        select w.weekday, min(w.starts_min) as opens_min, max(w.ends_min) as closes_min
        from public.work_shifts w
        join public.professionals p on p.id = w.professional_id and p.active
        where w.shop_id = s.id group by w.weekday
      ) h
    ), '[]'::json)
  )
  from public.shops s where s.slug = p_slug and s.published;
$$;

create or replace function public.available_days(
  p_slug text, p_service_id uuid, p_professional_id uuid, p_from date, p_to date
) returns table (day date, free int)
language plpgsql stable security definer set search_path = public as $$
declare v_shop_id uuid; v_tz text;
begin
  select id, timezone into v_shop_id, v_tz from public.shops where slug = p_slug and published;
  if v_shop_id is null then return; end if;
  return query
  select (r.slot_at at time zone v_tz)::date, count(distinct r.slot_at)::int
  from public.slots_range(v_shop_id, p_service_id, p_professional_id, p_from, p_to) r
  group by 1 order by 1;
end $$;

create or replace function public.available_slots(
  p_slug text, p_service_id uuid, p_professional_id uuid, p_day date
) returns table (slot_at timestamptz, pro_ids uuid[])
language plpgsql stable security definer set search_path = public as $$
declare v_shop_id uuid;
begin
  select id into v_shop_id from public.shops where slug = p_slug and published;
  if v_shop_id is null then return; end if;
  return query
  select r.slot_at, array_agg(r.pro_id order by r.pro_id)
  from public.slots_range(v_shop_id, p_service_id, p_professional_id, p_day, p_day) r
  group by r.slot_at order by r.slot_at;
end $$;

/* --------------------------- agendamento ---------------------------- */

create or replace function public.booking_json(p_id uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'code', b.code, 'status', b.status, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
    'price_cents', b.price_cents, 'notes', b.notes,
    'service', json_build_object('id', sv.id, 'name', sv.name, 'duration_min', sv.duration_min),
    'professional', json_build_object('id', p.id, 'name', p.name, 'nickname', p.nickname,
                                      'photo_url', p.photo_url, 'color', p.color),
    'client', json_build_object('name', c.name, 'phone', c.phone),
    'shop', json_build_object('name', s.name, 'slug', s.slug, 'address', s.address,
                              'whatsapp', s.whatsapp, 'timezone', s.timezone,
                              'cancel_window_min', s.cancel_window_min, 'accent', s.accent)
  )
  from public.bookings b
  join public.services sv on sv.id = b.service_id
  join public.professionals p on p.id = b.professional_id
  join public.clients c on c.id = b.client_id
  join public.shops s on s.id = b.shop_id
  where b.id = p_id;
$$;

create or replace function public.create_booking(
  p_slug text, p_service_id uuid, p_professional_id uuid, p_starts_at timestamptz,
  p_client_name text, p_client_phone text, p_notes text default null
) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  v_shop public.shops%rowtype; v_service public.services%rowtype;
  v_day date; v_pro uuid; v_ends timestamptz; v_client uuid;
  v_phone text; v_name text; v_code text; v_id uuid; v_try int := 0;
begin
  select * into v_shop from public.shops where slug = p_slug and published;
  if not found then raise exception 'Barbearia não encontrada.' using errcode = 'P0002'; end if;
  select * into v_service from public.services
    where id = p_service_id and shop_id = v_shop.id and active;
  if not found then raise exception 'Serviço indisponível.' using errcode = 'P0002'; end if;

  v_phone := public.digits(p_client_phone);
  v_name := btrim(coalesce(p_client_name, ''));
  if length(v_phone) < 10 or length(v_phone) > 13 then
    raise exception 'Informe um WhatsApp válido com DDD.' using errcode = '22023';
  end if;
  if length(v_name) < 2 then
    raise exception 'Informe seu nome.' using errcode = '22023';
  end if;

  v_day := (p_starts_at at time zone v_shop.timezone)::date;
  v_ends := p_starts_at + make_interval(mins => v_service.duration_min + v_service.buffer_min);

  -- "tanto faz": cai no barbeiro com menos atendimentos no dia
  select r.pro_id into v_pro
  from public.slots_range(v_shop.id, p_service_id, p_professional_id, v_day, v_day) r
  where r.slot_at = p_starts_at
  order by (
    select count(*) from public.bookings b
    where b.professional_id = r.pro_id
      and b.status in ('pendente','confirmado','concluido')
      and (b.starts_at at time zone v_shop.timezone)::date = v_day
  ) asc, r.pro_id
  limit 1;

  if v_pro is null then
    raise exception 'Esse horário acabou de ser ocupado. Escolha outro.' using errcode = '23P01';
  end if;

  insert into public.clients (shop_id, name, phone)
  values (v_shop.id, v_name, v_phone)
  on conflict (shop_id, phone) do update set name = excluded.name
  returning id into v_client;

  loop
    v_try := v_try + 1;
    v_code := public.new_code();
    begin
      insert into public.bookings (shop_id, professional_id, service_id, client_id, code,
        starts_at, ends_at, price_cents, status, notes, source)
      values (v_shop.id, v_pro, v_service.id, v_client, v_code, p_starts_at, v_ends,
        v_service.price_cents,
        case when v_shop.auto_confirm then 'confirmado'::booking_status else 'pendente'::booking_status end,
        nullif(btrim(coalesce(p_notes, '')), ''), 'online')
      returning id into v_id;
      exit;
    exception
      when unique_violation then if v_try >= 5 then raise; end if;
      when exclusion_violation then
        raise exception 'Esse horário acabou de ser ocupado. Escolha outro.' using errcode = '23P01';
    end;
  end loop;

  return public.booking_json(v_id);
end $$;

create or replace function public.booking_by_code(p_code text, p_phone text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  select b.id into v_id from public.bookings b
  join public.clients c on c.id = b.client_id
  where upper(btrim(p_code)) = upper(b.code) and c.phone = public.digits(p_phone);
  if v_id is null then
    raise exception 'Não encontramos esse agendamento. Confira o código e o WhatsApp.' using errcode = 'P0002';
  end if;
  return public.booking_json(v_id);
end $$;

create or replace function public.cancel_booking_public(p_code text, p_phone text, p_reason text default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare v_b public.bookings%rowtype; v_window int;
begin
  select b.* into v_b from public.bookings b
  join public.clients c on c.id = b.client_id
  where upper(b.code) = upper(btrim(p_code)) and c.phone = public.digits(p_phone);
  if not found then raise exception 'Agendamento não encontrado.' using errcode = 'P0002'; end if;
  if v_b.status in ('cancelado','concluido','faltou') then
    raise exception 'Esse agendamento não pode mais ser cancelado.' using errcode = '22023';
  end if;
  select cancel_window_min into v_window from public.shops where id = v_b.shop_id;
  if now() > v_b.starts_at - make_interval(mins => v_window) then
    raise exception 'O prazo para cancelar online já passou. Fale com a barbearia pelo WhatsApp.' using errcode = '22023';
  end if;
  update public.bookings
     set status = 'cancelado', canceled_reason = nullif(btrim(coalesce(p_reason,'')), '')
   where id = v_b.id;
  return public.booking_json(v_b.id);
end $$;

create or replace function public.reschedule_booking_public(p_code text, p_phone text, p_starts_at timestamptz)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_b public.bookings%rowtype; v_shop public.shops%rowtype;
  v_service public.services%rowtype; v_day date; v_pro uuid; v_ends timestamptz;
begin
  select b.* into v_b from public.bookings b
  join public.clients c on c.id = b.client_id
  where upper(b.code) = upper(btrim(p_code)) and c.phone = public.digits(p_phone);
  if not found then raise exception 'Agendamento não encontrado.' using errcode = 'P0002'; end if;
  if v_b.status in ('cancelado','concluido','faltou') then
    raise exception 'Esse agendamento não pode mais ser remarcado.' using errcode = '22023';
  end if;

  select * into v_shop from public.shops where id = v_b.shop_id;
  if now() > v_b.starts_at - make_interval(mins => v_shop.cancel_window_min) then
    raise exception 'O prazo para remarcar online já passou. Fale com a barbearia pelo WhatsApp.' using errcode = '22023';
  end if;

  select * into v_service from public.services where id = v_b.service_id;
  v_day := (p_starts_at at time zone v_shop.timezone)::date;
  v_ends := p_starts_at + make_interval(mins => v_service.duration_min + v_service.buffer_min);

  -- libera o horário antigo antes de procurar o novo, senão ele bloqueia a si mesmo
  update public.bookings set status = 'cancelado', canceled_reason = 'remarcado' where id = v_b.id;

  select r.pro_id into v_pro
  from public.slots_range(v_shop.id, v_b.service_id, v_b.professional_id, v_day, v_day) r
  where r.slot_at = p_starts_at limit 1;

  if v_pro is null then
    select r.pro_id into v_pro
    from public.slots_range(v_shop.id, v_b.service_id, null, v_day, v_day) r
    where r.slot_at = p_starts_at limit 1;
  end if;

  if v_pro is null then
    update public.bookings set status = v_b.status, canceled_reason = null where id = v_b.id;
    raise exception 'Esse horário não está mais disponível.' using errcode = '23P01';
  end if;

  update public.bookings
     set starts_at = p_starts_at, ends_at = v_ends, professional_id = v_pro,
         status = v_b.status, canceled_reason = null
   where id = v_b.id;
  return public.booking_json(v_b.id);
end $$;

/* ------------------------------ painel ------------------------------ */

-- buracos da agenda: janelas livres dentro do expediente de cada barbeiro
create or replace function public.day_gaps(p_shop_id uuid, p_day date, p_min_minutes int default 20)
returns table (pro_id uuid, gap_start timestamptz, gap_end timestamptz, minutes int)
language plpgsql stable security definer set search_path = public as $$
declare v_tz text;
begin
  if not public.owns_shop(p_shop_id) then return; end if;
  select timezone into v_tz from public.shops where id = p_shop_id;

  return query
  with shifts as (
    select w.professional_id as pro,
           ((p_day + make_interval(mins => w.starts_min)) at time zone v_tz) as s0,
           ((p_day + make_interval(mins => w.ends_min)) at time zone v_tz) as s1
    from public.work_shifts w
    join public.professionals p on p.id = w.professional_id and p.active
    where w.shop_id = p_shop_id and w.weekday = extract(dow from p_day)::int
  ),
  busy as (
    select b.professional_id as pro, b.starts_at, b.ends_at
    from public.bookings b
    where b.shop_id = p_shop_id and b.status in ('pendente','confirmado','concluido')
  ),
  events as (
    select sh.pro, sh.s0, sh.s1, b.starts_at as bs, b.ends_at as be
    from shifts sh
    join busy b on b.pro = sh.pro and tstzrange(b.starts_at, b.ends_at) && tstzrange(sh.s0, sh.s1)
    union all
    select sh.pro, sh.s0, sh.s1, sh.s1, sh.s1 from shifts sh  -- sentinela: rabo do turno
  ),
  calc as (
    select e.pro, e.s0, e.s1, e.bs,
      coalesce(max(e.be) over (partition by e.pro, e.s0 order by e.bs
               rows between unbounded preceding and 1 preceding), e.s0) as prev_end
    from events e
  )
  select c.pro, greatest(c.prev_end, c.s0), least(c.bs, c.s1),
         (extract(epoch from (least(c.bs, c.s1) - greatest(c.prev_end, c.s0))) / 60)::int
  from calc c
  where least(c.bs, c.s1) - greatest(c.prev_end, c.s0) >= make_interval(mins => p_min_minutes)
  order by 2, 1;
end $$;

create or replace function public.shop_stats(p_shop_id uuid, p_from date, p_to date)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_tz text; v_res json;
begin
  if not public.owns_shop(p_shop_id) then return null; end if;
  select timezone into v_tz from public.shops where id = p_shop_id;

  with b as (
    select bk.*, (bk.starts_at at time zone v_tz)::date as day
    from public.bookings bk
    where bk.shop_id = p_shop_id
      and (bk.starts_at at time zone v_tz)::date between p_from and p_to
  ),
  capacity as (
    select w.professional_id as pro, sum(w.ends_min - w.starts_min)::int as mins
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
    join public.work_shifts w on w.shop_id = p_shop_id and w.weekday = extract(dow from d)::int
    join public.professionals p on p.id = w.professional_id and p.active
    group by w.professional_id
  ),
  booked as (
    select b.professional_id as pro,
           sum(extract(epoch from (b.ends_at - b.starts_at)) / 60)::int as mins
    from b where b.status in ('pendente','confirmado','concluido')
    group by b.professional_id
  )
  select json_build_object(
    'revenue_cents', coalesce((select sum(price_cents) from b where status = 'concluido'), 0),
    'expected_cents', coalesce((select sum(price_cents) from b where status in ('pendente','confirmado')), 0),
    'lost_cents', coalesce((select sum(price_cents) from b where status in ('cancelado','faltou')), 0),
    'done', (select count(*) from b where status = 'concluido'),
    'pending', (select count(*) from b where status = 'pendente'),
    'confirmed', (select count(*) from b where status = 'confirmado'),
    'canceled', (select count(*) from b where status = 'cancelado'),
    'no_show', (select count(*) from b where status = 'faltou'),
    'ticket_cents', coalesce((select avg(price_cents) from b where status = 'concluido'), 0)::int,
    'capacity_min', coalesce((select sum(mins) from capacity), 0),
    'booked_min', coalesce((select sum(mins) from booked), 0),
    'new_clients', (select count(*) from public.clients c
                    where c.shop_id = p_shop_id
                      and (c.created_at at time zone v_tz)::date between p_from and p_to),
    'by_pro', coalesce((
      select json_agg(x order by x.revenue_cents desc) from (
        select p.id, p.name, p.nickname, p.color, p.commission_pct,
               coalesce(sum(b.price_cents) filter (where b.status = 'concluido'), 0)::int as revenue_cents,
               (coalesce(sum(b.price_cents) filter (where b.status = 'concluido'), 0) * p.commission_pct / 100)::int as commission_cents,
               count(b.id) filter (where b.status = 'concluido')::int as done,
               count(b.id) filter (where b.status = 'faltou')::int as no_show,
               coalesce((select mins from capacity where pro = p.id), 0) as capacity_min,
               coalesce((select mins from booked where pro = p.id), 0) as booked_min
        from public.professionals p
        left join b on b.professional_id = p.id
        where p.shop_id = p_shop_id and p.active
        group by p.id, p.name, p.nickname, p.color, p.commission_pct
      ) x), '[]'::json),
    'by_service', coalesce((
      select json_agg(y order by y.revenue_cents desc) from (
        select sv.id, sv.name,
               coalesce(sum(b.price_cents) filter (where b.status = 'concluido'), 0)::int as revenue_cents,
               count(b.id) filter (where b.status = 'concluido')::int as done
        from public.services sv
        left join b on b.service_id = sv.id
        where sv.shop_id = p_shop_id and sv.active
        group by sv.id, sv.name
      ) y), '[]'::json),
    'by_day', coalesce((
      select json_agg(z order by z.day) from (
        select b.day,
               coalesce(sum(b.price_cents) filter (where b.status = 'concluido'), 0)::int as revenue_cents,
               coalesce(sum(b.price_cents) filter (where b.status in ('pendente','confirmado')), 0)::int as expected_cents,
               count(*)::int as total
        from b group by b.day
      ) z), '[]'::json)
  ) into v_res;
  return v_res;
end $$;

-- encaixe de balcão: ignora antecedência mínima, mas não a trava de sobreposição
create or replace function public.staff_book(
  p_shop_id uuid, p_professional_id uuid, p_service_id uuid, p_starts_at timestamptz,
  p_client_name text, p_client_phone text, p_notes text default null
) returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_service public.services%rowtype; v_client uuid; v_phone text;
  v_code text; v_id uuid; v_try int := 0; v_ends timestamptz;
begin
  if not public.owns_shop(p_shop_id) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select * into v_service from public.services where id = p_service_id and shop_id = p_shop_id;
  if not found then raise exception 'Serviço inválido.' using errcode = 'P0002'; end if;

  v_phone := public.digits(p_client_phone);
  if v_phone = '' then v_phone := 'S' || substr(md5(random()::text), 1, 9); end if;
  v_ends := p_starts_at + make_interval(mins => v_service.duration_min + v_service.buffer_min);

  insert into public.clients (shop_id, name, phone)
  values (p_shop_id, btrim(p_client_name), v_phone)
  on conflict (shop_id, phone) do update set name = excluded.name
  returning id into v_client;

  loop
    v_try := v_try + 1;
    v_code := public.new_code();
    begin
      insert into public.bookings (shop_id, professional_id, service_id, client_id, code,
        starts_at, ends_at, price_cents, status, notes, source)
      values (p_shop_id, p_professional_id, p_service_id, v_client, v_code, p_starts_at, v_ends,
        v_service.price_cents, 'confirmado', nullif(btrim(coalesce(p_notes, '')), ''), 'balcao')
      returning id into v_id;
      exit;
    exception
      when unique_violation then if v_try >= 5 then raise; end if;
      when exclusion_violation then
        raise exception 'Esse profissional já tem atendimento nesse horário.' using errcode = '23P01';
    end;
  end loop;
  return public.booking_json(v_id);
end $$;

-- arrastar e soltar na agenda
create or replace function public.staff_move(
  p_booking_id uuid, p_starts_at timestamptz, p_professional_id uuid default null
) returns json language plpgsql volatile security definer set search_path = public as $$
declare v_b public.bookings%rowtype; v_dur interval; v_pro uuid;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if not found then raise exception 'Agendamento não encontrado.' using errcode = 'P0002'; end if;
  if not public.owns_shop(v_b.shop_id) then raise exception 'Sem permissão.' using errcode = '42501'; end if;

  v_dur := v_b.ends_at - v_b.starts_at;
  v_pro := coalesce(p_professional_id, v_b.professional_id);
  begin
    update public.bookings
       set starts_at = p_starts_at, ends_at = p_starts_at + v_dur, professional_id = v_pro
     where id = p_booking_id;
  exception when exclusion_violation then
    raise exception 'Conflito: já existe atendimento nesse horário.' using errcode = '23P01';
  end;
  return public.booking_json(p_booking_id);
end $$;

/* ------------------------------ grants ------------------------------ */
-- internas: fora da API
revoke execute on function public.slots_range(uuid, uuid, uuid, date, date, boolean) from public, anon, authenticated;
revoke execute on function public.booking_json(uuid) from public, anon, authenticated;
revoke execute on function public.new_code() from public, anon, authenticated;
revoke execute on function public.digits(text) from public, anon, authenticated;
revoke execute on function public.tg_client_stats() from public, anon, authenticated;
revoke execute on function public.tg_touch_updated() from public, anon, authenticated;

-- painel: só dono autenticado
revoke execute on function public.day_gaps(uuid, date, int) from public, anon;
revoke execute on function public.shop_stats(uuid, date, date) from public, anon;
revoke execute on function public.staff_book(uuid, uuid, uuid, timestamptz, text, text, text) from public, anon;
revoke execute on function public.staff_move(uuid, timestamptz, uuid) from public, anon;
grant execute on function public.day_gaps(uuid, date, int) to authenticated;
grant execute on function public.shop_stats(uuid, date, date) to authenticated;
grant execute on function public.staff_book(uuid, uuid, uuid, timestamptz, text, text, text) to authenticated;
grant execute on function public.staff_move(uuid, timestamptz, uuid) to authenticated;

-- API pública de agendamento: aberta de propósito, com contrato estreito
revoke execute on function public.public_shop(text) from public;
revoke execute on function public.available_days(text, uuid, uuid, date, date) from public;
revoke execute on function public.available_slots(text, uuid, uuid, date) from public;
revoke execute on function public.create_booking(text, uuid, uuid, timestamptz, text, text, text) from public;
revoke execute on function public.booking_by_code(text, text) from public;
revoke execute on function public.cancel_booking_public(text, text, text) from public;
revoke execute on function public.reschedule_booking_public(text, text, timestamptz) from public;
grant execute on function public.public_shop(text) to anon, authenticated;
grant execute on function public.available_days(text, uuid, uuid, date, date) to anon, authenticated;
grant execute on function public.available_slots(text, uuid, uuid, date) to anon, authenticated;
grant execute on function public.create_booking(text, uuid, uuid, timestamptz, text, text, text) to anon, authenticated;
grant execute on function public.booking_by_code(text, text) to anon, authenticated;
grant execute on function public.cancel_booking_public(text, text, text) to anon, authenticated;
grant execute on function public.reschedule_booking_public(text, text, timestamptz) to anon, authenticated;

/* ----------------------------- realtime ----------------------------- */
alter publication supabase_realtime add table public.bookings;
alter table public.bookings replica identity full;
