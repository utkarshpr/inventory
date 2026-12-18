-- Run once in Supabase > SQL Editor. Lets the admin pick exact delivery dates.
begin;

alter table public.restaurants add column if not exists delivery_days date[] not null default '{}';        -- exact dates, for "pick dates"
alter table public.restaurants drop constraint if exists restaurants_delivery_mode_check;
alter table public.restaurants add constraint restaurants_delivery_mode_check check (delivery_mode in ('daily', 'alternate', 'custom', 'dates'));

-- The delivery days a customer may choose right now (single source of truth: the app and place_order both use it)
create or replace function public.delivery_dates(p_restaurant uuid, p_from timestamptz default now())
returns date[]
language plpgsql stable security definer set search_path = public as $$
declare r record; local_now timestamp; today date; d date; i int; ok boolean; out date[] := '{}';
begin
  select * into r from public.restaurants where id = p_restaurant;
  if not found then return out; end if;
  local_now := p_from at time zone r.timezone;
  today := local_now::date;
  if r.delivery_mode = 'dates' then                        -- the admin's picked dates; the "days ahead" limit does not apply
    return array(
      select distinct x from unnest(r.delivery_days) as x
      where x > today or (x = today and r.allow_same_day and (r.order_cutoff is null or local_now::time < r.order_cutoff))
      order by x);
  end if;
  for i in 0..r.advance_days loop
    d := today + i;
    if i = 0 and (not r.allow_same_day or (r.order_cutoff is not null and local_now::time >= r.order_cutoff)) then continue; end if;
    ok := case r.delivery_mode
      when 'custom' then extract(dow from d)::int = any(r.delivery_weekdays)
      when 'alternate' then (((d - coalesce(r.delivery_anchor, today)) % 2) + 2) % 2 = 0
      else true end;
    if ok then out := out || d; end if;
  end loop;
  return out;
end $$;
revoke all on function public.delivery_dates(uuid, timestamptz) from public, anon, authenticated;

commit;
