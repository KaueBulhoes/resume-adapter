-- Application status tags (user-controlled) and optional job portal URL.

create type public.application_status as enum (
  'sent',
  'rejected',
  'cancelled',
  'in_stages',
  'expired'
);

alter table public.applications
  add column if not exists status public.application_status not null default 'sent';

alter table public.applications
  add column if not exists job_url text;

-- Existing applications default to 'sent' via the column default; make it explicit
-- for any row that might have been created before the default was applied.
update public.applications
set status = 'sent'
where status is null;
