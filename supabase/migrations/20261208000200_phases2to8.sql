-- Irtiqa — Phases 2 à 8 : prières (C2), dhikr (C2), objectifs et propositions (C2), lecture du Coran (C2),
-- jeûnes (C2), personnalisation IA M14 / assistant M8 / RAG (C3, rôle de service uniquement).
-- Architecture §4.1 et §4.2 ; Spec §3. RLS sur 100 % des tables (test 00_rls_coverage).
-- Les tables M4 (« Mes défis ») N'EXISTENT PAS côté serveur (C0, appareil uniquement).

create extension if not exists vector;

-- ---------------------------------------------------------------------------
-- C2 — données religieuses personnelles
-- ---------------------------------------------------------------------------

-- Phase 2 — une ligne par jour (Spec §3), fusion PAR CASE lors de la sync
create table public.prayer_days (
  user_id      uuid not null references auth.users (id) on delete cascade,
  day          date not null,
  statuses     smallint[] not null default '{null,null,null,null,null}',
  validated_at timestamptz[] not null default '{null,null,null,null,null}',
  jumuah       boolean not null default false,
  shaf_witr    boolean,
  client_rev   bigint not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (user_id, day),
  check (array_length(statuses, 1) = 5 and array_length(validated_at, 1) = 5),
  check (array_remove(statuses, null) <@ array[0, 1, 2, 3, 4, 5]::smallint[])
);
create index prayer_days_updated_idx on public.prayer_days (user_id, updated_at);

-- Phase 3 — compteur archivé par jour local et par formule
create table public.dhikr_days (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  formula    text not null check (formula in ('astaghfirullah', 'subhanallah', 'alhamdulillah', 'allahu_akbar', 'la_ilaha_illallah', 'salawat')),
  count      integer not null default 0 check (count >= 0),
  target     integer not null check (target between 1 and 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day, formula)
);
create index dhikr_days_updated_idx on public.dhikr_days (user_id, updated_at);

-- Phase 4 — objectifs hiérarchisés
create table public.goals (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  type          text not null check (type in ('prayer', 'dhikr', 'quran', 'sunna')),
  rank          smallint not null check (rank between 1 and 4),
  target        integer not null check (target >= 0),
  status        text not null check (status in ('locked', 'active', 'stabilized', 'paused')),
  stabilized_at timestamptz,
  updated_at    timestamptz not null default now(),
  unique (user_id, type)
);
create index goals_updated_idx on public.goals (user_id, updated_at);

-- Phase 4 — ⚠️ I-14 : délai de 14 jours après un refus et traçabilité
create table public.adaptation_proposals (
  id               uuid primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  kind             text not null check (kind in ('step_up', 'level_up', 'lighten', 'recovery_plan', 'ai_suggestion')),
  payload          jsonb not null default '{}'::jsonb,
  proposed_at      timestamptz not null,
  decision         text not null default 'pending' check (decision in ('pending', 'accepted', 'refused', 'later')),
  decided_at       timestamptz,
  next_eligible_at timestamptz,
  text_source      text not null default 'template' check (text_source in ('ai_pack', 'template')),
  updated_at       timestamptz not null default now()
);
create index adaptation_proposals_updated_idx on public.adaptation_proposals (user_id, updated_at);

-- Phase 6 — marque-page et plan de lecture
create table public.reading_progress (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  plan          text not null default 'daily_pages',
  pages_per_day smallint not null default 1 check (pages_per_day between 0 and 604),
  bookmark_page smallint not null default 1 check (bookmark_page between 1 and 604),
  history       jsonb not null default '{}'::jsonb,
  updated_at    timestamptz not null default now()
);

