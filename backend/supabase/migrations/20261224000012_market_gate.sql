-- Two fixes from the 2026-12-24 security review.
--
-- 1. The site hides the market while NEXT_PUBLIC_MARKET_OPEN=false, but list_figure and buy_listing stayed
--    callable by any signed-in user, so throwaway accounts could move forged arcade shards to a main account.
--    The database now has its own switch, closed by default. Triggers guard every path into a listing or a sale;
--    cancelling stays possible. To open the market:
--      update public.app_flags set enabled = true where name = 'market_open';

create table public.app_flags (
  name     text primary key,
  enabled  boolean not null default false
);
comment on table public.app_flags is 'Server-side feature switches. Service role only.';
alter table public.app_flags enable row level security;
revoke all on public.app_flags from public, anon, authenticated;
grant select, insert, update on public.app_flags to service_role;
insert into public.app_flags (name, enabled) values ('market_open', false);

create function public._require_market_open() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from public.app_flags where name = 'market_open' and enabled) then
    raise exception 'market_closed';
  end if;
  return new;
end $$;
revoke all on function public._require_market_open() from public, anon, authenticated;

create trigger listings_market_open_insert before insert on public.listings
  for each row execute function public._require_market_open();
create trigger listings_market_open_sale before update of status on public.listings
  for each row when (new.status = 'sold' and old.status is distinct from 'sold')
  execute function public._require_market_open();

-- 2. A blocked player could read the friendships row and see who blocked them, which the RPCs hide on purpose.
--    A block is now visible only to the player who made it (requester_id).
drop policy friendships_parties on public.friendships;
create policy friendships_parties on public.friendships for select to authenticated
  using (requester_id = (select auth.uid())
    or (addressee_id = (select auth.uid()) and status <> 'blocked'));
