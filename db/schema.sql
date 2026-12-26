-- PostGIS schema for the later server version. Phase 1 does not use it.
create extension if not exists postgis;
create extension if not exists pg_trgm;
create type verification as enum ('official','corroborated','user_provided','estimated','unverified','outdated','unavailable');
create type price_type as enum ('guideline','asking','registered','comparable','auction','estimate');
create type stage as enum ('speculative','announced','feasibility','approved','funded','tender','land','construction','operational','delayed');
create type check_status as enum ('open','verified','discrepancy','review','litigation','unavailable','na');

create table source (id bigserial primary key, organisation text not null, url text not null, kind text not null, published_on date, retrieved_on date not null, licence text, coverage text, limitations text);
create table state (code char(2) primary key, name text not null unique, geom geometry(MultiPolygon,4326));
create table district (id serial primary key, state_code char(2) not null references state, name text not null, geom geometry(MultiPolygon,4326), unique (state_code,name));
create table mandal (id serial primary key, district_id int not null references district, name text not null, geom geometry(MultiPolygon,4326), unique (district_id,name));
create table village (id serial primary key, mandal_id int references mandal, district_id int not null references district, name text not null, pin char(6), geom geometry(Point,4326), source_id bigint references source);
create table zoning_layer (id serial primary key, authority text not null, plan text not null, version text, legal_status text not null check (legal_status in ('draft','adopted','superseded')), alignment_error_m numeric, source_id bigint not null references source);
create table zone (id bigserial primary key, layer_id int not null references zoning_layer on delete cascade, class text not null, permitted text, restricted text, geom geometry(MultiPolygon,4326) not null);
create table environmental_area (id bigserial primary key, kind text not null, name text, status text not null, geom geometry(Geometry,4326) not null, source_id bigint not null references source);
create table project (id serial primary key, slug text unique not null, name text not null, type text not null, authority text, stage stage not null, cost_inr numeric, summary text, geom geometry(Geometry,4326), geom_is_official boolean not null default false);
create table project_event (id bigserial primary key, project_id int not null references project on delete cascade, stage stage not null, happened_on date, note text, verification verification not null, source_id bigint not null references source);
create table price_observation (id bigserial primary key, type price_type not null, village_id int references village, geom geometry(Point,4326), extent_sqm numeric check (extent_sqm > 0), total_inr numeric check (total_inr > 0), rate_sqyd_inr numeric check (rate_sqyd_inr > 0), observed_on date not null, verification verification not null, source_id bigint not null references source);
create table auction (id bigserial primary key, authority text not null, is_bank_recovery boolean not null, place text not null, extent_sqm numeric, reserve_inr numeric, emd_inr numeric, auction_on date, register_by date, notice text, source_id bigint not null references source);
create table legal_article (id serial primary key, jurisdiction text not null, question text not null, answer text not null, law text not null, language char(2) not null default 'en', checked_on date not null);
create table legal_article_source (article_id int references legal_article on delete cascade, source_id bigint references source, primary key (article_id,source_id));

-- private
create table app_user (id uuid primary key default gen_random_uuid(), email text unique not null, created_at timestamptz not null default now());
create table parcel (id uuid primary key default gen_random_uuid(), user_id uuid not null references app_user on delete cascade, name text not null, survey_no text, subdivision text, village_id int references village, extent_sqm numeric check (extent_sqm > 0), asking_inr numeric, point geometry(Point,4326) not null, boundary geometry(Polygon,4326) check (boundary is null or st_isvalid(boundary)), acquired_on date, cost_inr numeric, share_pct numeric check (share_pct between 0 and 100), created_at timestamptz not null default now());
create table parcel_check (parcel_id uuid references parcel on delete cascade, item text, status check_status not null default 'open', note text, updated_at timestamptz not null default now(), primary key (parcel_id,item));
create table court_case (id uuid primary key default gen_random_uuid(), parcel_id uuid not null references parcel on delete cascade, court text not null, case_no text not null, cnr text, status text, filed_on date, last_hearing date, next_hearing date, link_evidence text, verification verification not null default 'unverified', source_url text);
create table document (id uuid primary key default gen_random_uuid(), parcel_id uuid not null references parcel on delete cascade, kind text not null, storage_key text not null, sha256 char(64) not null, uploaded_at timestamptz not null default now());
create table score_run (id uuid primary key default gen_random_uuid(), parcel_id uuid not null references parcel on delete cascade, weights jsonb not null, factors jsonb not null, total numeric, coverage numeric not null, verdict text not null, created_at timestamptz not null default now());
create table scenario (id uuid primary key default gen_random_uuid(), user_id uuid not null references app_user on delete cascade, kind text not null, inputs jsonb not null, results jsonb not null, created_at timestamptz not null default now());

create index on village using gist (geom); create index on village using gin (name gin_trgm_ops);
create index on district using gist (geom); create index on mandal using gist (geom); create index on zone using gist (geom);
create index on environmental_area using gist (geom); create index on project using gist (geom); create index on price_observation using gist (geom);
create index on price_observation (type, observed_on); create index on parcel (user_id); create index on parcel using gist (point); create index on parcel using gist (boundary);

alter table parcel enable row level security; alter table parcel force row level security;
create policy own_parcels on parcel using (user_id = nullif(current_setting('app.user_id', true),'')::uuid);
do $$ declare t text; begin foreach t in array array['parcel_check','court_case','document','score_run'] loop
  execute format('alter table %I enable row level security', t); execute format('alter table %I force row level security', t);
  execute format('create policy own_rows on %I using (exists (select 1 from parcel p where p.id = parcel_id))', t); end loop; end $$;
alter table scenario enable row level security; alter table scenario force row level security;
create policy own_scenarios on scenario using (user_id = nullif(current_setting('app.user_id', true),'')::uuid);
