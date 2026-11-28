-- 56 fictional demonstration profiles for classroom use.
-- Safe to run repeatedly: existing fictional names are skipped.
with
first_names(first_name, first_no) as (
  values ('Adrian',1),('Bianca',2),('Carlo',3),('Diana',4),
         ('Emilio',5),('Francesca',6),('Gabriel',7),('Helena',8)
),
last_names(last_name, last_no) as (
  values ('Alcantara',1),('Bautista',2),('Castillo',3),('Domingo',4),
         ('Evangelista',5),('Flores',6),('Garcia',7)
),
catalog as (
  select
    (select array_agg(id order by name) from public.specializations) as specialization_ids,
    (select array_agg(id order by name) from public.hospitals) as hospital_ids
),
candidates as (
  select
    row_number() over (order by first_no, last_no)::integer as sequence_no,
    'Dr. ' || first_name || ' ' || last_name as full_name
  from first_names cross join last_names
),
inserted as (
  insert into public.doctors (
    full_name, specialization_id, hospital_id, room_floor, consultation_fee,
    years_experience, contact_number, bio, is_active
  )
  select
    candidate.full_name,
    catalog.specialization_ids[mod(candidate.sequence_no - 1, cardinality(catalog.specialization_ids)) + 1],
    catalog.hospital_ids[mod(candidate.sequence_no - 1, cardinality(catalog.hospital_ids)) + 1],
    ((candidate.sequence_no - 1) % 6 + 1) || 'F, Demo Clinic ' || lpad(candidate.sequence_no::text, 2, '0'),
    400 + ((candidate.sequence_no - 1) % 12) * 100,
    2 + ((candidate.sequence_no * 3) % 29),
    'Demo profile - contact hospital',
    case mod(candidate.sequence_no - 1, cardinality(catalog.specialization_ids))
      when 0 then 'Demo cardiology profile for blood pressure, chest discomfort, heart rhythm concerns, and cardiovascular follow-up.'
      when 1 then 'Demo dermatology profile for acne, rashes, eczema, skin allergies, and common skin concerns.'
      when 2 then 'Demo ENT profile for ear infection, hearing concerns, sore throat, sinus problems, and nasal congestion.'
      when 3 then 'Demo family medicine profile for preventive care, routine checkups, common illness, and continuing family care.'
      when 4 then 'Demo general medicine profile for fever, cough, colds, headache, minor illness, and initial assessment.'
      when 5 then 'Demo internal medicine profile for adult health, diabetes, hypertension, respiratory symptoms, and chronic conditions.'
      when 6 then 'Demo neurology profile for migraine, recurring headache, dizziness, seizures, and nerve-related concerns.'
      when 7 then 'Demo OB-Gynecology profile for prenatal care, reproductive health, menstrual concerns, and family planning.'
      when 8 then 'Demo ophthalmology profile for blurred vision, eye irritation, eye pain, and routine eye evaluation.'
      when 9 then 'Demo orthopedic profile for fractures, back pain, joint pain, sports injuries, and mobility concerns.'
      when 10 then 'Demo pediatrics profile for child fever, cough, vaccination, growth monitoring, and newborn care.'
      else 'Demo psychiatry profile for anxiety, depression, sleep difficulty, stress, and mental health assessment.'
    end,
    true
  from candidates candidate cross join catalog
  where cardinality(catalog.specialization_ids) > 0
    and cardinality(catalog.hospital_ids) > 0
    and not exists (select 1 from public.doctors existing where existing.full_name = candidate.full_name)
  returning id, full_name
)
insert into public.doctor_schedules (doctor_id, day_of_week, start_time, end_time)
select
  inserted.id,
  (array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])[
    mod(abs(hashtext(inserted.full_name)::bigint) + schedule_slot * 2, 7)::integer + 1
  ],
  time '08:00' + make_interval(hours => mod(abs(hashtext(inserted.full_name)::bigint) + schedule_slot, 5)::integer),
  time '12:00' + make_interval(hours => mod(abs(hashtext(inserted.full_name)::bigint) + schedule_slot, 5)::integer)
from inserted
cross join generate_series(0, 2) as schedule_slot;

select count(*) as fictional_doctor_count
from public.doctors
where full_name ~ '^Dr\\. (Adrian|Bianca|Carlo|Diana|Emilio|Francesca|Gabriel|Helena) ';