-- Phase 7 — ⚠️ I-14 : « J'ai jeûné »
create table public.fasting_days (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  kind       text not null check (kind in ('ramadan', 'monday_thursday', 'white_days')),
  done       boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, day, kind)
);
create index fasting_days_updated_idx on public.fasting_days (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- C3 — serveur uniquement (rôle de service)
-- ---------------------------------------------------------------------------

-- Phase 8 — packs M14 par segment (aucune donnée individuelle)
create table public.ai_segment_packs (
  id             bigint generated always as identity primary key,
  week           text not null check (week ~ '^\d{4}-W\d{2}$'),
  locale         text not null check (locale in ('ar', 'fr', 'en')),
  level          text not null check (level in ('beginner', 'intermediate', 'advanced')),
  storage_path   text not null,
  model          text not null,
  prompt_version text not null,
  filter_report  jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  unique (week, locale, level)
);

-- Phase 8 — quotas de l'assistant : AUCUN contenu de message ; purge à 90 jours
create table public.ai_usage (
  user_id         uuid not null references auth.users (id) on delete cascade,
  day             date not null,
  assistant_count integer not null default 0 check (assistant_count >= 0),
  trial_used      boolean not null default false,
  month_count     integer not null default 0 check (month_count >= 0), -- I-07 / Q-T04 (conditionnel)
  primary key (user_id, day)
);

-- Phase 8 — corpus RAG (texte validé, sources citées)
create table public.rag_documents (
  id         bigint generated always as identity primary key,
  source     text not null,
  ref        text not null,
  grade      text,
  lang       text not null check (lang in ('ar', 'fr', 'en')),
  title      text,
  created_at timestamptz not null default now(),
  unique (source, ref, lang)
);

-- Configuration plein texte par langue (racinisation + mots vides) : fr → french, en → english, ar → arabic
create or replace function public.rag_regconfig(p_lang text) returns regconfig
language sql immutable parallel safe
as $$ select case p_lang when 'fr' then 'french'::regconfig when 'en' then 'english'::regconfig when 'ar' then 'arabic'::regconfig else 'simple'::regconfig end $$;

-- Requête en OU des lexèmes de la question (une question naturelle ne contient jamais tous les mots du passage)
create or replace function public.rag_or_query(p_lang text, p_query text) returns tsquery
language sql immutable parallel safe
as $$
  select coalesce(nullif(array_to_string(array(select quote_literal(l) from unnest(tsvector_to_array(to_tsvector(public.rag_regconfig(p_lang), p_query))) l), ' | '), ''), '''''')::tsquery
$$;

create table public.rag_chunks (
  id          bigint generated always as identity primary key,
  document_id bigint not null references public.rag_documents (id) on delete cascade,
  source      text not null,
  ref         text not null,
  grade       text,
  lang        text not null,
  text        text not null,
  embedding   vector(768),
  tsv         tsvector generated always as (to_tsvector(public.rag_regconfig(lang), text)) stored
);
create index rag_chunks_embedding_idx on public.rag_chunks using hnsw (embedding vector_cosine_ops);
create index rag_chunks_tsv_idx on public.rag_chunks using gin (tsv);

-- Interrupteurs et budget (E42) : état côté serveur, jamais écrit par le client
create table public.ai_switches (
  name       text primary key check (name in ('assistant', 'm14')),
  enabled    boolean not null default true,
  reason     text,
  updated_at timestamptz not null default now()
);
insert into public.ai_switches (name) values ('assistant'), ('m14');

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.prayer_days enable row level security;
alter table public.dhikr_days enable row level security;
alter table public.goals enable row level security;
alter table public.adaptation_proposals enable row level security;
alter table public.reading_progress enable row level security;
alter table public.fasting_days enable row level security;
alter table public.ai_segment_packs enable row level security;
alter table public.ai_usage enable row level security;
alter table public.rag_documents enable row level security;
alter table public.rag_chunks enable row level security;
alter table public.ai_switches enable row level security;

-- C2 : lecture et suppression par le propriétaire ; écriture seulement avec consentement sync_religious actif
do $$
declare
  t text;
begin
  foreach t in array array['prayer_days', 'dhikr_days', 'goals', 'adaptation_proposals', 'reading_progress', 'fasting_days'] loop
    execute format('create policy %1$s_owner_read on public.%1$I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_owner_insert on public.%1$I for insert to authenticated with check (user_id = (select auth.uid()) and public.has_active_consent((select auth.uid()), ''sync_religious''))', t);
    execute format('create policy %1$s_owner_update on public.%1$I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.has_active_consent((select auth.uid()), ''sync_religious''))', t);
    execute format('create policy %1$s_owner_delete on public.%1$I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
  -- C3 : aucun accès client
  foreach t in array array['ai_segment_packs', 'ai_usage', 'rag_documents', 'rag_chunks', 'ai_switches'] loop
    execute format('create policy %1$s_service_only on public.%1$I for all to anon, authenticated using (false) with check (false)', t);
  end loop;
end;
$$;

revoke all on public.prayer_days, public.dhikr_days, public.goals, public.adaptation_proposals, public.reading_progress,
  public.fasting_days, public.ai_segment_packs, public.ai_usage, public.rag_documents, public.rag_chunks, public.ai_switches from anon;
revoke all on public.ai_segment_packs, public.ai_usage, public.rag_documents, public.rag_chunks, public.ai_switches from authenticated;
grant select, insert, update, delete on public.prayer_days, public.dhikr_days, public.goals, public.adaptation_proposals,
  public.reading_progress, public.fasting_days to authenticated;
grant all on public.prayer_days, public.dhikr_days, public.goals, public.adaptation_proposals, public.reading_progress,
  public.fasting_days, public.ai_segment_packs, public.ai_usage, public.rag_documents, public.rag_chunks, public.ai_switches to service_role;

-- ---------------------------------------------------------------------------
-- Retrait du consentement → purge de TOUTES les données C2 (remplace la version Phase 1)
-- ---------------------------------------------------------------------------
create or replace function public.tg_consents_purge_c2()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind = 'sync_religious' and not public.has_active_consent(new.user_id, 'sync_religious') then
    delete from public.practice_profiles where user_id = new.user_id;
    delete from public.prayer_days where user_id = new.user_id;
    delete from public.dhikr_days where user_id = new.user_id;
    delete from public.goals where user_id = new.user_id;
    delete from public.adaptation_proposals where user_id = new.user_id;
    delete from public.reading_progress where user_id = new.user_id;
    delete from public.fasting_days where user_id = new.user_id;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fusion PAR CASE de prayer_days (même règle que core/prayer.mergePrayerDay)
-- ---------------------------------------------------------------------------
create or replace function public.merge_prayer_slots(
  cur_s smallint[], cur_v timestamptz[], new_s smallint[], new_v timestamptz[]
) returns table (statuses smallint[], validated_at timestamptz[])
language sql
immutable
as $$
  select array_agg(case when coalesce(new_v[i], '-infinity') > coalesce(cur_v[i], '-infinity') then new_s[i] else cur_s[i] end order by i),
         array_agg(case when coalesce(new_v[i], '-infinity') > coalesce(cur_v[i], '-infinity') then new_v[i] else cur_v[i] end order by i)
  from generate_series(1, 5) as i;
$$;

-- ---------------------------------------------------------------------------
-- E10 — sync_push étendu aux tables C2 des phases 2 à 7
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
  v_c2      constant text[] := array['practice_profiles', 'prayer_days', 'dhikr_days', 'goals', 'adaptation_proposals', 'reading_progress', 'fasting_days'];
  v_allowed constant text[] := array['profiles', 'app_settings', 'prayer_settings', 'consents', 'practice_profiles', 'prayer_days',
                                     'dhikr_days', 'goals', 'adaptation_proposals', 'reading_progress', 'fasting_days'];
  v_consent boolean;
  r_pd      public.prayer_days;
  cur       public.prayer_days;
  m         record;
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
  v_consent := public.has_active_consent(v_uid, 'sync_religious');

  for v_item in select value from jsonb_array_elements(rows) loop
    v_table := v_item ->> 'table';
    v_op := coalesce(v_item ->> 'op', 'upsert');
    v_row := coalesce(v_item -> 'row', '{}'::jsonb) || jsonb_build_object('user_id', v_uid);

    if v_table is null or not (v_table = any (v_allowed)) then
      raise exception 'sync_push: table "%" is not synchronisable', v_table using errcode = '42501';
    end if;
    if v_op not in ('upsert', 'delete') then
      raise exception 'sync_push: unknown op "%"', v_op using errcode = '22023';
    end if;

    -- C2 sans consentement actif : ignoré (la RLS refuserait de toute façon)
    if v_table = any (v_c2) and not v_consent then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    if v_op = 'delete' then
      case v_table
        when 'consents' then
          raise exception 'sync_push: consents are append-only' using errcode = '42501';
        when 'prayer_days' then
          delete from public.prayer_days where user_id = v_uid and day = (v_row ->> 'day')::date;
        when 'dhikr_days' then
          delete from public.dhikr_days where user_id = v_uid and day = (v_row ->> 'day')::date and formula = v_row ->> 'formula';
        when 'fasting_days' then
          delete from public.fasting_days where user_id = v_uid and day = (v_row ->> 'day')::date and kind = v_row ->> 'kind';
        when 'goals', 'adaptation_proposals' then
          execute format('delete from public.%I where user_id = $1 and id = $2', v_table) using v_uid, (v_row ->> 'id')::uuid;
        else
          execute format('delete from public.%I where user_id = $1', v_table) using v_uid;
      end case;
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
      when 'prayer_days' then
        r_pd := jsonb_populate_record(null::public.prayer_days, v_row);
        r_pd.statuses := coalesce(r_pd.statuses, '{null,null,null,null,null}');
        r_pd.validated_at := coalesce(r_pd.validated_at, '{null,null,null,null,null}');
        r_pd.updated_at := coalesce(r_pd.updated_at, now());
        select * into cur from public.prayer_days where user_id = v_uid and day = r_pd.day for update;
        if not found then
          insert into public.prayer_days (user_id, day, statuses, validated_at, jumuah, shaf_witr, client_rev, updated_at)
          values (v_uid, r_pd.day, r_pd.statuses, r_pd.validated_at, coalesce(r_pd.jumuah, false), r_pd.shaf_witr,
                  coalesce(r_pd.client_rev, 0), r_pd.updated_at);
        else
          -- fusion par case : chaque prière garde la validation la plus récente ; jumuah / shaf_witr : dernière écriture
          select * into m from public.merge_prayer_slots(cur.statuses, cur.validated_at, r_pd.statuses, r_pd.validated_at);
          update public.prayer_days t
             set statuses = m.statuses,
                 validated_at = m.validated_at,
                 jumuah = case when r_pd.updated_at > cur.updated_at then coalesce(r_pd.jumuah, cur.jumuah) else cur.jumuah end,
                 shaf_witr = case when r_pd.updated_at > cur.updated_at then r_pd.shaf_witr else cur.shaf_witr end,
                 client_rev = greatest(cur.client_rev, coalesce(r_pd.client_rev, 0)),
                 updated_at = greatest(cur.updated_at, r_pd.updated_at)
           where t.user_id = v_uid and t.day = r_pd.day
             and (m.statuses is distinct from cur.statuses or m.validated_at is distinct from cur.validated_at
                  or r_pd.updated_at > cur.updated_at);
        end if;
      when 'dhikr_days' then
        insert into public.dhikr_days as t (user_id, day, formula, count, target, updated_at)
        select r.user_id, r.day, r.formula, coalesce(r.count, 0), r.target, coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.dhikr_days, v_row) r
        on conflict (user_id, day, formula) do update
          set count = excluded.count, target = excluded.target, updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'goals' then
        insert into public.goals as t (id, user_id, type, rank, target, status, stabilized_at, updated_at)
        select r.id, r.user_id, r.type, r.rank, r.target, r.status, r.stabilized_at, coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.goals, v_row) r
        on conflict (user_id, type) do update
          set rank = excluded.rank, target = excluded.target, status = excluded.status,
              stabilized_at = excluded.stabilized_at, updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'adaptation_proposals' then
        insert into public.adaptation_proposals as t (id, user_id, kind, payload, proposed_at, decision, decided_at,
                                                      next_eligible_at, text_source, updated_at)
        select r.id, r.user_id, r.kind, coalesce(r.payload, '{}'::jsonb), r.proposed_at, coalesce(r.decision, 'pending'),
               r.decided_at, r.next_eligible_at, coalesce(r.text_source, 'template'), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.adaptation_proposals, v_row) r
        on conflict (id) do update
          set decision = excluded.decision, decided_at = excluded.decided_at, next_eligible_at = excluded.next_eligible_at,
              payload = excluded.payload, updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at and t.user_id = excluded.user_id;
      when 'reading_progress' then
        insert into public.reading_progress as t (user_id, plan, pages_per_day, bookmark_page, history, updated_at)
        select r.user_id, coalesce(r.plan, 'daily_pages'), coalesce(r.pages_per_day, 1), coalesce(r.bookmark_page, 1),
               coalesce(r.history, '{}'::jsonb), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.reading_progress, v_row) r
        on conflict (user_id) do update
          set plan = excluded.plan, pages_per_day = excluded.pages_per_day, bookmark_page = excluded.bookmark_page,
              history = excluded.history, updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
      when 'fasting_days' then
        insert into public.fasting_days as t (user_id, day, kind, done, updated_at)
        select r.user_id, r.day, r.kind, coalesce(r.done, false), coalesce(r.updated_at, now())
        from jsonb_populate_record(null::public.fasting_days, v_row) r
        on conflict (user_id, day, kind) do update
          set done = excluded.done, updated_at = excluded.updated_at
          where t.updated_at < excluded.updated_at;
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
-- E11 — sync_pull par curseur : lignes de l'utilisateur modifiées après `since`, au plus `max_rows` par table.
-- SECURITY INVOKER : la RLS s'applique (un utilisateur ne lit que ses lignes).
-- ---------------------------------------------------------------------------
create or replace function public.sync_pull(since timestamptz default '-infinity', max_rows integer default 500)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_out jsonb := '{}'::jsonb;
  t text;
  v_rows jsonb;
