-- Nexula: accounts and learning progress.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Tables
--   profiles         one row per account (created automatically on sign-up), with the
--                    email-marketing consent record required by the Spam Act 2003 (Cth).
--   answers          every quiz answer, append-only. Supports "what did I get wrong last
--                    time" now and spaced repetition later.
--   lesson_progress  per-lesson / per-quiz-topic summary, plus resume state.
--
-- Row-level security: a signed-in user can only read and write their own rows.
-- The anon (signed-out) role gets no access to any of these tables.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  email             text not null,
  marketing_consent boolean not null default false,
  consent_text      text,         -- exact wording the user agreed to
  consent_at        timestamptz,  -- when they agreed
  created_at        timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

-- Create the profile when the auth user is created. Consent comes from the sign-up
-- form via signInWithOtp({ options: { data } }), which Supabase stores in
-- raw_user_meta_data for new users only.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  consented boolean := coalesce(new.raw_user_meta_data ->> 'marketing_consent', '') = 'true';
begin
  insert into public.profiles (id, email, marketing_consent, consent_text, consent_at)
  values (
    new.id,
    coalesce(new.email, ''),
    consented,
    case when consented then left(new.raw_user_meta_data ->> 'consent_text', 1000) end,
    case when consented then now() end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- answers
create table public.answers (
  id            bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  client_id     uuid not null,  -- generated on the device; makes syncing idempotent
  round_id      uuid not null,  -- one quiz attempt
  topic         text not null,  -- quiz topic: neuron | cell | synapse | all
  lesson_id     text,           -- set once lessons exist
  part_id       text not null,  -- e.g. 'hillock'
  question_type text not null check (question_type in ('name', 'find')),
  picked        text,           -- what they chose / tapped
  correct       boolean not null,
  answered_at   timestamptz not null,
  created_at    timestamptz not null default now(),
  unique (user_id, client_id)
);

create index answers_user_answered_at on public.answers (user_id, answered_at desc);

alter table public.answers enable row level security;

create policy "answers: read own"
  on public.answers for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "answers: insert own"
  on public.answers for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- lesson_progress
create table public.lesson_progress (
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lesson_id      text not null,  -- 'quiz:neuron' etc. for now; lesson ids later
  status         text not null default 'in_progress'
                 check (status in ('locked', 'in_progress', 'completed')),
  best_score     int,
  last_score     int,
  question_count int,
  last_missed    text[] not null default '{}',
  state          jsonb,          -- resume state for an unfinished round, or null
  completed_at   timestamptz,
  updated_at     timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.lesson_progress enable row level security;

create policy "lesson_progress: read own"
  on public.lesson_progress for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "lesson_progress: insert own"
  on public.lesson_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "lesson_progress: update own"
  on public.lesson_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- grants
-- Be explicit rather than relying on project defaults.
revoke all on public.profiles, public.answers, public.lesson_progress from anon;
grant select on public.profiles to authenticated;
grant select, insert on public.answers to authenticated;
grant select, insert, update on public.lesson_progress to authenticated;
