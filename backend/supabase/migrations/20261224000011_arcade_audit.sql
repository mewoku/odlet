-- Verdicts from replaying stored arcade proofs (scripts/audit-arcade.ts, service role, @ronriku/core).
-- SQL cannot run the rules and shipped clients call complete_arcade_level directly, so the audit runs after
-- the fact. It only reads level_progress and writes here: no shards, stars or progress change on a verdict.
-- proof_hash and claimed_stars tell the script which rows changed since their last audit.

create table public.arcade_audit (
  user_id        uuid not null,
  world          int not null,
  level          int not null,
  proof_hash     text not null,
  claimed_stars  int not null,
  status         text not null check (status in ('verified', 'rejected', 'unverifiable')),
  reason         text,
  replay_stars   int,
  heat           int,
  flags          text[] not null default '{}',
  audited_at     timestamptz not null default now(),
  primary key (user_id, world, level),
  foreign key (user_id, world, level) references public.level_progress (user_id, world, level) on delete cascade
);

create index arcade_audit_status_idx on public.arcade_audit (status);

alter table public.arcade_audit enable row level security;
revoke all on public.arcade_audit from public, anon, authenticated;
grant select, insert, update on public.arcade_audit to service_role;
