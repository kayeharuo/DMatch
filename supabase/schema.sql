-- Run once in the Supabase SQL Editor for the dmatch project.
create extension if not exists pgcrypto;
create schema if not exists private;

create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.specializations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 2 and 80),
  created_at timestamptz not null default now()
);
create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  full_address text not null, barangay text not null default '', city text not null,
  province text not null default 'Cebu', latitude double precision not null,
  longitude double precision not null, phone text not null, created_at timestamptz not null default now(),
  constraint cebu_only check (lower(province) like '%cebu%'),
  constraint ph_latitude check (latitude between 4 and 22),
  constraint ph_longitude check (longitude between 116 and 127)
);
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(), full_name text not null,
  specialization_id uuid not null references public.specializations(id) on delete restrict,
  hospital_id uuid not null references public.hospitals(id) on delete restrict,
  room_floor text not null, consultation_fee numeric(10,2) not null check (consultation_fee >= 0),
  years_experience integer not null check (years_experience between 0 and 80),
  contact_number text not null, bio text not null, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.doctor_schedules (
  id bigint generated always as identity primary key,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Mon','Tue','Wed','Thu','Fri','Sat','Sun')),
  start_time time not null, end_time time not null,
  unique (doctor_id, day_of_week, start_time), check (start_time < end_time)
);
create index if not exists doctors_specialization_idx on public.doctors(specialization_id);
create index if not exists doctors_hospital_idx on public.doctors(hospital_id);
create index if not exists schedules_doctor_idx on public.doctor_schedules(doctor_id);

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admin_profiles where user_id = (select auth.uid())); $$;
revoke all on function private.is_admin() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;

alter table public.admin_profiles enable row level security;
alter table public.specializations enable row level security;
alter table public.hospitals enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_schedules enable row level security;

create policy "Public reads specializations" on public.specializations for select to anon, authenticated using (true);
create policy "Public reads hospitals" on public.hospitals for select to anon, authenticated using (true);
create policy "Public reads active doctors" on public.doctors for select to anon, authenticated using (is_active or private.is_admin());
create policy "Public reads active doctor schedules" on public.doctor_schedules for select to anon, authenticated
  using (exists (select 1 from public.doctors d where d.id = doctor_id and (d.is_active or private.is_admin())));
create policy "Admins manage specializations" on public.specializations for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admins manage hospitals" on public.hospitals for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admins manage doctors" on public.doctors for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admins manage schedules" on public.doctor_schedules for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admins view own profile" on public.admin_profiles for select to authenticated using ((select auth.uid()) = user_id);

grant select on public.specializations, public.hospitals, public.doctors, public.doctor_schedules to anon, authenticated;
grant insert, update, delete on public.specializations, public.hospitals, public.doctors, public.doctor_schedules to authenticated;
grant usage, select on sequence public.doctor_schedules_id_seq to authenticated;
revoke all on public.admin_profiles from anon;
grant select on public.admin_profiles to authenticated;

insert into public.specializations (name) values
 ('Cardiology'),('Dermatology'),('ENT (Otolaryngology)'),('Family Medicine'),
 ('General Medicine'),('Internal Medicine'),('Neurology'),('OB-Gynecology'),
 ('Ophthalmology'),('Orthopedics'),('Pediatrics'),('Psychiatry')
on conflict (name) do nothing;

insert into public.hospitals (name, full_address, barangay, city, province, latitude, longitude, phone) values
 ('Cebu Doctors'' University Hospital','Osmeña Boulevard, Cebu City, Cebu','Capitol Site','Cebu City','Cebu',10.3157,123.8914,'(032) 255-5555'),
 ('Chong Hua Hospital','Don Mariano Cui Street, Fuente Osmeña, Cebu City, Cebu','Capitol Site','Cebu City','Cebu',10.3106,123.8917,'(032) 255-8000'),
 ('Chong Hua Hospital Mandaue','Mantawi International Drive, Mandaue City, Cebu','Subangdaku','Mandaue City','Cebu',10.3336,123.9350,'(032) 233-8000'),
 ('Vicente Sotto Memorial Medical Center','B. Rodriguez Street, Cebu City, Cebu','Sambag II','Cebu City','Cebu',10.3089,123.8912,'(032) 253-9891'),
 ('UCMed','Ouano Avenue, Mandaue City, Cebu','Subangdaku','Mandaue City','Cebu',10.3299,123.9323,'(032) 517-0888'),
 ('Perpetual Succour Hospital','Gorordo Avenue, Cebu City, Cebu','Lahug','Cebu City','Cebu',10.3208,123.9021,'(032) 233-8620'),
 ('Southwestern University Medical Center','Urgello Street, Cebu City, Cebu','Sambag II','Cebu City','Cebu',10.3028,123.8918,'(032) 254-9385'),
 ('Mactan Doctors'' Hospital','Basak, Lapu-Lapu City, Cebu','Basak','Lapu-Lapu City','Cebu',10.2965,123.9656,'(032) 236-0000')
on conflict (name) do nothing;

-- After creating an Auth user in Dashboard > Authentication > Users, run:
-- insert into public.admin_profiles (user_id) values ('PASTE_AUTH_USER_UUID_HERE');
