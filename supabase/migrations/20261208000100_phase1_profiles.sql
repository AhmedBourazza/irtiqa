-- Irtiqa — Phase 1 : profils, consentements, réglages, suppression de compte, sync_push.
-- Architecture §4.1 : C1 = compte + âge ≥ seuil ; C2 = C1 + consentement sync_religious ; C3 = serveur uniquement.
-- RLS activée sur 100 % des tables (Spec §6) ; chaque table a au moins une politique (test CI).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- C1 — aucun nom ni email (l'email reste dans auth.users)
create table public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  locale       text not null check (locale in ('ar', 'fr', 'en')),
  birth_year   smallint not null check (birth_year between 1900 and 2100),
  gender       text check (gender in ('brother', 'sister')),
  country_code char(2),
  tone         text not null default 'neutral',
  account_mode text not null default 'ACCOUNT' check (account_mode in ('LOCAL', 'LOCAL_ONLY_MINOR', 'ACCOUNT')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- C2 — le motif d'une pause n'est jamais stocké
create table public.practice_profiles (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  level              text not null check (level in ('beginner', 'intermediate', 'advanced')),
  step               smallint not null default 1,
  soft_start_prayers smallint[] not null default '{}',
  active_mode        text not null default 'none' check (active_mode in ('none', 'travel', 'pause', 'exams')),
  mode_until         date,
  questionnaire      jsonb,
  level_history      jsonb not null default '[]'::jsonb,
  updated_at         timestamptz not null default now()
);

-- L + C3 — preuve du consentement explicite (art. 7 et 9 RGPD), en ajout seul : une révocation = une nouvelle ligne
create table public.consents (
  id             uuid primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  kind           text not null check (kind in ('sync_religious', 'ai_personalization', 'analytics')),
  policy_version text not null,
  granted_at     timestamptz,
  revoked_at     timestamptz,
  updated_at     timestamptz not null default now(),
  check (granted_at is not null or revoked_at is not null)
);
create index consents_user_kind_idx on public.consents (user_id, kind, updated_at desc);

-- C1 — ⚠️ I-14 (table ajoutée par l'Architecture)
create table public.app_settings (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  theme              text not null default 'auto' check (theme in ('light', 'dark', 'auto')),
  text_scale         numeric(3, 2) not null default 1.00 check (text_scale between 0.80 and 2.00),
  hijri_offset       smallint not null default 0 check (hijri_offset between -2 and 2),
  notification_prefs jsonb not null default '{}'::jsonb,
  updated_at         timestamptz not null default now()
);

-- C1 — coordonnées arrondies (~1 km)
create table public.prayer_settings (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  city_geoname_id     integer,
  lat_rounded         numeric(6, 2),
  lon_rounded         numeric(6, 2),
  method              text not null default 'MuslimWorldLeague',
  asr_madhab          text not null default 'shafi' check (asr_madhab in ('shafi', 'hanafi')),
  custom_angles       jsonb,
  reminder_offset_min smallint not null default 10 check (reminder_offset_min in (5, 10, 15, 30)),
  updated_at          timestamptz not null default now()
);

-- C3 — preuve d'effacement sans conserver l'identifiant en clair
create table public.deletion_jobs (
  id           bigint generated always as identity primary key,
  user_id_hash text not null,
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);

create index profiles_updated_idx on public.profiles (user_id, updated_at);
create index practice_profiles_updated_idx on public.practice_profiles (user_id, updated_at);
create index app_settings_updated_idx on public.app_settings (user_id, updated_at);
create index prayer_settings_updated_idx on public.prayer_settings (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- Consentement actif (dernière ligne par type)
-- ---------------------------------------------------------------------------
create or replace function public.has_active_consent(p_user uuid, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select c.revoked_at is null and c.granted_at is not null
    from public.consents c
    where c.user_id = p_user and c.kind = p_kind
    order by c.updated_at desc, coalesce(c.revoked_at, c.granted_at) desc
    limit 1
  ), false);
$$;

revoke all on function public.has_active_consent(uuid, text) from public;
grant execute on function public.has_active_consent(uuid, text) to authenticated, service_role;

-- Retrait du consentement sync_religious → purge des données C2 du serveur (ConsentChanged)
create or replace function public.tg_consents_purge_c2()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind = 'sync_religious' and not public.has_active_consent(new.user_id, 'sync_religious') then
    delete from public.practice_profiles where user_id = new.user_id;
  end if;
  return new;
end;
$$;

create trigger consents_purge_c2
after insert on public.consents
for each row execute function public.tg_consents_purge_c2();

-- ---------------------------------------------------------------------------
-- RLS : 100 % des tables
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.practice_profiles enable row level security;
alter table public.consents enable row level security;
alter table public.app_settings enable row level security;
alter table public.prayer_settings enable row level security;
alter table public.deletion_jobs enable row level security;

-- C1 : le propriétaire uniquement
create policy profiles_owner on public.profiles
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and account_mode <> 'LOCAL_ONLY_MINOR');

create policy app_settings_owner on public.app_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy prayer_settings_owner on public.prayer_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- C2 : propriétaire ET consentement sync_religious actif pour écrire
create policy practice_profiles_owner_read on public.practice_profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy practice_profiles_owner_write on public.practice_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_active_consent((select auth.uid()), 'sync_religious'));

create policy practice_profiles_owner_update on public.practice_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.has_active_consent((select auth.uid()), 'sync_religious'));

