-- The first round of the day stands. A repeat changes nothing.
insert into daily_scores (player, day, first, second, third)
values (:player, :day, :first, :second, :third)
on conflict (player, day) do nothing
