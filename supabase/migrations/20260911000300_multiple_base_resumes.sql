-- Support multiple base resumes per user (e.g. one in Portuguese and one in English).
-- Drops the single-resume constraint and adds a user-facing label plus a default flag.

alter table public.base_resumes
  drop constraint if exists base_resumes_user_id_key;

alter table public.base_resumes
  add column if not exists label text;

alter table public.base_resumes
  add column if not exists is_default boolean not null default false;

-- Backfill labels for resumes created before this migration.
update public.base_resumes
set label = coalesce(nullif(trim(label), ''), original_filename, 'Currículo-base')
where label is null or trim(label) = '';

alter table public.base_resumes
  alter column label set not null;

-- Mark the most recent resume of each user as the default when none is set yet.
with ranked as (
  select id,
         row_number() over (partition by user_id order by created_at desc) as rn
  from public.base_resumes
)
update public.base_resumes br
set is_default = true
from ranked
where br.id = ranked.id
  and ranked.rn = 1
  and not exists (
    select 1 from public.base_resumes existing
    where existing.user_id = br.user_id and existing.is_default
  );

-- At most one default resume per user.
create unique index if not exists base_resumes_user_default_idx
  on public.base_resumes (user_id)
  where is_default;

create index if not exists base_resumes_user_id_created_at_idx
  on public.base_resumes (user_id, created_at desc);
