-- SchoolTime schema: one school now, multiple schools supported later.
create extension if not exists pgcrypto;

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.school_members (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','editor','viewer')),
  primary key (school_id,user_id)
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  grade int not null check (grade between 1 and 11),
  letter text not null,
  has_profiles boolean not null default false,
  unique (school_id,grade,letter)
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  unique (class_id,name)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  grade int not null,
  name text not null,
  sort_order int not null default 0,
  unique (school_id,grade,name)
);

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  full_name text not null,
  active boolean not null default true
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  active boolean not null default true,
  unique (school_id,name)
);

create table public.schedule_settings (
  school_id uuid primary key references public.schools(id) on delete cascade,
  lesson_duration_minutes int not null default 40,
  lessons_per_day int not null default 8,
  start_time time not null default '08:30',
  breaks jsonb not null default '[]'::jsonb
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  weekday int not null check (weekday between 1 and 5),
  lesson_number int not null check (lesson_number between 1 and 12),
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  room_id uuid references public.rooms(id) on delete set null,
  note text,
  updated_at timestamptz not null default now(),
  unique (class_id,profile_id,weekday,lesson_number)
);

create table public.substitutions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  date date not null,
  replacement_teacher_id uuid references public.teachers(id) on delete set null,
  replacement_room_id uuid references public.rooms(id) on delete set null,
  replacement_subject_id uuid references public.subjects(id) on delete set null,
  reason text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.schools enable row level security;
alter table public.school_members enable row level security;
alter table public.classes enable row level security;
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.teachers enable row level security;
alter table public.rooms enable row level security;
alter table public.schedule_settings enable row level security;
alter table public.lessons enable row level security;
alter table public.substitutions enable row level security;

-- Public read access to published school timetable data.
create policy "public read schools" on public.schools for select using (true);
create policy "public read classes" on public.classes for select using (true);
create policy "public read profiles" on public.profiles for select using (true);
create policy "public read subjects" on public.subjects for select using (true);
create policy "public read teachers" on public.teachers for select using (true);
create policy "public read rooms" on public.rooms for select using (true);
create policy "public read settings" on public.schedule_settings for select using (true);
create policy "public read lessons" on public.lessons for select using (true);
create policy "public read published substitutions" on public.substitutions for select using (published = true);

-- Writes are restricted to authenticated school members with editor/admin/owner role.
create policy "members read membership" on public.school_members for select
using (user_id = auth.uid());
create policy "members manage classes" on public.classes for all using (
  exists (select 1 from public.school_members m where m.school_id=classes.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.school_members m where m.school_id=classes.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
create policy "members manage profiles" on public.profiles for all using (
  exists (select 1 from public.classes c join public.school_members m on m.school_id=c.school_id where c.id=profiles.class_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.classes c join public.school_members m on m.school_id=c.school_id where c.id=profiles.class_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);

create policy "members manage subjects" on public.subjects for all using (
  exists (select 1 from public.school_members m where m.school_id=subjects.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.school_members m where m.school_id=subjects.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
create policy "members manage teachers" on public.teachers for all using (
  exists (select 1 from public.school_members m where m.school_id=teachers.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.school_members m where m.school_id=teachers.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
create policy "members manage rooms" on public.rooms for all using (
  exists (select 1 from public.school_members m where m.school_id=rooms.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.school_members m where m.school_id=rooms.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
create policy "members manage lessons" on public.lessons for all using (
  exists (select 1 from public.school_members m where m.school_id=lessons.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.school_members m where m.school_id=lessons.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
create policy "members manage substitutions" on public.substitutions for all using (
  exists (select 1 from public.lessons l join public.school_members m on m.school_id=l.school_id where l.id=substitutions.lesson_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.lessons l join public.school_members m on m.school_id=l.school_id where l.id=substitutions.lesson_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
create policy "members manage settings" on public.schedule_settings for all using (
  exists (select 1 from public.school_members m where m.school_id=schedule_settings.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
) with check (
  exists (select 1 from public.school_members m where m.school_id=schedule_settings.school_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))
);
