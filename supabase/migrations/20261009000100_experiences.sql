-- User-level professional experiences (companies extracted from base resumes,
-- de-duplicated by normalized company name) and the free-form notes the user
-- adds about what they did at each one. See ADR-0005.

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null check (length(trim(company)) between 1 and 200),
  company_key text not null,
  role text,
  period text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, company_key)
);

create table public.experience_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  experience_id uuid not null references public.experiences(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 1000),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index experiences_user_id_created_at_idx
  on public.experiences (user_id, created_at);

create index experience_notes_experience_id_position_idx
  on public.experience_notes (experience_id, position, created_at);

create trigger experiences_set_updated_at
before update on public.experiences
for each row execute function public.set_updated_at();

create trigger experience_notes_set_updated_at
before update on public.experience_notes
for each row execute function public.set_updated_at();

alter table public.experiences enable row level security;
alter table public.experience_notes enable row level security;

create policy "Users can manage their experiences"
on public.experiences
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage their experience notes"
on public.experience_notes
for all
to authenticated
using (auth.uid() = user_id)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.experiences
    where experiences.id = experience_id
      and experiences.user_id = auth.uid()
  )
);
