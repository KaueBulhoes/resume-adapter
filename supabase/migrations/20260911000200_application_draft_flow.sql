alter table public.applications
  alter column company drop not null;

alter table public.applications
  add column if not exists notes text;
