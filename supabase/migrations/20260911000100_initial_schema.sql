create extension if not exists pgcrypto;

create type public.adaptation_status as enum (
  'pending',
  'processing',
  'needs_review',
  'approved',
  'completed',
  'failed'
);

create type public.generated_output_type as enum (
  'resume_pdf',
  'resume_docx',
  'linkedin_message',
  'email_message'
);

create table public.base_resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null check (mime_type in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  file_size bigint not null check (file_size > 0),
  checksum text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_name text not null,
  company text not null,
  recruiter_name text,
  recruiter_email text,
  brief_description text not null,
  submission_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.adaptations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  base_resume_id uuid not null references public.base_resumes(id) on delete restrict,
  status public.adaptation_status not null default 'pending',
  source_format text not null check (source_format in ('pdf', 'docx')),
  proposed_resume jsonb,
  linkedin_message text,
  email_message text,
  flagged_requirements jsonb not null default '[]'::jsonb,
  user_decisions jsonb not null default '[]'::jsonb,
  approved_at timestamptz,
  failure_code text,
  failure_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.generated_outputs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  adaptation_id uuid not null references public.adaptations(id) on delete cascade,
  output_type public.generated_output_type not null,
  storage_path text,
  content text,
  mime_type text,
  created_at timestamptz not null default now(),
  check (storage_path is not null or content is not null)
);

create index applications_user_id_submission_date_idx
  on public.applications (user_id, submission_date desc);

create index adaptations_application_id_created_at_idx
  on public.adaptations (application_id, created_at desc);

create index generated_outputs_application_id_created_at_idx
  on public.generated_outputs (application_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger base_resumes_set_updated_at
before update on public.base_resumes
for each row execute function public.set_updated_at();

create trigger applications_set_updated_at
before update on public.applications
for each row execute function public.set_updated_at();

create trigger adaptations_set_updated_at
before update on public.adaptations
for each row execute function public.set_updated_at();

alter table public.base_resumes enable row level security;
alter table public.applications enable row level security;
alter table public.adaptations enable row level security;
alter table public.generated_outputs enable row level security;

create policy "Users can manage their base resume"
on public.base_resumes
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage their applications"
on public.applications
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage their adaptations"
on public.adaptations
for all
to authenticated
using (auth.uid() = user_id)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.applications
    where applications.id = application_id
      and applications.user_id = auth.uid()
  )
  and exists (
    select 1
    from public.base_resumes
    where base_resumes.id = base_resume_id
      and base_resumes.user_id = auth.uid()
  )
);

create policy "Users can manage their generated outputs"
on public.generated_outputs
for all
to authenticated
using (auth.uid() = user_id)
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.applications
    where applications.id = application_id
      and applications.user_id = auth.uid()
  )
  and exists (
    select 1
    from public.adaptations
    where adaptations.id = adaptation_id
      and adaptations.user_id = auth.uid()
  )
);

insert into storage.buckets (id, name, public)
values ('resume-documents', 'resume-documents', false)
on conflict (id) do nothing;

create policy "Users can manage their resume documents"
on storage.objects
for all
to authenticated
using (
  bucket_id = 'resume-documents'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'resume-documents'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
