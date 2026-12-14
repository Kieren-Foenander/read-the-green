-- Everyone who finished this day, and how many did at least as well as this browser (itself included).
with input as (
  select :player::text as player, :day::integer as day
),
mine as (
  select total from daily_scores
  where player = (select player from input) and day = (select day from input)
)
select
  coalesce(sum(players), 0) as players,
  coalesce(sum(case when total >= (select total from mine) then players end), 0) as at_or_above
from daily_totals
where day = (select day from input)