begin
  if v_uid is null then
    raise exception 'sync_pull: authentication required' using errcode = '28000';
  end if;
  if max_rows < 1 or max_rows > 500 then
    raise exception 'sync_pull: max_rows must be between 1 and 500' using errcode = '22023';
  end if;
  foreach t in array array['profiles', 'app_settings', 'prayer_settings', 'practice_profiles', 'prayer_days', 'dhikr_days',
                           'goals', 'adaptation_proposals', 'reading_progress', 'fasting_days'] loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(x) - ''user_id'' order by x.updated_at), ''[]''::jsonb)
         from (select * from public.%I where user_id = $1 and updated_at > $2 order by updated_at limit $3) x', t)
      into v_rows using v_uid, since, max_rows;
    v_out := v_out || jsonb_build_object(t, v_rows);
  end loop;
  return jsonb_build_object('tables', v_out, 'server_time', now());
end;
$$;

revoke all on function public.sync_pull(timestamptz, integer) from public, anon;
grant execute on function public.sync_pull(timestamptz, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Quota assistant (E37 / E38) : incrément atomique, appelé par l'API avec le rôle de service uniquement
-- ---------------------------------------------------------------------------
create or replace function public.ai_usage_increment(p_user uuid, p_day date, p_daily_limit integer, p_monthly_limit integer)
returns table (allowed boolean, day_count integer, month_count integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day integer;
  v_month integer;
begin
  select coalesce(sum(u.assistant_count), 0) into v_month
    from public.ai_usage u where u.user_id = p_user and date_trunc('month', u.day) = date_trunc('month', p_day);
  select coalesce(u.assistant_count, 0) into v_day from public.ai_usage u where u.user_id = p_user and u.day = p_day for update;
  v_day := coalesce(v_day, 0);
  if v_day >= p_daily_limit or (p_monthly_limit > 0 and v_month >= p_monthly_limit) then
    return query select false, v_day, v_month;
    return;
  end if;
  insert into public.ai_usage as u (user_id, day, assistant_count, month_count)
  values (p_user, p_day, 1, v_month + 1)
  on conflict (user_id, day) do update set assistant_count = u.assistant_count + 1, month_count = v_month + 1;
  return query select true, v_day + 1, v_month + 1;
end;
$$;
revoke all on function public.ai_usage_increment(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.ai_usage_increment(uuid, date, integer, integer) to service_role;

-- Purge des compteurs au-delà de 90 jours (Spec) — planifiée par pg_cron en production
create or replace function public.purge_ai_usage(p_before date default (current_date - 90))
returns integer
language sql
security definer
set search_path = public
as $$
  with d as (delete from public.ai_usage where day < p_before returning 1) select count(*)::integer from d;
$$;
revoke all on function public.purge_ai_usage(date) from public, anon, authenticated;
grant execute on function public.purge_ai_usage(date) to service_role;

-- Recherche hybride (vecteur + plein texte) fusionnée par RRF (k = 60) — Architecture §7 T2
create or replace function public.rag_search(p_query text, p_embedding vector(768), p_lang text, p_limit integer default 8)
returns table (chunk_id bigint, source text, ref text, grade text, text text, score double precision)
language sql
stable
security definer
set search_path = public
as $$
  with vec as (
    select c.id, row_number() over (order by c.embedding <=> p_embedding) as r
      from public.rag_chunks c
     where c.lang = p_lang and c.embedding is not null and p_embedding is not null
     order by c.embedding <=> p_embedding limit 40
  ), fts as (
    select c.id, row_number() over (order by ts_rank(c.tsv, q) desc) as r
      from public.rag_chunks c, public.rag_or_query(p_lang, p_query) q
     where c.lang = p_lang and c.tsv @@ q
     order by ts_rank(c.tsv, q) desc limit 40
  ), fused as (
    select id, sum(1.0 / (60 + r)) as score from (select * from vec union all select * from fts) u group by id
  )
  select c.id, c.source, c.ref, c.grade, c.text, f.score
    from fused f join public.rag_chunks c on c.id = f.id
   order by f.score desc
   limit p_limit;
$$;
revoke all on function public.rag_search(text, vector, text, integer) from public, anon, authenticated;
grant execute on function public.rag_search(text, vector, text, integer) to service_role;