create policy practice_profiles_owner_delete on public.practice_profiles
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Consentements : lecture et ajout par le propriétaire, jamais de modification ni de suppression
create policy consents_owner_read on public.consents
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy consents_owner_insert on public.consents
  for insert to authenticated
  with check (user_id = (select auth.uid()));

-- C3 : aucun accès client (rôle de service uniquement)
create policy deletion_jobs_service_only on public.deletion_jobs
  for all to anon, authenticated
  using (false)
  with check (false);

-- ---------------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.practice_profiles, public.consents, public.app_settings,
  public.prayer_settings, public.deletion_jobs from anon;
revoke all on public.deletion_jobs from authenticated;
grant select, insert, update, delete on public.profiles, public.practice_profiles, public.app_settings,
  public.prayer_settings to authenticated;
grant select, insert on public.consents to authenticated;
grant all on public.profiles, public.practice_profiles, public.consents, public.app_settings,
  public.prayer_settings, public.deletion_jobs to service_role;

-- ---------------------------------------------------------------------------
-- E10 — sync_push : upsert idempotent par lots de 500 lignes maximum, last-write-wins sur updated_at.
-- SECURITY INVOKER : la RLS s'applique. user_id est toujours forcé à auth.uid().
-- ---------------------------------------------------------------------------
create or replace function public.sync_push(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_n       integer;
  v_item    jsonb;
  v_table   text;
  v_op      text;
  v_row     jsonb;
  v_applied integer := 0;
  v_skipped integer := 0;
  v_count   integer;
begin
  if v_uid is null then
    raise exception 'sync_push: authentication required' using errcode = '28000';
  end if;
  if rows is null or jsonb_typeof(rows) <> 'array' then
    raise exception 'sync_push: rows must be a JSON array' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(rows);
  if v_n > 500 then
    raise exception 'sync_push: batch too large (% rows, max 500)', v_n using errcode = '54000';
  end if;

  for v_item in select value from jsonb_array_elements(rows) loop
    v_table := v_item ->> 'table';
    v_op := coalesce(v_item ->> 'op', 'upsert');
    v_row := coalesce(v_item -> 'row', '{}'::jsonb) || jsonb_build_object('user_id', v_uid);

    if v_table is null or v_table not in ('profiles', 'app_settings', 'prayer_settings', 'practice_profiles', 'consents') then
      raise exception 'sync_push: table "%" is not synchronisable', v_table using errcode = '42501';
    end if;
    if v_op not in ('upsert', 'delete') then
      raise exception 'sync_push: unknown op "%"', v_op using errcode = '22023';
    end if;

    -- C2 sans consentement actif : ignoré (la RLS refuserait de toute façon)
    if v_table = 'practice_profiles' and not public.has_active_consent(v_uid, 'sync_religious') then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    if v_op = 'delete' then
      if v_table = 'consents' then
        raise exception 'sync_push: consents are append-only' using errcode = '42501';
      end if;
      execute format('delete from public.%I where user_id = $1', v_table) using v_uid;
      v_applied := v_applied + 1;
      continue;
    end if;

    case v_table
      when 'profiles' then
        insert into public.profiles as t (user_id, locale, birth_year, gender, country_code, tone, account_mode, created_at, updated_at)
        select r.user_id, r.locale, r.birth_year, r.gender, r.country_code, coalesce(r.tone, 'neutral'),
               coalesce(r.account_mode, 'ACCOUNT'), coalesce(r.created_at, now()), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.profiles, v_row) r
        on conflict (user_id) do update
          set locale = excluded.locale, birth_year = excluded.birth_year, gender = excluded.gender,
              country_code = excluded.country_code, tone = excluded.tone, account_mode = excluded.account_mode,
              updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'app_settings' then
        insert into public.app_settings as t (user_id, theme, text_scale, hijri_offset, notification_prefs, updated_at)
        select r.user_id, coalesce(r.theme, 'auto'), coalesce(r.text_scale, 1), coalesce(r.hijri_offset, 0),
               coalesce(r.notification_prefs, '{}'::jsonb), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.app_settings, v_row) r
        on conflict (user_id) do update
          set theme = excluded.theme, text_scale = excluded.text_scale, hijri_offset = excluded.hijri_offset,
              notification_prefs = excluded.notification_prefs, updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'prayer_settings' then
        insert into public.prayer_settings as t (user_id, city_geoname_id, lat_rounded, lon_rounded, method, asr_madhab,
                                                 custom_angles, reminder_offset_min, updated_at)
        select r.user_id, r.city_geoname_id, round(r.lat_rounded, 2), round(r.lon_rounded, 2),
               coalesce(r.method, 'MuslimWorldLeague'), coalesce(r.asr_madhab, 'shafi'), r.custom_angles,
               coalesce(r.reminder_offset_min, 10), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.prayer_settings, v_row) r
        on conflict (user_id) do update
          set city_geoname_id = excluded.city_geoname_id, lat_rounded = excluded.lat_rounded,
              lon_rounded = excluded.lon_rounded, method = excluded.method, asr_madhab = excluded.asr_madhab,
              custom_angles = excluded.custom_angles, reminder_offset_min = excluded.reminder_offset_min,
              updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'practice_profiles' then
        insert into public.practice_profiles as t (user_id, level, step, soft_start_prayers, active_mode, mode_until,
                                                   questionnaire, level_history, updated_at)
        select r.user_id, r.level, coalesce(r.step, 1), coalesce(r.soft_start_prayers, '{}'),
               coalesce(r.active_mode, 'none'), r.mode_until, r.questionnaire,
               coalesce(r.level_history, '[]'::jsonb), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.practice_profiles, v_row) r
        on conflict (user_id) do update
          set level = excluded.level, step = excluded.step, soft_start_prayers = excluded.soft_start_prayers,
              active_mode = excluded.active_mode, mode_until = excluded.mode_until,
              questionnaire = excluded.questionnaire, level_history = excluded.level_history,
              updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'consents' then
        insert into public.consents (id, user_id, kind, policy_version, granted_at, revoked_at, updated_at)
        select r.id, r.user_id, r.kind, r.policy_version, r.granted_at, r.revoked_at, coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.consents, v_row) r
        on conflict (id) do nothing;
    end case;

    get diagnostics v_count = row_count;
    if v_count > 0 then
      v_applied := v_applied + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  return jsonb_build_object('applied', v_applied, 'skipped', v_skipped);
end;
$$;

revoke all on function public.sync_push(jsonb) from public, anon;
grant execute on function public.sync_push(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- T-02 — bucket public de la config distante (uniquement si Supabase Storage est présent)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage')
     and exists (select 1 from pg_tables where schemaname = 'storage' and tablename = 'buckets') then
    insert into storage.buckets (id, name, public) values ('config', 'config', true)
    on conflict (id) do nothing;
  end if;
end;
$$;
